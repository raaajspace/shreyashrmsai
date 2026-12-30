import { createHash, randomBytes, scrypt, scryptSync, timingSafeEqual } from 'node:crypto';
import type { Express, Request, Response, NextFunction } from 'express';

const SESSION_TTL_MS = 8 * 60 * 60 * 1000;
const ATTEMPT_WINDOW_MS = 15 * 60 * 1000;
const TOKEN_RE = /^[a-f0-9]{64}$/;
const REQUEST_HEADER = 'ShreyasHRMS';

type AdminSession = { username: string; displayName: string; roleName: 'Super Admin'; permissions: null; kind: 'admin' };
type StoredSession = { expiresAt: number };
type Counter = { count: number; until: number };

export function installAdminAuth(app: Express, production: boolean) {
  const username = (process.env.SUPER_ADMIN_USERNAME || process.env.HRMS_ADMIN_USERNAME || '').trim().toLowerCase();
  const password = process.env.SUPER_ADMIN_PASSWORD || process.env.HRMS_ADMIN_PASSWORD || '';
  const displayName = (process.env.SUPER_ADMIN_DISPLAY_NAME || process.env.HRMS_ADMIN_DISPLAY_NAME || username).trim().slice(0, 100);
  const cookieName = production ? '__Host-shreyas_session' : 'shreyas_session_dev';
  let origin = '';
  try {
    const parsed = new URL(process.env.APP_URL || '');
    if (!parsed.username && !parsed.password && (parsed.protocol === 'https:' ||
      (!production && parsed.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(parsed.hostname)))) {
      origin = parsed.origin;
    }
  } catch { /* fail closed */ }
  const configured = Boolean(origin && /^[a-z0-9][a-z0-9_.-]{2,63}$/.test(username) &&
    password.length >= 16 && password.length <= 256 && displayName);
  const salt = randomBytes(32);
  const expected = scryptSync(configured ? password : randomBytes(32).toString('hex'), salt, 64);
  const sessions = new Map<string, StoredSession>();
  const attempts = new Map<string, Counter>();
  let busy = 0;
  const identity: AdminSession = { username, displayName, roleName: 'Super Admin', permissions: null, kind: 'admin' };
  const tokenKey = (token: string) => createHash('sha256').update(token).digest('hex');

  function getToken(req: Request): string | null {
    const cookies = (req.headers.cookie || '').split(';').map((part) => part.trim())
      .filter((part) => part.startsWith(cookieName + '='));
    if (cookies.length !== 1) return null;
    const token = cookies[0].slice(cookieName.length + 1);
    return TOKEN_RE.test(token) ? token : null;
  }

  function authenticated(req: Request): boolean {
    if (!configured) return false;
    const token = getToken(req);
    if (!token) return false;
    const key = tokenKey(token);
    const entry = sessions.get(key);
    if (!entry || entry.expiresAt <= Date.now()) {
      sessions.delete(key);
      return false;
    }
    return true;
  }

  const cookieOptions = { httpOnly: true, secure: production, sameSite: 'strict' as const, path: '/' };
  function revoke(req: Request) {
    const token = getToken(req);
    if (token) sessions.delete(tokenKey(token));
  }

  function sameOrigin(req: Request): boolean {
    // Browsers must send our custom header. No CORS is enabled; reject explicit
    // foreign origins and cross-site fetches as defense in depth.
    const requestOrigin = req.get('Origin');
    const site = req.get('Sec-Fetch-Site');
    return req.get('X-Requested-With') === REQUEST_HEADER &&
      (!requestOrigin || requestOrigin === origin) &&
      (!site || site === 'same-origin' || site === 'none');
  }

  function checkMutation(req: Request, res: Response, next: NextFunction) {
    if (['GET', 'HEAD', 'OPTIONS'].includes(req.method) || sameOrigin(req)) return next();
    res.status(403).json({ error: 'Cross-origin or missing required request header.' });
  }

  function requireAdmin(req: Request, res: Response, next: NextFunction) {
    if (!configured) {
      res.status(503).json({ error: 'Server admin authentication is not configured. Contact your administrator.' });
      return;
    }
    if (!authenticated(req)) {
      res.status(401).json({ error: 'Sign in as the configured Super Admin.' });
      return;
    }
    next();
  }

  function takeAttempt(key: string, limit: number): boolean {
    const now = Date.now();
    for (const [k, entry] of attempts) if (entry.until <= now) attempts.delete(k);
    if (attempts.size >= 1000 && !attempts.has(key)) return false;
    const entry = attempts.get(key) || { count: 0, until: now + ATTEMPT_WINDOW_MS };
    if (entry.count >= limit) return false;
    entry.count++;
    attempts.set(key, entry);
    return true;
  }

  app.use('/api', (_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    res.set('X-Content-Type-Options', 'nosniff');
    next();
  });
  app.get('/api/health', (_req, res) => {
    res.status(configured ? 200 : 503).json({ ok: configured });
  });
  app.get('/api/auth/status', (_req, res) => {
    res.json({
      authConfigured: configured, productionMode: production,
      minPasswordLength: 16, registrationEnabled: false,
      employeeLoginEnabled: false, limitedAdminLoginEnabled: false,
    });
  });
  app.post('/api/auth/setup', (_req, res) => {
    res.status(403).json({ error: 'Public Super Admin registration is disabled. Configure the administrator in server environment variables.' });
  });
  app.get('/api/auth/session', requireAdmin, (_req, res) => res.json({ session: identity }));
  app.post('/api/auth/login', checkMutation, async (req, res) => {
    if (!configured) {
      res.status(503).json({ error: 'Configure APP_URL, SUPER_ADMIN_USERNAME and SUPER_ADMIN_PASSWORD (16–256 characters) on the server.' });
      return;
    }
    const ip = req.ip || 'unknown'; // Do not trust arbitrary X-Forwarded-For.
    if (!takeAttempt('global', 60) || !takeAttempt('ip:' + ip, 10) || busy >= 4) {
      res.set('Retry-After', '900').status(429).json({ error: 'Too many sign-in attempts. Try again later.' });
      return;
    }
    const login = typeof req.body?.username === 'string' ? req.body.username.trim().toLowerCase() : '';
    const pass = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!login || login.length > 64 || !pass || pass.length > 256) {
      res.status(401).json({ error: 'Invalid credentials.' });
      return;
    }
    busy++;
    try {
      const actual = await new Promise<Buffer>((resolve, reject) => scrypt(pass, salt, 64,
        (err, result) => err ? reject(err) : resolve(result)));
      if (!timingSafeEqual(expected, actual) || login !== username) {
        res.status(401).json({ error: 'Invalid credentials.' });
        return;
      }
      revoke(req);
      const now = Date.now();
      for (const [key, value] of sessions) if (value.expiresAt <= now) sessions.delete(key);
      if (sessions.size >= 32) sessions.delete(sessions.keys().next().value!);
      const token = randomBytes(32).toString('hex');
      sessions.set(tokenKey(token), { expiresAt: now + SESSION_TTL_MS });
      res.cookie(cookieName, token, { ...cookieOptions, maxAge: SESSION_TTL_MS });
      res.json({ session: identity });
    } catch {
      res.status(500).json({ error: 'Sign-in failed.' });
    } finally { busy--; }
  });
  app.post('/api/auth/logout', checkMutation, (req, res) => {
    revoke(req);
    res.clearCookie(cookieName, cookieOptions);
    res.json({ ok: true });
  });
  if (!configured) console.warn('HRMS auth not configured: API access is disabled.');
  return { requireAdmin, checkMutation, configured };
}

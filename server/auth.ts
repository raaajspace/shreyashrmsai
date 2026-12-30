import { createHash, randomBytes, scrypt, scryptSync, timingSafeEqual } from 'node:crypto';
import type { Express, Request, Response, NextFunction } from 'express';
import express from 'express';
import type { PermissionKey } from '../src/types/employee.ts';
import { parsePermissions } from '../src/utils/rolePermissions.ts';
import type { AdminStore } from './adminStore.ts';

const SESSION_TTL_MS = 8 * 60 * 60 * 1000;
const ATTEMPT_WINDOW_MS = 60 * 60 * 1000;
const MAX_FAILED_ATTEMPTS = 5;
const PIN_RE = /^[0-9]{4}$/;
const USER_RE = /^[a-z0-9][a-z0-9_.-]{2,63}$/;
const TOKEN_RE = /^[a-f0-9]{64}$/;
const REQUEST_HEADER = 'ShreyasHRMS';
type AdminSession = { username: string; displayName: string; roleName: string; permissions: PermissionKey[] | null; kind: 'admin' };
type StoredSession = { expiresAt: number; identity: AdminSession; revision?: string };
type Counter = { count: number; until: number };

const hashPassword = (pass: string, salt: Buffer) => new Promise<Buffer>((resolve, reject) =>
  scrypt(pass, salt, 64, (err, result) => err ? reject(err) : resolve(result)));

export function installAdminAuth(app: Express, production: boolean, store: AdminStore | null = null, employeeEnabled = false) {
  const username = (process.env.SUPER_ADMIN_USERNAME || process.env.HRMS_ADMIN_USERNAME || '').trim().toLowerCase();
  const password = process.env.SUPER_ADMIN_PASSWORD || process.env.HRMS_ADMIN_PASSWORD || '';
  const displayName = (process.env.SUPER_ADMIN_DISPLAY_NAME || process.env.HRMS_ADMIN_DISPLAY_NAME || username).trim().slice(0, 100);
  const cookieName = production ? '__Host-shreyas_session' : 'shreyas_session_dev';
  let origin = '';
  try {
    const parsed = new URL(process.env.APP_URL || '');
    if (!parsed.username && !parsed.password && (parsed.protocol === 'https:' ||
      (!production && parsed.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(parsed.hostname)))) origin = parsed.origin;
  } catch { /* fail closed */ }
  const configured = Boolean(origin && USER_RE.test(username) && PIN_RE.test(password) && displayName);
  const salt = randomBytes(32);
  const expected = scryptSync(configured ? password : randomBytes(32).toString('hex'), salt, 64);
  const sessions = new Map<string, StoredSession>();
  // Separate owner and secondary-account limits: a valid additional admin
  // login can never reset the Super Admin's four-digit PIN guessing limit.
  const attempts = new Map<'owner' | 'additional', Counter>();
  let busy = false;
  const owner: AdminSession = { username, displayName, roleName: 'Super Admin', permissions: null, kind: 'admin' };
  const tokenKey = (token: string) => createHash('sha256').update(token).digest('hex');

  function getToken(req: Request): string | null {
    const cookies = (req.headers.cookie || '').split(';').map(part => part.trim()).filter(part => part.startsWith(cookieName + '='));
    if (cookies.length !== 1) return null;
    const token = cookies[0].slice(cookieName.length + 1);
    return TOKEN_RE.test(token) ? token : null;
  }
  async function authenticated(req: Request): Promise<StoredSession | null> {
    if (!configured) return null;
    const token = getToken(req);
    if (!token) return null;
    const key = tokenKey(token);
    const entry = sessions.get(key);
    if (!entry || entry.expiresAt <= Date.now()) { sessions.delete(key); return null; }
    if (entry.identity.permissions !== null) {
      // Recheck persisted account state every protected request so revoking
      // an account also invalidates sessions across workers and browsers.
      const current = await store?.find(entry.identity.username);
      if (!current || current.revision !== entry.revision || sessions.get(key) !== entry) {
        sessions.delete(key); return null;
      }
    }
    return entry;
  }

  const cookieOptions = { httpOnly: true, secure: production, sameSite: 'strict' as const, path: '/' };
  function revoke(req: Request) {
    const token = getToken(req);
    if (token) sessions.delete(tokenKey(token));
  }
  function sameOrigin(req: Request): boolean {
    const requestOrigin = req.get('Origin');
    const site = req.get('Sec-Fetch-Site');
    return req.get('X-Requested-With') === REQUEST_HEADER &&
      (!requestOrigin || requestOrigin === origin) && (!site || site === 'same-origin' || site === 'none');
  }
  function checkMutation(req: Request, res: Response, next: NextFunction) {
    if (['GET', 'HEAD', 'OPTIONS'].includes(req.method) || sameOrigin(req)) return next();
    res.status(403).json({ error: 'Cross-origin or missing required request header.' });
  }

  async function requireAdmin(req: Request, res: Response, next: NextFunction) {
    if (!configured) {
      res.status(503).json({ error: 'Server admin authentication is not configured. Contact your administrator.' }); return;
    }
    try {
      const entry = await authenticated(req);
      if (!entry) { res.status(401).json({ error: 'Sign in as an authorized administrator.' }); return; }
      res.locals.adminIdentity = entry.identity;
      next();
    } catch { res.status(503).json({ error: 'Unable to verify the administrator account.' }); }
  }
  function requireOwner(_req: Request, res: Response, next: NextFunction) {
    if (res.locals.adminIdentity?.permissions !== null || res.locals.adminIdentity?.username !== username) {
      res.status(403).json({ error: 'Only the Super Admin can manage administrator accounts.' }); return;
    }
    next();
  }
  function lockoutSeconds(group: 'owner' | 'additional'): number {
    const now = Date.now();
    const counter = attempts.get(group);
    if (counter && counter.until <= now) { attempts.delete(group); return 0; }
    return counter && counter.count >= MAX_FAILED_ATTEMPTS ? Math.max(1, Math.ceil((counter.until - now) / 1000)) : 0;
  }
  function recordFailedAttempt(group: 'owner' | 'additional') {
    const now = Date.now();
    let counter = attempts.get(group);
    if (!counter || counter.until <= now) { counter = { count: 0, until: now + ATTEMPT_WINDOW_MS }; attempts.set(group, counter); }
    counter.count++;
    if (counter.count >= MAX_FAILED_ATTEMPTS) counter.until = now + ATTEMPT_WINDOW_MS;
  }

  app.use('/api', (_req, res, next) => {
    res.set('Cache-Control', 'no-store'); res.set('X-Content-Type-Options', 'nosniff'); next();
  });
  app.get('/api/health', (_req, res) => res.status(configured ? 200 : 503).json({ ok: configured }));
  app.get('/api/auth/status', (_req, res) => res.json({
    authConfigured: configured, productionMode: production, minPasswordLength: 4, passcodeLength: 4,
    registrationEnabled: false, employeeLoginEnabled: configured && employeeEnabled, limitedAdminLoginEnabled: configured && Boolean(store),
    fullAdminLoginEnabled: false,
  }));
  app.post('/api/auth/setup', (_req, res) => res.status(403).json({ error: 'Public Super Admin registration is disabled. Configure the administrator in server environment variables.' }));
  app.get('/api/auth/session', requireAdmin, (_req, res) => res.json({ session: res.locals.adminIdentity }));
  app.post('/api/auth/login', checkMutation, async (req, res) => {
    if (!configured) {
      res.status(503).json({ error: 'Configure APP_URL, SUPER_ADMIN_USERNAME and SUPER_ADMIN_PASSWORD (exactly four digits) on the server.' }); return;
    }
    const login = typeof req.body?.username === 'string' ? req.body.username.trim().toLowerCase() : '';
    const pass = typeof req.body?.password === 'string' ? req.body.password : '';
    const group = login === username || !store ? 'owner' : 'additional';
    const retryAfter = lockoutSeconds(group);
    if (retryAfter) {
      res.set('Retry-After', String(retryAfter)).status(429).json({ error: 'Too many incorrect sign-in attempts. Try again after the temporary lockout (up to one hour).' }); return;
    }
    if (busy) { res.set('Retry-After', '1').status(429).json({ error: 'A sign-in attempt is in progress. Try again shortly.' }); return; }
    if (!USER_RE.test(login) || !PIN_RE.test(pass)) {
      recordFailedAttempt(group); res.status(401).json({ error: 'Invalid credentials.' }); return;
    }
    busy = true;
    try {
      let identity: AdminSession | undefined;
      let revision: string | undefined;
      if (group === 'owner') {
        const actual = await hashPassword(pass, salt);
        if (login === username && timingSafeEqual(expected, actual)) identity = owner;
      } else {
        const account = await store?.find(login);
        const valid = account && account.roleName && account.roleName.toLowerCase() !== 'super admin' && parsePermissions(account.permissions) && TOKEN_RE.test(account.salt) && /^[a-f0-9]{128}$/.test(account.hash);
        const actual = await hashPassword(pass, valid ? Buffer.from(account.salt, 'hex') : salt);
        if (valid && timingSafeEqual(Buffer.from(account.hash, 'hex'), actual)) {
          identity = { username: account.username, displayName: account.displayName, roleName: account.roleName!, permissions: account.permissions!, kind: 'admin' };
          revision = account.revision;
        }
      }
      if (!identity) { recordFailedAttempt(group); res.status(401).json({ error: 'Invalid credentials.' }); return; }
      if (group === 'owner') attempts.delete(group);
      revoke(req);
      const now = Date.now();
      for (const [key, value] of sessions) if (value.expiresAt <= now) sessions.delete(key);
      if (sessions.size >= 32) sessions.delete(sessions.keys().next().value!);
      const token = randomBytes(32).toString('hex');
      sessions.set(tokenKey(token), { expiresAt: now + SESSION_TTL_MS, identity, revision });
      res.cookie(cookieName, token, { ...cookieOptions, maxAge: SESSION_TTL_MS });
      res.json({ session: identity });
    } catch { res.status(503).json({ error: 'Sign-in temporarily unavailable.' }); }
    finally { busy = false; }
  });
  app.post('/api/auth/logout', checkMutation, (req, res) => {
    revoke(req); res.clearCookie(cookieName, cookieOptions); res.json({ ok: true });
  });
  app.use('/api/admins', requireAdmin, requireOwner, checkMutation, express.json({ limit: '8kb' }));
  app.get('/api/admins', async (_req, res) => {
    if (!store) { res.json({ configured: false, owner, admins: [] }); return; }
    try { res.json({ configured: true, owner, admins: (await store.list()).filter(a => a.username !== username) }); }
    catch { res.status(503).json({ error: 'Administrator database unavailable. Test your MySQL connection.' }); }
  });
  async function saveAccount(req: Request, res: Response, editing: boolean) {
    if (!store) { res.status(503).json({ error: 'Connect Hostinger MySQL before adding admins.' }); return; }
    const login = String(editing ? req.params.username : req.body?.username ?? '').trim().toLowerCase();
    const name = typeof req.body?.displayName === 'string' ? req.body.displayName.trim() : '';
    const roleName = typeof req.body?.roleName === 'string' ? req.body.roleName.trim() : '';
    const pass = typeof req.body?.password === 'string' ? req.body.password : '';
    const permissions = parsePermissions(req.body?.permissions);
    if (!USER_RE.test(login) || login === username || !name || name.length > 100 ||
        !roleName || roleName.length > 100 || roleName.toLowerCase() === 'super admin' ||
        (!editing || pass) && !PIN_RE.test(pass) || !permissions) {
      res.status(400).json({ error: 'Enter a unique username, custom role, four-digit PIN and at least one allowed permission.' }); return;
    }
    try {
      const old = editing ? await store.find(login) : null;
      if (editing && !old) { res.status(404).json({error:'Administrator not found.'}); return; }
      if (editing && !parsePermissions(old?.permissions) && !PIN_RE.test(pass)) {
        res.status(400).json({error:'Set a new four-digit PIN to activate this legacy account.'}); return;
      }
      const newSalt = pass ? randomBytes(32) : Buffer.from(old!.salt, 'hex');
      const hash = pass ? (await hashPassword(pass, newSalt)).toString('hex') : old!.hash;
      const account = { username: login, displayName: name, roleName, permissions, createdAt: old?.createdAt ?? new Date().toISOString() };
      const stored = {...account, salt: newSalt.toString('hex'), hash, revision: randomBytes(32).toString('hex')};
      if (!(editing ? await store.update(stored) : await store.add(stored))) {
        res.status(409).json({ error: 'Account was changed or that username already exists.' }); return;
      }
      for (const [key, entry] of sessions) if (entry.identity.username === login) sessions.delete(key);
      res.status(editing ? 200 : 201).json({ admin: account });
    } catch { res.status(503).json({ error: 'Unable to save administrator. Check the MySQL connection.' }); }
  }
  app.post('/api/admins', (req, res) => void saveAccount(req, res, false));
  app.put('/api/admins/:username', (req, res) => void saveAccount(req, res, true));
  app.delete('/api/admins/:username', async (req, res) => {
    if (!store) { res.status(503).json({ error: 'Administrator database unavailable.' }); return; }
    const login = req.params.username.toLowerCase();
    if (!USER_RE.test(login) || login === username) { res.status(400).json({ error: 'The configured Super Admin cannot be removed.' }); return; }
    try {
      if (!await store.remove(login)) { res.status(404).json({ error: 'Administrator not found.' }); return; }
      for (const [key, entry] of sessions) if (entry.identity.username === login) sessions.delete(key);
      res.json({ ok: true });
    } catch { res.status(503).json({ error: 'Unable to revoke administrator. Check the MySQL connection.' }); }
  });
  if (!configured) console.warn('HRMS auth not configured: API access is disabled.');
  return { requireAdmin, checkMutation, configured };
}

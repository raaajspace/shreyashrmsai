import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, rm, readFile, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from 'node:net';
import { randomInt } from 'node:crypto';

const origin = 'https://hrms-test.example';
// Always exercise a PIN with a leading zero. The actual test PIN is random.
const password = String(randomInt(0, 1000)).padStart(4, '0');
const username = 'qa-super-admin';
const workspace = 'isolated-qa';
const table = 'hrms_workspace_state';
const payload = { provider: 'local-server', workspaceKey: workspace, tableName: table };
let base, dataDir, child, cookie;
const json = { 'Content-Type': 'application/json', 'X-Requested-With': 'ShreyasHRMS', Origin: origin };
const req = (path, { method = 'GET', body, headers = {}, auth = false } = {}) =>
  fetch(base + path, { method, headers: { ...(method === 'GET' ? {} : json), ...(auth ? { Cookie: cookie } : {}), ...headers }, body: body === undefined ? undefined : JSON.stringify(body) });

async function boot(extra = {}) {
  const socket = createServer();
  await new Promise((resolve) => socket.listen(0, '127.0.0.1', resolve));
  const { port } = socket.address();
  await new Promise((resolve) => socket.close(resolve));
  const directory = await mkdtemp(join(tmpdir(), 'shreyas-qa-'));
  const proc = spawn(process.execPath, ['server.ts'], {
    env: { ...process.env, NODE_ENV: 'production', PORT: String(port), APP_URL: origin,
      SUPER_ADMIN_USERNAME: '', SUPER_ADMIN_PASSWORD: '', SUPER_ADMIN_DISPLAY_NAME: '', DB_WORKSPACE_KEY: '',
      HRMS_ADMIN_USERNAME: username, HRMS_ADMIN_PASSWORD: password, HRMS_ADMIN_DISPLAY_NAME: 'QA Admin',
      HRMS_WORKSPACE_KEY: workspace, DB_PROVIDER: 'local', SUPABASE_TABLE: table, HRMS_DATA_DIR: directory,
      GEMINI_API_KEY: '', SUPABASE_URL: '', SUPABASE_SECRET_KEY: '', SUPABASE_SERVICE_ROLE_KEY: '',
      DB_CUSTOM_REST_URL: '', DB_CUSTOM_REST_TOKEN: '', DATABASE_URL: '', MYSQL_TABLE: '', ...extra },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let output = '';
  proc.stderr.on('data', d => { output += d; });
  proc.stdout.resume();
  const url = 'http://127.0.0.1:' + port;
  for (let i = 0; i < 100; i++) {
    if (proc.exitCode !== null) throw new Error('Test server exited: ' + output);
    try { await fetch(url + '/api/health'); return { proc, url, directory }; } catch {}
    await new Promise(r => setTimeout(r, 100));
  }
  proc.kill();
  throw new Error('Test server unavailable: ' + output);
}

before(async () => {
  const running = await boot();
  base = running.url; child = running.proc; dataDir = running.directory;
});
after(async () => {
  if (child && child.exitCode === null) { child.kill(); await once(child, 'exit'); }
  if (dataDir) await rm(dataDir, { recursive: true, force: true });
});
test('production SPA is served, API rejects unauthenticated and forged sessions', async () => {
  assert.equal((await req('/')).status, 200);
  assert.equal((await req('/api/health')).status, 200);
  for (const [path, method] of [
    ['/api/auth/session', 'GET'], ['/api/admins', 'GET'], ['/api/admins', 'POST'], ['/api/db/status', 'GET'], ['/api/db/state', 'GET'],
    ['/api/db/test', 'POST'], ['/api/db/state', 'PUT'], ['/api/db/state', 'DELETE'],
    ['/api/scan-resume', 'POST'], ['/api/scan-insurance', 'POST'], ['/api/ai-generate', 'POST'],
    ['/api/ai-generate-image', 'POST'],
  ]) {
    const response = await req(path, { method, headers: { Cookie: '__Host-shreyas_session=' + '0'.repeat(64) } });
    assert.equal(response.status, 401, method + ' ' + path);
    assert.match(response.headers.get('content-type'), /application\/json/);
    assert.equal(response.headers.get('cache-control'), 'no-store');
  }
});
test('login rejects wrong password and cross-origin request; successful login issues secure cookie', async () => {
  assert.equal((await req('/api/auth/login', { method: 'POST', body: { username, password: 'wrong' } })).status, 401);
  assert.equal((await req('/api/auth/login', { method: 'POST', body: { username, password }, headers: { Origin: 'https://evil.example' } })).status, 403);
  const response = await req('/api/auth/login', { method: 'POST', body: { username, password } });
  assert.equal(response.status, 200);
  const setCookie = response.headers.get('set-cookie');
  for (const attr of ['__Host-shreyas_session=', 'HttpOnly', 'Secure', 'SameSite=Strict', 'Path=/']) assert.ok(setCookie.includes(attr), attr);
  cookie = setCookie.split(';')[0];
  const { session } = await response.json();
  assert.equal(session.username, username);
  assert.equal(session.roleName, 'Super Admin');
  assert.equal((await req('/api/auth/session', { auth: true })).status, 200);
});
test('authenticated API confines provider, workspace, table; rejects missing CSRF header', async () => {
  const status = await req('/api/db/status', { auth: true });
  assert.equal(status.status, 200);
  assert.equal((await status.json()).workspaceKey, workspace);
  for (const patch of [{ workspaceKey: 'other' }, { tableName: 'other' }, { provider: 'supabase' }]) {
    assert.equal((await req('/api/db/test', { method: 'POST', body: { ...payload, ...patch }, auth: true })).status, 403);
  }
  assert.equal((await req('/api/db/state?workspaceKey=other', { auth: true })).status, 403);
  assert.equal((await req('/api/db/state', { method: 'DELETE', auth: true, headers: { 'X-Requested-With': '' } })).status, 403);
  assert.equal((await req('/api/db/state', { method: 'PUT', auth: true, headers: { Origin: 'https://evil.example' }, body: payload })).status, 403);
  assert.equal((await req('/api/not-found', { auth: true })).status, 404);
});
test('valid snapshot round trip; rejects mismatched payload; strips old portal passwords', async () => {
  assert.equal((await req('/api/db/test', { method: 'POST', body: payload, auth: true })).status, 200);
  const snapshot = { schemaVersion: 1, workspaceKey: workspace, exportedAt: new Date().toISOString(),
    data: { employees: [{ id: 'fictional', portalPassword: 'legacy-test-only' }] } };
  const invalid = { ...snapshot, workspaceKey: 'wrong-workspace' };
  assert.equal((await req('/api/db/state', { method: 'PUT', body: { ...payload, snapshot: invalid }, auth: true })).status, 400);
  assert.equal((await req('/api/db/state', { method: 'PUT', body: { ...payload, snapshot }, auth: true })).status, 200);
  const result = await req('/api/db/state?' + new URLSearchParams(payload), { auth: true });
  assert.equal(result.status, 200);
  const saved = await result.json();
  assert.equal(saved.found, true);
  assert.deepEqual(saved.snapshot.data.employees, [{ id: 'fictional' }]);
  const path = join(dataDir, workspace + '.json');
  assert.ok(!(await readFile(path, 'utf8')).includes('legacy-test-only'));
  assert.equal((await stat(path)).mode & 0o777, 0o600);
  assert.equal((await req('/api/db/state?' + new URLSearchParams(payload), { method: 'DELETE', auth: true })).status, 200);
  assert.equal((await (await req('/api/db/state', { auth: true })).json()).found, false);
});
test('logout revokes server-side session', async () => {
  assert.equal((await req('/api/auth/logout', { method: 'POST', auth: true })).status, 200);
  assert.equal((await req('/api/auth/session', { auth: true })).status, 401);
  assert.equal((await req('/api/db/state', { auth: true })).status, 401);
});
test('missing config fails closed', async () => {
  const other = await boot({ HRMS_ADMIN_PASSWORD: '' });
  try {
    assert.equal((await fetch(other.url + '/api/health')).status, 503);
    assert.equal((await fetch(other.url + '/api/db/state')).status, 503);
  } finally {
    other.proc.kill();
    await once(other.proc, 'exit');
    await rm(other.directory, { recursive: true, force: true });
  }
});

test('fresh deployment with no database starts and signs in using new env names', async () => {
  const other = await boot({ DB_PROVIDER: '', DB_WORKSPACE_KEY: workspace,
    SUPER_ADMIN_USERNAME: username, SUPER_ADMIN_PASSWORD: password,
    HRMS_ADMIN_USERNAME: '', HRMS_ADMIN_PASSWORD: '' });
  try {
    assert.equal((await fetch(other.url + '/')).status, 200);
    assert.equal((await fetch(other.url + '/api/health')).status, 200);
    const authStatus = await (await fetch(other.url + '/api/auth/status')).json();
    assert.equal(authStatus.authConfigured, true);
    assert.equal(authStatus.passcodeLength, 4);
    assert.equal(authStatus.registrationEnabled, false);
    assert.equal(authStatus.employeeLoginEnabled, false);
    assert.equal(authStatus.limitedAdminLoginEnabled, false);
    const setup = await fetch(other.url + '/api/auth/setup', { method: 'POST', headers: json, body: '{}' });
    assert.equal(setup.status, 403);
    const login = await fetch(other.url + '/api/auth/login', { method: 'POST', headers: json, body: JSON.stringify({username, password}) });
    assert.equal(login.status, 200);
    const headers = { ...json, Cookie: login.headers.get('set-cookie').split(';')[0] };
    const db = await (await fetch(other.url + '/api/db/status', { headers })).json();
    assert.equal(db.activeProvider, 'browser-only');
    assert.equal(db.scopeError, false);
    assert.equal((await (await fetch(other.url + '/api/admins', { headers })).json()).configured, false);
    assert.equal((await fetch(other.url + '/api/admins', { method: 'POST', headers, body: '{}' })).status, 503);
    assert.equal((await fetch(other.url + '/api/db/state', { headers })).status, 503);
  } finally {
    other.proc.kill(); await once(other.proc, 'exit'); await rm(other.directory, { recursive: true, force: true });
  }
});
test('invalid database scope does not crash or write to fallback storage', async () => {
  const other = await boot({ DB_PROVIDER: 'invalid', DB_WORKSPACE_KEY: '../bad', SUPABASE_TABLE: 'invalid table' });
  try {
    assert.equal((await fetch(other.url + '/')).status, 200);
    assert.equal((await fetch(other.url + '/api/health')).status, 200);
    const login = await fetch(other.url + '/api/auth/login', { method: 'POST', headers: json, body: JSON.stringify({username, password}) });
    assert.equal(login.status, 200);
    const headers = { ...json, Cookie: login.headers.get('set-cookie').split(';')[0] };
    const db = await (await fetch(other.url + '/api/db/status', { headers })).json();
    assert.equal(db.activeProvider, 'browser-only');
    assert.equal(db.scopeError, true);
    assert.equal(db.localServerReady, false);
    const write = await fetch(other.url + '/api/db/state', { method: 'PUT', headers, body: JSON.stringify(payload) });
    assert.equal(write.status, 503);
  } finally {
    other.proc.kill(); await once(other.proc, 'exit'); await rm(other.directory, { recursive: true, force: true });
  }
});
test('non-numeric administrator passcode fails closed even with legacy credentials', async () => {
  const other = await boot({ SUPER_ADMIN_USERNAME: username, SUPER_ADMIN_PASSWORD: 'short' });
  try {
    assert.equal((await fetch(other.url + '/')).status, 200);
    assert.equal((await fetch(other.url + '/api/health')).status, 503);
    assert.equal((await fetch(other.url + '/api/auth/setup', { method: 'POST', headers: json, body: '{}' })).status, 403);
    assert.equal((await fetch(other.url + '/api/auth/login', { method: 'POST', headers: json, body: JSON.stringify({username, password}) })).status, 503);
  } finally {
    other.proc.kill(); await once(other.proc, 'exit'); await rm(other.directory, { recursive: true, force: true });
  }
});

test('production rejects incorrect PIN format and locks the account after five failures', async () => {
  const other = await boot({ SUPER_ADMIN_USERNAME: username, SUPER_ADMIN_PASSWORD: password });
  const login = (value, index = 1) => fetch(other.url + '/api/auth/login', {
    method: 'POST', headers: { ...json, 'X-Forwarded-For': '203.0.113.' + index },
    body: JSON.stringify({ username, password: value }),
  });
  try {
    const wrongPin = String((Number(password) + 1) % 10000).padStart(4, '0');
    for (const [index, value] of [wrongPin, '123', '12345', 'ABCD', wrongPin].entries()) {
      assert.equal((await login(value, index + 1)).status, 401);
    }
    const blocked = await login(password, 99);
    assert.equal(blocked.status, 429);
    assert.ok(Number(blocked.headers.get('Retry-After')) >= 3500);
    assert.equal((await login(wrongPin, 100)).status, 429);
  } finally {
    other.proc.kill(); await once(other.proc, 'exit'); await rm(other.directory, { recursive: true, force: true });
  }
});
test('long, short, and whitespace-padded configured passcodes fail closed', async () => {
  for (const value of ['123', '12345', ' 1234', '1234 ']) {
    const other = await boot({ SUPER_ADMIN_USERNAME: username, SUPER_ADMIN_PASSWORD: value });
    try {
      assert.equal((await fetch(other.url + '/')).status, 200);
      assert.equal((await fetch(other.url + '/api/health')).status, 503);
      assert.equal((await fetch(other.url + '/api/auth/status')).status, 200);
    } finally {
      other.proc.kill(); await once(other.proc, 'exit'); await rm(other.directory, { recursive: true, force: true });
    }
  }
});

test('MySQL provider without URL starts safely, requires auth and refuses fallback writes', async () => {
  const other = await boot({ DB_PROVIDER: 'mysql', MYSQL_TABLE: 'hrms_mysql_qa' });
  try {
    assert.equal((await fetch(other.url + '/')).status, 200);
    assert.equal((await fetch(other.url + '/api/db/state')).status, 401);
    const login = await fetch(other.url + '/api/auth/login', { method: 'POST', headers: json, body: JSON.stringify({username, password}) });
    assert.equal(login.status, 200);
    const headers = { ...json, Cookie: login.headers.get('set-cookie').split(';')[0] };
    const status = await (await fetch(other.url + '/api/db/status', { headers })).json();
    assert.equal(status.activeProvider, 'mysql');
    assert.equal(status.tableName, 'hrms_mysql_qa');
    assert.equal(status.mysqlConfigured, false);
    const body = { provider: 'mysql', workspaceKey: workspace, tableName: 'hrms_mysql_qa' };
    const connect = await fetch(other.url + '/api/db/test', { method: 'POST', headers, body: JSON.stringify(body) });
    assert.equal(connect.status, 503);
    assert.match((await connect.json()).message, /DATABASE_URL/);
    const wrong = await fetch(other.url + '/api/db/test', { method: 'POST', headers, body: JSON.stringify({...body, workspaceKey: 'other'}) });
    assert.equal(wrong.status, 403);
    const write = await fetch(other.url + '/api/db/state', { method: 'PUT', headers, body: JSON.stringify({
      ...body, snapshot: { schemaVersion: 1, workspaceKey: workspace, data: {} }
    }) });
    assert.equal(write.status, 503);
    assert.equal((await fetch(other.url + '/api/db/state', { headers })).status, 503);
  } finally {
    other.proc.kill(); await once(other.proc, 'exit'); await rm(other.directory, { recursive: true, force: true });
  }
});

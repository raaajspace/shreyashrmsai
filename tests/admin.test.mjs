import { test } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { once } from 'node:events';
import { randomBytes, randomInt } from 'node:crypto';
import { installAdminAuth } from '../server/auth.ts';
import { createMysqlAdminStore } from '../server/adminStore.ts';
import { createPool } from 'mysql2/promise';

test('additional administrator accounts are server verified, owner-managed and revocable', async () => {
  const rows = new Map();
  const store = {
    async list() { return [...rows.values()].map(({ username, displayName, createdAt }) => ({ username, displayName, createdAt })); },
    async find(username) { return rows.get(username) ?? null; },
    async add(a) { if (rows.has(a.username)) return false; rows.set(a.username, a); return true; },
    async remove(username) { return rows.delete(username); },
  };
  const owner = 'qa-owner';
  const pin = String(randomInt(0, 1000)).padStart(4, '0');
  const password = randomBytes(24).toString('hex');
  const username = 'qa-additional';
  const origin = 'https://admin-test.example';
  Object.assign(process.env, { APP_URL: origin, SUPER_ADMIN_USERNAME: owner, SUPER_ADMIN_PASSWORD: pin, SUPER_ADMIN_DISPLAY_NAME: 'QA Owner' });
  const app = express();
  app.use('/api/auth/login', express.json({ limit: '8kb' }));
  const auth = installAdminAuth(app, true, store);
  app.get('/api/db/state', auth.requireAdmin, (_, res) => res.json({ dummy: true }));
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const base = 'http://127.0.0.1:' + server.address().port;
  const headers = { 'Content-Type': 'application/json', 'X-Requested-With': 'ShreyasHRMS', Origin: origin };
  const request = (path, method = 'GET', body, cookie, override = {}) => fetch(base + path, {
    method, headers: { ...headers, ...(cookie ? { Cookie: cookie } : {}), ...override },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const login = (u, p) => request('/api/auth/login', 'POST', { username: u, password: p });
  const getCookie = r => r.headers.get('set-cookie').split(';')[0];
  const body = { username, displayName: 'QA Full Admin', password, fullAccessConfirmed: true };
  try {
    assert.equal((await request('/api/admins')).status, 401);
    assert.equal((await request('/api/admins', 'POST', body)).status, 401);
    assert.equal((await request('/api/auth/setup','POST',body)).status, 403);
    const ownerResponse = await login(owner, pin);
    assert.equal(ownerResponse.status, 200);
    const ownerCookie = getCookie(ownerResponse);
    for (const invalid of [{...body, fullAccessConfirmed: false}, {...body, username: owner}, {...body, password: '1234'}]) {
      assert.equal((await request('/api/admins','POST',invalid,ownerCookie)).status, 400);
    }
    assert.equal((await request('/api/admins','POST',body,ownerCookie,{ Origin: 'https://foreign.example' })).status, 403);
    const created = await request('/api/admins','POST',body,ownerCookie);
    assert.equal(created.status, 201);
    assert.deepEqual(Object.keys((await created.json()).admin).sort(), ['createdAt','displayName','username']);
    assert.equal((await request('/api/admins','POST',body,ownerCookie)).status, 409);
    const saved = rows.get(username);
    assert.match(saved.salt, /^[a-f0-9]{64}$/);
    assert.match(saved.hash, /^[a-f0-9]{128}$/);
    assert.notEqual(saved.hash, password);
    const list = await (await request('/api/admins','GET',undefined,ownerCookie)).json();
    assert.equal(list.admins.length, 1);
    assert.deepEqual(Object.keys(list.admins[0]).sort(), ['createdAt','displayName','username']);
    const otherResponse = await login(username, password);
    assert.equal(otherResponse.status, 200);
    const otherCookie = getCookie(otherResponse);
    const session = (await otherResponse.json()).session;
    assert.equal(session.roleName, 'Full Access Admin');
    assert.equal(session.permissions, null);
    assert.equal((await request('/api/auth/session','GET',undefined,otherCookie)).status, 200);
    assert.equal((await request('/api/db/state','GET',undefined,otherCookie)).status, 200);
    for (const [method,path,data] of [['GET','/api/admins'],['POST','/api/admins',body],['DELETE','/api/admins/'+username]]) {
      assert.equal((await request(path,method,data,otherCookie)).status,403);
    }
    assert.equal((await request('/api/admins/'+owner,'DELETE',undefined,ownerCookie)).status,400);
    assert.equal((await request('/api/admins/'+username,'DELETE',undefined,ownerCookie)).status,200);
    assert.equal((await request('/api/db/state','GET',undefined,otherCookie)).status,401);
    assert.equal((await login(username,password)).status,401);
    // Recreate account; old sessions remain invalid.
    assert.equal((await request('/api/admins','POST',body,ownerCookie)).status,201);
    assert.equal((await request('/api/auth/session','GET',undefined,otherCookie)).status,401);
    // Successfully authenticating another user cannot reset the owner's PIN limiter.
    const wrong = String((Number(pin)+1)%10000).padStart(4,'0');
    for (let i = 0; i < 5; i++) {
      assert.equal((await login(owner,wrong)).status,401);
      assert.equal((await login(username,password)).status,200);
    }
    assert.equal((await login(owner,pin)).status,429);
  } finally { server.close(); await once(server,'close'); }
});

test('MySQL admin store binds workspace and username, handles duplicates, never lists hashes', async () => {
  const calls = [];
  let stored;
  const store = createMysqlAdminStore('mysql://qa:dummy@127.0.0.1/db', 'qa-workspace', () => ({
    query: async options => { calls.push(options); return [[],[]]; },
    execute: async ({sql}, values) => {
      calls.push({sql, values});
      if (sql.startsWith('INSERT')) {
        if (stored) throw Object.assign(new Error('duplicate'), {code: 'ER_DUP_ENTRY'});
        stored = { username:values[1], display_name:values[2], salt:values[3], password_hash:values[4], revision:values[5], created_at:values[6] };
        return [{affectedRows:1},[]];
      }
      if (sql.startsWith('DELETE')) { const n = stored ? 1 : 0; stored = undefined; return [{affectedRows:n},[]]; }
      return [stored ? [stored] : [], []];
    },
  }));
  const account = { username:'qa-user', displayName:"QA 'Name'", salt:'a'.repeat(64), hash:'b'.repeat(128), revision:'c'.repeat(64), createdAt:new Date().toISOString() };
  assert.equal(await store.add(account),true);
  assert.equal(await store.add(account),false);
  assert.deepEqual(await store.find(account.username), account);
  assert.deepEqual(await store.list(), [{username: account.username, displayName: account.displayName, createdAt: account.createdAt}]);
  assert.equal(await store.remove(account.username),true);
  assert.equal(await store.find(account.username),null);
  assert.ok(calls.filter(c => c.values).every(c=>c.values[0]==='qa-workspace'));
  assert.ok(!calls.some(c=>c.sql.includes(account.displayName)));
});

test('actual MySQL administrator store (disposable test database only)', {skip: !process.env.HRMS_MYSQL_TEST_URL}, async () => {
  const workspace = 'qa-' + randomBytes(10).toString('hex');
  let pool;
  const store = createMysqlAdminStore(process.env.HRMS_MYSQL_TEST_URL, workspace, config => {pool = createPool(config); return pool;});
  assert.ok(store);
  const a = { username:'qa-admin', displayName:'QA Admin', salt:randomBytes(32).toString('hex'), hash:randomBytes(64).toString('hex'), revision:randomBytes(32).toString('hex'), createdAt:new Date().toISOString() };
  try {
    assert.equal(await store.add(a),true);
    assert.equal(await store.add(a),false);
    assert.deepEqual(await store.find(a.username),a);
    assert.deepEqual(await store.list(),[{username:a.username,displayName:a.displayName,createdAt:a.createdAt}]);
    assert.equal(await store.remove(a.username),true);
    assert.equal(await store.find(a.username),null);
  } finally { await store.remove(a.username).catch(()=>{}); await pool.end(); }
});

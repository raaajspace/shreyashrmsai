import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { createPool } from 'mysql2/promise';
import { parseHostingerMysqlUrl, createMysqlStore } from '../server/mysqlStore.ts';

const url = 'mysql://qa_user:dummy%40only@127.0.0.1:3306/qa_database';
const table = 'hrms_workspace_state';
const workspace = 'qa-workspace';
const time = '2026-12-30T05:00:00.123Z';
const snapshot = { schemaVersion: 1, workspaceKey: workspace, exportedAt: time,
  data: { employees: [{ name: "QA 'fictional' ; -- 📎", id: 'test' }] } };

test('Hostinger URL accepts encoded credentials and local hosts only', () => {
  const conf = parseHostingerMysqlUrl(url);
  assert.equal(conf.host, '127.0.0.1');
  assert.equal(conf.password, 'dummy@only');
  assert.equal(conf.database, 'qa_database');
  assert.equal(conf.multipleStatements, false);
  assert.equal(parseHostingerMysqlUrl('mysql://u:p@localhost/db').host, '127.0.0.1');
  for (const invalid of [undefined, '', 'https://example.com', 'mysql://u:p@example.com/db',
    'mysql://u:p@127.0.0.1/db?multipleStatements=true', 'mysql://u:p@127.0.0.1/', 'mysql://u:p@127.0.0.1/db%2Fother',
    'mysql://u@127.0.0.1/db', 'mysql://u:%ZZ@127.0.0.1/db']) {
    assert.equal(parseHostingerMysqlUrl(invalid), null);
  }
});

test('MySQL store creates a fixed table, binds values, round-trips and deletes a snapshot (mock SQL driver)', async () => {
  const calls = [];
  let row;
  const store = createMysqlStore(url, table, workspace, () => ({
    query: async (options) => { calls.push({ ...options }); return [[], []]; },
    execute: async (options, values) => {
      calls.push({ ...options, values });
      if (options.sql.startsWith('INSERT')) {
        row = { payload: values[1], updated_at: values[2] };
        return [{ affectedRows: 1 }, []];
      }
      if (options.sql.startsWith('DELETE')) {
        row = undefined; return [{ affectedRows: 1 }, []];
      }
      return [row ? [row] : [], []];
    },
  }));
  assert.ok(store);
  assert.equal(await store.test(), null);
  assert.equal(await store.read(), null);
  await store.write(JSON.stringify(snapshot), time);
  assert.equal(await store.test(), time);
  assert.deepEqual(await store.read(), { snapshot, updatedAt: time });
  await store.remove();
  assert.equal(await store.read(), null);
  assert.equal(calls.filter(c => c.sql.startsWith('CREATE TABLE')).length, 1);
  assert.match(calls[0].sql, /ascii_bin.*PRIMARY KEY/);
  const insert = calls.find(c => c.sql.startsWith('INSERT'));
  assert.match(insert.sql, /VALUES \(\?, \?, \?\)/);
  assert.ok(!insert.sql.includes(snapshot.data.employees[0].name));
  for (const call of calls.filter(c => c.values)) assert.equal(call.values[0], workspace);
  assert.equal(createMysqlStore(url, 'bad` table', workspace, () => { throw new Error('should not connect'); }), null);
  assert.equal(createMysqlStore(url, table, '../bad', () => { throw new Error('should not connect'); }), null);
});

test('failed table initialization is retried and mismatched stored snapshot is rejected', async () => {
  let creates = 0;
  const store = createMysqlStore(url, table, workspace, () => ({
    query: async () => { if (++creates === 1) throw new Error('temporary failure'); return [[], []]; },
    execute: async () => [[{ payload: { ...snapshot, workspaceKey: 'another' }, updated_at: time }], []],
  }));
  await assert.rejects(store.test(), /temporary failure/);
  await assert.rejects(store.read(), /Invalid stored workspace snapshot/);
  assert.equal(creates, 2);
});

// Optional actual MySQL/MariaDB integration: run on a disposable local
// database only. Uses a randomly named table and drops ONLY that test table.
test('actual MySQL engine round trip (requires HRMS_MYSQL_TEST_URL)', {
  skip: !process.env.HRMS_MYSQL_TEST_URL,
}, async () => {
  const testUrl = process.env.HRMS_MYSQL_TEST_URL;
  const testTable = 'hrms_qa_' + randomBytes(8).toString('hex');
  let pool;
  const store = createMysqlStore(testUrl, testTable, workspace, options => {
    pool = createPool(options);
    return pool;
  });
  assert.ok(store);
  try {
    assert.equal(await store.test(), null);
    await store.write(JSON.stringify(snapshot), time);
    assert.deepEqual(await store.read(), { snapshot, updatedAt: time });
    assert.equal(await store.test(), time);
    const edited = { ...snapshot, data: { ...snapshot.data, notes: ['updated'] } };
    const savedAt = await store.writeIfCurrent(JSON.stringify(edited), time);
    assert.ok(savedAt);
    assert.equal(await store.writeIfCurrent(JSON.stringify(snapshot), time), null);
    assert.equal(await store.writeIfCurrent(JSON.stringify(snapshot), null), null);
    assert.deepEqual((await store.read()).snapshot, edited);
    await store.remove();
    assert.equal(await store.read(), null);
  } finally {
    if (pool) {
      await pool.query('DROP TABLE IF EXISTS `' + testTable + '`').catch(() => {});
      await pool.end();
    }
  }
});

test('conditional snapshot writes reject stale versions and initial overwrite', async () => {
  let current;
  const store = createMysqlStore(url, table, workspace, () => ({
    query: async () => [[],[]],
    execute: async ({sql}, values) => {
      if (sql.startsWith('INSERT')) {
        if (current) throw Object.assign(new Error('duplicate'), {code:'ER_DUP_ENTRY'});
        current = values[2].toISOString(); return [{affectedRows:1},[]];
      }
      if (sql.startsWith('UPDATE')) {
        assert.equal(values[2],workspace);
        if (current !== values[3].toISOString()) return [{affectedRows:0},[]];
        current = values[1].toISOString(); return [{affectedRows:1},[]];
      }
    },
  }));
  const first = await store.writeIfCurrent(JSON.stringify(snapshot),null);
  assert.ok(first);
  assert.equal(await store.writeIfCurrent(JSON.stringify(snapshot),null),null);
  const next = await store.writeIfCurrent(JSON.stringify(snapshot),first);
  assert.ok(next > first);
  assert.equal(await store.writeIfCurrent(JSON.stringify(snapshot),first),null);
});

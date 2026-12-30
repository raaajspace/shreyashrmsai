import { createPool, type Pool, type PoolOptions, type RowDataPacket, type ResultSetHeader } from 'mysql2/promise';

const IDENTIFIER = /^[a-zA-Z_][a-zA-Z0-9_]{0,62}$/;
const WORKSPACE = /^[a-zA-Z0-9_-]{1,64}$/;
const QUERY_TIMEOUT = 10_000;

// Hostinger provisions MySQL on 127.0.0.1. Do not accept arbitrary remote
// hosts, URL query options (e.g. insecure TLS/driver overrides), or client input.
export function parseHostingerMysqlUrl(raw: string | undefined): PoolOptions | null {
  if (!raw?.trim()) return null;
  try {
    const url = new URL(raw.trim());
    if (url.protocol !== 'mysql:' || !['127.0.0.1', 'localhost'].includes(url.hostname) ||
        url.search || url.hash) return null;
    const database = decodeURIComponent(url.pathname.slice(1));
    const user = decodeURIComponent(url.username);
    const password = decodeURIComponent(url.password);
    const port = url.port ? Number(url.port) : 3306;
    if (!/^[a-zA-Z0-9_$-]{1,64}$/.test(database) || !user || !password ||
        !Number.isInteger(port) || port < 1 || port > 65535) return null;
    return {
      host: '127.0.0.1', port, database, user, password,
      connectionLimit: 3, waitForConnections: true, queueLimit: 8,
      connectTimeout: 5000, charset: 'utf8mb4', timezone: 'Z',
      dateStrings: true, multipleStatements: false,
    };
  } catch { return null; }
}

type MysqlPool = Pick<Pool, 'query' | 'execute'>;
type SnapshotRow = RowDataPacket & { payload: unknown; updated_at: string | Date };
type TimestampRow = RowDataPacket & { updated_at: string | Date };

function toIso(value: string | Date): string {
  const date = value instanceof Date ? value : new Date(value.replace(' ', 'T') + 'Z');
  return date.toISOString();
}

// The pool is only created when MySQL is selected, and connects lazily.
// Only the configured workspace and table can ever be read or changed.
export function createMysqlStore(
  rawUrl: string | undefined,
  table: string,
  workspace: string,
  poolFactory: (options: PoolOptions) => MysqlPool = createPool,
) {
  const config = parseHostingerMysqlUrl(rawUrl);
  if (!config || !IDENTIFIER.test(table) || !WORKSPACE.test(workspace)) return null;
  const db = poolFactory(config);
  const identifier = '\x60' + table + '\x60';
  let ready: Promise<void> | undefined;

  function ensureTable(): Promise<void> {
    if (!ready) {
      ready = db.query({
        sql: 'CREATE TABLE IF NOT EXISTS ' + identifier + ' (' +
          'workspace_key VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL PRIMARY KEY, ' +
          'payload JSON NOT NULL, updated_at DATETIME(3) NOT NULL) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4',
        timeout: QUERY_TIMEOUT,
      }).then(() => undefined).catch((err: unknown) => { ready = undefined; throw err; });
    }
    return ready;
  }

  async function test(): Promise<string | null> {
    await ensureTable();
    const [rows] = await db.execute<TimestampRow[]>({
      sql: 'SELECT updated_at FROM ' + identifier + ' WHERE workspace_key = ? LIMIT 1',
      timeout: QUERY_TIMEOUT,
    }, [workspace]);
    return rows[0] ? toIso(rows[0].updated_at) : null;
  }

  async function read(): Promise<{ snapshot: Record<string, unknown>; updatedAt: string } | null> {
    await ensureTable();
    const [rows] = await db.execute<SnapshotRow[]>({
      sql: 'SELECT payload, updated_at FROM ' + identifier + ' WHERE workspace_key = ? LIMIT 1',
      timeout: QUERY_TIMEOUT,
    }, [workspace]);
    if (!rows[0]) return null;
    const raw = rows[0].payload;
    const snapshot = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (!snapshot || typeof snapshot !== 'object' || Array.isArray(snapshot) ||
        snapshot.schemaVersion !== 1 || snapshot.workspaceKey !== workspace ||
        !snapshot.data || typeof snapshot.data !== 'object' || Array.isArray(snapshot.data)) {
      throw new Error('Invalid stored workspace snapshot.');
    }
    return { snapshot, updatedAt: toIso(rows[0].updated_at) };
  }

  async function write(serializedSnapshot: string, updatedAt: string): Promise<void> {
    await ensureTable();
    // Prepared statements keep employee/document data separate from SQL.
    await db.execute({
      sql: 'INSERT INTO ' + identifier + ' (workspace_key, payload, updated_at) VALUES (?, ?, ?) ' +
        'ON DUPLICATE KEY UPDATE payload = VALUES(payload), updated_at = VALUES(updated_at)',
      timeout: 20_000,
    }, [workspace, serializedSnapshot, new Date(updatedAt)]);
  }

  // Atomic compare-and-swap: a stale browser cannot overwrite a newer
  // snapshot, even when different admins are signed in simultaneously.
  async function writeIfCurrent(serialized: string, expected: string | null): Promise<string | null> {
    await ensureTable();
    const now = new Date(Math.max(Date.now(), expected ? Date.parse(expected) + 1 : 0)).toISOString();
    if (expected === null) {
      try {
        await db.execute({ sql: 'INSERT INTO ' + identifier + ' (workspace_key, payload, updated_at) VALUES (?, ?, ?)', timeout: 20000 },
          [workspace, serialized, new Date(now)]);
        return now;
      } catch (err) {
        if ((err as { code?: string }).code === 'ER_DUP_ENTRY') return null;
        throw err;
      }
    }
    const [result] = await db.execute<ResultSetHeader>({
      sql: 'UPDATE ' + identifier + ' SET payload = ?, updated_at = ? WHERE workspace_key = ? AND updated_at = ?', timeout: 20000,
    }, [serialized, new Date(now), workspace, new Date(expected)]);
    return result.affectedRows === 1 ? now : null;
  }

  async function remove(): Promise<void> {
    await ensureTable();
    await db.execute({
      sql: 'DELETE FROM ' + identifier + ' WHERE workspace_key = ?',
      timeout: QUERY_TIMEOUT,
    }, [workspace]);
  }

  return { test, read, write, writeIfCurrent, remove };
}

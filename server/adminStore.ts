import { createPool, type Pool, type PoolOptions, type RowDataPacket } from 'mysql2/promise';
import { parseHostingerMysqlUrl } from './mysqlStore.ts';

export const ADMIN_TABLE = 'hrms_admin_accounts';
export type AdminAccount = { username: string; displayName: string; salt: string; hash: string; revision: string; createdAt: string };
export type PublicAdmin = Pick<AdminAccount, 'username' | 'displayName' | 'createdAt'>;
export interface AdminStore {
  list(): Promise<PublicAdmin[]>;
  find(username: string): Promise<AdminAccount | null>;
  add(account: AdminAccount): Promise<boolean>;
  remove(username: string): Promise<boolean>;
}
type AccountRow = RowDataPacket & { username: string; display_name: string; salt: string; password_hash: string; revision: string; created_at: string };
type MysqlPool = Pick<Pool, 'query' | 'execute'>;

// Authentication accounts are not part of workspace exports/imports. Their
// table is fixed and queries are always confined to the server workspace.
export function createMysqlAdminStore(rawUrl: string | undefined, workspace: string,
  poolFactory: (options: PoolOptions) => MysqlPool = createPool): AdminStore | null {
  const config = parseHostingerMysqlUrl(rawUrl);
  if (!config || !/^[a-zA-Z0-9_-]{1,64}$/.test(workspace)) return null;
  const db = poolFactory(config);
  let ready: Promise<void> | undefined;
  function ensure() {
    if (!ready) ready = db.query({
      sql: 'CREATE TABLE IF NOT EXISTS hrms_admin_accounts (' +
        'workspace_key VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL, ' +
        'username VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL, ' +
        'display_name VARCHAR(100) NOT NULL, salt CHAR(64) CHARACTER SET ascii NOT NULL, ' +
        'password_hash CHAR(128) CHARACTER SET ascii NOT NULL, revision CHAR(64) CHARACTER SET ascii NOT NULL, ' +
        'created_at VARCHAR(24) CHARACTER SET ascii NOT NULL, PRIMARY KEY (workspace_key, username)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4',
      timeout: 10000,
    }).then(() => undefined).catch((err: unknown) => { ready = undefined; throw err; });
    return ready;
  }
  return {
    async list() {
      await ensure();
      const [rows] = await db.execute<AccountRow[]>({
        sql: 'SELECT username, display_name, created_at FROM hrms_admin_accounts WHERE workspace_key = ? ORDER BY username', timeout: 10000,
      }, [workspace]);
      return rows.map(r => ({username: r.username, displayName: r.display_name, createdAt: r.created_at}));
    },
    async find(username) {
      await ensure();
      const [rows] = await db.execute<AccountRow[]>({
        sql: 'SELECT username, display_name, salt, password_hash, revision, created_at FROM hrms_admin_accounts WHERE workspace_key = ? AND username = ? LIMIT 1', timeout: 10000,
      }, [workspace, username]);
      const r = rows[0];
      return r ? { username: r.username, displayName: r.display_name, salt: r.salt, hash: r.password_hash, revision: r.revision, createdAt: r.created_at } : null;
    },
    async add(a) {
      await ensure();
      try {
        await db.execute({
          sql: 'INSERT INTO hrms_admin_accounts (workspace_key, username, display_name, salt, password_hash, revision, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)', timeout: 10000,
        }, [workspace, a.username, a.displayName, a.salt, a.hash, a.revision, a.createdAt]);
        return true;
      } catch (err) {
        if ((err as { code?: string }).code === 'ER_DUP_ENTRY') return false;
        throw err;
      }
    },
    async remove(username) {
      await ensure();
      const [result] = await db.execute<import('mysql2/promise').ResultSetHeader>({
        sql: 'DELETE FROM hrms_admin_accounts WHERE workspace_key = ? AND username = ?', timeout: 10000,
      }, [workspace, username]);
      return result.affectedRows > 0;
    },
  };
}

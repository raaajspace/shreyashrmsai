import { createPool, type Pool, type PoolOptions, type RowDataPacket } from 'mysql2/promise';
import type { PermissionKey } from '../src/types/employee.ts';
import { parsePermissions } from '../src/utils/rolePermissions.ts';
import { parseHostingerMysqlUrl } from './mysqlStore.ts';

export const ADMIN_TABLE = 'hrms_admin_accounts';
export type AdminAccount = { username: string; displayName: string; salt: string; hash: string; revision: string; createdAt: string; roleName: string | null; permissions: PermissionKey[] | null };
export type PublicAdmin = Pick<AdminAccount, 'username' | 'displayName' | 'createdAt' | 'roleName' | 'permissions'>;
export interface AdminStore {
  list(): Promise<PublicAdmin[]>;
  find(username: string): Promise<AdminAccount | null>;
  add(account: AdminAccount): Promise<boolean>;
  update(account: AdminAccount): Promise<boolean>;
  remove(username: string): Promise<boolean>;
}
type AccountRow = RowDataPacket & { username: string; display_name: string; salt: string; password_hash: string; revision: string; created_at: string; role_name: string | null; permissions_json: unknown };
type MysqlPool = Pick<Pool, 'query' | 'execute'>;

// Authentication accounts are not part of workspace exports/imports. Their
// table is fixed and queries are always confined to the server workspace.
export function createMysqlAdminStore(rawUrl: string | undefined, workspace: string,
  poolFactory: (options: PoolOptions) => MysqlPool = createPool): AdminStore | null {
  const config = parseHostingerMysqlUrl(rawUrl);
  if (!config || !/^[a-zA-Z0-9_-]{1,64}$/.test(workspace)) return null;
  const db = poolFactory(config);
  let ready: Promise<void> | undefined;
  function decodePermissions(value: unknown): PermissionKey[] | null {
    try { return parsePermissions(typeof value === 'string' ? JSON.parse(value) : value); }
    catch { return null; }
  }
  async function migrate() {
    // Existing PR #4 installations have the original table. Add nullable
    // metadata without touching their credentials or workspace snapshots.
    for (const sql of [
      'ALTER TABLE hrms_admin_accounts ADD COLUMN role_name VARCHAR(100) NULL',
      'ALTER TABLE hrms_admin_accounts ADD COLUMN permissions_json JSON NULL',
    ]) {
      try { await db.query({sql, timeout: 10000}); }
      catch (err) { if ((err as {code?: string}).code !== 'ER_DUP_FIELDNAME') throw err; }
    }
  }
  function ensure() {
    if (!ready) ready = db.query({
      sql: 'CREATE TABLE IF NOT EXISTS hrms_admin_accounts (' +
        'workspace_key VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL, ' +
        'username VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL, ' +
        'display_name VARCHAR(100) NOT NULL, salt CHAR(64) CHARACTER SET ascii NOT NULL, ' +
        'password_hash CHAR(128) CHARACTER SET ascii NOT NULL, revision CHAR(64) CHARACTER SET ascii NOT NULL, ' +
        'created_at VARCHAR(24) CHARACTER SET ascii NOT NULL, PRIMARY KEY (workspace_key, username)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4',
      timeout: 10000,
    }).then(migrate).catch((err: unknown) => { ready = undefined; throw err; });
    return ready;
  }
  return {
    async list() {
      await ensure();
      const [rows] = await db.execute<AccountRow[]>({
        sql: 'SELECT username, display_name, created_at, role_name, permissions_json FROM hrms_admin_accounts WHERE workspace_key = ? ORDER BY username', timeout: 10000,
      }, [workspace]);
      return rows.map(r => ({username: r.username, displayName: r.display_name, createdAt: r.created_at, roleName: r.role_name, permissions: decodePermissions(r.permissions_json)}));
    },
    async find(username) {
      await ensure();
      const [rows] = await db.execute<AccountRow[]>({
        sql: 'SELECT username, display_name, salt, password_hash, revision, created_at, role_name, permissions_json FROM hrms_admin_accounts WHERE workspace_key = ? AND username = ? LIMIT 1', timeout: 10000,
      }, [workspace, username]);
      const r = rows[0];
      return r ? { username: r.username, displayName: r.display_name, salt: r.salt, hash: r.password_hash, revision: r.revision, createdAt: r.created_at, roleName: r.role_name, permissions: decodePermissions(r.permissions_json) } : null;
    },
    async add(a) {
      await ensure();
      try {
        await db.execute({
          sql: 'INSERT INTO hrms_admin_accounts (workspace_key, username, display_name, salt, password_hash, revision, created_at, role_name, permissions_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)', timeout: 10000,
        }, [workspace, a.username, a.displayName, a.salt, a.hash, a.revision, a.createdAt, a.roleName, JSON.stringify(a.permissions)]);
        return true;
      } catch (err) {
        if ((err as { code?: string }).code === 'ER_DUP_ENTRY') return false;
        throw err;
      }
    },
    async update(a) {
      await ensure();
      const [result] = await db.execute<import('mysql2/promise').ResultSetHeader>({
        sql: 'UPDATE hrms_admin_accounts SET display_name = ?, salt = ?, password_hash = ?, revision = ?, role_name = ?, permissions_json = ? WHERE workspace_key = ? AND username = ?', timeout: 10000,
      }, [a.displayName, a.salt, a.hash, a.revision, a.roleName, JSON.stringify(a.permissions), workspace, a.username]);
      return result.affectedRows === 1;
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

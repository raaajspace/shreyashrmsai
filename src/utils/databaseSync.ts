import { workspaceStorage } from './workspaceStorage';
import { readApiJson } from './authApi';
import type { DatabaseSyncPreferences } from '../types/employee';

export const DB_PREFS_STORAGE_KEY = 'shreyas_hrms_db_prefs_v1';

export const DEFAULT_DB_SYNC_PREFS: DatabaseSyncPreferences = {
  preferredMode: 'browser-only',
  workspaceKey: 'shreyas-main',
  tableName: 'hrms_workspace_state',
  autoSync: false,
};

export interface ServerDatabaseStatus {
  workspaceKey: string;
  activeProvider: 'mysql' | 'supabase' | 'local-server' | 'custom-rest' | 'browser-only';
  scopeError: boolean;
  configuredEnvProvider: string;
  supabaseConfigured: boolean;
  supabaseHost: string | null;
  supabaseTable: string;
  tableName: string;
  mysqlConfigured: boolean;
  customRestConfigured: boolean;
  customRestHost: string | null;
  localServerReady: boolean;
  localSnapshotExists: boolean;
  localUpdatedAt: string | null;
}

export interface DatabaseTestResult {
  ok: boolean;
  provider: string;
  latencyMs: number;
  message: string;
  tableReady?: boolean;
  existingRecordAt?: string | null;
}

export interface WorkspaceSnapshotPayload {
  schemaVersion: 1;
  exportedAt: string;
  workspaceKey: string;
  data: Record<string, unknown>;
}

export function loadDatabaseSyncPrefs(): DatabaseSyncPreferences {
  try {
    const raw = workspaceStorage.getItem(DB_PREFS_STORAGE_KEY);
    if (!raw) return DEFAULT_DB_SYNC_PREFS;
    const parsed = JSON.parse(raw) as Partial<DatabaseSyncPreferences>;
    return {
      ...DEFAULT_DB_SYNC_PREFS,
      ...parsed,
      // Require an explicit opt-in each authenticated dashboard session.
      autoSync: false,
      ...(parsed.preferredMode === 'mysql' ? { lastSyncedAt: undefined, lastSyncDirection: undefined } : {}),
      workspaceKey: sanitizeWorkspaceKey(parsed.workspaceKey || DEFAULT_DB_SYNC_PREFS.workspaceKey),
      tableName: sanitizeTableName(parsed.tableName || DEFAULT_DB_SYNC_PREFS.tableName),
    };
  } catch {
    return DEFAULT_DB_SYNC_PREFS;
  }
}

export function saveDatabaseSyncPrefs(prefs: DatabaseSyncPreferences): void {
  try {
    workspaceStorage.setItem(DB_PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore quota errors
  }
}

export function sanitizeWorkspaceKey(raw: string): string {
  const cleaned = raw.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  return cleaned || 'shreyas-main';
}

export function sanitizeTableName(raw: string): string {
  const cleaned = raw.trim().replace(/[^a-zA-Z0-9_]/g, '').slice(0, 63);
  if (!cleaned || /^[0-9]/.test(cleaned)) return 'hrms_workspace_state';
  return cleaned;
}

const DB_HEADERS = {
  'Content-Type': 'application/json',
  'X-Requested-With': 'ShreyasHRMS',
};

export async function fetchServerDbStatus(workspaceKey: string): Promise<ServerDatabaseStatus> {
  const res = await fetch('/api/db/status', {
    headers: { 'X-Requested-With': 'ShreyasHRMS' },
  });
  const json = (await readApiJson(res)) as ServerDatabaseStatus & { error?: string };
  if (!res.ok) throw new Error(json.error || 'Could not check server database status.');
  return json;
}

export async function testServerDbConnection(params: {
  provider: 'mysql' | 'supabase' | 'local-server' | 'custom-rest';
  workspaceKey: string;
  tableName: string;
}): Promise<DatabaseTestResult> {
  const res = await fetch('/api/db/test', {
    method: 'POST',
    headers: DB_HEADERS,
    body: JSON.stringify({
      provider: params.provider,
      workspaceKey: sanitizeWorkspaceKey(params.workspaceKey),
      tableName: sanitizeTableName(params.tableName),
    }),
  });
  const json = (await readApiJson(res)) as DatabaseTestResult & { error?: string };
  if (!res.ok && !json.message) {
    throw new Error(json.error || 'Database connection test failed.');
  }
  return json;
}

export async function pushWorkspaceToDatabase(params: {
  provider: 'mysql' | 'supabase' | 'local-server' | 'custom-rest';
  workspaceKey: string;
  tableName: string;
  snapshot: WorkspaceSnapshotPayload;
  expectedUpdatedAt?: string | null;
}): Promise<{ ok: boolean; updatedAt: string; provider: string; bytes: number }> {
  const res = await fetch('/api/db/state', {
    method: 'PUT',
    headers: DB_HEADERS,
    body: JSON.stringify({
      provider: params.provider,
      workspaceKey: sanitizeWorkspaceKey(params.workspaceKey),
      tableName: sanitizeTableName(params.tableName),
      snapshot: params.snapshot,
      ...(params.provider === 'mysql' ? { expectedUpdatedAt: params.expectedUpdatedAt ?? null } : {}),
    }),
  });
  const json = (await readApiJson(res)) as {
    ok?: boolean;
    updatedAt?: string;
    provider?: string;
    bytes?: number;
    error?: string;
  };
  if (!res.ok || !json.ok) {
    throw new Error(json.error || 'Failed to push workspace data to database.');
  }
  return {
    ok: true,
    updatedAt: json.updatedAt || new Date().toISOString(),
    provider: json.provider || params.provider,
    bytes: json.bytes || 0,
  };
}

export async function pullWorkspaceFromDatabase(params: {
  provider: 'mysql' | 'supabase' | 'local-server' | 'custom-rest';
  workspaceKey: string;
  tableName: string;
}): Promise<{ found: boolean; updatedAt?: string; snapshot?: WorkspaceSnapshotPayload }> {
  const qs = new URLSearchParams({
    provider: params.provider,
    workspaceKey: sanitizeWorkspaceKey(params.workspaceKey),
    tableName: sanitizeTableName(params.tableName),
  });
  const res = await fetch(`/api/db/state?${qs.toString()}`, {
    headers: { 'X-Requested-With': 'ShreyasHRMS' },
  });
  const json = (await readApiJson(res)) as {
    found?: boolean;
    updatedAt?: string;
    snapshot?: WorkspaceSnapshotPayload;
    error?: string;
  };
  if (!res.ok) {
    throw new Error(json.error || 'Failed to pull workspace data from database.');
  }
  return {
    found: Boolean(json.found && json.snapshot),
    updatedAt: json.updatedAt,
    snapshot: json.snapshot,
  };
}

export async function wipeWorkspaceInDatabase(params: {
  provider: 'mysql' | 'supabase' | 'local-server' | 'custom-rest';
  workspaceKey: string;
  tableName: string;
}): Promise<void> {
  const qs = new URLSearchParams({
    provider: params.provider,
    workspaceKey: sanitizeWorkspaceKey(params.workspaceKey),
    tableName: sanitizeTableName(params.tableName),
  });
  const res = await fetch(`/api/db/state?${qs.toString()}`, {
    method: 'DELETE',
    headers: { 'X-Requested-With': 'ShreyasHRMS' },
  });
  if (!res.ok) {
    const json = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(json.error || 'Failed to clear remote database record.');
  }
}

export function buildSupabaseSetupSql(tableName: string): string {
  const safeTable = sanitizeTableName(tableName);
  return `-- Run this once in Supabase -> SQL Editor
CREATE TABLE IF NOT EXISTS public.${safeTable} (
  workspace_key TEXT PRIMARY KEY,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Enable Row Level Security so public browsers cannot read/write directly.
-- Only your server's secret key or legacy service-role key can access this table.
ALTER TABLE public.${safeTable} ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.${safeTable} FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.${safeTable} TO service_role;

-- Optional index for audit lookups
CREATE INDEX IF NOT EXISTS idx_${safeTable}_updated_at
  ON public.${safeTable} (updated_at DESC);`;
}

export function buildHostingerEnvSnippet(params: {
  provider: 'mysql' | 'supabase' | 'local-server' | 'custom-rest';
  tableName: string;
}): string {
  const safeTable = sanitizeTableName(params.tableName);
  if (params.provider === 'mysql') {
    return `# Hostinger → Databases → Hostinger MySQL → Create / Assign
# DATABASE_URL is supplied automatically. Keep it private.
# Retain the existing APP_URL and administrator credentials.
DB_PROVIDER=mysql
DB_WORKSPACE_KEY=shreyas-test
MYSQL_TABLE=${safeTable}`;
  }
  if (params.provider === 'supabase') {
    return `# Add these inside Hostinger hPanel -> Node.js -> Environment Variables
NODE_ENV=production
GEMINI_API_KEY=your_gemini_api_key_here
APP_URL=https://your-hrms-domain.example
SUPER_ADMIN_USERNAME=your_admin_username
SUPER_ADMIN_PASSWORD=REPLACE_WITH_YOUR_4_DIGIT_PASSCODE
DB_WORKSPACE_KEY=shreyas-test

# Supabase Database Connection
DB_PROVIDER=supabase
SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
SUPABASE_SECRET_KEY=your_server_only_secret_key_here
SUPABASE_TABLE=${safeTable}`;
  }
  if (params.provider === 'custom-rest') {
    return `# Add these inside Hostinger hPanel -> Node.js -> Environment Variables
NODE_ENV=production
GEMINI_API_KEY=your_gemini_api_key_here
APP_URL=https://your-hrms-domain.example
SUPER_ADMIN_USERNAME=your_admin_username
SUPER_ADMIN_PASSWORD=REPLACE_WITH_YOUR_4_DIGIT_PASSCODE
DB_WORKSPACE_KEY=shreyas-test

# Custom REST Database Endpoint
DB_PROVIDER=custom_rest
DB_CUSTOM_REST_URL=https://api.yourdomain.com/hrms-state
DB_CUSTOM_REST_TOKEN=your_bearer_token_here`;
  }
  return `# Add these inside Hostinger hPanel -> Node.js -> Environment Variables
NODE_ENV=production
GEMINI_API_KEY=your_gemini_api_key_here
APP_URL=https://your-hrms-domain.example
SUPER_ADMIN_USERNAME=your_admin_username
SUPER_ADMIN_PASSWORD=REPLACE_WITH_YOUR_4_DIGIT_PASSCODE
DB_WORKSPACE_KEY=shreyas-test

# Built-in Hostinger Server File Storage (.data/)
DB_PROVIDER=local`;
}

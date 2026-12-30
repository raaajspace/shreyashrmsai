import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  CheckCircle2,
  CloudDownload,
  CloudUpload,
  Copy,
  Database,
  Download,
  HardDrive,
  Link2,
  RefreshCw,
  RotateCcw,
  Server,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { DatabaseProviderMode, DatabaseSyncPreferences } from '../../types/employee';
import {
  buildHostingerEnvSnippet,
  buildSupabaseSetupSql,
  fetchServerDbStatus,
  pullWorkspaceFromDatabase,
  pushWorkspaceToDatabase,
  sanitizeTableName,
  sanitizeWorkspaceKey,
  testServerDbConnection,
  wipeWorkspaceInDatabase,
  type DatabaseTestResult,
  type ServerDatabaseStatus,
  type WorkspaceSnapshotPayload,
} from '../../utils/databaseSync';
import { downloadTextFile } from '../../utils/hrms';

interface SettingsDatabaseTabProps {
  prefs: DatabaseSyncPreferences;
  counts: {
    employees: number;
    assets: number;
    contacts: number;
    entities: number;
    payrollRuns: number;
    invites: number;
    reminders: number;
    letters: number;
    posters: number;
    posterTemplates: number;
    notes: number;
    ktItems: number;
    festivals: number;
    customFields: number;
    stagedImports: number;
  };
  onUpdatePrefs: (next: DatabaseSyncPreferences) => void;
  onBuildSnapshot: () => WorkspaceSnapshotPayload;
  onApplySnapshot: (snapshot: WorkspaceSnapshotPayload) => { restoredSummary: string };
  onFillDummyData: () => string;
  onResetDemoData: () => void;
  onClearAllWorkspaceData: (options: {
    mode: 'records-only' | 'complete';
    resetAiConfigs?: boolean;
    clearLogs?: boolean;
    suppressAutoSync?: boolean;
  }) => void;
}

const PROVIDER_CARDS: Array<{
  id: DatabaseProviderMode;
  label: string;
  subtitle: string;
  icon: typeof Database;
}> = [
  {
    id: 'mysql',
    label: 'Hostinger MySQL',
    subtitle: 'Use the MySQL database assigned to this Hostinger Web App. The server reads DATABASE_URL; no credentials enter the browser.',
    icon: Database,
  },
  {
    id: 'supabase',
    label: 'Supabase (PostgreSQL)',
    subtitle: 'Connect via Hostinger / server env vars (SUPABASE_URL + server-only secret or legacy service-role key).',
    icon: Database,
  },
  {
    id: 'local-server',
    label: 'Hostinger Server Storage',
    subtitle: 'Built-in JSON database stored on your Node.js server (.data/) with zero setup.',
    icon: Server,
  },
  {
    id: 'custom-rest',
    label: 'Custom REST API',
    subtitle: 'Sync workspace JSON to your own HTTPS backend endpoint via server env vars.',
    icon: Link2,
  },
  {
    id: 'browser-only',
    label: 'Browser Local Only',
    subtitle: 'Keep records only in this browser without remote server synchronization.',
    icon: HardDrive,
  },
];

export function SettingsDatabaseTab({
  prefs,
  counts,
  onUpdatePrefs,
  onBuildSnapshot,
  onApplySnapshot,
  onFillDummyData,
  onResetDemoData,
  onClearAllWorkspaceData,
}: SettingsDatabaseTabProps) {
  const [serverStatus, setServerStatus] = useState<ServerDatabaseStatus | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<DatabaseTestResult | null>(null);
  const [syncingAction, setSyncingAction] = useState<'push' | 'pull' | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [copiedKey, setCopiedKey] = useState<'sql' | 'env' | null>(null);

  // Reset / Clear / Delete Complete Data modal state
  const [wipeMode, setWipeMode] = useState<'records-only' | 'complete' | null>(null);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const [resetAiConfigs, setResetAiConfigs] = useState(false);
  const [clearActivityLogs, setClearActivityLogs] = useState(true);
  const [alsoWipeRemote, setAlsoWipeRemote] = useState(false);
  const [confirmPhrase, setConfirmPhrase] = useState('');
  const [wiping, setWiping] = useState(false);

  const importInputRef = useRef<HTMLInputElement | null>(null);

  const activeServerProvider: 'mysql' | 'supabase' | 'local-server' | 'custom-rest' =
    prefs.preferredMode === 'browser-only' ? 'local-server' : prefs.preferredMode;

  const loadStatus = async () => {
    setLoadingStatus(true);
    try {
      const status = await fetchServerDbStatus(prefs.workspaceKey);
      setServerStatus(status);
      if (prefs.workspaceKey !== status.workspaceKey || prefs.tableName !== status.tableName ||
          (prefs.preferredMode !== 'browser-only' && prefs.preferredMode !== status.activeProvider)) {
        onUpdatePrefs({ ...prefs, workspaceKey: status.workspaceKey, tableName: status.tableName,
          preferredMode: prefs.preferredMode === 'browser-only' ? 'browser-only' : status.activeProvider, autoSync: false, lastSyncedAt: undefined, lastSyncDirection: undefined });
      }
    } catch {
      setServerStatus(null);
    } finally {
      setLoadingStatus(false);
    }
  };

  useEffect(() => {
    void loadStatus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefs.workspaceKey]);

  const showNotice = (type: 'ok' | 'err', text: string) => {
    setFeedback({ type, text });
    window.setTimeout(() => {
      setFeedback((cur) => (cur?.text === text ? null : cur));
    }, 5000);
  };

  const handleTestConnection = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const result = await testServerDbConnection({
        provider: activeServerProvider,
        workspaceKey: prefs.workspaceKey,
        tableName: prefs.tableName,
      });
      setTestResult(result);
      void loadStatus();
    } catch (err) {
      setTestResult({
        ok: false,
        provider: activeServerProvider,
        latencyMs: 0,
        message: err instanceof Error ? err.message : 'Connection test failed.',
      });
    } finally {
      setTesting(false);
    }
  };

  const handlePushToDatabase = async () => {
    if (prefs.preferredMode === 'browser-only') {
      showNotice('err', 'Select Hostinger MySQL or another configured server database to push data.');
      return;
    }
    if (!window.confirm('Push the entire local workspace to the configured database? This may replace its existing snapshot. Back up both copies first.')) return;
    setSyncingAction('push');
    try {
      const snapshot = onBuildSnapshot();
      const res = await pushWorkspaceToDatabase({
        provider: activeServerProvider,
        workspaceKey: prefs.workspaceKey,
        tableName: prefs.tableName,
        snapshot,
        expectedUpdatedAt: prefs.lastSyncedAt ?? null,
      });
      onUpdatePrefs({
        ...prefs,
        lastSyncedAt: res.updatedAt,
        lastSyncDirection: 'push',
      });
      const kb = Math.max(1, Math.round(res.bytes / 1024));
      showNotice('ok', `Pushed full workspace (${kb} KB) to ${res.provider}.`);
      void loadStatus();
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Push failed.');
    } finally {
      setSyncingAction(null);
    }
  };

  const handlePullFromDatabase = async () => {
    if (prefs.preferredMode === 'browser-only') {
      showNotice('err', 'Select Hostinger MySQL or another configured server database to pull data.');
      return;
    }
    if (!window.confirm('Pull the remote workspace and replace matching local records? Export a local backup first.')) return;
    setSyncingAction('pull');
    try {
      const res = await pullWorkspaceFromDatabase({
        provider: activeServerProvider,
        workspaceKey: prefs.workspaceKey,
        tableName: prefs.tableName,
      });
      if (!res.found || !res.snapshot) {
        showNotice(
          'err',
          `No saved snapshot found for workspace "${prefs.workspaceKey}". Use "Push to Database" first.`
        );
        return;
      }
      const { restoredSummary } = onApplySnapshot(res.snapshot);
      onUpdatePrefs({
        ...prefs,
        lastSyncedAt: res.updatedAt || new Date().toISOString(),
        lastSyncDirection: 'pull',
        autoSync: false,
      });
      showNotice('ok', `Pulled from database: ${restoredSummary}`);
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Pull failed.');
    } finally {
      setSyncingAction(null);
    }
  };

  const handleExportJsonBackup = () => {
    const snapshot = onBuildSnapshot();
    const dateStamp = new Date().toISOString().slice(0, 10);
    downloadTextFile(
      `Shreyas_HRMS_Backup_${sanitizeWorkspaceKey(prefs.workspaceKey)}_${dateStamp}.json`,
      JSON.stringify(snapshot, null, 2),
      'application/json;charset=utf-8'
    );
    showNotice('ok', 'Downloaded complete workspace backup (.json).');
  };

  const handleImportJsonBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.json')) {
      showNotice('err', 'Please select a valid .json backup file.');
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      showNotice('err', 'Backup file must be 15 MB or smaller.');
      return;
    }
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as WorkspaceSnapshotPayload;
      if (!parsed || typeof parsed !== 'object' || !parsed.data || typeof parsed.data !== 'object') {
        showNotice('err', 'Invalid backup format. Upload a backup exported from this HRMS.');
        return;
      }
      const { restoredSummary } = onApplySnapshot(parsed);
      showNotice('ok', `Restored backup: ${restoredSummary}`);
    } catch {
      showNotice('err', 'Could not parse the uploaded JSON backup file.');
    }
  };

  const requiredPhrase = wipeMode === 'complete' ? 'DELETE' : 'CLEAR';

  const openWipeModal = (mode: 'records-only' | 'complete') => {
    setWipeMode(mode);
    setConfirmPhrase('');
    setAlsoWipeRemote(false);
    setResetAiConfigs(mode === 'complete');
    setClearActivityLogs(mode === 'complete');
  };

  const handleFillDummy = () => {
    const summary = onFillDummyData();
    showNotice('ok', summary);
  };

  const handleConfirmResetDemo = () => {
    onResetDemoData();
    setResetConfirmOpen(false);
    showNotice(
      'ok',
      'Full demo & seed data restored across employees, assets, contacts, entities, templates, custom fields, checklists, and AI model configs.'
    );
  };

  const handleConfirmWipe = async () => {
    if (!wipeMode || confirmPhrase.trim().toUpperCase() !== requiredPhrase) return;
    const activeMode = wipeMode;
    setWiping(true);
    try {
      onClearAllWorkspaceData({
        mode: activeMode,
        resetAiConfigs,
        clearLogs: clearActivityLogs,
        suppressAutoSync: true,
      });

      if (alsoWipeRemote && prefs.preferredMode !== 'browser-only') {
        try {
          await wipeWorkspaceInDatabase({
            provider: activeServerProvider,
            workspaceKey: prefs.workspaceKey,
            tableName: prefs.tableName,
          });
          onUpdatePrefs({
            ...prefs,
            autoSync: false,
            lastSyncedAt: undefined,
            lastSyncDirection: undefined,
          });
        } catch {
          showNotice(
            'err',
            activeMode === 'complete'
              ? 'All local workspace data was deleted, but the remote database snapshot could not be reached.'
              : 'Operational local data was cleared, but the remote database snapshot could not be reached.'
          );
          setWipeMode(null);
          setConfirmPhrase('');
          setWiping(false);
          return;
        }
      }

      setWipeMode(null);
      setConfirmPhrase('');
      showNotice(
        'ok',
        activeMode === 'complete'
          ? 'Complete data deleted. Your workspace is now completely empty and stays empty across reloads.'
          : 'Operational records cleared. Entities, templates, checklists, custom field definitions, and admin accounts were preserved.'
      );
      void loadStatus();
    } finally {
      setWiping(false);
    }
  };

  const copySnippet = async (kind: 'sql' | 'env', text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(kind);
      window.setTimeout(() => setCopiedKey((c) => (c === kind ? null : c)), 2000);
    } catch {
      showNotice('err', 'Clipboard access blocked. Select and copy the snippet manually.');
    }
  };

  const guideProvider = prefs.preferredMode === 'browser-only' ? 'mysql' : activeServerProvider;
  const mysqlGuide = guideProvider === 'mysql';
  const sqlSnippet = buildSupabaseSetupSql(prefs.tableName);
  const envSnippet = buildHostingerEnvSnippet({
    provider: guideProvider,
    tableName: prefs.tableName,
  });

  return (
    <div className="space-y-6 pb-8">
      {/* Feedback Banner */}
      <AnimatePresence>
        {feedback && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-[13.5px] font-medium ${
              feedback.type === 'ok'
                ? 'border-[#b7e1c4] bg-[#f2fbf5] text-[#0c6b3a]'
                : 'border-[#f5c2be] bg-[#fff5f5] text-[#b3261e]'
            }`}
          >
            <span>{feedback.text}</span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              aria-label="Dismiss notification"
              className="rounded-full p-1 hover:bg-black/5"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 1. Storage Provider Selection */}
      <section className="rounded-[20px] border border-[#e5e8ec] bg-white p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2 className="font-display text-[19px] font-semibold text-[#1f1f1f]">
              Database Connection &amp; Self-Hosting Sync
            </h2>
            <p className="mt-1 text-[13.5px] text-[#5f6368]">
              Connect Hostinger MySQL, Supabase (PostgreSQL), Hostinger Server Storage, or a Custom REST endpoint after deploying. Credentials stay safely in your server environment variables — never exposed in the browser.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadStatus()}
            disabled={loadingStatus}
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#d6dce4] bg-white px-3.5 text-[13px] font-medium text-[#444746] hover:bg-[#f0f4f9] whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loadingStatus ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>Refresh Status</span>
          </button>
        </div>

        {serverStatus?.scopeError && (
          <p role="alert" className="mt-4 rounded-xl bg-[#fff5f5] p-3 text-sm text-[#b3261e]">
            Database synchronization is disabled. Check DB_PROVIDER, DB_WORKSPACE_KEY and the provider's table name in Hostinger.
          </p>
        )}
        {serverStatus?.activeProvider === 'browser-only' && !serverStatus.scopeError && (
          <p className="mt-4 rounded-xl bg-[#f0f4f9] p-3 text-sm text-[#444746]">
            The application is running without a server database. After adding Hostinger MySQL, set DB_PROVIDER=mysql, restart, refresh this page and select Hostinger MySQL.
          </p>
        )}
        {/* Provider Cards */}
        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {PROVIDER_CARDS.map((card) => {
            const Icon = card.icon;
            const selected = prefs.preferredMode === card.id;
            const envReady =
              card.id === 'mysql'
                ? serverStatus?.mysqlConfigured
                : card.id === 'supabase'
                ? serverStatus?.supabaseConfigured
                : card.id === 'custom-rest'
                  ? serverStatus?.customRestConfigured
                  : card.id === 'local-server'
                    ? serverStatus?.localServerReady
                    : true;

            return (
              <button
                key={card.id}
                type="button"
                disabled={card.id !== 'browser-only' && (!serverStatus || card.id !== serverStatus.activeProvider)}
                onClick={() => {
                  onUpdatePrefs({ ...prefs, preferredMode: card.id, autoSync: false, lastSyncedAt: undefined, lastSyncDirection: undefined });
                  setTestResult(null);
                }}
                className={`flex flex-col justify-between rounded-[16px] border p-4 text-left transition-colors ${
                  selected
                    ? 'border-[#0b57d0] bg-[#f4f8ff]'
                    : 'border-[#e5e8ec] bg-white hover:border-[#c8d4e6] hover:bg-[#fafbfd]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div
                      className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                        selected ? 'bg-[#0b57d0] text-white' : 'bg-[#f0f4f9] text-[#444746]'
                      }`}
                    >
                      <Icon className="h-4.5 w-4.5" aria-hidden="true" />
                    </div>
                    <span
                      className={`text-[11px] font-semibold ${
                        envReady ? 'text-[#0c6b3a]' : 'text-[#9a6700]'
                      }`}
                    >
                      {card.id === 'browser-only'
                        ? 'Offline'
                        : envReady
                          ? 'Env Detected'
                          : 'Needs .env'}
                    </span>
                  </div>
                  <p className="mt-3 font-display text-[15px] font-semibold text-[#1f1f1f]">
                    {card.label}
                  </p>
                  <p className="mt-1 text-[12.5px] leading-snug text-[#5f6368]">
                    {card.subtitle}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Non-secret Configuration Fields */}
        {prefs.preferredMode !== 'browser-only' && (
          <div className="mt-5 grid grid-cols-1 gap-4 rounded-[16px] border border-[#e5e8ec] bg-[#f8fafd] p-4 sm:grid-cols-3">
            <div>
              <label className="block text-[12px] font-medium text-[#444746]">
                Workspace Key (Tenant ID)
              </label>
              <input
                type="text"
                value={prefs.workspaceKey}
                readOnly
                onChange={(e) =>
                  onUpdatePrefs({
                    ...prefs,
                    workspaceKey: e.target.value.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64),
                  })
                }
                onBlur={() =>
                  onUpdatePrefs({
                    ...prefs,
                    workspaceKey: sanitizeWorkspaceKey(prefs.workspaceKey),
                  })
                }
                placeholder="shreyas-main"
                className="mt-1 h-9 w-full rounded-xl border border-[#d6dce4] bg-white px-3 font-mono text-[13px] outline-none focus:border-[#0b57d0]"
              />
              <p className="mt-1 text-[11.5px] text-[#5f6368]">
                Set on the server with DB_WORKSPACE_KEY.
              </p>
            </div>

            <div>
              <label className="block text-[12px] font-medium text-[#444746]">
                Database Table Name
              </label>
              <input
                type="text"
                value={prefs.tableName}
                readOnly
                onChange={(e) =>
                  onUpdatePrefs({
                    ...prefs,
                    tableName: e.target.value.replace(/[^a-zA-Z0-9_]/g, '').slice(0, 63),
                  })
                }
                onBlur={() =>
                  onUpdatePrefs({
                    ...prefs,
                    tableName: sanitizeTableName(prefs.tableName),
                  })
                }
                placeholder="hrms_workspace_state"
                className="mt-1 h-9 w-full rounded-xl border border-[#d6dce4] bg-white px-3 font-mono text-[13px] outline-none focus:border-[#0b57d0]"
              />
              <p className="mt-1 text-[11.5px] text-[#5f6368]">
                Matches <code className="font-mono">{prefs.preferredMode === 'mysql' ? 'MYSQL_TABLE' : 'SUPABASE_TABLE'}</code> in your server config.
              </p>
            </div>

            <div className="flex flex-col justify-between">
              <label className="block text-[12px] font-medium text-[#444746]">
                Auto-Sync Changes
              </label>
              <label className="mt-1 flex h-9 cursor-pointer items-center justify-between rounded-xl border border-[#d6dce4] bg-white px-3">
                <span className="text-[13px] font-medium text-[#1f1f1f]">
                  {prefs.preferredMode === 'mysql' ? 'Manual Push / Pull (conflict-protected)' : prefs.autoSync ? 'Enabled (debounced)' : 'Manual Push / Pull'}
                </span>
                <input
                  type="checkbox"
                  checked={prefs.autoSync && prefs.preferredMode !== 'mysql'}
                  disabled={prefs.preferredMode === 'mysql'}
                  onChange={(e) => { if (!e.target.checked || window.confirm('Enable automatic full-workspace writes? Back up first and use only one editing device at a time.')) onUpdatePrefs({ ...prefs, autoSync: e.target.checked }); }}
                  className="h-4 w-4 accent-[#0b57d0]"
                />
              </label>
              <p className="mt-1 text-[11.5px] text-[#5f6368] tabular-nums">
                {prefs.lastSyncedAt
                  ? `Last ${prefs.lastSyncDirection || 'sync'}: ${new Date(
                      prefs.lastSyncedAt
                    ).toLocaleString()}`
                  : 'Not synced yet'}
              </p>
            </div>
          </div>
        )}

        {/* Action Buttons */}
        <div className="mt-5 flex flex-wrap items-center gap-2.5">
          {prefs.preferredMode !== 'browser-only' && (
            <>
              <button
                type="button"
                disabled={testing}
                onClick={() => void handleTestConnection()}
                className="inline-flex h-10 items-center gap-1.5 rounded-full border border-[#d6dce4] bg-white px-4 text-[13.5px] font-medium text-[#1f1f1f] hover:bg-[#f0f4f9] disabled:opacity-50 whitespace-nowrap"
              >
                <ShieldCheck className="h-4 w-4 text-[#0b57d0]" aria-hidden="true" />
                <span>{testing ? 'Testing…' : 'Test Connection'}</span>
              </button>

              <button
                type="button"
                disabled={syncingAction !== null}
                onClick={() => void handlePushToDatabase()}
                className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#0b57d0] px-5 text-[13.5px] font-medium text-white hover:bg-[#0842a0] disabled:opacity-50 whitespace-nowrap"
              >
                <CloudUpload className="h-4 w-4" aria-hidden="true" />
                <span>{syncingAction === 'push' ? 'Pushing…' : 'Push Data to Database'}</span>
              </button>

              <button
                type="button"
                disabled={syncingAction !== null}
                onClick={() => void handlePullFromDatabase()}
                className="inline-flex h-10 items-center gap-1.5 rounded-full border border-[#c2d7fa] bg-[#e8f0fe] px-4 text-[13.5px] font-medium text-[#0b57d0] hover:bg-[#d3e3fd] disabled:opacity-50 whitespace-nowrap"
              >
                <CloudDownload className="h-4 w-4" aria-hidden="true" />
                <span>{syncingAction === 'pull' ? 'Pulling…' : 'Pull from Database'}</span>
              </button>
            </>
          )}
        </div>

        {/* Live Connection Test Output */}
        {testResult && (
          <div
            className={`mt-4 rounded-2xl border px-4 py-3 text-[13px] ${
              testResult.ok
                ? 'border-[#b7e1c4] bg-[#f2fbf5] text-[#0c6b3a]'
                : 'border-[#f5c2be] bg-[#fff5f5] text-[#b3261e]'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold">
                {testResult.ok ? 'Connection Verified' : 'Connection Attention Needed'}
              </span>
              <span className="font-mono text-[12px] tabular-nums opacity-80">
                {testResult.provider} · {testResult.latencyMs} ms
              </span>
            </div>
            <p className="mt-1 leading-relaxed">{testResult.message}</p>
          </div>
        )}
      </section>

      {/* 2. Hostinger Migration & Supabase Setup Guide */}
      <section className="rounded-[20px] border border-[#e5e8ec] bg-white p-6 space-y-5">
        <div>
          <h3 className="font-display text-[17px] font-semibold text-[#1f1f1f]">
            {mysqlGuide ? 'Hostinger MySQL Deployment Setup' : 'Hostinger + Supabase Deployment Setup'}
          </h3>
          <p className="mt-1 text-[13.5px] text-[#5f6368]">
            Follow these 3 steps after uploading this site to Hostinger so your live database stays securely connected on the server.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {mysqlGuide ? (
            <div className="rounded-[16px] border border-[#e5e8ec] bg-[#f8fafd] p-4 space-y-2">
              <p className="text-[13.5px] font-semibold text-[#1f1f1f]">1. Create or assign Hostinger MySQL</p>
              <p className="text-[12px] text-[#5f6368]">In Hostinger, open Databases → Hostinger MySQL → Create (or Assign from plan). Hostinger adds DATABASE_URL automatically. After redeploying, select MySQL and click Test Connection. The workspace table is created automatically, without replacing existing data.</p>
            </div>
          ) : (
          <div className="flex flex-col rounded-[16px] border border-[#e5e8ec] bg-[#f8fafd] p-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-[13.5px] font-semibold text-[#1f1f1f]">
                  1. Create Table in Supabase SQL Editor
                </p>
                <p className="text-[12px] text-[#5f6368]">
                  Run once inside Supabase → SQL Editor. RLS is enabled automatically.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void copySnippet('sql', sqlSnippet)}
                className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[#d6dce4] bg-white px-3 text-[12px] font-medium text-[#1f1f1f] hover:bg-[#e8f0fe] hover:text-[#0b57d0] whitespace-nowrap shrink-0"
              >
                {copiedKey === 'sql' ? (
                  <>
                    <CheckCircle2 className="h-3.5 w-3.5 text-[#0c6b3a]" aria-hidden="true" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Copy SQL</span>
                  </>
                )}
              </button>
            </div>
            <pre className="mt-3 flex-1 overflow-x-auto rounded-xl border border-[#e5e8ec] bg-white p-3 font-mono text-[11.5px] leading-relaxed text-[#1f1f1f]">
              {sqlSnippet}
            </pre>
          </div>

          )}
          {/* Hostinger Environment Variables */}
          <div className="flex flex-col rounded-[16px] border border-[#e5e8ec] bg-[#f8fafd] p-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-[13.5px] font-semibold text-[#1f1f1f]">
                  2. Add Environment Variables on Hostinger
                </p>
                <p className="text-[12px] text-[#5f6368]">
                  Paste into Hostinger hPanel → Node.js → Environment Variables (or <code className="font-mono">.env</code>).
                </p>
              </div>
              <button
                type="button"
                onClick={() => void copySnippet('env', envSnippet)}
                className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[#d6dce4] bg-white px-3 text-[12px] font-medium text-[#1f1f1f] hover:bg-[#e8f0fe] hover:text-[#0b57d0] whitespace-nowrap shrink-0"
              >
                {copiedKey === 'env' ? (
                  <>
                    <CheckCircle2 className="h-3.5 w-3.5 text-[#0c6b3a]" aria-hidden="true" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Copy .env</span>
                  </>
                )}
              </button>
            </div>
            <pre className="mt-3 flex-1 overflow-x-auto rounded-xl border border-[#e5e8ec] bg-white p-3 font-mono text-[11.5px] leading-relaxed text-[#1f1f1f]">
              {envSnippet}
            </pre>
          </div>
        </div>
      </section>

      {/* 3. Full Backup & Restore */}
      <section className="rounded-[20px] border border-[#e5e8ec] bg-white p-6 space-y-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <h3 className="font-display text-[17px] font-semibold text-[#1f1f1f]">
              Backup &amp; Restore Workspace
            </h3>
            <p className="mt-1 text-[13.5px] text-[#5f6368]">
              Download a full JSON snapshot before resetting or deleting records, or restore any previously saved backup.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleExportJsonBackup}
              className="inline-flex h-10 items-center gap-1.5 rounded-full border border-[#d6dce4] bg-white px-4 text-[13.5px] font-medium text-[#1f1f1f] hover:bg-[#f0f4f9] whitespace-nowrap"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>Export JSON Backup</span>
            </button>

            <input
              ref={importInputRef}
              type="file"
              accept=".json,application/json"
              onChange={(e) => void handleImportJsonBackup(e)}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => importInputRef.current?.click()}
              className="inline-flex h-10 items-center gap-1.5 rounded-full border border-[#d6dce4] bg-white px-4 text-[13.5px] font-medium text-[#1f1f1f] hover:bg-[#f0f4f9] whitespace-nowrap"
            >
              <Upload className="h-4 w-4" aria-hidden="true" />
              <span>Import Backup</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
          {[
            { label: 'Employees', value: counts.employees },
            { label: 'Assets', value: counts.assets },
            { label: 'Contacts', value: counts.contacts },
            { label: 'Entities', value: counts.entities },
            { label: 'Payroll Runs', value: counts.payrollRuns },
            { label: 'Invites', value: counts.invites },
            { label: 'Letters', value: counts.letters },
            { label: 'Poster Styles', value: counts.posterTemplates },
            { label: 'Generated Posters', value: counts.posters },
            { label: 'Custom Fields', value: counts.customFields },
            { label: 'HR Notes', value: counts.notes },
            { label: 'KT Playbooks', value: counts.ktItems },
            { label: 'Festivals', value: counts.festivals },
            { label: 'Reminders', value: counts.reminders },
            { label: 'Staged Imports', value: counts.stagedImports },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-xl border border-[#e5e8ec] bg-[#f8fafd] px-3.5 py-2.5"
            >
              <p className="text-[11.5px] text-[#5f6368]">{stat.label}</p>
              <p className="mt-0.5 font-display text-[18px] font-semibold text-[#1f1f1f] tabular-nums">
                {stat.value}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* 4. Reset Data & Delete Complete Data */}
      <section className="rounded-[20px] border border-[#e5e8ec] bg-white p-6 space-y-4">
        <div>
          <h3 className="font-display text-[17px] font-semibold text-[#1f1f1f]">
            Reset Data &amp; Delete Complete Data
          </h3>
          <p className="mt-1 text-[13.5px] text-[#5f6368]">
            Choose whether to restore the full seeded demo dataset, clear only operational records while keeping setup, or delete complete workspace data for a blank slate.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
          {/* Option 0: Fill Dummy Data (50+) */}
          <div className="flex flex-col justify-between rounded-[16px] border border-[#b7e1c4] bg-[#f2fbf5] p-4">
            <div>
              <p className="font-display text-[15px] font-semibold text-[#0c6b3a]">
                Fill Dummy Data (50+)
              </p>
              <p className="mt-1 text-[12.5px] leading-relaxed text-[#0c6b3a]/85">
                Adds 50–60 employees, 52 assets, 50 contacts, payroll runs, invites, reminders, HR notes, and KT SOPs without deleting existing data.
              </p>
            </div>
            <div className="mt-4">
              <button
                type="button"
                onClick={handleFillDummy}
                className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#0c6b3a] px-4 text-[13px] font-medium text-white hover:bg-[#09522c]"
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Fill Dummy Data</span>
              </button>
            </div>
          </div>

          {/* Option A: Reset Demo Data */}
          <div className="flex flex-col justify-between rounded-[16px] border border-[#d6dce4] bg-[#f8fafd] p-4">
            <div>
              <p className="font-display text-[15px] font-semibold text-[#1f1f1f]">
                Reset Demo Data
              </p>
              <p className="mt-1 text-[12.5px] leading-relaxed text-[#5f6368]">
                Restores the seeded Shreyas Media employees, assets, contacts, entities, letter/poster templates, custom fields, checklists, festivals, and AI model configs.
              </p>
            </div>
            <div className="mt-4">
              {resetConfirmOpen ? (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setResetConfirmOpen(false)}
                    className="h-9 rounded-full border border-[#d6dce4] bg-white px-3.5 text-[12.5px] font-medium text-[#444746] hover:bg-[#eaedf2]"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmResetDemo}
                    className="h-9 rounded-full bg-[#0b57d0] px-4 text-[12.5px] font-medium text-white hover:bg-[#0842a0]"
                  >
                    Confirm Reset
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setResetConfirmOpen(true)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#c2d7fa] bg-white px-4 text-[13px] font-medium text-[#0b57d0] hover:bg-[#e8f0fe]"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Reset Data</span>
                </button>
              )}
            </div>
          </div>

          {/* Option B: Clear Operational Data */}
          <div className="flex flex-col justify-between rounded-[16px] border border-[#f3d19e] bg-[#fffaf0] p-4">
            <div>
              <p className="font-display text-[15px] font-semibold text-[#7a4b00]">
                Clear Operational Data
              </p>
              <p className="mt-1 text-[12.5px] leading-relaxed text-[#7a4b00]/85">
                Removes employees, invites, payroll, drafts, staged imports, assets, contacts, reminders, notes, and posters. Keeps your Entities, Templates, Custom Fields, Checklists, and Admins.
              </p>
            </div>
            <div className="mt-4">
              <button
                type="button"
                onClick={() => openWipeModal('records-only')}
                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#e6b566] bg-white px-4 text-[13px] font-medium text-[#8a5300] hover:bg-[#fef3dc]"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Clear Records</span>
              </button>
            </div>
          </div>

          {/* Option C: Delete Complete Data */}
          <div className="flex flex-col justify-between rounded-[16px] border border-[#f2c4c0] bg-[#fff5f5] p-4">
            <div>
              <p className="font-display text-[15px] font-semibold text-[#8c1d18]">
                Delete Complete Data
              </p>
              <p className="mt-1 text-[12.5px] leading-relaxed text-[#8c1d18]/85">
                Wipes every record including entities, letter &amp; poster templates, checklists, festivals, KT SOPs, custom fields, employees, assets, payroll, and contacts. Leaves a true blank slate.
              </p>
            </div>
            <div className="mt-4">
              <button
                type="button"
                onClick={() => openWipeModal('complete')}
                className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#b3261e] px-4 text-[13px] font-medium text-white hover:bg-[#8c1d18]"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Delete Complete Data</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Confirm Clear / Delete Complete Data Modal */}
      <AnimatePresence>
        {wipeMode && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[1px]"
            role="dialog"
            aria-modal="true"
            aria-label={
              wipeMode === 'complete' ? 'Delete complete workspace data' : 'Clear operational records'
            }
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              className="w-full max-w-[490px] overflow-hidden rounded-[24px] bg-white shadow-2xl"
            >
              <div className="flex items-start gap-3 border-b border-[#eceff3] px-6 py-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#fce8e6] text-[#b3261e]">
                  <AlertTriangle className="h-5 w-5" aria-hidden="true" />
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="font-display text-[18px] font-semibold text-[#1f1f1f]">
                    {wipeMode === 'complete'
                      ? 'Delete Complete Workspace Data?'
                      : 'Clear Operational Records?'}
                  </h3>
                  <p className="mt-0.5 text-[13px] text-[#5f6368]">
                    {wipeMode === 'complete'
                      ? 'Every entity, template, checklist, custom field, employee, payroll run, asset, contact, note, festival, and KT SOP will be permanently removed. Admin login accounts remain so you do not get locked out.'
                      : 'Removes all employees, invites, payroll runs, drafts, assets, contacts, reminders, notes, and generated posters while keeping your entities, templates, custom fields, checklists, and admin accounts.'}
                  </p>
                </div>
              </div>

              <div className="space-y-3.5 px-6 py-5">
                <label className="flex cursor-pointer items-start gap-2.5 text-[13px] text-[#1f1f1f]">
                  <input
                    type="checkbox"
                    checked={clearActivityLogs}
                    onChange={(e) => setClearActivityLogs(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-[#b3261e]"
                  />
                  <span>Also clear Workspace Activity Logs history</span>
                </label>

                <label className="flex cursor-pointer items-start gap-2.5 text-[13px] text-[#1f1f1f]">
                  <input
                    type="checkbox"
                    checked={resetAiConfigs}
                    onChange={(e) => setResetAiConfigs(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-[#0b57d0]"
                  />
                  <span>Reset AI LLM configurations &amp; daily quota counters back to defaults</span>
                </label>

                {prefs.preferredMode !== 'browser-only' && (
                  <label className="flex cursor-pointer items-start gap-2.5 text-[13px] text-[#1f1f1f]">
                    <input
                      type="checkbox"
                      checked={alsoWipeRemote}
                      onChange={(e) => setAlsoWipeRemote(e.target.checked)}
                      className="mt-0.5 h-4 w-4 accent-[#b3261e]"
                    />
                    <span>
                      Also delete saved snapshot for{' '}
                      <strong className="font-mono">{prefs.workspaceKey}</strong> in the connected
                      database (turns off Auto-Sync to prevent re-upload)
                    </span>
                  </label>
                )}

                <div className="pt-1">
                  <label className="block text-[12.5px] font-medium text-[#444746]">
                    Type <strong className="font-mono text-[#b3261e]">{requiredPhrase}</strong> to
                    confirm
                  </label>
                  <input
                    type="text"
                    value={confirmPhrase}
                    onChange={(e) => setConfirmPhrase(e.target.value)}
                    placeholder={requiredPhrase}
                    className="mt-1 h-10 w-full rounded-xl border border-[#d6dce4] px-3 font-mono text-[14px] uppercase outline-none focus:border-[#b3261e]"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-[#eceff3] bg-[#f8fafd] px-6 py-3.5">
                <button
                  type="button"
                  onClick={() => setWipeMode(null)}
                  className="h-9 rounded-full border border-[#d6dce4] bg-white px-4 text-[13.5px] font-medium text-[#444746] hover:bg-[#f0f4f9]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={confirmPhrase.trim().toUpperCase() !== requiredPhrase || wiping}
                  onClick={() => void handleConfirmWipe()}
                  className="h-9 rounded-full bg-[#b3261e] px-5 text-[13.5px] font-medium text-white hover:bg-[#8c1d18] disabled:opacity-40"
                >
                  {wiping
                    ? 'Deleting…'
                    : wipeMode === 'complete'
                      ? 'Delete Everything'
                      : 'Clear Records'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

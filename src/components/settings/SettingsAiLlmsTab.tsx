import {NumberInput} from '../NumberInput';
import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Cpu,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { AiLlmConfig, AiModelId, AiUseCase } from '../../types/employee';
import {
  AI_MODEL_CATALOG,
  createDefaultAiLlms,
  generateAiText,
  loadAiLlmConfigs,
  saveAiLlmConfigs,
} from '../../utils/aiRouter';

const USE_CASE_LABELS: Record<AiUseCase, string> = {
  all: 'All AI Features',
  scan: 'AI Document & Card Scan',
  'content-writer': 'Content Writer & Letters',
  messaging: 'WhatsApp & Email Drafts',
};

export function SettingsAiLlmsTab() {
  const [configs, setConfigs] = useState<AiLlmConfig[]>(() => loadAiLlmConfigs());
  const [showAdd, setShowAdd] = useState(false);

  const [newName, setNewName] = useState('');
  const [newModel, setNewModel] = useState<AiModelId>('gemini-helium');
  const [newUseCase, setNewUseCase] = useState<AiUseCase>('all');
  const [newLimit, setNewLimit] = useState('500');
  const [newNotes, setNewNotes] = useState('');

  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [toast, setToast] = useState('');

  useEffect(() => {
    const sync = () => setConfigs(loadAiLlmConfigs());
    window.addEventListener('shreyas-ai-llms-updated', sync);window.addEventListener('workspace-extras-refreshed',sync);
    return () => {window.removeEventListener('shreyas-ai-llms-updated', sync);window.removeEventListener('workspace-extras-refreshed',sync);};
  }, []);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? '' : cur)), 3200);
  };

  const persist = (next: AiLlmConfig[]) => {
    const reindexed = next.map((item, idx) => ({ ...item, priority: idx + 1 }));
    setConfigs(reindexed);
    saveAiLlmConfigs(reindexed);
    window.dispatchEvent(new CustomEvent('shreyas-ai-llms-updated'));
  };

  const sortedConfigs = [...configs].sort((a, b) => a.priority - b.priority);

  const handleMove = (index: number, delta: -1 | 1) => {
    const next = [...sortedConfigs];
    const target = index + delta;
    if (target < 0 || target >= next.length) return;
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    persist(next);
  };

  const handleToggleEnabled = (id: string) => {
    persist(
      sortedConfigs.map((cfg) =>
        cfg.id === id ? { ...cfg, enabled: !cfg.enabled } : cfg
      )
    );
  };

  const handleChangeUseCase = (id: string, useCase: AiUseCase) => {
    persist(sortedConfigs.map((cfg) => (cfg.id === id ? { ...cfg, useCase } : cfg)));
  };

  const handleDelete = (id: string) => {
    if (sortedConfigs.length <= 1) {
      showToast('Keep at least one AI model configuration active.');
      return;
    }
    persist(sortedConfigs.filter((cfg) => cfg.id !== id));
    showToast('Removed AI model configuration');
  };

  const handleResetStatus = (id: string) => {
    persist(
      sortedConfigs.map((cfg) =>
        cfg.id === id
          ? { ...cfg, quotaStatus: 'active', cooldownUntil: undefined, lastError: undefined }
          : cfg
      )
    );
    showToast('Reset model quota status to Active');
  };

  const handleAddConfig = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) {
      showToast('Please enter a display name.');
      return;
    }
    const today = new Date().toISOString().slice(0, 10);
    const created: AiLlmConfig = {
      id: `ai-cfg-${Date.now()}`,
      name: newName.trim(),
      provider: 'Gemini',
      model: newModel,
      priority: sortedConfigs.length + 1,
      enabled: true,
      useCase: newUseCase,
      dailyLimitHint: Math.max(10, Number(newLimit) || 500),
      requestsToday: 0,
      lastResetDate: today,
      quotaStatus: 'active',
      notes: newNotes.trim(),
    };
    persist([...sortedConfigs, created]);
    setNewName('');
    setNewNotes('');
    setNewLimit('500');
    setShowAdd(false);
    showToast(`Added "${created.name}" to fallback rotation`);
  };

  const handleTestChain = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const res = await generateAiText({
        prompt: 'Reply with a single short sentence confirming Shreyas Media HRMS AI is ready.',
        useCase: 'all',
      });
      const switched =
        res.fallbackTrail.length > 1
          ? ` (auto-switched after ${res.fallbackTrail.length - 1} fallback)`
          : '';
      setTestResult({
        ok: true,
        message: `Responded via ${res.modelUsed}${switched}: "${res.text}"`,
      });
    } catch (err) {
      setTestResult({
        ok: false,
        message: err instanceof Error ? err.message : 'Unable to reach AI models.',
      });
    } finally {
      setTesting(false);
    }
  };

  const enabledCount = sortedConfigs.filter((c) => c.enabled).length;
  const activeCount = sortedConfigs.filter(
    (c) => c.enabled && c.quotaStatus === 'active'
  ).length;
  const totalRequestsToday = sortedConfigs.reduce((sum, c) => sum + (c.requestsToday || 0), 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-display text-[20px] font-medium text-[#1f1f1f]">
            AI LLMs &amp; Automatic Free-Quota Rotation
          </h2>
          <p className="mt-1 text-[14px] text-[#5f6368]">
            Configure multiple Gemini models in priority order. When a model hits its free quota limit (429), Shreyas HRMS automatically switches to the next enabled model across Content Writer, WhatsApp/Email AI drafting, Letters, and Document/Insurance Scanning.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={testing}
            onClick={() => void handleTestChain()}
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#0b57d0] bg-[#f4f8ff] px-4 text-[13px] font-medium text-[#0b57d0] hover:bg-[#e8f0fe] disabled:opacity-50 whitespace-nowrap"
          >
            <Sparkles className={`h-3.5 w-3.5 ${testing ? 'animate-pulse' : ''}`} aria-hidden="true" />
            <span>{testing ? 'Testing Chain…' : 'Test Active Chain'}</span>
          </button>
          <button
            type="button"
            onClick={() => setShowAdd((v) => !v)}
            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#0b57d0] px-4 text-[13px] font-medium text-white hover:bg-[#0842a0] whitespace-nowrap"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Add AI Model</span>
          </button>
        </div>
      </div>

      {toast && (
        <div className="flex items-center gap-2 rounded-2xl border border-[#cdebd6] bg-[#f2fbf5] px-4 py-2.5 text-[13px] font-medium text-[#0c6b3a]">
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{toast}</span>
        </div>
      )}

      {testResult && (
        <div
          className={`flex items-start gap-2.5 rounded-2xl border px-4 py-3 text-[13px] ${
            testResult.ok
              ? 'border-[#cdebd6] bg-[#f2fbf5] text-[#0c6b3a]'
              : 'border-[#f4c7c3] bg-[#fef7f6] text-[#7c231c]'
          }`}
        >
          {testResult.ok ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          ) : (
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#b3261e]" aria-hidden="true" />
          )}
          <span>{testResult.message}</span>
        </div>
      )}

      {/* Summary Strip */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
        <div className="rounded-[18px] border border-[#e5e8ec] bg-white p-4">
          <p className="text-[12px] font-medium text-[#5f6368]">Rotation Pool</p>
          <p className="mt-1 font-display text-[24px] font-semibold text-[#1f1f1f] tabular-nums">
            {enabledCount} <span className="text-[13px] font-normal text-[#5f6368]">enabled</span>
          </p>
        </div>
        <div className="rounded-[18px] border border-[#e5e8ec] bg-white p-4">
          <p className="text-[12px] font-medium text-[#5f6368]">Healthy &amp; Ready</p>
          <p className="mt-1 font-display text-[24px] font-semibold text-[#0c6b3a] tabular-nums">
            {activeCount} <span className="text-[13px] font-normal text-[#5f6368]">active</span>
          </p>
        </div>
        <div className="rounded-[18px] border border-[#e5e8ec] bg-white p-4">
          <p className="text-[12px] font-medium text-[#5f6368]">Requests Today</p>
          <p className="mt-1 font-display text-[24px] font-semibold text-[#0b57d0] tabular-nums">
            {totalRequestsToday}
          </p>
        </div>
      </div>

      {/* Add Form */}
      {showAdd && (
        <form
          onSubmit={handleAddConfig}
          className="rounded-[20px] border border-[#c2d7fa] bg-[#f4f8ff] p-5 space-y-4"
        >
          <h3 className="font-display text-[16px] font-medium text-[#1f1f1f]">
            Add Model to Fallback Queue
          </h3>
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="text-[12px] font-medium text-[#5f6368]">Display Name *</label>
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g. HR Backup Lite"
                className="mt-1 h-9 w-full rounded-xl border border-[#c2d7fa] bg-white px-3 text-[13.5px] outline-none focus:border-[#0b57d0]"
              />
            </div>
            <div>
              <label className="text-[12px] font-medium text-[#5f6368]">Model</label>
              <select
                value={newModel}
                onChange={(e) => setNewModel(e.target.value as AiModelId)}
                className="mt-1 h-9 w-full rounded-xl border border-[#c2d7fa] bg-white px-3 text-[13.5px] outline-none focus:border-[#0b57d0]"
              >
                {AI_MODEL_CATALOG.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[12px] font-medium text-[#5f6368]">Preferred Use Case</label>
              <select
                value={newUseCase}
                onChange={(e) => setNewUseCase(e.target.value as AiUseCase)}
                className="mt-1 h-9 w-full rounded-xl border border-[#c2d7fa] bg-white px-3 text-[13.5px] outline-none focus:border-[#0b57d0]"
              >
                {(Object.keys(USE_CASE_LABELS) as AiUseCase[]).map((k) => (
                  <option key={k} value={k}>
                    {USE_CASE_LABELS[k]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[12px] font-medium text-[#5f6368]">Daily Target Hint</label>
              <NumberInput
                min={10}
                value={newLimit}
                onChange={(e) => setNewLimit(e.target.value)}
                className="mt-1 h-9 w-full rounded-xl border border-[#c2d7fa] bg-white px-3 text-[13.5px] tabular-nums outline-none focus:border-[#0b57d0]"
              />
            </div>
          </div>
          <div>
            <label className="text-[12px] font-medium text-[#5f6368]">Notes for HR</label>
            <input
              type="text"
              value={newNotes}
              onChange={(e) => setNewNotes(e.target.value)}
              placeholder="When should this model be used?"
              className="mt-1 h-9 w-full rounded-xl border border-[#c2d7fa] bg-white px-3 text-[13.5px] outline-none focus:border-[#0b57d0]"
            />
          </div>
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="h-9 rounded-full px-4 text-[13px] font-medium text-[#444746] hover:bg-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="h-9 rounded-full bg-[#0b57d0] px-5 text-[13px] font-medium text-white hover:bg-[#0842a0]"
            >
              Save to Rotation
            </button>
          </div>
        </form>
      )}

      {/* Priority Queue List */}
      <div className="space-y-3">
        {sortedConfigs.map((cfg, index) => {
          const meta = AI_MODEL_CATALOG.find((m) => m.id === cfg.model);
          const isCooling =
            cfg.cooldownUntil && new Date(cfg.cooldownUntil).getTime() > Date.now();
          const usagePct = Math.min(
            100,
            Math.round(((cfg.requestsToday || 0) / Math.max(1, cfg.dailyLimitHint || 500)) * 100)
          );

          return (
            <div
              key={cfg.id}
              className={`rounded-[20px] border p-4 sm:p-5 transition-colors ${
                cfg.enabled ? 'border-[#e5e8ec] bg-white' : 'border-[#eceff3] bg-[#f8f9fb] opacity-70'
              }`}
            >
              <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex items-start gap-3.5 min-w-0">
                  <div className="flex h-10 w-10 shrink-0 flex-col items-center justify-center rounded-xl bg-[#f0f4f9] text-[#0b57d0] font-display text-[14px] font-bold tabular-nums">
                    #{index + 1}
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-display text-[15.5px] font-semibold text-[#1f1f1f]">
                        {cfg.name}
                      </h3>
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#f0f4f9] px-2.5 py-0.5 font-mono text-[11.5px] text-[#444746]">
                        <Cpu className="h-3 w-3" aria-hidden="true" />
                        {cfg.model}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                          cfg.quotaStatus === 'quota_limited' || isCooling
                            ? 'bg-[#fef7e0] text-[#9a6700]'
                            : cfg.quotaStatus === 'error'
                            ? 'bg-[#fce8e6] text-[#b3261e]'
                            : 'bg-[#e6f4ea] text-[#0c6b3a]'
                        }`}
                      >
                        {cfg.quotaStatus === 'quota_limited' || isCooling
                          ? 'Quota Limited · Cooldown'
                          : cfg.quotaStatus === 'error'
                          ? 'Needs Check'
                          : 'Active'}
                      </span>
                    </div>
                    <p className="mt-1 text-[12.5px] text-[#5f6368]">
                      {cfg.notes || meta?.bestFor || 'Automatic fallback model'}
                    </p>
                    {cfg.lastError && (
                      <p className="mt-1 text-[12px] text-[#b3261e]">
                        Last error: {cfg.lastError}
                      </p>
                    )}

                    <div className="mt-2.5 flex flex-wrap items-center gap-4 text-[12px] text-[#5f6368] tabular-nums">
                      <span>
                        Usage today: <strong className="text-[#1f1f1f]">{cfg.requestsToday || 0}</strong> /{' '}
                        {cfg.dailyLimitHint} ({usagePct}%)
                      </span>
                      {cfg.lastUsedAt && (
                        <span>
                          Last used: {new Date(cfg.lastUsedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      )}
                    </div>
                    <div className="mt-1.5 h-1.5 w-full max-w-xs overflow-hidden rounded-full bg-[#eef2f6]">
                      <div
                        className={`h-full rounded-full ${
                          usagePct >= 90 ? 'bg-[#b3261e]' : usagePct >= 70 ? 'bg-[#e37400]' : 'bg-[#0b57d0]'
                        }`}
                        style={{ width: `${usagePct}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <select
                    value={cfg.useCase}
                    onChange={(e) => handleChangeUseCase(cfg.id, e.target.value as AiUseCase)}
                    aria-label={`Use case for ${cfg.name}`}
                    className="h-8 rounded-full border border-[#dce2ea] bg-white px-3 text-[12px] text-[#1f1f1f] outline-none focus:border-[#0b57d0]"
                  >
                    {(Object.keys(USE_CASE_LABELS) as AiUseCase[]).map((k) => (
                      <option key={k} value={k}>
                        {USE_CASE_LABELS[k]}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    disabled={index === 0}
                    onClick={() => handleMove(index, -1)}
                    title="Move up priority"
                    className="flex h-8 w-8 items-center justify-center rounded-full border border-[#dce2ea] text-[#444746] hover:bg-[#f0f4f9] disabled:opacity-35"
                  >
                    <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    disabled={index === sortedConfigs.length - 1}
                    onClick={() => handleMove(index, 1)}
                    title="Move down priority"
                    className="flex h-8 w-8 items-center justify-center rounded-full border border-[#dce2ea] text-[#444746] hover:bg-[#f0f4f9] disabled:opacity-35"
                  >
                    <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>

                  {cfg.quotaStatus !== 'active' && (
                    <button
                      type="button"
                      onClick={() => handleResetStatus(cfg.id)}
                      title="Clear cooldown and mark Active"
                      className="flex h-8 w-8 items-center justify-center rounded-full border border-[#dce2ea] text-[#0b57d0] hover:bg-[#e8f0fe]"
                    >
                      <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => handleToggleEnabled(cfg.id)}
                    className={`h-8 rounded-full px-3 text-[12px] font-medium transition-colors ${
                      cfg.enabled
                        ? 'bg-[#e6f4ea] text-[#0c6b3a] hover:bg-[#d2ebd9]'
                        : 'bg-[#f0f4f9] text-[#5f6368] hover:bg-[#e2e8f0]'
                    }`}
                  >
                    {cfg.enabled ? 'Enabled' : 'Disabled'}
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDelete(cfg.id)}
                    title="Delete configuration"
                    className="flex h-8 w-8 items-center justify-center rounded-full text-[#5f6368] hover:bg-[#fce8e6] hover:text-[#b3261e]"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#e5e8ec] bg-[#f8fafd] px-4 py-3 text-[12.5px] text-[#5f6368]">
        <span>
          Models automatically use your workspace&rsquo;s server-side Gemini secret configured in{' '}
          <strong className="text-[#1f1f1f]">Settings &gt; Secrets</strong>. No API keys are entered or stored here.
        </span>
        <button
          type="button"
          onClick={() => {
            persist(createDefaultAiLlms());
            showToast('Restored default free-quota rotation');
          }}
          className="font-medium text-[#0b57d0] hover:underline whitespace-nowrap"
        >
          Restore Defaults
        </button>
      </div>
    </div>
  );
}

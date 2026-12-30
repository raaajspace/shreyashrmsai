import { workspaceStorage } from './workspaceStorage';
import type { AiLlmConfig, AiModelId, AiUseCase } from '../types/employee';

export const AI_LLMS_STORAGE_KEY = 'shreyas_hrms_ai_llms_v1';

export const AI_MODEL_CATALOG: Array<{
  id: AiModelId;
  label: string;
  tier: string;
  bestFor: string;
}> = [
  {id:'gemini-3.5-flash-lite',label:'Gemini 3.5 Flash-Lite',tier:'Fast text',bestFor:'HR messages, email, summaries'},
  {id:'gemini-3.8-flash',label:'Gemini 3.8 Flash',tier:'Fallback & extraction',bestFor:'Document scanning and more complex writing'},
];

export function createDefaultAiLlms(): AiLlmConfig[] {
  const today = new Date().toISOString().slice(0, 10);
  return [
    {
      id: 'ai-cfg-primary-helium',
      name: 'Primary Writer — Flash-Lite',
      provider: 'Gemini',
      model: 'gemini-3.5-flash-lite',
      priority: 1,
      enabled: true,
      useCase: 'all',
      dailyLimitHint: 500,
      requestsToday: 0,
      lastResetDate: today,
      quotaStatus: 'active',
      notes: 'Default fast model for HR communications, Content Writer, and Letters.',
    },
    {
      id: 'ai-cfg-doc-hydrogen',
      name: 'Document Scanner — Flash',
      provider: 'Gemini',
      model: 'gemini-3.8-flash',
      priority: 2,
      enabled: true,
      useCase: 'scan',
      dailyLimitHint: 250,
      requestsToday: 0,
      lastResetDate: today,
      quotaStatus: 'active',
      notes: 'Prioritized for PDF/image resume & insurance card scanning; also acts as backup writer.',
    },
    {
      id: 'ai-cfg-fallback-lite',
      name: 'Fallback Reserve — Flash',
      provider: 'Gemini',
      model: 'gemini-3.8-flash',
      priority: 3,
      enabled: true,
      useCase: 'all',
      dailyLimitHint: 1000,
      requestsToday: 0,
      lastResetDate: today,
      quotaStatus: 'active',
      notes: 'Automatic backup whenever primary free quota hits rate limits (429).',
    },
  ];
}

export function loadAiLlmConfigs(): AiLlmConfig[] {
  const today = new Date().toISOString().slice(0, 10);
  try {
    const raw = workspaceStorage.getItem(AI_LLMS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AiLlmConfig[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.map((cfg) => {
          const isNewDay = cfg.lastResetDate !== today;
          return {
            ...cfg,
            model:cfg.model==='gemini-helium'?'gemini-3.5-flash-lite':cfg.model==='gemini-4-hydrogen'?'gemini-3.8-flash':cfg.model,
            requestsToday: isNewDay ? 0 : cfg.requestsToday || 0,
            lastResetDate: today,
            quotaStatus:
              isNewDay && cfg.quotaStatus === 'quota_limited' ? 'active' : cfg.quotaStatus,
            cooldownUntil: isNewDay ? undefined : cfg.cooldownUntil,
          };
        });
      }
    }
  } catch {
    // Fallback
  }
  return createDefaultAiLlms();
}

export function saveAiLlmConfigs(configs: AiLlmConfig[]): void {
  try {
    workspaceStorage.setItem(AI_LLMS_STORAGE_KEY, JSON.stringify(configs));
  } catch {
    // Ignore storage errors
  }
}

export function getActiveModelChain(useCase: AiUseCase): AiModelId[] {
  const configs = loadAiLlmConfigs();
  const now = Date.now();

  const enabled = configs
    .filter((c) => c.enabled)
    .sort((a, b) => a.priority - b.priority);

  const isCooling = (c: AiLlmConfig) =>
    Boolean(c.cooldownUntil && new Date(c.cooldownUntil).getTime() > now);

  // Prefer matching use-case first, then 'all', then any remaining enabled configs
  const matchedReady = enabled.filter(
    (c) => (c.useCase === useCase || c.useCase === 'all') && !isCooling(c)
  );
  const otherReady = enabled.filter(
    (c) => c.useCase !== useCase && c.useCase !== 'all' && !isCooling(c)
  );
  const coolingFallback = enabled.filter((c) => isCooling(c));

  const ordered = [...matchedReady, ...otherReady, ...coolingFallback];
  const uniqueModels: AiModelId[] = [];
  for (const cfg of ordered) {
    if (!uniqueModels.includes(cfg.model)) {
      uniqueModels.push(cfg.model);
    }
  }

  return uniqueModels.length > 0
    ? uniqueModels
    : ['gemini-3.5-flash-lite','gemini-3.8-flash'];
}

export function recordAiUsageTelemetry(params: {
  modelUsed?: string;
  fallbackTrail?: Array<{ model: string; status: string; error?: string }>;
}) {
  const today = new Date().toISOString().slice(0, 10);
  const configs = loadAiLlmConfigs();
  const nowIso = new Date().toISOString();
  const cooldownIso = new Date(Date.now() + 10 * 60 * 1000).toISOString(); // 10 min cooldown on 429

  const updated = configs.map((cfg) => {
    const trailEntry = params.fallbackTrail?.find((t) => t.model === cfg.model);
    if (trailEntry && trailEntry.status === 'quota_limited') {
      return {
        ...cfg,
        quotaStatus: 'quota_limited' as const,
        cooldownUntil: cooldownIso,
        lastError: trailEntry.error || 'Free quota / rate limit reached (429)',
        lastUsedAt: nowIso,
      };
    }
    if (trailEntry && trailEntry.status === 'error') {
      return {
        ...cfg,
        quotaStatus: 'error' as const,
        lastError: trailEntry.error || 'Request error',
        lastUsedAt: nowIso,
      };
    }
    if (params.modelUsed && cfg.model === params.modelUsed) {
      return {
        ...cfg,
        requestsToday: (cfg.lastResetDate === today ? cfg.requestsToday : 0) + 1,
        lastResetDate: today,
        quotaStatus: 'active' as const,
        cooldownUntil: undefined,
        lastError: undefined,
        lastUsedAt: nowIso,
      };
    }
    return cfg;
  });

  saveAiLlmConfigs(updated);
  window.dispatchEvent(new CustomEvent('shreyas-ai-llms-updated'));
}

export interface AiGenerateResponse {
  text: string;
  modelUsed: string;
  fallbackTrail: Array<{ model: string; status: string; error?: string }>;
}

export async function generateAiText(params: {
  prompt: string;
  systemInstruction?: string;
  useCase?: AiUseCase;
}): Promise<AiGenerateResponse> {
  const modelChain = getActiveModelChain(params.useCase || 'content-writer');
  const response = await fetch('/api/ai-generate', {
    method: 'POST',
    signal:AbortSignal.timeout(42000),
    headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'ShreyasHRMS' },
    body: JSON.stringify({
      prompt: params.prompt,
      systemInstruction: params.systemInstruction,
      modelChain,
    }),
  }).catch(e=>{throw Error(e.name==='TimeoutError'||e.name==='AbortError'?'AI generation timed out. Try again or check the Gemini model and quota in Hostinger.':'Could not reach the HRMS AI service. Check connectivity.');});
  const body = (await response.json().catch(() => ({}))) as Partial<AiGenerateResponse> & {
    error?: string;
  };
  recordAiUsageTelemetry({
    modelUsed: body.modelUsed,
    fallbackTrail: body.fallbackTrail,
  });
  if (!response.ok || !String(body.text||'').trim()) {
    throw new Error(body.error || 'Unable to generate content with configured AI models.');
  }
  return {
    text: String(body.text || '').trim(),
    modelUsed: String(body.modelUsed || modelChain[0]),
    fallbackTrail: Array.isArray(body.fallbackTrail) ? body.fallbackTrail : [],
  };
}

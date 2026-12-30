import { workspaceStorage } from '../utils/workspaceStorage';
import { useEffect,useState } from 'react';
import {
  CheckCircle2,
  Copy,
  History,
  Mail,
  MessageCircle,
  Sparkles,
  Trash2,
  Wand2,
} from 'lucide-react';
import type { Employee } from '../types/employee';
import { generateAiText } from '../utils/aiRouter';
import { buildMailtoHref, buildWhatsAppHref, getFullName } from '../utils/hrms';

interface ContentWriterViewProps {
  employees: Employee[];
}

interface SavedDraft {
  id: string;
  title: string;
  channel: string;
  content: string;
  modelUsed: string;
  createdAt: string;
}

const WRITER_DRAFTS_KEY = 'shreyas_hrms_writer_drafts_v1';

function loadDrafts(): SavedDraft[] {
  try {
    const raw = workspaceStorage.getItem(WRITER_DRAFTS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as SavedDraft[];
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // Fallback
  }
  return [];
}

const PRESETS = [
  {
    id: 'whatsapp-bday',
    label: 'Birthday Wish',
    channel: 'WhatsApp',
    tone: 'Warm & Energetic',
    prompt: 'Write a warm, joyful birthday WhatsApp message from the Shreyas Media Squad with light tasteful emojis and crisp formatting.',
  },
  {
    id: 'whatsapp-anniv',
    label: 'Work Anniversary',
    channel: 'WhatsApp',
    tone: 'Appreciative',
    prompt: 'Write a heartfelt work anniversary appreciation message celebrating a Shreyas Media team member’s milestone and impact.',
  },
  {
    id: 'festival-wish',
    label: 'Festival Wish',
    channel: 'WhatsApp',
    tone: 'Festive & Warm',
    prompt: 'Write a warm festival greeting and holiday schedule note from the Shreyas Media HR team.',
  },
  {
    id: 'welcome-email',
    label: 'New Joiner Welcome',
    channel: 'Email',
    tone: 'Friendly & Professional',
    prompt: 'Write an exciting first-day welcome email introducing our newest Shreyas Media Squad member to the entire team.',
  },
  {
    id: 'payroll-note',
    label: 'Payroll & Payslip Note',
    channel: 'Email',
    tone: 'Formal & Crisp',
    prompt: 'Write a polite HR email informing the employee that their monthly payslip has been generated and shared, inviting them to reach out for any queries.',
  },
  {
    id: 'insurance-reminder',
    label: 'Insurance / KYC Reminder',
    channel: 'WhatsApp',
    tone: 'Helpful & Clear',
    prompt: 'Write a friendly reminder asking squad members to share their updated KYC documents and health insurance nominee details by Friday.',
  },
  {
    id: 'policy-email',
    label: 'Policy Announcement',
    channel: 'Email',
    tone: 'Formal & Crisp',
    prompt: 'Write a concise internal policy announcement email covering updated attendance expectations, payroll cutoff dates, and leave approval flow.',
  },
  {
    id: 'jd-writer',
    label: 'Job Description',
    channel: 'Document',
    tone: 'Professional & Engaging',
    prompt: 'Write a punchy, agency-style Job Description for a Creative Video Editor at Shreyas Media with responsibilities, skills, and perks.',
  },
  {
    id: 'appreciation',
    label: 'Spot Appreciation',
    channel: 'Announcement',
    tone: 'Appreciative',
    prompt: 'Write a celebratory Slack/WhatsApp group shoutout recognizing an employee for delivering a tough client campaign ahead of schedule.',
  },
];

export function ContentWriterView({ employees }: ContentWriterViewProps) {
  const [channel, setChannel] = useState<'WhatsApp' | 'Email' | 'Announcement' | 'Document'>('WhatsApp');
  const [tone, setTone] = useState('Warm & Professional');
  const [language, setLanguage] = useState('English');
  const [length, setLength] = useState<'Short' | 'Medium' | 'Detailed'>('Medium');
  const [recipientId, setRecipientId] = useState('');
  const [prompt, setPrompt] = useState(
    'Write a warm WhatsApp message celebrating our team member’s birthday from the Shreyas Media Squad.'
  );
  const [output, setOutput] = useState('');
  const [modelUsed, setModelUsed] = useState('');
  const [fallbackNote, setFallbackNote] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const [savedDrafts, setSavedDrafts] = useState<SavedDraft[]>(() => loadDrafts());
  const [showHistory, setShowHistory] = useState(false);
  useEffect(()=>{const refresh=()=>setSavedDrafts(loadDrafts());window.addEventListener('workspace-extras-refreshed',refresh);return()=>window.removeEventListener('workspace-extras-refreshed',refresh);},[]);

  const recipient = employees.find((e) => e.id === recipientId) || null;

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? '' : cur)), 3000);
  };

  const persistDraft = (entry: SavedDraft) => {
    const next = [entry, ...savedDrafts];
    setSavedDrafts(next);
    try {
      workspaceStorage.setItem(WRITER_DRAFTS_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota
    }
  };

  const runAi = async (customPrompt?: string, label = 'Draft') => {
    const finalPrompt = (customPrompt ?? prompt).trim();
    if (!finalPrompt) {
      setError('Enter a brief description of what you want to write.');
      return;
    }
    setLoading(true);
    setError('');
    setFallbackNote('');
    try {
      const recipientContext = recipient
        ? `\nPersonalize for: ${getFullName(recipient)} (Squad ID: ${recipient.squadId}, Nickname: ${recipient.nickname || 'N/A'}, Role: ${recipient.designation}, Dept: ${recipient.department}, Entity: ${recipient.entity}).`
        : '';

      const res = await generateAiText({
        useCase: channel === 'WhatsApp' ? 'messaging' : 'content-writer',
        systemInstruction: `You are the universal HR & communications writer for Shreyas Media. Write a ready-to-send ${channel} in ${language}, length: ${length}, tone: "${tone}". Return only the final polished text with clean spacing and zero meta commentary.`,
        prompt: `${finalPrompt}${recipientContext}`,
      });
      setOutput(res.text);
      setModelUsed(res.modelUsed);
      if (res.fallbackTrail.length > 1) {
        setFallbackNote(
          `Auto-switched to ${res.modelUsed} after ${res.fallbackTrail.length - 1} free-quota fallback.`
        );
      }
      persistDraft({
        id: `wd-${Date.now()}`,
        title: `${label} · ${recipient ? getFullName(recipient) : channel}`,
        channel,
        content: res.text,
        modelUsed: res.modelUsed,
        createdAt: new Date().toISOString(),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate content.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async () => {
    if (!output) return;
    try {
      await navigator.clipboard.writeText(output);
      showToast('Copied to clipboard');
    } catch {
      showToast('Could not copy message.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[13px] text-[#5f6368]">Content AI · Writer</p>
          <h1 className="mt-1 font-display text-[28px] font-medium tracking-[-0.02em] text-[#1f1f1f] sm:text-[32px]">
            Universal AI Writer
          </h1>
          <p className="mt-1 text-[15px] text-[#5f6368]">
            Write, rewrite, shorten, polish, and translate HR emails, WhatsApp wishes, letters, job descriptions, and announcements — automatically routed through your free-quota AI LLMs.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowHistory((v) => !v)}
          className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#d6dce4] bg-white px-4 text-[13px] font-medium text-[#444746] hover:bg-[#f0f4f9] whitespace-nowrap shrink-0"
        >
          <History className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{showHistory ? 'Hide History' : `Recent Drafts (${savedDrafts.length})`}</span>
        </button>
      </div>

      {toast && (
        <div className="flex items-center gap-2 rounded-2xl border border-[#cdebd6] bg-[#f2fbf5] px-4 py-2.5 text-[13.5px] font-medium text-[#0c6b3a]">
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{toast}</span>
        </div>
      )}

      {/* Smart Presets */}
      <div className="flex flex-wrap gap-2">
        {PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => {
              setChannel(p.channel as 'WhatsApp' | 'Email' | 'Announcement' | 'Document');
              setTone(p.tone);
              setPrompt(p.prompt);
            }}
            className="h-8 rounded-full border border-[#dce2ea] bg-white px-3.5 text-[12.5px] font-medium text-[#444746] hover:border-[#0b57d0] hover:text-[#0b57d0]"
          >
            {p.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Controls */}
        <section className="space-y-4 rounded-[20px] border border-[#e5e8ec] bg-white p-5 lg:col-span-5">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[12px] font-medium text-[#5f6368]">Format / Channel</label>
              <select
                value={channel}
                onChange={(e) =>
                  setChannel(e.target.value as 'WhatsApp' | 'Email' | 'Announcement' | 'Document')
                }
                className="mt-1 h-10 w-full rounded-xl border border-[#dce2ea] bg-white px-3 text-[13px] outline-none focus:border-[#0b57d0]"
              >
                <option value="WhatsApp">WhatsApp</option>
                <option value="Email">Email</option>
                <option value="Announcement">Team Announcement</option>
                <option value="Document">HR Document / JD</option>
              </select>
            </div>
            <div>
              <label className="text-[12px] font-medium text-[#5f6368]">Tone</label>
              <select
                value={tone}
                onChange={(e) => setTone(e.target.value)}
                className="mt-1 h-10 w-full rounded-xl border border-[#dce2ea] bg-white px-3 text-[13px] outline-none focus:border-[#0b57d0]"
              >
                <option>Warm &amp; Professional</option>
                <option>Warm &amp; Energetic</option>
                <option>Formal &amp; Crisp</option>
                <option>Appreciative</option>
                <option>Festive &amp; Warm</option>
                <option>Empathetic</option>
                <option>Executive &amp; Concise</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[12px] font-medium text-[#5f6368]">Length</label>
              <select
                value={length}
                onChange={(e) => setLength(e.target.value as 'Short' | 'Medium' | 'Detailed')}
                className="mt-1 h-10 w-full rounded-xl border border-[#dce2ea] bg-white px-3 text-[13px] outline-none focus:border-[#0b57d0]"
              >
                <option value="Short">Short &amp; Crisp</option>
                <option value="Medium">Balanced</option>
                <option value="Detailed">Detailed</option>
              </select>
            </div>
            <div>
              <label className="text-[12px] font-medium text-[#5f6368]">Language</label>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="mt-1 h-10 w-full rounded-xl border border-[#dce2ea] bg-white px-3 text-[13px] outline-none focus:border-[#0b57d0]"
              >
                <option value="English">English</option>
                <option value="Telugu (English Script)">Tanglish / Telugu</option>
                <option value="Hindi (English Script)">Hinglish / Hindi</option>
                <option value="Formal Indian English">Formal Indian English</option>
              </select>
            </div>
          </div>

          <div>
            <label className="text-[12px] font-medium text-[#5f6368]">
              Personalize for Employee (Optional)
            </label>
            <select
              value={recipientId}
              onChange={(e) => setRecipientId(e.target.value)}
              className="mt-1 h-10 w-full rounded-xl border border-[#dce2ea] bg-white px-3 text-[13px] outline-none focus:border-[#0b57d0]"
            >
              <option value="">General / Entire Squad</option>
              {employees
                .filter((e) => e.status === 'Active')
                .map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {getFullName(emp)} ({emp.squadId} · {emp.entity})
                  </option>
                ))}
            </select>
          </div>

          <div>
            <label className="text-[12px] font-medium text-[#5f6368]">Prompt / Draft Instructions</label>
            <textarea
              rows={5}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Tell AI what to write, or paste rough notes to turn into polished copy..."
              className="mt-1 w-full rounded-xl border border-[#dce2ea] p-3 text-[13.5px] leading-relaxed outline-none focus:border-[#0b57d0]"
            />
          </div>

          {error && <p className="text-[12.5px] text-[#b3261e]">{error}</p>}

          <button
            type="button"
            disabled={loading}
            onClick={() => void runAi()}
            className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-full bg-[#0b57d0] px-5 text-[13.5px] font-medium text-white hover:bg-[#0842a0] disabled:opacity-50"
          >
            <Sparkles className={`h-4 w-4 ${loading ? 'animate-pulse' : ''}`} aria-hidden="true" />
            <span>{loading ? 'Writing with AI…' : 'Generate Content'}</span>
          </button>
        </section>

        {/* Output + Quick Refine Tools */}
        <section className="flex flex-col rounded-[20px] border border-[#e5e8ec] bg-white p-5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#eceff3] pb-3.5">
            <div>
              <h2 className="font-display text-[17px] font-medium text-[#1f1f1f]">
                Generated Copy
              </h2>
              {modelUsed && (
                <p className="text-[12px] text-[#5f6368]">
                  Via <span className="font-mono text-[#0b57d0]">{modelUsed}</span>
                  {fallbackNote ? ` · ${fallbackNote}` : ''}
                </p>
              )}
            </div>

            {output && (
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => void handleCopy()}
                  className="inline-flex h-8 items-center gap-1 rounded-full border border-[#d6dce4] px-3 text-[12px] font-medium text-[#444746] hover:bg-[#f0f4f9]"
                >
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Copy</span>
                </button>
                <a
                  href={buildWhatsAppHref(recipient?.whatsapp || recipient?.phone || '', output)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-8 items-center gap-1 rounded-full bg-[#e6f4ea] px-3 text-[12px] font-medium text-[#137333] hover:bg-[#d2ebd9]"
                >
                  <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>WhatsApp</span>
                </a>
                <a
                  href={buildMailtoHref(
                    recipient?.companyEmail || recipient?.email || '',
                    `Shreyas Media — ${channel}`,
                    output
                  )}
                  className="inline-flex h-8 items-center gap-1 rounded-full bg-[#e8f0fe] px-3 text-[12px] font-medium text-[#0b57d0] hover:bg-[#d3e3fd]"
                >
                  <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Email</span>
                </a>
              </div>
            )}
          </div>

          <textarea
            value={output}
            onChange={(e) => setOutput(e.target.value)}
            placeholder="Generated text appears here — edit freely, or use the quick refine actions below."
            className="mt-4 flex-1 min-h-[260px] w-full rounded-xl border border-[#eceff3] bg-[#fafbfd] p-4 text-[14px] leading-relaxed text-[#1f1f1f] outline-none focus:border-[#0b57d0]"
          />

          {output && (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 text-[12px] font-medium text-[#5f6368]">
                <Wand2 className="h-3.5 w-3.5" aria-hidden="true" />
                Refine:
              </span>
              {[
                { label: 'Make Shorter', instr: 'Rewrite the following to be tighter and shorter (under 60% length) while keeping the warmth and key details:' },
                { label: 'More Formal', instr: 'Rewrite the following in a crisp, polished executive HR tone:' },
                { label: 'More Friendly', instr: 'Rewrite the following to sound warmer, friendlier, and more celebratory:' },
                { label: 'Fix Grammar', instr: 'Proofread and polish the grammar and clarity of the following without changing its voice:' },
                { label: 'Add Bullet Points', instr: 'Restructure the following cleanly using concise bullet points:' },
              ].map((btn) => (
                <button
                  key={btn.label}
                  type="button"
                  disabled={loading}
                  onClick={() => void runAi(`${btn.instr}\n\n${output}`, btn.label)}
                  className="h-7 rounded-full border border-[#dce2ea] bg-white px-3 text-[11.5px] font-medium text-[#444746] hover:border-[#0b57d0] hover:text-[#0b57d0] disabled:opacity-45"
                >
                  {btn.label}
                </button>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Recent Drafts Drawer */}
      {showHistory && (
        <section className="rounded-[20px] border border-[#e5e8ec] bg-white p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-[16px] font-semibold text-[#1f1f1f]">
              Recent AI Drafts
            </h3>
            {savedDrafts.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setSavedDrafts([]);
                  workspaceStorage.removeItem(WRITER_DRAFTS_KEY);
                }}
                className="text-[12px] text-[#5f6368] hover:text-[#b3261e]"
              >
                Clear All
              </button>
            )}
          </div>
          {savedDrafts.length === 0 ? (
            <p className="text-[13px] text-[#5f6368]">No saved drafts yet.</p>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
              {savedDrafts.map((d) => (
                <div
                  key={d.id}
                  className="flex flex-col rounded-xl border border-[#eceff3] bg-[#fafbfd] p-3.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-semibold text-[#1f1f1f]">{d.title}</p>
                      <p className="text-[11px] font-mono text-[#5f6368]">{d.modelUsed}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const next = savedDrafts.filter((x) => x.id !== d.id);
                        setSavedDrafts(next);
                        try {
                          workspaceStorage.setItem(WRITER_DRAFTS_KEY, JSON.stringify(next));
                        } catch {
                          // Ignore
                        }
                      }}
                      className="text-[#9aa0a6] hover:text-[#b3261e]"
                      aria-label="Delete draft"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                  <p className="mt-2 line-clamp-3 text-[12px] text-[#444746]">{d.content}</p>
                  <button
                    type="button"
                    onClick={() => setOutput(d.content)}
                    className="mt-3 w-fit text-[12px] font-medium text-[#0b57d0] hover:underline"
                  >
                    Load into editor
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}

import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  CheckCircle2,
  Copy,
  Mail,
  MessageCircle,
  Sparkles,
  X,
} from 'lucide-react';
import type { Employee } from '../types/employee';
import { generateAiText } from '../utils/aiRouter';
import { buildMailtoHref, buildWhatsAppHref, getFullName } from '../utils/hrms';

interface AiQuickWriterDrawerProps {
  employees: Employee[];
}

export function AiQuickWriterDrawer({ employees }: AiQuickWriterDrawerProps) {
  const [open, setOpen] = useState(false);
  const [channel, setChannel] = useState<'WhatsApp' | 'Email'>('WhatsApp');
  const [recipientId, setRecipientId] = useState('');
  const [prompt, setPrompt] = useState('');
  const [output, setOutput] = useState('');
  const [modelUsed, setModelUsed] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  const recipient = employees.find((e) => e.id === recipientId) || null;

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  const handleGenerate = async () => {
    if (!prompt.trim()) return;
    setLoading(true);
    setError('');
    try {
      const ctx = recipient
        ? `\nEmployee: ${getFullName(recipient)} (${recipient.squadId}, ${recipient.designation}, ${recipient.entity}).`
        : '';
      const res = await generateAiText({
        useCase: 'messaging',
        systemInstruction: `You are Shreyas Media's quick HR assistant. Write a concise, warm, ready-to-send ${channel} message. Return only the message text.`,
        prompt: `${prompt.trim()}${ctx}`,
      });
      setOutput(res.text);
      setModelUsed(res.modelUsed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate message.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async () => {
    if (!output) return;
    try {
      await navigator.clipboard.writeText(output);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore
    }
  };

  return (
    <>
      {/* Floating Universal Trigger */}
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="fixed bottom-5 right-5 z-40 inline-flex h-11 items-center gap-2 rounded-full bg-[#0b57d0] px-4 text-[13.5px] font-medium text-white shadow-[0_8px_24px_rgba(11,87,208,0.28)] hover:bg-[#0842a0] transition-transform active:scale-95 print:hidden"
        aria-label="Open quick AI Writer"
      >
        <Sparkles className="h-4 w-4" aria-hidden="true" />
        <span className="hidden sm:inline">AI Writer</span>
      </button>

      {/* Slide-out Quick Drawer */}
      <AnimatePresence>
        {open && (
          <div className="fixed inset-0 z-50 flex justify-end print:hidden" role="dialog" aria-modal="true" aria-label="Quick AI Writer">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setOpen(false)}
              className="fixed inset-0 bg-[#1f1f1f]/30"
            />
            <motion.aside
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', stiffness: 360, damping: 34 }}
              className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-[#e5e8ec] bg-white shadow-[0_0_48px_rgba(31,31,31,0.16)]"
            >
              <div className="flex items-center justify-between border-b border-[#eceff3] px-5 py-4">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-[#0b57d0]" aria-hidden="true" />
                  <h2 className="font-display text-[17px] font-semibold text-[#1f1f1f]">
                    Quick AI Writer
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="flex h-8 w-8 items-center justify-center rounded-full text-[#5f6368] hover:bg-[#f0f4f9]"
                  aria-label="Close quick writer"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-5 space-y-4">
                <p className="text-[12.5px] text-[#5f6368]">
                  Draft a WhatsApp message or Email from any screen using your automatic free-quota AI LLM chain.
                </p>

                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setChannel('WhatsApp')}
                    className={`h-9 rounded-full text-[13px] font-medium transition-colors ${
                      channel === 'WhatsApp'
                        ? 'bg-[#e6f4ea] text-[#137333]'
                        : 'border border-[#dce2ea] text-[#5f6368]'
                    }`}
                  >
                    WhatsApp
                  </button>
                  <button
                    type="button"
                    onClick={() => setChannel('Email')}
                    className={`h-9 rounded-full text-[13px] font-medium transition-colors ${
                      channel === 'Email'
                        ? 'bg-[#e8f0fe] text-[#0b57d0]'
                        : 'border border-[#dce2ea] text-[#5f6368]'
                    }`}
                  >
                    Email
                  </button>
                </div>

                <div>
                  <label className="text-[12px] font-medium text-[#5f6368]">
                    Employee (Optional)
                  </label>
                  <select
                    value={recipientId}
                    onChange={(e) => setRecipientId(e.target.value)}
                    className="mt-1 h-9 w-full rounded-xl border border-[#dce2ea] bg-white px-3 text-[13px] outline-none focus:border-[#0b57d0]"
                  >
                    <option value="">General message</option>
                    {employees
                      .filter((e) => e.status === 'Active')
                      .map((emp) => (
                        <option key={emp.id} value={emp.id}>
                          {getFullName(emp)} ({emp.squadId})
                        </option>
                      ))}
                  </select>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {[
                    'Birthday wish',
                    'Payslip shared note',
                    'KYC doc reminder',
                    'Interview invite',
                    'Work anniversary note',
                  ].map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => setPrompt(`Write a ${chip.toLowerCase()} for Shreyas Media.`)}
                      className="rounded-full bg-[#f0f4f9] px-2.5 py-1 text-[11.5px] font-medium text-[#444746] hover:bg-[#d3e3fd] hover:text-[#0b57d0]"
                    >
                      {chip}
                    </button>
                  ))}
                </div>

                <div>
                  <label className="text-[12px] font-medium text-[#5f6368]">What do you need?</label>
                  <textarea
                    rows={3}
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    placeholder="e.g. Remind to upload PAN card before Friday payroll..."
                    className="mt-1 w-full rounded-xl border border-[#dce2ea] p-3 text-[13px] outline-none focus:border-[#0b57d0]"
                  />
                </div>

                {error && <p className="text-[12px] text-[#b3261e]">{error}</p>}

                <button
                  type="button"
                  disabled={loading || !prompt.trim()}
                  onClick={() => void handleGenerate()}
                  className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-full bg-[#0b57d0] text-[13.5px] font-medium text-white hover:bg-[#0842a0] disabled:opacity-45"
                >
                  <Sparkles className={`h-4 w-4 ${loading ? 'animate-pulse' : ''}`} aria-hidden="true" />
                  <span>{loading ? 'Drafting…' : 'Draft with AI'}</span>
                </button>

                {output && (
                  <div className="space-y-2.5 pt-2 border-t border-[#eceff3]">
                    <div className="flex items-center justify-between text-[11.5px] text-[#5f6368]">
                      <span>Draft ready</span>
                      {modelUsed && <span className="font-mono text-[#0b57d0]">{modelUsed}</span>}
                    </div>
                    <textarea
                      rows={6}
                      value={output}
                      onChange={(e) => setOutput(e.target.value)}
                      className="w-full rounded-xl border border-[#dce2ea] bg-[#fafbfd] p-3 text-[13px] leading-relaxed outline-none focus:border-[#0b57d0]"
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleCopy()}
                        className="inline-flex h-8 items-center gap-1 rounded-full border border-[#d6dce4] px-3 text-[12px] font-medium text-[#444746] hover:bg-[#f0f4f9]"
                      >
                        {copied ? (
                          <CheckCircle2 className="h-3.5 w-3.5 text-[#0c6b3a]" aria-hidden="true" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        <span>{copied ? 'Copied' : 'Copy'}</span>
                      </button>
                      <a
                        href={buildWhatsAppHref(recipient?.whatsapp || recipient?.phone || '', output)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-8 items-center gap-1 rounded-full bg-[#e6f4ea] px-3 text-[12px] font-medium text-[#137333]"
                      >
                        <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>WhatsApp</span>
                      </a>
                      <a
                        href={buildMailtoHref(
                          recipient?.companyEmail || recipient?.email || '',
                          'Shreyas Media Update',
                          output
                        )}
                        className="inline-flex h-8 items-center gap-1 rounded-full bg-[#e8f0fe] px-3 text-[12px] font-medium text-[#0b57d0]"
                      >
                        <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Email</span>
                      </a>
                    </div>
                  </div>
                )}
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}

import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  CheckCircle2,
  Copy,
  ExternalLink,
  FileText,
  Mail,
  MessageCircle,
  Pencil,
  Plus,
  Printer,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type {
  Employee,
  EntityRecord,
  LetterCategory,
  LetterTemplate,
} from '../types/employee';
import {
  buildMailtoHref,
  buildWhatsAppHref,
  formatDate,
  formatINR,
  getFullName,
} from '../utils/hrms';
import { generateAiText } from '../utils/aiRouter';
import {
  LETTER_CATEGORIES,
  LETTER_PLACEHOLDERS,
  isSafeHttpUrl,
} from '../utils/letterDefaults';
import { CustomFieldsSection, CustomizeFieldsButton } from './CustomFieldsSection';
import { buildRecordKey } from '../utils/customFields';

interface LettersViewProps {
  templates: LetterTemplate[];
  employees: Employee[];
  entities: EntityRecord[];
  actorName: string;
  onAddTemplate: (template: Omit<LetterTemplate, 'id' | 'updatedAt' | 'updatedBy'>) => void;
  onUpdateTemplate: (
    id: string,
    patch: Omit<LetterTemplate, 'id' | 'updatedAt' | 'updatedBy'>
  ) => void;
  onDeleteTemplate: (id: string) => void;
}

function interpolateLetter(content: string, emp: Employee | null): string {
  const todayStr = formatDate(new Date().toISOString().slice(0, 10));
  if (!emp) return content;
  const map: Record<string, string> = {
    '{{EMPLOYEE_NAME}}': getFullName(emp),
    '{{SQUAD_ID}}': emp.squadId || 'PENDING',
    '{{DESIGNATION}}': emp.designation || '—',
    '{{DEPARTMENT}}': emp.department || '—',
    '{{ENTITY_NAME}}': emp.entity || 'Shreyas Media',
    '{{JOINING_DATE}}': emp.joiningDate ? formatDate(emp.joiningDate) : '—',
    '{{EXIT_DATE}}': emp.exitDate ? formatDate(emp.exitDate) : todayStr,
    '{{GROSS_SALARY}}': formatINR(emp.salaryConfig.grossSalary || 0),
    '{{COMPANY_EMAIL}}': emp.companyEmail || emp.email || '—',
    '{{ADDRESS}}': emp.currentAddress || emp.permanentAddress || 'Hyderabad, Telangana',
    '{{TODAY_DATE}}': todayStr,
  };
  let out = content;
  for (const [token, val] of Object.entries(map)) {
    out = out.split(token).join(val);
  }
  return out;
}

export function LettersView({
  templates,
  employees,
  entities,
  onAddTemplate,
  onUpdateTemplate,
  onDeleteTemplate,
}: LettersViewProps) {
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | LetterCategory>('ALL');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string>(templates[0]?.id || '');
  const [previewEmpId, setPreviewEmpId] = useState<string>(
    employees.find((e) => e.status === 'Active')?.id || employees[0]?.id || ''
  );

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<LetterCategory>('Offer Letter');
  const [entityScope, setEntityScope] = useState('ALL');
  const [googleDocsUrl, setGoogleDocsUrl] = useState('');
  const [hrNotes, setHrNotes] = useState('');
  const [content, setContent] = useState('');

  const [aiWorking, setAiWorking] = useState(false);
  const [aiError, setAiError] = useState('');
  const [customDraft, setCustomDraft] = useState<string | null>(null);
  const [toast, setToast] = useState('');

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? '' : cur)), 3200);
  };

  const filteredTemplates = useMemo(() => {
    const q = search.trim().toLowerCase();
    return templates.filter((t) => {
      if (categoryFilter !== 'ALL' && t.category !== categoryFilter) return false;
      if (!q) return true;
      return `${t.title} ${t.category} ${t.entityScope} ${t.hrNotes} ${t.content}`
        .toLowerCase()
        .includes(q);
    });
  }, [templates, categoryFilter, search]);

  const activeTemplate =
    filteredTemplates.find((t) => t.id === selectedId) ||
    filteredTemplates[0] ||
    null;

  const previewEmployee =
    employees.find((e) => e.id === previewEmpId) || null;

  const renderedLetter = useMemo(() => {
    if (customDraft !== null) return customDraft;
    if (!activeTemplate) return '';
    return interpolateLetter(activeTemplate.content, previewEmployee);
  }, [activeTemplate, previewEmployee, customDraft]);

  const openAddModal = () => {
    setEditingId(null);
    setTitle('');
    setCategory('Offer Letter');
    setEntityScope('ALL');
    setGoogleDocsUrl('');
    setHrNotes('');
    setContent(`Date: {{TODAY_DATE}}\n\nTo,\n{{EMPLOYEE_NAME}}\n\nSubject: \n\nDear {{EMPLOYEE_NAME}},\n\n\n\nWarm regards,\nHuman Resources\n{{ENTITY_NAME}}`);
    setModalOpen(true);
  };

  const openEditModal = (tpl: LetterTemplate) => {
    setEditingId(tpl.id);
    setTitle(tpl.title);
    setCategory(tpl.category);
    setEntityScope(tpl.entityScope || 'ALL');
    setGoogleDocsUrl(tpl.googleDocsUrl || '');
    setHrNotes(tpl.hrNotes || '');
    setContent(tpl.content || '');
    setModalOpen(true);
  };

  const handleSaveModal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) {
      showToast('Please enter both a letter title and content.');
      return;
    }
    const cleanDocs = googleDocsUrl.trim();
    if (cleanDocs && !isSafeHttpUrl(cleanDocs)) {
      showToast('Google Docs link must start with https:// or http://');
      return;
    }
    const payload = {
      title: title.trim(),
      category,
      entityScope,
      googleDocsUrl: cleanDocs,
      hrNotes: hrNotes.trim(),
      content,
    };
    if (editingId) {
      onUpdateTemplate(editingId, payload);
      showToast(`Updated "${payload.title}"`);
    } else {
      onAddTemplate(payload);
      showToast(`Added "${payload.title}"`);
    }
    setCustomDraft(null);
    setModalOpen(false);
  };

  const handleCopy = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast(`${label} copied to clipboard`);
    } catch {
      showToast('Could not copy to clipboard.');
    }
  };

  const handleAiPolishLetter = async () => {
    if (!activeTemplate) return;
    setAiWorking(true);
    setAiError('');
    try {
      const res = await generateAiText({
        useCase: 'content-writer',
        systemInstruction:
          'You are a senior HR director at Shreyas Media. Polish the provided official HR letter so it sounds authoritative, warm, grammatically spotless, and ready to print on company letterhead. Keep all dates, amounts, names, and IDs exact. Return only the letter text.',
        prompt: `Polish this ${activeTemplate.category} for ${
          previewEmployee ? getFullName(previewEmployee) : 'the employee'
        }:\n\n${renderedLetter}`,
      });
      if (res.text) {
        setCustomDraft(res.text);
        showToast(`Polished with ${res.modelUsed}`);
      }
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Unable to polish letter with AI.');
    } finally {
      setAiWorking(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between print:hidden">
        <div>
          <p className="text-[13px] text-[#5f6368]">Templates &amp; Docs Hub</p>
          <h1 className="mt-1 font-display text-[28px] font-medium tracking-[-0.02em] text-[#1f1f1f] sm:text-[32px]">
            Letters
          </h1>
          <p className="mt-1 text-[15px] text-[#5f6368]">
            Manage Joining, Offer, Exit, Termination, Experience, and custom letters with configured Google Docs links and HR notes so any new HR teammate can issue them instantly.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <CustomizeFieldsButton scope="letter" />
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#0b57d0] px-5 text-[13.5px] font-medium text-white hover:bg-[#0842a0] whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Add Letter</span>
          </button>
        </div>
      </div>

      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="flex items-center gap-2 rounded-2xl border border-[#cdebd6] bg-[#f2fbf5] px-4 py-2.5 text-[13.5px] font-medium text-[#0c6b3a] print:hidden"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{toast}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Category Filter Strip */}
      <div className="flex flex-wrap items-center gap-2 print:hidden">
        {(['ALL', ...LETTER_CATEGORIES] as const).map((cat) => {
          const active = categoryFilter === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`h-8 rounded-full px-3.5 text-[12.5px] font-medium transition-colors whitespace-nowrap ${
                active
                  ? 'bg-[#0b57d0] text-white'
                  : 'border border-[#dce2ea] bg-white text-[#444746] hover:bg-[#f0f4f9]'
              }`}
            >
              {cat === 'ALL' ? `All (${templates.length})` : cat}
            </button>
          );
        })}
      </div>

      {/* Main Split View */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left List */}
        <aside className="space-y-3 lg:col-span-4 print:hidden">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5f6368]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search letter templates..."
              className="h-10 w-full rounded-xl border border-[#dce2ea] bg-white pl-9 pr-3 text-[13.5px] outline-none focus:border-[#0b57d0]"
            />
          </div>

          <div className="space-y-2">
            {filteredTemplates.map((tpl) => {
              const isSelected = activeTemplate?.id === tpl.id;
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(tpl.id);
                    setCustomDraft(null);
                    setAiError('');
                  }}
                  className={`w-full rounded-[18px] border p-4 text-left transition-colors ${
                    isSelected
                      ? 'border-[#0b57d0] bg-[#f4f8ff]'
                      : 'border-[#e5e8ec] bg-white hover:border-[#cfd6df]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[11.5px] font-semibold uppercase tracking-[0.04em] text-[#0b57d0]">
                        {tpl.category}
                      </p>
                      <h3 className="mt-0.5 truncate font-display text-[15px] font-semibold text-[#1f1f1f]">
                        {tpl.title}
                      </h3>
                    </div>
                    <FileText
                      className={`h-4 w-4 shrink-0 ${isSelected ? 'text-[#0b57d0]' : 'text-[#9aa0a6]'}`}
                      aria-hidden="true"
                    />
                  </div>
                  <p className="mt-1.5 line-clamp-2 text-[12.5px] text-[#5f6368]">
                    {tpl.hrNotes || tpl.content.slice(0, 90)}
                  </p>
                  <div className="mt-2.5 flex items-center justify-between text-[11.5px] text-[#5f6368]">
                    <span>{tpl.entityScope === 'ALL' ? 'All Entities' : tpl.entityScope}</span>
                    {isSafeHttpUrl(tpl.googleDocsUrl) && (
                      <span className="font-medium text-[#0c6b3a]">Google Doc linked</span>
                    )}
                  </div>
                </button>
              );
            })}

            {filteredTemplates.length === 0 && (
              <div className="rounded-[18px] border border-[#e5e8ec] bg-white p-8 text-center text-[13.5px] text-[#5f6368]">
                No matching letters found.
              </div>
            )}
          </div>
        </aside>

        {/* Right Detail & Generator */}
        <section className="lg:col-span-8">
          {!activeTemplate ? (
            <div className="rounded-[20px] border border-[#e5e8ec] bg-white p-12 text-center">
              <p className="font-display text-[17px] font-medium text-[#1f1f1f]">
                Select a letter template or add a new one
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Control Bar */}
              <div className="rounded-[20px] border border-[#e5e8ec] bg-white p-5 space-y-4 print:hidden">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-[12px] font-semibold uppercase tracking-[0.04em] text-[#0b57d0]">
                      {activeTemplate.category} ·{' '}
                      {activeTemplate.entityScope === 'ALL'
                        ? 'All Entities'
                        : activeTemplate.entityScope}
                    </p>
                    <h2 className="mt-0.5 font-display text-[22px] font-semibold text-[#1f1f1f]">
                      {activeTemplate.title}
                    </h2>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEditModal(activeTemplate)}
                      className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#d6dce4] bg-white px-3.5 text-[13px] font-medium text-[#444746] hover:bg-[#f0f4f9]"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onDeleteTemplate(activeTemplate.id);
                        setCustomDraft(null);
                        showToast(`Deleted "${activeTemplate.title}"`);
                      }}
                      className="flex h-9 w-9 items-center justify-center rounded-full border border-[#d6dce4] text-[#5f6368] hover:bg-[#fce8e6] hover:text-[#b3261e]"
                      title="Delete letter template"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                {/* Google Docs Reference Link Box */}
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#c2d7fa] bg-[#f4f8ff] px-4 py-3">
                  <div className="min-w-0">
                    <p className="text-[12px] font-semibold text-[#1f1f1f]">
                      Configured Google Docs Template
                    </p>
                    <p className="truncate text-[12.5px] text-[#5f6368]">
                      {activeTemplate.googleDocsUrl || 'No Google Docs URL added yet — click Edit to configure.'}
                    </p>
                  </div>
                  {isSafeHttpUrl(activeTemplate.googleDocsUrl) && (
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => void handleCopy(activeTemplate.googleDocsUrl, 'Google Docs link')}
                        className="inline-flex h-8 items-center gap-1 rounded-full border border-[#c2d7fa] bg-white px-3 text-[12px] font-medium text-[#0b57d0] hover:bg-[#e8f0fe]"
                      >
                        <Copy className="h-3 w-3" aria-hidden="true" />
                        <span>Copy</span>
                      </button>
                      <a
                        href={activeTemplate.googleDocsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-8 items-center gap-1 rounded-full bg-[#0b57d0] px-3.5 text-[12px] font-medium text-white hover:bg-[#0842a0]"
                      >
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        <span>Open Google Doc</span>
                      </a>
                    </div>
                  )}
                </div>

                {activeTemplate.hrNotes && (
                  <p className="rounded-xl border border-[#eceff3] bg-[#fafbfd] px-3.5 py-2.5 text-[13px] text-[#444746]">
                    <strong className="text-[#1f1f1f]">HR Instructions:</strong>{' '}
                    {activeTemplate.hrNotes}
                  </p>
                )}

                <CustomFieldsSection
                  scope="letter"
                  recordKey={buildRecordKey('letter', activeTemplate.id)}
                  editing
                  title="Custom Letter Fields"
                  columns={2}
                  compact
                />

                {/* Employee Selector & Action Buttons */}
                <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                  <div className="flex-1 min-w-[220px]">
                    <label className="text-[12px] font-medium text-[#5f6368]">
                      Auto-fill for Employee
                    </label>
                    <select
                      value={previewEmpId}
                      onChange={(e) => {
                        setPreviewEmpId(e.target.value);
                        setCustomDraft(null);
                      }}
                      className="mt-1 h-9 w-full rounded-xl border border-[#dce2ea] bg-white px-3 text-[13px] outline-none focus:border-[#0b57d0]"
                    >
                      <option value="">Raw template placeholders</option>
                      {employees.map((emp) => (
                        <option key={emp.id} value={emp.id}>
                          {getFullName(emp)} ({emp.squadId} · {emp.status})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={aiWorking}
                      onClick={() => void handleAiPolishLetter()}
                      className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#0b57d0] bg-[#f4f8ff] px-3.5 text-[12.5px] font-medium text-[#0b57d0] hover:bg-[#e8f0fe] disabled:opacity-50 whitespace-nowrap"
                    >
                      <Sparkles className={`h-3.5 w-3.5 ${aiWorking ? 'animate-pulse' : ''}`} aria-hidden="true" />
                      <span>{aiWorking ? 'Polishing…' : 'AI Polish'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleCopy(renderedLetter, 'Letter content')}
                      className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#d6dce4] bg-white px-3.5 text-[12.5px] font-medium text-[#444746] hover:bg-[#f0f4f9] whitespace-nowrap"
                    >
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Copy</span>
                    </button>
                    {previewEmployee && (
                      <>
                        <a
                          href={buildWhatsAppHref(
                            previewEmployee.whatsapp || previewEmployee.phone,
                            renderedLetter
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#e6f4ea] px-3.5 text-[12.5px] font-medium text-[#137333] hover:bg-[#d2ebd9] whitespace-nowrap"
                        >
                          <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>WhatsApp</span>
                        </a>
                        <a
                          href={buildMailtoHref(
                            previewEmployee.companyEmail || previewEmployee.email,
                            `${activeTemplate.title} — ${getFullName(previewEmployee)}`,
                            renderedLetter
                          )}
                          className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#e8f0fe] px-3.5 text-[12.5px] font-medium text-[#0b57d0] hover:bg-[#d3e3fd] whitespace-nowrap"
                        >
                          <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Email</span>
                        </a>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#1f1f1f] px-3.5 text-[12.5px] font-medium text-white hover:bg-[#333] whitespace-nowrap"
                    >
                      <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Print</span>
                    </button>
                  </div>
                </div>

                {aiError && (
                  <p className="text-[12.5px] text-[#b3261e]">{aiError}</p>
                )}
              </div>

              {/* Printable Letter Document Surface */}
              <div className="rounded-[20px] border border-[#e5e8ec] bg-white p-8 sm:p-10 shadow-sm print:border-0 print:shadow-none print:p-6">
                <div className="mb-6 flex items-center justify-between border-b border-[#e5e8ec] pb-4">
                  <div>
                    <p className="font-display text-[18px] font-bold text-[#1f1f1f]">
                      {previewEmployee?.entity || 'Shreyas Media'}
                    </p>
                    <p className="text-[12px] text-[#5f6368]">
                      Official HR Communication · {activeTemplate.category}
                    </p>
                  </div>
                  {customDraft !== null && (
                    <button
                      type="button"
                      onClick={() => setCustomDraft(null)}
                      className="text-[12px] font-medium text-[#0b57d0] hover:underline print:hidden"
                    >
                      Reset AI Edit
                    </button>
                  )}
                </div>
                <pre className="whitespace-pre-wrap font-sans text-[14px] leading-[1.7] text-[#1f1f1f]">
                  {renderedLetter}
                </pre>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Add / Edit Letter Modal */}
      <AnimatePresence>
        {modalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setModalOpen(false)}
              className="fixed inset-0 bg-[#1f1f1f]/45"
            />
            <motion.form
              onSubmit={handleSaveModal}
              initial={{ opacity: 0, scale: 0.96, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              className="relative z-10 flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-[24px] border border-[#e5e8ec] bg-white shadow-[0_24px_64px_rgba(31,31,31,0.22)]"
            >
              <div className="flex items-center justify-between border-b border-[#eceff3] px-6 py-4">
                <h2 className="font-display text-[19px] font-medium text-[#1f1f1f]">
                  {editingId ? 'Edit Letter Template' : 'Add New Letter Template'}
                </h2>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="flex h-9 w-9 items-center justify-center rounded-full text-[#444746] hover:bg-[#f0f4f9]"
                  aria-label="Close"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto space-y-4 p-6">
                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <div>
                    <label className="text-[12px] font-medium text-[#5f6368]">Letter Title *</label>
                    <input
                      type="text"
                      required
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="e.g. Intern Offer Letter"
                      className="mt-1 h-9 w-full rounded-xl border border-[#dce2ea] px-3 text-[13.5px] outline-none focus:border-[#0b57d0]"
                    />
                  </div>
                  <div>
                    <label className="text-[12px] font-medium text-[#5f6368]">Letter Type</label>
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value as LetterCategory)}
                      className="mt-1 h-9 w-full rounded-xl border border-[#dce2ea] bg-white px-3 text-[13.5px] outline-none focus:border-[#0b57d0]"
                    >
                      {LETTER_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <div>
                    <label className="text-[12px] font-medium text-[#5f6368]">Entity Scope</label>
                    <select
                      value={entityScope}
                      onChange={(e) => setEntityScope(e.target.value)}
                      className="mt-1 h-9 w-full rounded-xl border border-[#dce2ea] bg-white px-3 text-[13.5px] outline-none focus:border-[#0b57d0]"
                    >
                      <option value="ALL">All Entities</option>
                      {entities.map((ent) => (
                        <option key={ent.id} value={ent.name}>
                          {ent.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-[12px] font-medium text-[#5f6368]">
                      Google Docs Link
                    </label>
                    <input
                      type="url"
                      value={googleDocsUrl}
                      onChange={(e) => setGoogleDocsUrl(e.target.value)}
                      placeholder="https://docs.google.com/document/d/..."
                      className="mt-1 h-9 w-full rounded-xl border border-[#dce2ea] px-3 text-[13.5px] outline-none focus:border-[#0b57d0]"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[12px] font-medium text-[#5f6368]">
                    Instructions / Notes for New HR
                  </label>
                  <input
                    type="text"
                    value={hrNotes}
                    onChange={(e) => setHrNotes(e.target.value)}
                    placeholder="Where to save, approval steps, which letterhead to pick..."
                    className="mt-1 h-9 w-full rounded-xl border border-[#dce2ea] px-3 text-[13.5px] outline-none focus:border-[#0b57d0]"
                  />
                </div>

                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="text-[12px] font-medium text-[#5f6368]">
                      Letter Content *
                    </label>
                    <div className="flex flex-wrap gap-1">
                      {LETTER_PLACEHOLDERS.slice(0, 6).map((token) => (
                        <button
                          key={token}
                          type="button"
                          onClick={() => setContent((prev) => `${prev}${prev.endsWith(' ') || prev.endsWith('\n') ? '' : ' '}${token}`)}
                          className="rounded bg-[#f0f4f9] px-1.5 py-0.5 font-mono text-[10.5px] text-[#0b57d0] hover:bg-[#d3e3fd]"
                        >
                          {token}
                        </button>
                      ))}
                    </div>
                  </div>
                  <textarea
                    required
                    rows={12}
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-[#dce2ea] p-3 font-sans text-[13.5px] leading-relaxed outline-none focus:border-[#0b57d0]"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 border-t border-[#eceff3] bg-[#fafbfd] px-6 py-3.5">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="h-9 rounded-full px-4 text-[13.5px] font-medium text-[#444746] hover:bg-[#e8edf3]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-9 rounded-full bg-[#0b57d0] px-5 text-[13.5px] font-medium text-white hover:bg-[#0842a0]"
                >
                  {editingId ? 'Save Changes' : 'Create Letter'}
                </button>
              </div>
            </motion.form>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

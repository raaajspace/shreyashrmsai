import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BookOpen,
  Download,
  Paperclip,
  Pencil,
  Plus,
  Printer,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { HrKtCategory, HrKtItem, HrKtStatus } from '../../types/employee';
import { formatDateTime, readFileAsDataUrl } from '../../utils/hrms';
import { HR_KT_CATEGORIES, isSafeImageOrDocUrl } from '../../utils/settingsDefaults';

interface SettingsKtTabProps {
  items: HrKtItem[];
  onAddKt: (item: Omit<HrKtItem, 'id' | 'updatedBy' | 'updatedAt'>) => void;
  onUpdateKt: (id: string, patch: Omit<HrKtItem, 'id' | 'updatedBy' | 'updatedAt'>) => void;
  onDeleteKt: (id: string) => void;
}

const EMPTY_KT: Omit<HrKtItem, 'id' | 'updatedBy' | 'updatedAt'> = {
  title: '',
  category: 'General SOP',
  owner: 'HR Operations',
  frequency: 'Monthly',
  status: 'Verified',
  sopSteps: '',
  contactsOrLinks: '',
  attachmentFileName: '',
  attachmentDataUrl: '',
  attachmentMimeType: '',
};

const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;

export function SettingsKtTab({
  items,
  onAddKt,
  onUpdateKt,
  onDeleteKt,
}: SettingsKtTabProps) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | HrKtCategory>('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_KT);
  const [error, setError] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items
      .filter((item) => {
        if (categoryFilter !== 'ALL' && item.category !== categoryFilter) return false;
        if (q) {
          const hay = `${item.title} ${item.category} ${item.owner} ${item.sopSteps} ${item.contactsOrLinks}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }, [categoryFilter, items, search]);

  const openAdd = () => {
    setEditingId(null);
    setForm(EMPTY_KT);
    setError('');
    setModalOpen(true);
  };

  const openEdit = (item: HrKtItem) => {
    setEditingId(item.id);
    setForm({
      title: item.title,
      category: item.category,
      owner: item.owner,
      frequency: item.frequency,
      status: item.status,
      sopSteps: item.sopSteps,
      contactsOrLinks: item.contactsOrLinks,
      attachmentFileName: item.attachmentFileName || '',
      attachmentDataUrl: item.attachmentDataUrl || '',
      attachmentMimeType: item.attachmentMimeType || '',
    });
    setError('');
    setModalOpen(true);
  };

  const handleAttachment = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > MAX_UPLOAD_BYTES) {
      setError('Attachment must be 2 MB or smaller.');
      return;
    }
    const allowed =
      file.type.startsWith('image/') ||
      file.type === 'application/pdf' ||
      file.type === 'text/plain';
    if (!allowed) {
      setError('Supported attachments: PDF, PNG, JPG, or TXT.');
      return;
    }
    try {
      const dataUrl = await readFileAsDataUrl(file);
      setForm((prev) => ({
        ...prev,
        attachmentFileName: file.name,
        attachmentDataUrl: dataUrl,
        attachmentMimeType: file.type,
      }));
      setError('');
    } catch {
      setError('Unable to read attachment file.');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) {
      setError('KT / SOP title is required.');
      return;
    }
    if (!form.sopSteps.trim()) {
      setError('Add the step-by-step handover procedure.');
      return;
    }
    const payload = {
      ...form,
      title: form.title.trim(),
      owner: form.owner.trim() || 'HR Operations',
      sopSteps: form.sopSteps.trim(),
      contactsOrLinks: form.contactsOrLinks.trim(),
    };
    if (editingId) {
      onUpdateKt(editingId, payload);
    } else {
      onAddKt(payload);
    }
    setModalOpen(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-[19px] font-medium text-[#1f1f1f]">
            KT of HR (Knowledge Transfer & SOPs)
          </h2>
          <p className="mt-0.5 text-[13.5px] text-[#5f6368]">
            Document repeatable HR workflows, contacts, and attachments so handovers stay seamless.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#d6dce4] bg-white px-4 text-[13.5px] font-medium text-[#444746] hover:bg-[#f0f4f9] print:hidden whitespace-nowrap"
          >
            <Printer className="h-4 w-4" aria-hidden="true" />
            <span>Print Handover</span>
          </button>
          <button
            type="button"
            onClick={openAdd}
            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#0b57d0] px-4 text-[13.5px] font-medium text-white hover:bg-[#0842a0] print:hidden whitespace-nowrap"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Add KT Entry</span>
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 rounded-[20px] border border-[#e5e8ec] bg-[#f8fafd] p-4 sm:flex-row sm:items-center sm:justify-between print:hidden">
        <select
          aria-label="Filter KT by category"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value as 'ALL' | HrKtCategory)}
          className="h-9 rounded-full border border-[#dce2ea] bg-white px-3.5 text-[13px] outline-none focus:border-[#0b57d0]"
        >
          <option value="ALL">All Categories</option>
          {HR_KT_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <div className="relative w-full sm:w-72">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5f6368]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search SOPs, owners, steps..."
            className="h-9 w-full rounded-full border border-[#dce2ea] bg-white pl-9 pr-4 text-[13.5px] outline-none focus:border-[#0b57d0]"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-[20px] border border-[#e5e8ec] bg-white px-6 py-12 text-center">
          <BookOpen className="mx-auto h-8 w-8 text-[#9aa0a6]" aria-hidden="true" />
          <p className="mt-2 font-display text-[16px] font-medium text-[#1f1f1f]">
            No KT documents match your filter
          </p>
          <p className="mt-1 text-[13.5px] text-[#5f6368]">
            Create your first HR knowledge transfer guide or SOP playbook.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((item) => {
            const hasAttachment = isSafeImageOrDocUrl(item.attachmentDataUrl);
            return (
              <article
                key={item.id}
                className="rounded-[20px] border border-[#e5e8ec] bg-white p-6"
              >
                <div className="flex flex-col gap-3 border-b border-[#f0f2f5] pb-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <h3 className="font-display text-[18px] font-semibold text-[#1f1f1f]">
                      {item.title}
                    </h3>
                    <p className="mt-1 text-[12.5px] text-[#5f6368]">
                      {item.category} · Owner: <span className="text-[#1f1f1f]">{item.owner}</span> ·{' '}
                      {item.frequency} ·{' '}
                      <span
                        className={
                          item.status === 'Verified'
                            ? 'font-medium text-[#137333]'
                            : item.status === 'Needs Review'
                              ? 'font-medium text-[#b06000]'
                              : 'font-medium text-[#5f6368]'
                        }
                      >
                        {item.status}
                      </span>
                    </p>
                  </div>

                  <div className="flex items-center gap-1 shrink-0 print:hidden">
                    <button
                      type="button"
                      onClick={() => openEdit(item)}
                      aria-label={`Edit ${item.title}`}
                      className="flex h-8 w-8 items-center justify-center rounded-full text-[#444746] hover:bg-[#f0f4f9] hover:text-[#0b57d0]"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteKt(item.id)}
                      aria-label={`Delete ${item.title}`}
                      className="flex h-8 w-8 items-center justify-center rounded-full text-[#444746] hover:bg-[#fce8e6] hover:text-[#b3261e]"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <div className="mt-4">
                  <p className="text-[12px] font-medium text-[#5f6368]">Procedure / SOP Steps</p>
                  <p className="mt-1.5 whitespace-pre-wrap text-[14px] leading-relaxed text-[#202124]">
                    {item.sopSteps}
                  </p>
                </div>

                {item.contactsOrLinks && (
                  <div className="mt-4 rounded-xl bg-[#f8fafd] px-4 py-3">
                    <p className="text-[12px] font-medium text-[#5f6368]">
                      Important Contacts, References & Links
                    </p>
                    <p className="mt-1 whitespace-pre-wrap text-[13px] text-[#3c4043]">
                      {item.contactsOrLinks}
                    </p>
                  </div>
                )}

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 pt-2 text-[12px] text-[#747775] tabular-nums">
                  <span>
                    Updated by {item.updatedBy} · {formatDateTime(item.updatedAt)}
                  </span>

                  {hasAttachment && (
                    <a
                      href={item.attachmentDataUrl}
                      download={item.attachmentFileName || 'kt-attachment'}
                      className="inline-flex items-center gap-1.5 font-medium text-[#0b57d0] hover:underline print:hidden"
                    >
                      <Paperclip className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{item.attachmentFileName || 'Download attachment'}</span>
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Modal */}
      <AnimatePresence>
        {modalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setModalOpen(false)}
              className="fixed inset-0 bg-[#1f1f1f]/35"
            />
            <motion.form
              onSubmit={handleSubmit}
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              className="relative z-10 max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-[24px] border border-[#e5e8ec] bg-white p-6 shadow-[0_16px_48px_rgba(31,31,31,0.18)]"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-display text-[19px] font-medium text-[#1f1f1f]">
                  {editingId ? 'Edit KT / SOP Entry' : 'Add KT / SOP Entry'}
                </h2>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  aria-label="Close modal"
                  className="flex h-8 w-8 items-center justify-center rounded-full text-[#444746] hover:bg-[#f0f4f9]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="block text-[13px] font-medium text-[#444746]">Title *</label>
                  <input
                    type="text"
                    value={form.title}
                    onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                    placeholder="e.g., Monthly PF & PT Filing Process"
                    className="mt-1.5 h-10 w-full rounded-xl border border-[#dce2ea] px-3.5 text-[14px] outline-none focus:border-[#0b57d0]"
                  />
                </div>

                <div>
                  <label className="block text-[13px] font-medium text-[#444746]">Category</label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm((p) => ({ ...p, category: e.target.value as HrKtCategory }))}
                    className="mt-1.5 h-10 w-full rounded-xl border border-[#dce2ea] bg-white px-3.5 text-[14px] outline-none focus:border-[#0b57d0]"
                  >
                    {HR_KT_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[13px] font-medium text-[#444746]">Process Owner</label>
                  <input
                    type="text"
                    value={form.owner}
                    onChange={(e) => setForm((p) => ({ ...p, owner: e.target.value }))}
                    placeholder="e.g., HR Manager"
                    className="mt-1.5 h-10 w-full rounded-xl border border-[#dce2ea] px-3.5 text-[14px] outline-none focus:border-[#0b57d0]"
                  />
                </div>

                <div>
                  <label className="block text-[13px] font-medium text-[#444746]">Frequency</label>
                  <select
                    value={form.frequency}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        frequency: e.target.value as HrKtItem['frequency'],
                      }))
                    }
                    className="mt-1.5 h-10 w-full rounded-xl border border-[#dce2ea] bg-white px-3.5 text-[14px] outline-none focus:border-[#0b57d0]"
                  >
                    {(['Daily', 'Weekly', 'Monthly', 'Quarterly', 'Event-driven'] as const).map(
                      (f) => (
                        <option key={f} value={f}>
                          {f}
                        </option>
                      )
                    )}
                  </select>
                </div>

                <div>
                  <label className="block text-[13px] font-medium text-[#444746]">Status</label>
                  <select
                    value={form.status}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, status: e.target.value as HrKtStatus }))
                    }
                    className="mt-1.5 h-10 w-full rounded-xl border border-[#dce2ea] bg-white px-3.5 text-[14px] outline-none focus:border-[#0b57d0]"
                  >
                    <option value="Verified">Verified</option>
                    <option value="Needs Review">Needs Review</option>
                    <option value="Draft">Draft</option>
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-[13px] font-medium text-[#444746]">
                    Step-by-Step Procedure / SOP *
                  </label>
                  <textarea
                    rows={6}
                    value={form.sopSteps}
                    onChange={(e) => setForm((p) => ({ ...p, sopSteps: e.target.value }))}
                    placeholder="Write clear step-by-step instructions for anyone taking over this HR workflow…"
                    className="mt-1.5 w-full rounded-xl border border-[#dce2ea] px-3.5 py-2.5 text-[14px] outline-none focus:border-[#0b57d0]"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-[13px] font-medium text-[#444746]">
                    Important Contacts, Portals or Links
                  </label>
                  <textarea
                    rows={2}
                    value={form.contactsOrLinks}
                    onChange={(e) => setForm((p) => ({ ...p, contactsOrLinks: e.target.value }))}
                    placeholder="Vendor emails, helpline numbers, portal names (avoid storing passwords here)..."
                    className="mt-1.5 w-full rounded-xl border border-[#dce2ea] px-3.5 py-2.5 text-[14px] outline-none focus:border-[#0b57d0]"
                  />
                </div>

                <div className="sm:col-span-2 rounded-2xl border border-dashed border-[#cfd6df] bg-[#f8fafd] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-[13px] font-medium text-[#444746]">
                        SOP Attachment (PDF, PNG, JPG, TXT)
                      </p>
                      <p className="text-[12px] text-[#5f6368]">
                        {form.attachmentFileName || 'No file attached yet (max 2 MB)'}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-[#c2d7fa] bg-white px-3 text-[12.5px] font-medium text-[#0b57d0] hover:bg-[#e8f0fe]">
                        <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{form.attachmentDataUrl ? 'Replace File' : 'Upload File'}</span>
                        <input
                          type="file"
                          accept="application/pdf,image/png,image/jpeg,text/plain"
                          onChange={handleAttachment}
                          className="sr-only"
                        />
                      </label>
                      {form.attachmentDataUrl && (
                        <button
                          type="button"
                          onClick={() =>
                            setForm((p) => ({
                              ...p,
                              attachmentFileName: '',
                              attachmentDataUrl: '',
                              attachmentMimeType: '',
                            }))
                          }
                          aria-label="Remove attachment"
                          className="text-[#5f6368] hover:text-[#b3261e]"
                        >
                          <X className="h-4 w-4" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {error && <p className="mt-3 text-[13px] font-medium text-[#b3261e]">{error}</p>}

              <div className="mt-5 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="h-9 rounded-full px-4 text-[13.5px] font-medium text-[#444746] hover:bg-[#f0f4f9]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-9 rounded-full bg-[#0b57d0] px-5 text-[13.5px] font-medium text-white hover:bg-[#0842a0]"
                >
                  {editingId ? 'Save KT Entry' : 'Add KT Entry'}
                </button>
              </div>
            </motion.form>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

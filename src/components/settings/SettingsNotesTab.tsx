import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Pencil, Pin, PinOff, Plus, Search, Trash2, X } from 'lucide-react';
import type { InternalHrNote, InternalNoteCategory } from '../../types/employee';
import { formatDateTime } from '../../utils/hrms';
import { INTERNAL_NOTE_CATEGORIES } from '../../utils/settingsDefaults';

interface SettingsNotesTabProps {
  notes: InternalHrNote[];
  onAddNote: (note: Omit<InternalHrNote, 'id' | 'createdAt' | 'updatedAt' | 'author'>) => void;
  onUpdateNote: (
    id: string,
    patch: Partial<Pick<InternalHrNote, 'title' | 'category' | 'content' | 'pinned'>>
  ) => void;
  onDeleteNote: (id: string) => void;
}

export function SettingsNotesTab({
  notes,
  onAddNote,
  onUpdateNote,
  onDeleteNote,
}: SettingsNotesTabProps) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | InternalNoteCategory>('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingNote, setEditingNote] = useState<InternalHrNote | null>(null);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<InternalNoteCategory>('General');
  const [content, setContent] = useState('');
  const [pinned, setPinned] = useState(false);
  const [error, setError] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return notes
      .filter((n) => {
        if (categoryFilter !== 'ALL' && n.category !== categoryFilter) return false;
        if (q) {
          const hay = `${n.title} ${n.category} ${n.content} ${n.author}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        return b.updatedAt.localeCompare(a.updatedAt);
      });
  }, [categoryFilter, notes, search]);

  const openAdd = () => {
    setEditingNote(null);
    setTitle('');
    setCategory('General');
    setContent('');
    setPinned(false);
    setError('');
    setModalOpen(true);
  };

  const openEdit = (note: InternalHrNote) => {
    setEditingNote(note);
    setTitle(note.title);
    setCategory(note.category);
    setContent(note.content);
    setPinned(note.pinned);
    setError('');
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Enter a note title.');
      return;
    }
    if (!content.trim()) {
      setError('Enter note details.');
      return;
    }
    if (editingNote) {
      onUpdateNote(editingNote.id, {
        title: title.trim(),
        category,
        content: content.trim(),
        pinned,
      });
    } else {
      onAddNote({
        title: title.trim(),
        category,
        content: content.trim(),
        pinned,
      });
    }
    setModalOpen(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-[19px] font-medium text-[#1f1f1f]">
            Internal HR Notes
          </h2>
          <p className="mt-0.5 text-[13.5px] text-[#5f6368]">
            Private documentation for policies, compliance notes, vendor escalations, and leadership decisions.
          </p>
        </div>

        <button
          type="button"
          onClick={openAdd}
          className="inline-flex h-9 items-center gap-1.5 self-start rounded-full bg-[#0b57d0] px-4 text-[13.5px] font-medium text-white hover:bg-[#0842a0] sm:self-auto whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Add Internal Note</span>
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 rounded-[20px] border border-[#e5e8ec] bg-[#f8fafd] p-4 sm:flex-row sm:items-center sm:justify-between">
        <select
          aria-label="Filter by note category"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value as 'ALL' | InternalNoteCategory)}
          className="h-9 rounded-full border border-[#dce2ea] bg-white px-3.5 text-[13px] outline-none focus:border-[#0b57d0]"
        >
          <option value="ALL">All Categories</option>
          {INTERNAL_NOTE_CATEGORIES.map((c) => (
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
            placeholder="Search internal notes..."
            className="h-9 w-full rounded-full border border-[#dce2ea] bg-white pl-9 pr-4 text-[13.5px] outline-none focus:border-[#0b57d0]"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-[20px] border border-[#e5e8ec] bg-white px-6 py-12 text-center">
          <p className="font-display text-[16px] font-medium text-[#1f1f1f]">
            No internal notes found
          </p>
          <p className="mt-1 text-[13.5px] text-[#5f6368]">
            Capture policy notes, approvals, and sensitive HR context here.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filtered.map((note) => (
            <article
              key={note.id}
              className={`flex flex-col justify-between rounded-[20px] border p-5 transition-colors ${
                note.pinned
                  ? 'border-[#c2d7fa] bg-[#f8fbff]'
                  : 'border-[#e5e8ec] bg-white hover:border-[#cfd6df]'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="font-display text-[16.5px] font-semibold text-[#1f1f1f]">
                      {note.title}
                    </h3>
                    <p className="mt-0.5 text-[12px] text-[#5f6368]">
                      {note.category}
                      {note.pinned ? ' · Pinned' : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onUpdateNote(note.id, { pinned: !note.pinned })}
                      aria-label={note.pinned ? 'Unpin note' : 'Pin note'}
                      className={`flex h-8 w-8 items-center justify-center rounded-full hover:bg-[#eaedf2] ${
                        note.pinned ? 'text-[#0b57d0]' : 'text-[#5f6368]'
                      }`}
                    >
                      {note.pinned ? (
                        <PinOff className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <Pin className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => openEdit(note)}
                      aria-label={`Edit ${note.title}`}
                      className="flex h-8 w-8 items-center justify-center rounded-full text-[#444746] hover:bg-[#eaedf2] hover:text-[#0b57d0]"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteNote(note.id)}
                      aria-label={`Delete ${note.title}`}
                      className="flex h-8 w-8 items-center justify-center rounded-full text-[#444746] hover:bg-[#fce8e6] hover:text-[#b3261e]"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <p className="mt-3 whitespace-pre-wrap text-[13.5px] leading-relaxed text-[#3c4043]">
                  {note.content}
                </p>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-[#eceff3] pt-3 text-[12px] text-[#747775] tabular-nums">
                <span>By {note.author}</span>
                <span>Updated {formatDateTime(note.updatedAt)}</span>
              </div>
            </article>
          ))}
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
              initial={{ opacity: 0, scale: 0.96, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 6 }}
              className="relative z-10 w-full max-w-lg rounded-[24px] border border-[#e5e8ec] bg-white p-6 shadow-[0_16px_48px_rgba(31,31,31,0.18)]"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-display text-[19px] font-medium text-[#1f1f1f]">
                  {editingNote ? 'Edit Internal Note' : 'Add Internal Note'}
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

              <div className="mt-4 space-y-4">
                <div>
                  <label className="block text-[13px] font-medium text-[#444746]">Title *</label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g., Updated Travel Reimbursement Cap"
                    className="mt-1.5 h-10 w-full rounded-xl border border-[#dce2ea] px-3.5 text-[14px] outline-none focus:border-[#0b57d0]"
                  />
                </div>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-[13px] font-medium text-[#444746]">Category</label>
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value as InternalNoteCategory)}
                      className="mt-1.5 h-10 w-full rounded-xl border border-[#dce2ea] bg-white px-3.5 text-[14px] outline-none focus:border-[#0b57d0]"
                    >
                      {INTERNAL_NOTE_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="flex items-end">
                    <label className="flex h-10 cursor-pointer items-center gap-2 text-[13.5px] font-medium text-[#1f1f1f]">
                      <input
                        type="checkbox"
                        checked={pinned}
                        onChange={(e) => setPinned(e.target.checked)}
                        className="h-4 w-4 accent-[#0b57d0]"
                      />
                      <span>Pin to top</span>
                    </label>
                  </div>
                </div>
                <div>
                  <label className="block text-[13px] font-medium text-[#444746]">Note Content *</label>
                  <textarea
                    rows={5}
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                    placeholder="Write policy context, escalation contacts, vendor terms, or confidential decisions…"
                    className="mt-1.5 w-full rounded-xl border border-[#dce2ea] px-3.5 py-2.5 text-[14px] outline-none focus:border-[#0b57d0]"
                  />
                </div>
                {error && <p className="text-[13px] font-medium text-[#b3261e]">{error}</p>}
              </div>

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
                  {editingNote ? 'Save Note' : 'Add Note'}
                </button>
              </div>
            </motion.form>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

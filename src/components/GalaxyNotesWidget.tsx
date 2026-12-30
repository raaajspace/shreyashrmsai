import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  CheckCircle2,
  Circle,
  Pencil,
  Pin,
  PinOff,
  Plus,
  StickyNote,
  Trash2,
  X,
} from 'lucide-react';
import type { AdminReminder, ReminderTint } from '../types/employee';
import { formatCountdownLabel, formatShortDayMonth, getDaysFromToday } from '../utils/hrms';

interface GalaxyNotesWidgetProps {
  reminders: AdminReminder[];
  onAddReminder: (item: Omit<AdminReminder, 'id' | 'createdAt' | 'updatedAt' | 'done'>) => void;
  onUpdateReminder: (
    id: string,
    patch: Partial<Pick<AdminReminder, 'title' | 'content' | 'dueDate' | 'tint' | 'pinned' | 'done'>>
  ) => void;
  onDeleteReminder: (id: string) => void;
}

const TINT_STYLES: Record<ReminderTint, { card: string; swatch: string; label: string }> = {
  white: {
    card: 'bg-white border-[#e5e8ec]',
    swatch: 'bg-white border-[#cfd6df]',
    label: 'White',
  },
  amber: {
    card: 'bg-[#fef7e0] border-[#f2dc98]',
    swatch: 'bg-[#fbbc04]/30 border-[#e0b020]',
    label: 'Amber',
  },
  blue: {
    card: 'bg-[#eef4ff] border-[#c8dbfa]',
    swatch: 'bg-[#4285f4]/25 border-[#7baaf7]',
    label: 'Blue',
  },
  mint: {
    card: 'bg-[#edf7f0] border-[#c3e2cc]',
    swatch: 'bg-[#34a853]/25 border-[#71c287]',
    label: 'Mint',
  },
  rose: {
    card: 'bg-[#fdf1f0] border-[#f2cac7]',
    swatch: 'bg-[#ea4335]/20 border-[#e59892]',
    label: 'Rose',
  },
};

const TINT_ORDER: ReminderTint[] = ['white', 'amber', 'blue', 'mint', 'rose'];

export function GalaxyNotesWidget({
  reminders,
  onAddReminder,
  onUpdateReminder,
  onDeleteReminder,
}: GalaxyNotesWidgetProps) {
  const [filter, setFilter] = useState<'active' | 'pinned' | 'done' | 'all'>('active');
  const [composerOpen, setComposerOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [tint, setTint] = useState<ReminderTint>('amber');
  const [pinned, setPinned] = useState(false);

  const [editingNote, setEditingNote] = useState<AdminReminder | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editContent, setEditContent] = useState('');
  const [editDueDate, setEditDueDate] = useState('');
  const [editTint, setEditTint] = useState<ReminderTint>('white');

  const activeCount = reminders.filter((r) => !r.done).length;
  const doneCount = reminders.filter((r) => r.done).length;

  const visibleReminders = useMemo(() => {
    return reminders
      .filter((r) => {
        if (filter === 'active') return !r.done;
        if (filter === 'pinned') return r.pinned && !r.done;
        if (filter === 'done') return r.done;
        return true;
      })
      .sort((a, b) => {
        if (a.done !== b.done) return a.done ? 1 : -1;
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        if (a.dueDate && b.dueDate) return a.dueDate.localeCompare(b.dueDate);
        if (a.dueDate) return -1;
        if (b.dueDate) return 1;
        return b.updatedAt.localeCompare(a.updatedAt);
      });
  }, [filter, reminders]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() && !content.trim()) return;
    onAddReminder({
      title: title.trim() || 'Reminder',
      content: content.trim(),
      dueDate: dueDate || undefined,
      tint,
      pinned,
    });
    setTitle('');
    setContent('');
    setDueDate('');
    setTint('amber');
    setPinned(false);
    setComposerOpen(false);
  };

  const openEdit = (note: AdminReminder) => {
    setEditingNote(note);
    setEditTitle(note.title);
    setEditContent(note.content);
    setEditDueDate(note.dueDate || '');
    setEditTint(note.tint);
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingNote) return;
    if (!editTitle.trim() && !editContent.trim()) return;
    onUpdateReminder(editingNote.id, {
      title: editTitle.trim() || 'Reminder',
      content: editContent.trim(),
      dueDate: editDueDate || undefined,
      tint: editTint,
    });
    setEditingNote(null);
  };

  return (
    <section
      aria-label="HR reminders and sticky notes"
      className="rounded-[20px] border border-[#e5e8ec] bg-white p-6"
    >
      <div className="flex flex-col gap-3 border-b border-[#eceff3] pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2.5">
          <StickyNote className="h-[18px] w-[18px] text-[#0b57d0]" aria-hidden="true" />
          <div>
            <h2 className="font-display text-[17px] font-medium text-[#1f1f1f]">
              HR Reminders & Sticky Notes
            </h2>
            <p className="text-[12.5px] text-[#5f6368] tabular-nums">
              {activeCount} active · {doneCount} completed · Private internal notes (due items appear in Notifications)
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-0.5 rounded-full border border-[#e5e8ec] bg-[#f8fafd] p-1">
            {(['active', 'pinned', 'done', 'all'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilter(tab)}
                className={`rounded-full px-3 py-1 text-[12.5px] font-medium capitalize transition-colors whitespace-nowrap shrink-0 ${
                  filter === tab
                    ? 'bg-white text-[#1f1f1f] shadow-sm'
                    : 'text-[#5f6368] hover:text-[#1f1f1f]'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setComposerOpen((prev) => !prev)}
            className="inline-flex h-8 items-center gap-1.5 rounded-full bg-[#0b57d0] px-3.5 text-[13px] font-medium text-white transition-colors hover:bg-[#0842a0] whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>New Note</span>
          </button>
        </div>
      </div>

      {/* Inline Quick Composer */}
      <AnimatePresence initial={false}>
        {composerOpen && (
          <motion.form
            onSubmit={handleCreate}
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="overflow-hidden"
          >
            <div className={`mt-4 rounded-2xl border p-4 transition-colors ${TINT_STYLES[tint].card}`}>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Reminder title (e.g., Renew group medical insurance)"
                className="w-full bg-transparent font-display text-[15px] font-semibold text-[#1f1f1f] placeholder:text-[#5f6368] outline-none"
                autoFocus
              />
              <textarea
                rows={2}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Write details, follow-ups, vendor numbers, or checklist notes…"
                className="mt-2 w-full resize-none bg-transparent text-[13.5px] leading-relaxed text-[#3c4043] placeholder:text-[#5f6368] outline-none"
              />

              <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-black/8 pt-3">
                <div className="flex flex-wrap items-center gap-3">
                  <label className="flex items-center gap-2 text-[12.5px] font-medium text-[#444746]">
                    <span>Due</span>
                    <input
                      type="date"
                      value={dueDate}
                      onChange={(e) => setDueDate(e.target.value)}
                      className="h-8 rounded-full border border-black/15 bg-white/80 px-2.5 text-[12.5px] text-[#1f1f1f] outline-none focus:border-[#0b57d0] tabular-nums"
                    />
                  </label>

                  <div className="flex items-center gap-1.5" role="radiogroup" aria-label="Note color">
                    {TINT_ORDER.map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setTint(t)}
                        aria-label={`${TINT_STYLES[t].label} note color`}
                        aria-checked={tint === t}
                        role="radio"
                        className={`h-5 w-5 rounded-full border transition-transform ${
                          TINT_STYLES[t].swatch
                        } ${tint === t ? 'scale-110 ring-2 ring-[#0b57d0] ring-offset-1' : 'hover:scale-105'}`}
                      />
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => setPinned((prev) => !prev)}
                    className={`inline-flex h-8 items-center gap-1 rounded-full px-2.5 text-[12.5px] font-medium transition-colors ${
                      pinned ? 'bg-[#0b57d0] text-white' : 'bg-white/70 text-[#444746] hover:bg-white'
                    }`}
                  >
                    <Pin className="h-3 w-3" aria-hidden="true" />
                    <span>{pinned ? 'Pinned' : 'Pin'}</span>
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setComposerOpen(false)}
                    className="h-8 rounded-full px-3.5 text-[13px] font-medium text-[#444746] hover:bg-black/5"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="h-8 rounded-full bg-[#0b57d0] px-4 text-[13px] font-medium text-white hover:bg-[#0842a0]"
                  >
                    Save Note
                  </button>
                </div>
              </div>
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      {/* Notes Grid */}
      {visibleReminders.length === 0 ? (
        <div className="py-10 text-center">
          <p className="text-[14px] text-[#5f6368]">
            {filter === 'done'
              ? 'No completed reminders yet.'
              : filter === 'pinned'
                ? 'No pinned reminders. Pin important HR tasks to keep them on top.'
                : 'No sticky notes here. Click "New Note" to jot down an internal reminder.'}
          </p>
        </div>
      ) : (
        <div className="mt-5 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {visibleReminders.map((note) => {
            const style = TINT_STYLES[note.tint] || TINT_STYLES.white;
            const days = note.dueDate ? getDaysFromToday(note.dueDate) : null;
            const isOverdue = days !== null && days < 0 && !note.done;
            const isDueToday = days === 0 && !note.done;

            return (
              <motion.article
                key={note.id}
                layout
                initial={{ opacity: 0, scale: 0.97 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.96 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                className={`group flex flex-col justify-between rounded-2xl border p-4 transition-colors ${style.card} ${
                  note.done ? 'opacity-65' : ''
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onUpdateReminder(note.id, { done: !note.done })}
                      aria-label={note.done ? `Mark "${note.title}" active` : `Mark "${note.title}" done`}
                      className="mt-0.5 shrink-0 text-[#5f6368] hover:text-[#0b57d0]"
                    >
                      {note.done ? (
                        <CheckCircle2 className="h-[18px] w-[18px] text-[#188038]" aria-hidden="true" />
                      ) : (
                        <Circle className="h-[18px] w-[18px]" aria-hidden="true" />
                      )}
                    </button>

                    <div className="min-w-0 flex-1">
                      <h3
                        className={`font-display text-[15px] font-semibold leading-snug text-[#1f1f1f] ${
                          note.done ? 'line-through' : ''
                        }`}
                      >
                        {note.title}
                      </h3>
                    </div>

                    <button
                      type="button"
                      onClick={() => onUpdateReminder(note.id, { pinned: !note.pinned })}
                      aria-label={note.pinned ? `Unpin ${note.title}` : `Pin ${note.title}`}
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full transition-colors ${
                        note.pinned
                          ? 'text-[#0b57d0] hover:bg-black/5'
                          : 'text-[#5f6368] opacity-60 hover:opacity-100 hover:bg-black/5'
                      }`}
                    >
                      {note.pinned ? (
                        <PinOff className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <Pin className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                    </button>
                  </div>

                  {note.content && (
                    <p
                      className={`mt-2.5 whitespace-pre-wrap text-[13px] leading-relaxed text-[#3c4043] ${
                        note.done ? 'line-through' : ''
                      }`}
                    >
                      {note.content}
                    </p>
                  )}
                </div>

                <div className="mt-4 flex items-center justify-between gap-2 pt-2 border-t border-black/6">
                  <div className="min-w-0 text-[12px] tabular-nums">
                    {note.dueDate && days !== null ? (
                      <span
                        className={
                          isOverdue
                            ? 'font-semibold text-[#b3261e]'
                            : isDueToday
                              ? 'font-semibold text-[#0b57d0]'
                              : 'text-[#5f6368]'
                        }
                      >
                        {isOverdue ? 'Overdue · ' : 'Due '}
                        {formatShortDayMonth(note.dueDate)} ({formatCountdownLabel(days)})
                      </span>
                    ) : (
                      <span className="text-[#747775]">No due date</span>
                    )}
                  </div>

                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEdit(note)}
                      aria-label={`Edit ${note.title}`}
                      className="flex h-7 w-7 items-center justify-center rounded-full text-[#444746] hover:bg-black/5"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteReminder(note.id)}
                      aria-label={`Delete ${note.title}`}
                      className="flex h-7 w-7 items-center justify-center rounded-full text-[#444746] hover:bg-[#b3261e]/10 hover:text-[#b3261e]"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </motion.article>
            );
          })}
        </div>
      )}

      {/* Edit Modal */}
      <AnimatePresence>
        {editingNote && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setEditingNote(null)}
              className="fixed inset-0 bg-[#1f1f1f]/35 backdrop-blur-[1px]"
            />
            <motion.form
              onSubmit={handleSaveEdit}
              initial={{ opacity: 0, scale: 0.96, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 6 }}
              className={`relative z-10 w-full max-w-md rounded-[24px] border p-6 shadow-[0_16px_48px_rgba(31,31,31,0.18)] ${
                TINT_STYLES[editTint].card
              }`}
            >
              <div className="flex items-center justify-between gap-4">
                <h2 className="font-display text-[18px] font-medium text-[#1f1f1f]">
                  Edit Reminder
                </h2>
                <button
                  type="button"
                  onClick={() => setEditingNote(null)}
                  aria-label="Close modal"
                  className="flex h-8 w-8 items-center justify-center rounded-full text-[#444746] hover:bg-black/5"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <div className="mt-4 space-y-3.5">
                <input
                  type="text"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  placeholder="Title"
                  className="h-10 w-full rounded-xl border border-black/15 bg-white/80 px-3.5 font-display text-[15px] font-medium text-[#1f1f1f] outline-none focus:border-[#0b57d0]"
                />
                <textarea
                  rows={4}
                  value={editContent}
                  onChange={(e) => setEditContent(e.target.value)}
                  placeholder="Note details…"
                  className="w-full rounded-xl border border-black/15 bg-white/80 px-3.5 py-2.5 text-[14px] text-[#1f1f1f] outline-none focus:border-[#0b57d0]"
                />
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <label className="flex items-center gap-2 text-[13px] font-medium text-[#444746]">
                    <span>Due</span>
                    <input
                      type="date"
                      value={editDueDate}
                      onChange={(e) => setEditDueDate(e.target.value)}
                      className="h-9 rounded-full border border-black/15 bg-white/80 px-3 text-[13px] text-[#1f1f1f] outline-none focus:border-[#0b57d0] tabular-nums"
                    />
                  </label>
                  <div className="flex items-center gap-1.5">
                    {TINT_ORDER.map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setEditTint(t)}
                        aria-label={`${TINT_STYLES[t].label} note color`}
                        className={`h-5 w-5 rounded-full border ${
                          TINT_STYLES[t].swatch
                        } ${editTint === t ? 'ring-2 ring-[#0b57d0] ring-offset-1' : ''}`}
                      />
                    ))}
                  </div>
                </div>
              </div>

              <div className="mt-5 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingNote(null)}
                  className="h-9 rounded-full px-4 text-[13.5px] font-medium text-[#444746] hover:bg-black/5"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-9 rounded-full bg-[#0b57d0] px-5 text-[13.5px] font-medium text-white hover:bg-[#0842a0]"
                >
                  Save
                </button>
              </div>
            </motion.form>
          </div>
        )}
      </AnimatePresence>
    </section>
  );
}

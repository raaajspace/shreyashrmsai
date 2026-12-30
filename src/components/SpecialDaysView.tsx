import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Award,
  Cake,
  CalendarPlus,
  Check,
  Copy,
  Mail,
  MessageCircle,
  Pencil,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { Employee, Festival, FestivalCategory } from '../types/employee';
import { AvatarDP } from './AvatarDP';
import {
  FESTIVAL_CATEGORIES,
  MONTH_NAMES,
  buildMailtoHref,
  buildWhatsAppHref,
  formatCountdownLabel,
  formatShortDayMonth,
  getDaysFromToday,
  getDaysUntilAnnualEvent,
  getFullName,
} from '../utils/hrms';
import { CustomizeFieldsButton } from './CustomFieldsSection';

export type SpecialDaysMode = 'birthdays' | 'anniversaries' | 'festivals';

interface SpecialDaysViewProps {
  mode: SpecialDaysMode;
  employees: Employee[];
  festivals: Festival[];
  onOpenProfile: (employeeId: string) => void;
  onAddFestival: (festival: Omit<Festival, 'id'>) => void;
  onUpdateFestival: (id: string, patch: Omit<Festival, 'id'>) => void;
  onDeleteFestival: (id: string) => void;
}

const EMPTY_FESTIVAL_FORM: Omit<Festival, 'id'> = {
  name: '',
  date: new Date().toISOString().slice(0, 10),
  category: 'Public Holiday',
  description: '',
  wishMessage: '',
};

export function SpecialDaysView({
  mode,
  employees,
  festivals,
  onOpenProfile,
  onAddFestival,
  onUpdateFestival,
  onDeleteFestival,
}: SpecialDaysViewProps) {
  const [search, setSearch] = useState('');
  const [monthFilter, setMonthFilter] = useState<'UPCOMING' | 'ALL' | number>('ALL');
  const [sortBy, setSortBy] = useState<'soonest' | 'calendar' | 'name'>('soonest');
  const [milestoneFilter, setMilestoneFilter] = useState<'ALL' | 1 | 3 | 5>('ALL');

  // Festivals state
  const [festivalScope, setFestivalScope] = useState<'upcoming' | 'all' | 'past'>('upcoming');
  const [festivalCategory, setFestivalCategory] = useState<'ALL' | FestivalCategory>('ALL');
  const [festivalModalOpen, setFestivalModalOpen] = useState(false);
  const [editingFestivalId, setEditingFestivalId] = useState<string | null>(null);
  const [festivalForm, setFestivalForm] = useState<Omit<Festival, 'id'>>(EMPTY_FESTIVAL_FORM);
  const [festivalError, setFestivalError] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const activeEmployees = useMemo(
    () => employees.filter((e) => e.status === 'Active'),
    [employees]
  );

  const currentMonth = new Date().getMonth();

  const birthdayItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return activeEmployees
      .filter((emp) => emp.dob)
      .map((emp) => {
        const parsed = new Date(`${emp.dob}T00:00:00`);
        const month = Number.isNaN(parsed.getTime()) ? -1 : parsed.getMonth();
        const day = Number.isNaN(parsed.getTime()) ? 0 : parsed.getDate();
        const { daysUntil } = getDaysUntilAnnualEvent(emp.dob);
        return { emp, month, day, daysUntil };
      })
      .filter((item) => {
        if (monthFilter === 'UPCOMING' && item.daysUntil > 45) return false;
        if (typeof monthFilter === 'number' && item.month !== monthFilter) return false;
        if (q) {
          const hay = `${getFullName(item.emp)} ${item.emp.nickname} ${item.emp.department} ${item.emp.entity} ${item.emp.squadId}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'soonest') return a.daysUntil - b.daysUntil;
        if (sortBy === 'calendar') return a.month - b.month || a.day - b.day;
        return getFullName(a.emp).localeCompare(getFullName(b.emp));
      });
  }, [activeEmployees, monthFilter, search, sortBy]);

  const anniversaryItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return activeEmployees
      .filter((emp) => emp.joiningDate)
      .map((emp) => {
        const parsed = new Date(`${emp.joiningDate}T00:00:00`);
        const month = Number.isNaN(parsed.getTime()) ? -1 : parsed.getMonth();
        const day = Number.isNaN(parsed.getTime()) ? 0 : parsed.getDate();
        const { daysUntil, yearsCompleting } = getDaysUntilAnnualEvent(emp.joiningDate);
        return { emp, month, day, daysUntil, yearsCompleting };
      })
      .filter((item) => {
        if (item.yearsCompleting < 1) return false;
        if (milestoneFilter !== 'ALL' && item.yearsCompleting < milestoneFilter) return false;
        if (monthFilter === 'UPCOMING' && item.daysUntil > 45) return false;
        if (typeof monthFilter === 'number' && item.month !== monthFilter) return false;
        if (q) {
          const hay = `${getFullName(item.emp)} ${item.emp.nickname} ${item.emp.department} ${item.emp.entity} ${item.emp.squadId}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'soonest') return a.daysUntil - b.daysUntil;
        if (sortBy === 'calendar') return a.month - b.month || a.day - b.day;
        return getFullName(a.emp).localeCompare(getFullName(b.emp));
      });
  }, [activeEmployees, milestoneFilter, monthFilter, search, sortBy]);

  const filteredFestivals = useMemo(() => {
    const q = search.trim().toLowerCase();
    return festivals
      .map((fest) => ({ fest, daysFromToday: getDaysFromToday(fest.date) }))
      .filter(({ fest, daysFromToday }) => {
        if (festivalScope === 'upcoming' && daysFromToday < 0) return false;
        if (festivalScope === 'past' && daysFromToday >= 0) return false;
        if (festivalCategory !== 'ALL' && fest.category !== festivalCategory) return false;
        if (q) {
          const hay = `${fest.name} ${fest.category} ${fest.description}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) =>
        festivalScope === 'past'
          ? b.fest.date.localeCompare(a.fest.date)
          : a.fest.date.localeCompare(b.fest.date)
      );
  }, [festivalCategory, festivalScope, festivals, search]);

  const bdayStats = useMemo(() => {
    const list = activeEmployees
      .filter((e) => e.dob)
      .map((e) => ({
        month: new Date(`${e.dob}T00:00:00`).getMonth(),
        daysUntil: getDaysUntilAnnualEvent(e.dob).daysUntil,
      }));
    return {
      today: list.filter((i) => i.daysUntil === 0).length,
      next30: list.filter((i) => i.daysUntil <= 30).length,
      thisMonth: list.filter((i) => i.month === currentMonth).length,
      total: list.length,
    };
  }, [activeEmployees, currentMonth]);

  const annivStats = useMemo(() => {
    const list = activeEmployees
      .filter((e) => e.joiningDate)
      .map((e) => ({
        month: new Date(`${e.joiningDate}T00:00:00`).getMonth(),
        ...getDaysUntilAnnualEvent(e.joiningDate),
      }))
      .filter((i) => i.yearsCompleting >= 1);
    return {
      today: list.filter((i) => i.daysUntil === 0).length,
      next30: list.filter((i) => i.daysUntil <= 30).length,
      thisMonth: list.filter((i) => i.month === currentMonth).length,
      fivePlus: list.filter((i) => i.yearsCompleting >= 5).length,
    };
  }, [activeEmployees, currentMonth]);

  const openAddFestival = () => {
    setEditingFestivalId(null);
    setFestivalForm({
      ...EMPTY_FESTIVAL_FORM,
      date: new Date().toISOString().slice(0, 10),
    });
    setFestivalError('');
    setFestivalModalOpen(true);
  };

  const openEditFestival = (fest: Festival) => {
    setEditingFestivalId(fest.id);
    setFestivalForm({
      name: fest.name,
      date: fest.date,
      category: fest.category,
      description: fest.description,
      wishMessage: fest.wishMessage || '',
    });
    setFestivalError('');
    setFestivalModalOpen(true);
  };

  const handleSaveFestival = (e: React.FormEvent) => {
    e.preventDefault();
    if (!festivalForm.name.trim()) {
      setFestivalError('Enter a festival or holiday name.');
      return;
    }
    if (!festivalForm.date) {
      setFestivalError('Select a date for this festival.');
      return;
    }
    const payload = {
      name: festivalForm.name.trim(),
      date: festivalForm.date,
      category: festivalForm.category,
      description: festivalForm.description.trim(),
      wishMessage: festivalForm.wishMessage?.trim() || '',
    };
    if (editingFestivalId) {
      onUpdateFestival(editingFestivalId, payload);
    } else {
      onAddFestival(payload);
    }
    setFestivalModalOpen(false);
  };

  const handleCopyWish = async (fest: Festival) => {
    const text =
      fest.wishMessage?.trim() ||
      `Wishing everyone at Shreyas Media a joyful ${fest.name}!`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(fest.id);
      window.setTimeout(() => setCopiedId((prev) => (prev === fest.id ? null : prev)), 1800);
    } catch {
      // Clipboard blocked in restricted frame
    }
  };

  const formatFestivalDateParts = (dateStr: string) => {
    const parsed = new Date(`${dateStr}T00:00:00`);
    if (Number.isNaN(parsed.getTime())) {
      return { monthShort: '---', day: '--', year: '', weekday: '' };
    }
    return {
      monthShort: parsed.toLocaleDateString('en-IN', { month: 'short' }),
      day: String(parsed.getDate()).padStart(2, '0'),
      year: String(parsed.getFullYear()),
      weekday: parsed.toLocaleDateString('en-IN', { weekday: 'long' }),
    };
  };

  if (mode === 'festivals') {
    const upcomingCount = festivals.filter((f) => getDaysFromToday(f.date) >= 0).length;
    const publicCount = festivals.filter((f) => f.category === 'Public Holiday').length;
    const nextFestival = festivals
      .map((f) => ({ f, d: getDaysFromToday(f.date) }))
      .filter((i) => i.d >= 0)
      .sort((a, b) => a.d - b.d)[0];

    return (
      <div className="space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[13px] text-[#5f6368]">Special Days / Festivals</p>
            <h1 className="mt-1.5 font-display text-[28px] font-medium tracking-[-0.02em] text-[#1f1f1f] sm:text-[32px]">
              Festivals & Holidays
            </h1>
            <p className="mt-1 text-[15px] text-[#5f6368]">
              Configure company holidays, cultural celebrations, and shareable team greetings.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto shrink-0">
            <CustomizeFieldsButton scope="festival" />
            <button
              type="button"
              onClick={openAddFestival}
              className="inline-flex h-10 items-center gap-2 rounded-full bg-[#0b57d0] px-5 text-[14px] font-medium text-white transition-colors hover:bg-[#0842a0] whitespace-nowrap shrink-0"
            >
              <CalendarPlus className="h-4 w-4" aria-hidden="true" />
              <span>Add Festival</span>
            </button>
          </div>
        </div>

        {/* Summary Strip */}
        <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="rounded-[20px] border border-[#e5e8ec] bg-white p-5">
            <p className="text-[13px] text-[#5f6368]">Total Configured</p>
            <p className="mt-2 font-display text-[30px] font-medium text-[#1f1f1f] tabular-nums">
              {festivals.length}
            </p>
          </div>
          <div className="rounded-[20px] border border-[#e5e8ec] bg-white p-5">
            <p className="text-[13px] text-[#5f6368]">Upcoming</p>
            <p className="mt-2 font-display text-[30px] font-medium text-[#1f1f1f] tabular-nums">
              {upcomingCount}
            </p>
          </div>
          <div className="rounded-[20px] border border-[#e5e8ec] bg-white p-5">
            <p className="text-[13px] text-[#5f6368]">Public Holidays</p>
            <p className="mt-2 font-display text-[30px] font-medium text-[#1f1f1f] tabular-nums">
              {publicCount}
            </p>
          </div>
          <div className="rounded-[20px] border border-[#e5e8ec] bg-[#f8fafd] p-5">
            <p className="text-[13px] text-[#5f6368]">Next Celebration</p>
            <p className="mt-2 truncate font-display text-[19px] font-medium text-[#0b57d0]">
              {nextFestival ? nextFestival.f.name : 'None upcoming'}
            </p>
            {nextFestival && (
              <p className="mt-0.5 text-[12.5px] text-[#5f6368] tabular-nums">
                {formatShortDayMonth(nextFestival.f.date)} · {formatCountdownLabel(nextFestival.d)}
              </p>
            )}
          </div>
        </section>

        {/* Controls */}
        <div className="flex flex-col gap-3 rounded-[20px] border border-[#e5e8ec] bg-[#f8fafd] p-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 rounded-full bg-white p-1 border border-[#e5e8ec]">
              {(['upcoming', 'all', 'past'] as const).map((scope) => (
                <button
                  key={scope}
                  type="button"
                  onClick={() => setFestivalScope(scope)}
                  className={`rounded-full px-3.5 py-1.5 text-[13px] font-medium capitalize transition-colors whitespace-nowrap shrink-0 ${
                    festivalScope === scope
                      ? 'bg-[#0b57d0] text-white'
                      : 'text-[#444746] hover:bg-[#f0f4f9]'
                  }`}
                >
                  {scope}
                </button>
              ))}
            </div>

            <select
              aria-label="Filter by festival category"
              value={festivalCategory}
              onChange={(e) => setFestivalCategory(e.target.value as 'ALL' | FestivalCategory)}
              className="h-9 rounded-full border border-[#dce2ea] bg-white px-3.5 text-[13px] text-[#1f1f1f] outline-none focus:border-[#0b57d0]"
            >
              <option value="ALL">All Categories</option>
              {FESTIVAL_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="relative w-full lg:w-72">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5f6368]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search festivals or notes..."
              className="h-9 w-full rounded-full border border-[#dce2ea] bg-white pl-9 pr-4 text-[13.5px] text-[#1f1f1f] placeholder:text-[#747775] outline-none focus:border-[#0b57d0]"
            />
          </div>
        </div>

        {/* Festivals Grid */}
        {filteredFestivals.length === 0 ? (
          <div className="rounded-[20px] border border-[#e5e8ec] bg-white px-6 py-14 text-center">
            <p className="font-display text-[17px] font-medium text-[#1f1f1f]">
              No festivals match your filters
            </p>
            <p className="mt-1 text-[14px] text-[#5f6368]">
              Try switching to All or add a new company festival / holiday.
            </p>
            <button
              type="button"
              onClick={openAddFestival}
              className="mt-4 inline-flex h-10 items-center gap-2 rounded-full bg-[#0b57d0] px-5 text-[14px] font-medium text-white hover:bg-[#0842a0]"
            >
              <CalendarPlus className="h-4 w-4" aria-hidden="true" />
              <span>Add Festival</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {filteredFestivals.map(({ fest, daysFromToday }, idx) => {
              const parts = formatFestivalDateParts(fest.date);
              const isSoon = daysFromToday >= 0 && daysFromToday <= 14;
              const isToday = daysFromToday === 0;
              const wishText =
                fest.wishMessage?.trim() ||
                `Wishing everyone at Shreyas Media a joyful ${fest.name}!`;

              return (
                <motion.article
                  key={fest.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.22, delay: Math.min(idx * 0.025, 0.2), ease: [0.16, 1, 0.3, 1] }}
                  className={`flex flex-col justify-between rounded-[20px] border p-5 transition-colors ${
                    isToday
                      ? 'border-[#0b57d0] bg-[#f4f8ff]'
                      : isSoon
                        ? 'border-[#c2d7fa] bg-white'
                        : 'border-[#e5e8ec] bg-white hover:border-[#cfd6df]'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3.5 min-w-0">
                        <div className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-2xl bg-[#f0f4f9] text-[#1f1f1f]">
                          <span className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[#0b57d0]">
                            {parts.monthShort}
                          </span>
                          <span className="font-display text-[22px] font-semibold leading-none tabular-nums">
                            {parts.day}
                          </span>
                        </div>
                        <div className="min-w-0">
                          <h2 className="font-display text-[18px] font-semibold leading-snug text-[#1f1f1f]">
                            {fest.name}
                          </h2>
                          <p className="mt-0.5 text-[12.5px] text-[#5f6368]">
                            {parts.weekday} {parts.year}
                          </p>
                          <p className="mt-0.5 text-[12.5px] text-[#5f6368]">
                            {fest.category} ·{' '}
                            <span
                              className={`tabular-nums font-medium ${
                                isToday
                                  ? 'text-[#0b57d0]'
                                  : isSoon
                                    ? 'text-[#0842a0]'
                                    : 'text-[#5f6368]'
                              }`}
                            >
                              {formatCountdownLabel(daysFromToday)}
                            </span>
                          </p>
                        </div>
                      </div>
                    </div>

                    {fest.description && (
                      <p className="mt-3.5 text-[13.5px] leading-relaxed text-[#444746]">
                        {fest.description}
                      </p>
                    )}
                  </div>

                  <div className="mt-5 flex items-center justify-between gap-2 border-t border-[#f0f2f5] pt-3.5">
                    <div className="flex items-center gap-1.5">
                      <a
                        href={`https://wa.me/?text=${encodeURIComponent(wishText)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[12.5px] font-medium text-[#188038] transition-colors hover:bg-[#e6f4ea] whitespace-nowrap shrink-0"
                      >
                        <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Share Wish</span>
                      </a>
                      <button
                        type="button"
                        onClick={() => handleCopyWish(fest)}
                        aria-label={`Copy greeting for ${fest.name}`}
                        className="flex h-8 w-8 items-center justify-center rounded-full text-[#444746] transition-colors hover:bg-[#f0f4f9]"
                      >
                        {copiedId === fest.id ? (
                          <Check className="h-3.5 w-3.5 text-[#188038]" aria-hidden="true" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                      </button>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditFestival(fest)}
                        aria-label={`Edit ${fest.name}`}
                        className="flex h-8 w-8 items-center justify-center rounded-full text-[#444746] transition-colors hover:bg-[#f0f4f9] hover:text-[#0b57d0]"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(fest.id)}
                        aria-label={`Delete ${fest.name}`}
                        className="flex h-8 w-8 items-center justify-center rounded-full text-[#444746] transition-colors hover:bg-[#fce8e6] hover:text-[#b3261e]"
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

        {/* Add / Edit Festival Modal */}
        <AnimatePresence>
          {festivalModalOpen && (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center p-4"
              role="dialog"
              aria-modal="true"
              aria-labelledby="festival-modal-title"
            >
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setFestivalModalOpen(false)}
                className="fixed inset-0 bg-[#1f1f1f]/35 backdrop-blur-[1px]"
              />
              <motion.form
                onSubmit={handleSaveFestival}
                initial={{ opacity: 0, scale: 0.96, y: 12 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96, y: 8 }}
                transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                className="relative z-10 w-full max-w-lg rounded-[24px] border border-[#e5e8ec] bg-white p-6 shadow-[0_16px_48px_rgba(31,31,31,0.18)]"
              >
                <div className="flex items-center justify-between gap-4">
                  <h2
                    id="festival-modal-title"
                    className="font-display text-[20px] font-medium text-[#1f1f1f]"
                  >
                    {editingFestivalId ? 'Edit Festival' : 'Add Festival'}
                  </h2>
                  <button
                    type="button"
                    onClick={() => setFestivalModalOpen(false)}
                    aria-label="Close modal"
                    className="flex h-9 w-9 items-center justify-center rounded-full text-[#444746] hover:bg-[#f0f4f9]"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>

                <div className="mt-5 space-y-4">
                  <div>
                    <label className="block text-[13px] font-medium text-[#444746]">
                      Festival / Holiday Name *
                    </label>
                    <input
                      type="text"
                      value={festivalForm.name}
                      onChange={(e) => setFestivalForm((prev) => ({ ...prev, name: e.target.value }))}
                      placeholder="e.g., Bonalu, Diwali, Annual Day"
                      className="mt-1.5 h-10 w-full rounded-xl border border-[#dce2ea] px-3.5 text-[14px] text-[#1f1f1f] outline-none focus:border-[#0b57d0]"
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label className="block text-[13px] font-medium text-[#444746]">
                        Date *
                      </label>
                      <input
                        type="date"
                        value={festivalForm.date}
                        onChange={(e) => setFestivalForm((prev) => ({ ...prev, date: e.target.value }))}
                        className="mt-1.5 h-10 w-full rounded-xl border border-[#dce2ea] px-3.5 text-[14px] text-[#1f1f1f] outline-none focus:border-[#0b57d0] tabular-nums"
                      />
                    </div>

                    <div>
                      <label className="block text-[13px] font-medium text-[#444746]">
                        Category
                      </label>
                      <select
                        value={festivalForm.category}
                        onChange={(e) =>
                          setFestivalForm((prev) => ({
                            ...prev,
                            category: e.target.value as FestivalCategory,
                          }))
                        }
                        className="mt-1.5 h-10 w-full rounded-xl border border-[#dce2ea] bg-white px-3.5 text-[14px] text-[#1f1f1f] outline-none focus:border-[#0b57d0]"
                      >
                        {FESTIVAL_CATEGORIES.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[13px] font-medium text-[#444746]">
                      Holiday Notes / Description
                    </label>
                    <textarea
                      rows={2}
                      value={festivalForm.description}
                      onChange={(e) =>
                        setFestivalForm((prev) => ({ ...prev, description: e.target.value }))
                      }
                      placeholder="Office closure info, dress code, or team celebration details..."
                      className="mt-1.5 w-full rounded-xl border border-[#dce2ea] px-3.5 py-2.5 text-[14px] text-[#1f1f1f] outline-none focus:border-[#0b57d0]"
                    />
                  </div>

                  <div>
                    <label className="block text-[13px] font-medium text-[#444746]">
                      Default Wish Message (for WhatsApp / Copy)
                    </label>
                    <textarea
                      rows={2}
                      value={festivalForm.wishMessage || ''}
                      onChange={(e) =>
                        setFestivalForm((prev) => ({ ...prev, wishMessage: e.target.value }))
                      }
                      placeholder="Happy Festival from all of us at Shreyas Media!"
                      className="mt-1.5 w-full rounded-xl border border-[#dce2ea] px-3.5 py-2.5 text-[14px] text-[#1f1f1f] outline-none focus:border-[#0b57d0]"
                    />
                  </div>

                  {festivalError && (
                    <p className="text-[13px] font-medium text-[#b3261e]">{festivalError}</p>
                  )}
                </div>

                <div className="mt-6 flex items-center justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => setFestivalModalOpen(false)}
                    className="h-10 rounded-full px-5 text-[14px] font-medium text-[#444746] hover:bg-[#f0f4f9]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="h-10 rounded-full bg-[#0b57d0] px-6 text-[14px] font-medium text-white hover:bg-[#0842a0]"
                  >
                    {editingFestivalId ? 'Save Changes' : 'Add Festival'}
                  </button>
                </div>
              </motion.form>
            </div>
          )}
        </AnimatePresence>

        {/* Delete Festival Confirm */}
        <AnimatePresence>
          {confirmDeleteId && (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center p-4"
              role="dialog"
              aria-modal="true"
            >
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setConfirmDeleteId(null)}
                className="fixed inset-0 bg-[#1f1f1f]/35"
              />
              <motion.div
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.96 }}
                className="relative z-10 w-full max-w-sm rounded-[24px] border border-[#e5e8ec] bg-white p-6 shadow-[0_16px_48px_rgba(31,31,31,0.18)]"
              >
                <h2 className="font-display text-[18px] font-medium text-[#1f1f1f]">
                  Remove festival?
                </h2>
                <p className="mt-2 text-[14px] text-[#5f6368]">
                  This removes the entry from the Shreyas Media festivals calendar and notification reminders.
                </p>
                <div className="mt-5 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(null)}
                    className="h-9 rounded-full px-4 text-[13.5px] font-medium text-[#444746] hover:bg-[#f0f4f9]"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onDeleteFestival(confirmDeleteId);
                      setConfirmDeleteId(null);
                    }}
                    className="h-9 rounded-full bg-[#b3261e] px-4 text-[13.5px] font-medium text-white hover:bg-[#8c1d18]"
                  >
                    Delete
                  </button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>
      </div>
    );
  }

  const isBirthday = mode === 'birthdays';
  const records = isBirthday ? birthdayItems : anniversaryItems;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[13px] text-[#5f6368]">
            Special Days / {isBirthday ? 'Birthdays' : 'Anniversaries'}
          </p>
          <h1 className="mt-1.5 font-display text-[28px] font-medium tracking-[-0.02em] text-[#1f1f1f] sm:text-[32px]">
            {isBirthday ? 'Team Birthdays' : 'Work Anniversaries'}
          </h1>
          <p className="mt-1 text-[15px] text-[#5f6368]">
            {isBirthday
              ? 'Celebrate every active squad member — filter by month and send instant birthday wishes.'
              : 'Track tenure milestones across Shreyas Media and recognize long-term contributors.'}
          </p>
        </div>
      </div>

      {/* KPI Strip */}
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-[20px] border border-[#e5e8ec] bg-white p-5">
          <p className="text-[13px] text-[#5f6368]">Today</p>
          <p className="mt-2 font-display text-[30px] font-medium text-[#0b57d0] tabular-nums">
            {isBirthday ? bdayStats.today : annivStats.today}
          </p>
        </div>
        <div className="rounded-[20px] border border-[#e5e8ec] bg-white p-5">
          <p className="text-[13px] text-[#5f6368]">Next 30 Days</p>
          <p className="mt-2 font-display text-[30px] font-medium text-[#1f1f1f] tabular-nums">
            {isBirthday ? bdayStats.next30 : annivStats.next30}
          </p>
        </div>
        <div className="rounded-[20px] border border-[#e5e8ec] bg-white p-5">
          <p className="text-[13px] text-[#5f6368]">In {MONTH_NAMES[currentMonth]}</p>
          <p className="mt-2 font-display text-[30px] font-medium text-[#1f1f1f] tabular-nums">
            {isBirthday ? bdayStats.thisMonth : annivStats.thisMonth}
          </p>
        </div>
        <div className="rounded-[20px] border border-[#e5e8ec] bg-[#f8fafd] p-5">
          <p className="text-[13px] text-[#5f6368]">
            {isBirthday ? 'Active Profiles Tracked' : '5+ Year Milestones'}
          </p>
          <p className="mt-2 font-display text-[30px] font-medium text-[#1f1f1f] tabular-nums">
            {isBirthday ? bdayStats.total : annivStats.fivePlus}
          </p>
        </div>
      </section>

      {/* Filters & Search */}
      <div className="flex flex-col gap-3 rounded-[20px] border border-[#e5e8ec] bg-[#f8fafd] p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-full border border-[#e5e8ec] bg-white p-1">
            <button
              type="button"
              onClick={() => setMonthFilter('ALL')}
              className={`rounded-full px-3 py-1.5 text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                monthFilter === 'ALL' ? 'bg-[#0b57d0] text-white' : 'text-[#444746] hover:bg-[#f0f4f9]'
              }`}
            >
              All
            </button>
            <button
              type="button"
              onClick={() => setMonthFilter('UPCOMING')}
              className={`rounded-full px-3 py-1.5 text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                monthFilter === 'UPCOMING' ? 'bg-[#0b57d0] text-white' : 'text-[#444746] hover:bg-[#f0f4f9]'
              }`}
            >
              Next 45 Days
            </button>
            <button
              type="button"
              onClick={() => setMonthFilter(currentMonth)}
              className={`rounded-full px-3 py-1.5 text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                monthFilter === currentMonth ? 'bg-[#0b57d0] text-white' : 'text-[#444746] hover:bg-[#f0f4f9]'
              }`}
            >
              This Month
            </button>
          </div>

          <select
            aria-label="Filter by month"
            value={typeof monthFilter === 'number' ? String(monthFilter) : ''}
            onChange={(e) => setMonthFilter(e.target.value === '' ? 'ALL' : Number(e.target.value))}
            className="h-9 rounded-full border border-[#dce2ea] bg-white px-3.5 text-[13px] text-[#1f1f1f] outline-none focus:border-[#0b57d0]"
          >
            <option value="">Pick Month…</option>
            {MONTH_NAMES.map((m, i) => (
              <option key={m} value={i}>
                {m}
              </option>
            ))}
          </select>

          {!isBirthday && (
            <select
              aria-label="Filter by tenure milestone"
              value={milestoneFilter}
              onChange={(e) =>
                setMilestoneFilter(e.target.value === 'ALL' ? 'ALL' : (Number(e.target.value) as 1 | 3 | 5))
              }
              className="h-9 rounded-full border border-[#dce2ea] bg-white px-3.5 text-[13px] text-[#1f1f1f] outline-none focus:border-[#0b57d0]"
            >
              <option value="ALL">All Milestones</option>
              <option value="1">1+ Year</option>
              <option value="3">3+ Years</option>
              <option value="5">5+ Years</option>
            </select>
          )}

          <select
            aria-label="Sort order"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'soonest' | 'calendar' | 'name')}
            className="h-9 rounded-full border border-[#dce2ea] bg-white px-3.5 text-[13px] text-[#1f1f1f] outline-none focus:border-[#0b57d0]"
          >
            <option value="soonest">Sort: Upcoming Soonest</option>
            <option value="calendar">Sort: Calendar Order</option>
            <option value="name">Sort: Name (A–Z)</option>
          </select>
        </div>

        <div className="relative w-full lg:w-64">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5f6368]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, nickname, team..."
            className="h-9 w-full rounded-full border border-[#dce2ea] bg-white pl-9 pr-4 text-[13.5px] text-[#1f1f1f] placeholder:text-[#747775] outline-none focus:border-[#0b57d0]"
          />
        </div>
      </div>

      {/* Employee Grid View */}
      {records.length === 0 ? (
        <div className="rounded-[20px] border border-[#e5e8ec] bg-white px-6 py-14 text-center">
          <p className="font-display text-[17px] font-medium text-[#1f1f1f]">
            No {isBirthday ? 'birthdays' : 'work anniversaries'} match your filter
          </p>
          <p className="mt-1 text-[14px] text-[#5f6368]">
            Try selecting All to view the complete squad calendar.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {records.map((item, idx) => {
            const { emp, daysUntil } = item;
            const yearsCompleting =
              'yearsCompleting' in item && typeof item.yearsCompleting === 'number'
                ? item.yearsCompleting
                : 0;
            const isToday = daysUntil === 0;
            const isTomorrow = daysUntil === 1;
            const isThisWeek = daysUntil > 0 && daysUntil <= 7;
            const isThisMonth = daysUntil > 7 && daysUntil <= 30;
            const dateStr = isBirthday ? emp.dob : emp.joiningDate;
            const parsedDate = dateStr ? new Date(`${dateStr}T00:00:00`) : null;
            const validDate = parsedDate && !Number.isNaN(parsedDate.getTime()) ? parsedDate : null;
            const dayNum = validDate ? String(validDate.getDate()).padStart(2, '0') : '--';
            const monthShort = validDate
              ? validDate.toLocaleDateString('en-IN', { month: 'short' }).toUpperCase()
              : '---';

            // Calculate next turning age for birthdays
            let turningAge = 0;
            if (isBirthday && validDate) {
              const now = new Date();
              const nextBdayYear =
                validDate.getMonth() > now.getMonth() ||
                (validDate.getMonth() === now.getMonth() && validDate.getDate() >= now.getDate())
                  ? now.getFullYear()
                  : now.getFullYear() + 1;
              turningAge = Math.max(0, nextBdayYear - validDate.getFullYear());
            }

            const countdownPrimary = isToday
              ? 'TODAY'
              : isTomorrow
                ? 'TOMORROW'
                : `${daysUntil} ${daysUntil === 1 ? 'DAY' : 'DAYS'}`;
            const countdownSub = isToday
              ? isBirthday
                ? 'Send birthday wish!'
                : 'Celebrate milestone!'
              : isTomorrow
                ? 'Coming up next'
                : isThisWeek
                  ? 'This week'
                  : isThisMonth
                    ? 'Within 30 days'
                    : 'Away';

            const wishMsg = isBirthday
              ? `Happy Birthday ${emp.nickname}! Wishing you an amazing year ahead from all of us at Shreyas Media.`
              : `Congratulations on completing ${yearsCompleting} awesome year${yearsCompleting === 1 ? '' : 's'} with Shreyas Media, ${emp.nickname}!`;
            const subject = isBirthday
              ? `Happy Birthday, ${emp.nickname}!`
              : `Happy ${yearsCompleting}-Year Work Anniversary, ${emp.nickname}!`;

            return (
              <motion.article
                key={emp.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.22, delay: Math.min(idx * 0.02, 0.22), ease: [0.16, 1, 0.3, 1] }}
                className={`group flex flex-col justify-between overflow-hidden rounded-[22px] border transition-colors ${
                  isToday
                    ? 'border-[#0b57d0] bg-[#f4f8ff]'
                    : isThisWeek
                      ? 'border-[#9ad5ad] bg-white hover:border-[#137333]'
                      : isThisMonth
                        ? 'border-[#c2d7fa] bg-white hover:border-[#0b57d0]'
                        : 'border-[#e5e8ec] bg-white hover:border-[#cfd6df]'
                }`}
              >
                {/* Prominent Date & Countdown Banner */}
                <div
                  className={`flex items-center justify-between gap-3 border-b px-4 py-3 ${
                    isToday
                      ? 'border-[#c2d7fa] bg-[#0b57d0] text-white'
                      : isThisWeek
                        ? 'border-[#cdebd6] bg-[#f2fbf5] text-[#0c6b3a]'
                        : isThisMonth
                          ? 'border-[#dbe7fc] bg-[#f4f8ff] text-[#0b57d0]'
                          : 'border-[#eceff3] bg-[#f8fafd] text-[#1f1f1f]'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl leading-none ${
                        isToday
                          ? 'bg-white text-[#0b57d0]'
                          : isThisWeek
                            ? 'bg-white border border-[#cdebd6] text-[#0c6b3a]'
                            : isThisMonth
                              ? 'bg-white border border-[#c2d7fa] text-[#0b57d0]'
                              : 'bg-white border border-[#e5e8ec] text-[#1f1f1f]'
                      }`}
                    >
                      <span className="text-[10px] font-bold tracking-[0.06em]">
                        {monthShort}
                      </span>
                      <span className="mt-0.5 font-display text-[20px] font-bold tabular-nums">
                        {dayNum}
                      </span>
                    </div>

                    <div className="min-w-0">
                      <p
                        className={`flex items-center gap-1 text-[11px] font-semibold uppercase tracking-[0.05em] ${
                          isToday ? 'text-white/85' : 'text-[#5f6368]'
                        }`}
                      >
                        {isBirthday ? (
                          <Cake className="h-3 w-3 shrink-0" aria-hidden="true" />
                        ) : (
                          <Award className="h-3 w-3 shrink-0" aria-hidden="true" />
                        )}
                        <span>{isBirthday ? 'Birthday' : 'Anniversary'}</span>
                      </p>
                      <p
                        className={`mt-0.5 text-[12.5px] font-medium tabular-nums ${
                          isToday ? 'text-white' : 'text-[#1f1f1f]'
                        }`}
                      >
                        {formatShortDayMonth(dateStr)}
                        {isBirthday && turningAge > 0 && turningAge < 100
                          ? ` · Turns ${turningAge}`
                          : !isBirthday && yearsCompleting > 0
                            ? ` · ${yearsCompleting} yr${yearsCompleting === 1 ? '' : 's'}`
                            : ''}
                      </p>
                    </div>
                  </div>

                  <div className="shrink-0 text-right">
                    <p
                      className={`font-display text-[17px] font-bold leading-none tracking-[-0.01em] tabular-nums ${
                        isToday
                          ? 'text-white'
                          : isThisWeek
                            ? 'text-[#0c6b3a]'
                            : isThisMonth
                              ? 'text-[#0b57d0]'
                              : 'text-[#1f1f1f]'
                      }`}
                    >
                      {countdownPrimary}
                    </p>
                    <p
                      className={`mt-1 text-[11px] font-medium ${
                        isToday ? 'text-white/80' : 'text-[#5f6368]'
                      }`}
                    >
                      {countdownSub}
                    </p>
                  </div>
                </div>

                {/* Employee Body */}
                <div className="flex flex-1 flex-col justify-between p-5">
                  <button
                    type="button"
                    onClick={() => onOpenProfile(emp.id)}
                    className="flex w-full flex-col items-center text-center"
                  >
                    <AvatarDP
                      employee={emp}
                      className="h-20 w-20 ring-2 ring-[#f0f4f9] transition-transform duration-200 group-hover:scale-[1.03]"
                      textClassName="text-[24px]"
                      rounded="rounded-full"
                    />
                    <h2 className="mt-3.5 w-full truncate font-display text-[21px] font-semibold leading-tight text-[#1f1f1f] transition-colors group-hover:text-[#0b57d0]">
                      {emp.nickname}
                    </h2>
                    <p className="mt-0.5 w-full truncate font-display text-[15.5px] font-medium text-[#3c4043]">
                      {getFullName(emp)}
                    </p>
                    <p className="mt-1 w-full truncate text-[12.5px] text-[#5f6368]">
                      {emp.designation} · {emp.department}
                    </p>
                    <p className="mt-0.5 text-[12px] text-[#747775] tabular-nums">
                      {emp.squadId} · {emp.entity}
                    </p>
                  </button>

                  <div className="mt-4 flex items-center justify-center gap-2 border-t border-[#f0f2f5] pt-3.5">
                    <a
                      href={buildWhatsAppHref(emp.whatsapp, wishMsg)}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Send WhatsApp wish to ${getFullName(emp)}`}
                      className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-full bg-[#e6f4ea] px-3 text-[13px] font-medium text-[#137333] transition-colors hover:bg-[#ceead6] whitespace-nowrap"
                    >
                      <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Wish</span>
                    </a>
                    <a
                      href={buildMailtoHref(emp.companyEmail || emp.email, subject, wishMsg)}
                      aria-label={`Send email wish to ${getFullName(emp)}`}
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#dce2ea] text-[#444746] transition-colors hover:bg-[#f0f4f9] hover:text-[#0b57d0]"
                    >
                      <Mail className="h-4 w-4" aria-hidden="true" />
                    </a>
                  </div>
                </div>
              </motion.article>
            );
          })}
        </div>
      )}
    </div>
  );
}

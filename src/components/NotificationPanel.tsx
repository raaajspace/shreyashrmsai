import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Award,
  Bell,
  Cake,
  CalendarHeart,
  Check,
  CheckCheck,
  ClipboardCheck,
  Laptop,
  StickyNote,
  UserPlus,
  Wallet,
  X,
} from 'lucide-react';
import type { AdminReminder, Employee, Festival, ManagedAsset } from '../types/employee';
import {
  formatCountdownLabel,
  formatINR,
  formatShortDayMonth,
  getDaysFromToday,
  getDaysUntilAnnualEvent,
  getFullName,
  getTotalOutstandingAdvance,
} from '../utils/hrms';
import { getWarrantyStatus } from '../utils/assetManagementUtils';

export type NotificationCategory = 'people' | 'reminders' | 'actions';

export interface NotificationItem {
  id: string;
  category: NotificationCategory;
  title: string;
  subtitle: string;
  meta: string;
  priority: number; // lower = more urgent
  icon: 'birthday' | 'anniversary' | 'festival' | 'reminder' | 'draft' | 'exit' | 'entry' | 'advance' | 'asset';
  action: () => void;
}

interface NotificationPanelProps {
  employees: Employee[];
  festivals: Festival[];
  reminders: AdminReminder[];
  managedAssets?: ManagedAsset[];
  readIds: string[];
  onMarkRead: (id: string) => void;
  onMarkAllRead: (allIds: string[]) => void;
  onOpenProfile: (employeeId: string) => void;
  onNavigateView: (viewId: string) => void;
  engagementItems?: {id:string;title:string;route:string;createdAt:string}[];
}

export function NotificationPanel({
  employees,
  festivals,
  reminders,
  managedAssets = [],
  readIds,
  onMarkRead,
  onMarkAllRead,
  onOpenProfile,
  onNavigateView,
  engagementItems = [],
}: NotificationPanelProps) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<'all' | NotificationCategory>('all');
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const notifications = useMemo<NotificationItem[]>(() => {
    const items: NotificationItem[] = [];
    const activeEmployees = employees.filter((e) => e.status === 'Active');

    // 1. Overdue, due today, upcoming (<= 7d), or pinned admin reminders
    for (const rem of reminders) {
      if (rem.done) continue;
      if (rem.dueDate) {
        const d = getDaysFromToday(rem.dueDate);
        if (d <= 7) {
          items.push({
            id: `rem-${rem.id}-${rem.dueDate}`,
            category: 'reminders',
            title: rem.title,
            subtitle: rem.content || 'Internal HR reminder on Galaxy',
            meta: d < 0 ? `Overdue · ${formatShortDayMonth(rem.dueDate)}` : `${formatCountdownLabel(d)} · ${formatShortDayMonth(rem.dueDate)}`,
            priority: d < 0 ? 0 : d === 0 ? 1 : 2 + d * 0.05,
            icon: 'reminder',
            action: () => onNavigateView('galaxy'),
          });
        }
      } else if (rem.pinned) {
        items.push({
          id: `rem-pin-${rem.id}`,
          category: 'reminders',
          title: rem.title,
          subtitle: rem.content || 'Pinned sticky note',
          meta: 'Pinned reminder',
          priority: 4,
          icon: 'reminder',
          action: () => onNavigateView('galaxy'),
        });
      }
    }

    // 2. Exit Formalities Queue
    const exitQueue = employees.filter((e) => e.status === 'Exit In Progress');
    for (const emp of exitQueue) {
      const done = emp.exitChecklist.filter((c) => c.completed).length;
      const total = emp.exitChecklist.length || 1;
      items.push({
        id: `exit-${emp.id}-${done}`,
        category: 'actions',
        title: `Exit checklist: ${emp.nickname} (${getFullName(emp)})`,
        subtitle: `${emp.exitTargetStatus || 'Exit'} clearance · ${done}/${total} steps completed`,
        meta: emp.exitDate ? `LWD ${formatShortDayMonth(emp.exitDate)}` : 'Action needed',
        priority: 1.2,
        icon: 'exit',
        action: () => onNavigateView('formalities-exit'),
      });
    }

    // 3. Drafts / Queue awaiting review
    const drafts = employees.filter((e) => e.status === 'Draft');
    if (drafts.length > 0) {
      items.push({
        id: `drafts-count-${drafts.length}-${drafts.map((d) => d.id).join(',')}`,
        category: 'actions',
        title: `${drafts.length} profile${drafts.length === 1 ? '' : 's'} waiting in Drafts / Queue`,
        subtitle: drafts.map((d) => d.nickname || getFullName(d)).slice(0, 3).join(', '),
        meta: 'Review & publish',
        priority: 1.5,
        icon: 'draft',
        action: () => onNavigateView('squad-drafts'),
      });
    }

    // 4. Entry Checklists incomplete
    const pendingEntry = activeEmployees.filter(
      (e) => e.entryChecklist.length > 0 && e.entryChecklist.some((c) => !c.completed)
    );
    if (pendingEntry.length > 0) {
      items.push({
        id: `entry-pending-${pendingEntry.length}`,
        category: 'actions',
        title: `${pendingEntry.length} onboarding checklist${pendingEntry.length === 1 ? '' : 's'} pending`,
        subtitle: pendingEntry.map((e) => e.nickname).slice(0, 3).join(', '),
        meta: 'Entry Formalities',
        priority: 3.2,
        icon: 'entry',
        action: () => onNavigateView('formalities-entry'),
      });
    }

    // 5. Birthdays (next 14 days)
    for (const emp of activeEmployees) {
      if (!emp.dob) continue;
      const { daysUntil } = getDaysUntilAnnualEvent(emp.dob);
      if (daysUntil <= 14) {
        items.push({
          id: `bday-${emp.id}-${new Date().getFullYear()}`,
          category: 'people',
          title: `${emp.nickname}'s Birthday (${getFullName(emp)})`,
          subtitle: `${emp.designation} · ${emp.department}`,
          meta: `${formatCountdownLabel(daysUntil)} · ${formatShortDayMonth(emp.dob)}`,
          priority: daysUntil === 0 ? 0.5 : 2 + daysUntil * 0.1,
          icon: 'birthday',
          action: () => onOpenProfile(emp.id),
        });
      }
    }

    // 6. Work Anniversaries (next 14 days)
    for (const emp of activeEmployees) {
      if (!emp.joiningDate) continue;
      const { daysUntil, yearsCompleting } = getDaysUntilAnnualEvent(emp.joiningDate);
      if (daysUntil <= 14 && yearsCompleting >= 1) {
        items.push({
          id: `anniv-${emp.id}-${new Date().getFullYear()}`,
          category: 'people',
          title: `${emp.nickname} completes ${yearsCompleting} yr${yearsCompleting === 1 ? '' : 's'}`,
          subtitle: `${getFullName(emp)} · ${emp.department}`,
          meta: `${formatCountdownLabel(daysUntil)} · ${formatShortDayMonth(emp.joiningDate)}`,
          priority: daysUntil === 0 ? 0.6 : 2.1 + daysUntil * 0.1,
          icon: 'anniversary',
          action: () => onOpenProfile(emp.id),
        });
      }
    }

    // 7. Festivals (next 14 days)
    for (const fest of festivals) {
      const d = getDaysFromToday(fest.date);
      if (d >= 0 && d <= 14) {
        items.push({
          id: `fest-${fest.id}-${fest.date}`,
          category: 'people',
          title: `Festival: ${fest.name}`,
          subtitle: `${fest.category}${fest.description ? ` · ${fest.description}` : ''}`,
          meta: `${formatCountdownLabel(d)} · ${formatShortDayMonth(fest.date)}`,
          priority: d === 0 ? 0.7 : 2.2 + d * 0.1,
          icon: 'festival',
          action: () => onNavigateView('special-festivals'),
        });
      }
    }

    // 8. Outstanding salary advances summary
    const advEmployees = activeEmployees.filter((e) => getTotalOutstandingAdvance(e) > 0);
    if (advEmployees.length > 0) {
      const totalAmt = advEmployees.reduce((s, e) => s + getTotalOutstandingAdvance(e), 0);
      items.push({
        id: `adv-summary-${advEmployees.length}-${totalAmt}`,
        category: 'actions',
        title: `Active salary advances: ${formatINR(totalAmt)}`,
        subtitle: `Deductions scheduled for ${advEmployees.length} squad member${advEmployees.length === 1 ? '' : 's'}`,
        meta: 'Payroll reminder',
        priority: 4.5,
        icon: 'advance',
        action: () => onNavigateView('galaxy'),
      });
    }

    // 9. Asset Warranty Expiry Reminders (<= 45 days or expired)
    for (const asset of managedAssets) {
      if (asset.status === 'Retired' || !asset.warrantyExpiryDate) continue;
      const ws = getWarrantyStatus(asset.warrantyExpiryDate);
      if (ws.state === 'expiring-soon' || ws.state === 'expired') {
        const assignee = asset.assignedEmployeeId
          ? employees.find((e) => e.id === asset.assignedEmployeeId)
          : undefined;
        items.push({
          id: `asset-warr-${asset.id}-${asset.warrantyExpiryDate}`,
          category: 'actions',
          title: `Warranty ${ws.state === 'expired' ? 'expired' : 'expiring'}: ${asset.name}`,
          subtitle: `${asset.assetCode} · ${asset.brand} ${asset.model}${assignee ? ` · Assigned to ${getFullName(assignee)}` : ''}`,
          meta: ws.label,
          priority: ws.state === 'expired' ? 1.8 : 2.5,
          icon: 'asset',
          action: () => onNavigateView('assets'),
        });
      }
    }

    for(const n of engagementItems)items.push({id:'engagement-'+n.id,category:'actions',title:n.title,subtitle:'Squad Engagement · Review pending',meta:new Date(n.createdAt).toLocaleDateString(),priority:0,icon:'reminder',action:()=>onNavigateView(n.route)});
    return items.sort((a, b) => a.priority - b.priority);
  }, [employees, festivals, managedAssets, onNavigateView, onOpenProfile, reminders, engagementItems]);

  const readSet = useMemo(() => new Set(readIds), [readIds]);
  const unreadCount = notifications.filter((n) => !readSet.has(n.id)).length;

  const filtered = useMemo(() => {
    if (tab === 'all') return notifications;
    return notifications.filter((n) => n.category === tab);
  }, [notifications, tab]);

  const renderIcon = (icon: NotificationItem['icon']) => {
    const cls = 'h-4 w-4';
    switch (icon) {
      case 'birthday':
        return (
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#e8f0fe] text-[#0b57d0]">
            <Cake className={cls} aria-hidden="true" />
          </span>
        );
      case 'anniversary':
        return (
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#e6f4ea] text-[#137333]">
            <Award className={cls} aria-hidden="true" />
          </span>
        );
      case 'festival':
        return (
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#fef7e0] text-[#b06000]">
            <CalendarHeart className={cls} aria-hidden="true" />
          </span>
        );
      case 'reminder':
        return (
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#fef7e0] text-[#9a5b00]">
            <StickyNote className={cls} aria-hidden="true" />
          </span>
        );
      case 'draft':
        return (
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#e8f0fe] text-[#0b57d0]">
            <UserPlus className={cls} aria-hidden="true" />
          </span>
        );
      case 'exit':
        return (
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#fce8e6] text-[#b3261e]">
            <ClipboardCheck className={cls} aria-hidden="true" />
          </span>
        );
      case 'entry':
        return (
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#f0f4f9] text-[#444746]">
            <ClipboardCheck className={cls} aria-hidden="true" />
          </span>
        );
      case 'advance':
        return (
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#f0f4f9] text-[#444746]">
            <Wallet className={cls} aria-hidden="true" />
          </span>
        );
      case 'asset':
        return (
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#fef7e0] text-[#b06000]">
            <Laptop className={cls} aria-hidden="true" />
          </span>
        );
    }
  };

  return (
    <div ref={containerRef} className="relative shrink-0">
      <motion.button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        whileHover={{ scale: 1.04 }}
        whileTap={{ scale: 0.96 }}
        transition={{ duration: 0.14 }}
        aria-label={`Notifications (${unreadCount} unread)`}
        aria-expanded={open}
        aria-haspopup="dialog"
        className={`relative flex h-10 w-10 items-center justify-center rounded-full transition-colors duration-150 ${
          open
            ? 'bg-[#d3e3fd] text-[#0b57d0]'
            : 'text-[#444746] hover:bg-[#eaedf2] hover:text-[#1f1f1f]'
        }`}
      >
        <Bell className="h-5 w-5" aria-hidden="true" />
        {unreadCount > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#b3261e] px-1 text-[10.5px] font-semibold leading-none text-white tabular-nums">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </motion.button>

      <AnimatePresence>
        {open && (
          <motion.div
            role="dialog"
            aria-label="Notifications and reminders"
            initial={{ opacity: 0, y: -6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.97 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="fixed left-3 right-3 top-[68px] z-50 flex max-h-[calc(100vh-88px)] flex-col overflow-hidden rounded-[22px] border border-[#e5e8ec] bg-white shadow-[0_12px_40px_rgba(31,31,31,0.16)] sm:absolute sm:left-auto sm:right-0 sm:top-full sm:mt-2 sm:w-[410px] sm:max-h-[540px]"
          >
            <div className="flex items-center justify-between border-b border-[#eceff3] px-5 py-3.5">
              <div>
                <h2 className="font-display text-[16px] font-semibold text-[#1f1f1f]">
                  Notifications
                </h2>
                <p className="text-[12px] text-[#5f6368] tabular-nums">
                  {unreadCount} unread · {notifications.length} total reminders
                </p>
              </div>
              <div className="flex items-center gap-1">
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={() => onMarkAllRead(notifications.map((n) => n.id))}
                    className="inline-flex h-8 items-center gap-1 rounded-full px-2.5 text-[12px] font-medium text-[#0b57d0] hover:bg-[#e8f0fe] whitespace-nowrap"
                  >
                    <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Mark all read</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close notifications"
                  className="flex h-8 w-8 items-center justify-center rounded-full text-[#5f6368] hover:bg-[#f0f4f9] sm:hidden"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="flex items-center gap-1 border-b border-[#eceff3] bg-[#f8fafd] px-4 py-2">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'people', label: 'Special Days' },
                  { id: 'reminders', label: 'Notes' },
                  { id: 'actions', label: 'Actions' },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`rounded-full px-3 py-1 text-[12.5px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                    tab === t.id
                      ? 'bg-[#0b57d0] text-white'
                      : 'text-[#444746] hover:bg-[#e8edf4]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-[#f0f2f5]">
              {filtered.length === 0 ? (
                <div className="px-6 py-12 text-center">
                  <p className="font-display text-[15px] font-medium text-[#1f1f1f]">
                    All caught up
                  </p>
                  <p className="mt-1 text-[13px] text-[#5f6368]">
                    No reminders in this category right now.
                  </p>
                </div>
              ) : (
                filtered.map((item) => {
                  const isRead = readSet.has(item.id);
                  return (
                    <div
                      key={item.id}
                      className={`flex items-start gap-3 px-4 py-3.5 transition-colors hover:bg-[#f8fafd] ${
                        isRead ? 'opacity-65' : 'bg-white'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onMarkRead(item.id);
                          setOpen(false);
                          item.action();
                        }}
                        className="flex min-w-0 flex-1 items-start gap-3 text-left"
                      >
                        {renderIcon(item.icon)}
                        <div className="min-w-0 flex-1">
                          <p
                            className={`text-[13.5px] leading-snug text-[#1f1f1f] ${
                              isRead ? 'font-normal' : 'font-semibold'
                            }`}
                          >
                            {item.title}
                          </p>
                          <p className="mt-0.5 line-clamp-2 text-[12.5px] text-[#5f6368]">
                            {item.subtitle}
                          </p>
                          <p className="mt-1 text-[11.5px] font-medium text-[#0b57d0] tabular-nums">
                            {item.meta}
                          </p>
                        </div>
                      </button>

                      {!isRead && (
                        <button
                          type="button"
                          onClick={() => onMarkRead(item.id)}
                          aria-label={`Mark "${item.title}" as read`}
                          className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[#5f6368] hover:bg-[#e8f0fe] hover:text-[#0b57d0]"
                        >
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

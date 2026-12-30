import {useDepartments} from './DepartmentsContext';
import {departmentFilterNames} from '../utils/departments';
import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Award,
  Cake,
  MessageCircle,
  Search,
  UserPlus,
  Users,
} from 'lucide-react';
import type { AdminReminder, DepartmentName, Employee, EntityName } from '../types/employee';
import { AvatarDP } from './AvatarDP';
import { GalaxyNotesWidget } from './GalaxyNotesWidget';
import {

  buildWhatsAppHref,
  formatDateTime,
  formatShortDayMonth,
  getDaysUntilAnnualEvent,
  getFullName,
} from '../utils/hrms';

interface GalaxyViewProps {
  username: string;
  displayName?: string;
  roleName?: string;
  employees: Employee[];
  entityNames: string[];
  departmentEntity?:string;
  reminders: AdminReminder[];
  onAddReminder: (item: Omit<AdminReminder, 'id' | 'createdAt' | 'updatedAt' | 'done'>) => void;
  onUpdateReminder: (
    id: string,
    patch: Partial<Pick<AdminReminder, 'title' | 'content' | 'dueDate' | 'tint' | 'pinned' | 'done'>>
  ) => void;
  onDeleteReminder: (id: string) => void;
  onOpenProfile: (employeeId: string) => void;
  onOpenInviteModal: () => void;
  onOpenUniversalSearch: () => void;
  onNavigateView: (viewId: string) => void;
  onNavigateDirectory: (filters?: {
    targetView?: 'squad-active' | 'squad-interns' | 'squad-past' | 'squad-drafts' | 'formalities-exit';
    entity?: EntityName | 'ALL';
    department?: DepartmentName | 'ALL';
    type?: 'ALL' | 'Full-Time' | 'Freelance' | 'Intern';
  }) => void;
}

function getTimeOfDayGreeting(hour: number): string {
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function GalaxyView({
  username,
  displayName,
  roleName,
  employees,
  entityNames,departmentEntity,
  reminders,
  onAddReminder,
  onUpdateReminder,
  onDeleteReminder,
  onOpenProfile,
  onOpenInviteModal,
  onOpenUniversalSearch,
  onNavigateView,
  onNavigateDirectory,
}: GalaxyViewProps) {
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 30000);
    return () => window.clearInterval(id);
  }, []);

  const heroName = (displayName?.trim() || username || 'Admin').split(/\s+/)[0];
  const dateLabel = new Intl.DateTimeFormat('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(now);
  const greetingPart = getTimeOfDayGreeting(now.getHours());

  const activeEmployees = employees.filter((e) => e.status === 'Active');
  const fullTimeCount = activeEmployees.filter((e) => e.employmentType === 'Full-Time').length;
  const freelanceCount = activeEmployees.filter((e) => e.employmentType === 'Freelance').length;
  const internCount = activeEmployees.filter((e) => e.employmentType === 'Intern').length;
  const draftCount = employees.filter((e) => e.status === 'Draft').length;
  const exitQueueCount = employees.filter((e) => e.status === 'Exit In Progress').length;
  const pastCount = employees.filter((e) => e.status === 'Resigned' || e.status === 'Terminated').length;
  const totalTillDate = employees.filter((e) => e.status !== 'Draft').length;

  const upcomingBirthdays = activeEmployees
    .map((emp) => ({
      emp,
      ...getDaysUntilAnnualEvent(emp.dob),
    }))
    .filter((item) => item.daysUntil <= 45)
    .sort((a, b) => a.daysUntil - b.daysUntil);

  const upcomingAnniversaries = activeEmployees
    .map((emp) => ({
      emp,
      ...getDaysUntilAnnualEvent(emp.joiningDate),
    }))
    .filter((item) => item.daysUntil <= 45 && item.yearsCompleting >= 1)
    .sort((a, b) => a.daysUntil - b.daysUntil);

  const {departments,entities}=useDepartments();
  const departmentCounts = departmentFilterNames(departments,entities,activeEmployees,departmentEntity).map((dept) => ({
    dept,
    count: activeEmployees.filter((e) => e.department === dept).length,
  }));

  const maxDeptCount = Math.max(1, ...departmentCounts.map((d) => d.count));

  const entityCounts = entityNames.map((entity) => ({
    entity,
    count: activeEmployees.filter((e) => e.entity === entity).length,
  })).sort((a, b) => b.count - a.count);

  const maxEntityCount = Math.max(1, ...entityCounts.map((e) => e.count));

  const recentLogs = employees
    .flatMap((emp) =>
      emp.activityLogs.map((log) => ({
        ...log,
        employeeId: emp.id,
        employeeName: getFullName(emp),
        squadId: emp.squadId,
      }))
    )
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
    .slice(0, 6);

  const summaryMetrics = [
    {
      label: 'Active Squad',
      value: activeEmployees.length.toString(),
      detail: `${fullTimeCount} full-time · ${freelanceCount} freelance · ${internCount} interns`,
      onClick: () => onNavigateDirectory({ targetView: 'squad-active' }),
    },
    {
      label: 'Total Squad Till Date',
      value: totalTillDate.toString(),
      detail: `${activeEmployees.length} active · ${pastCount} past squad`,
      onClick: () => onNavigateDirectory({ targetView: 'squad-past' }),
    },
    {
      label: 'Birthdays (45 Days)',
      value: upcomingBirthdays.length.toString(),
      detail: upcomingBirthdays[0]
        ? `Next: ${upcomingBirthdays[0].emp.nickname} · ${formatShortDayMonth(upcomingBirthdays[0].emp.dob)}`
        : 'None scheduled soon',
      onClick: () => onNavigateView('special-birthdays'),
    },
    {
      label: 'Work Anniversaries',
      value: upcomingAnniversaries.length.toString(),
      detail: upcomingAnniversaries[0]
        ? `Next: ${upcomingAnniversaries[0].emp.nickname} · ${upcomingAnniversaries[0].yearsCompleting} yr${upcomingAnniversaries[0].yearsCompleting === 1 ? '' : 's'}`
        : 'None scheduled soon',
      onClick: () => onNavigateView('special-anniversaries'),
    },
  ];

  return (
    <div className="space-y-8">
      {/* 40% Welcome Hero */}
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
        aria-label="Welcome banner"
        className="relative overflow-hidden rounded-[28px] border border-[#dce6f5] bg-gradient-to-br from-[#eef4ff] via-[#f7faff] to-white px-6 py-8 sm:px-9 sm:py-10 lg:min-h-[40vh] lg:px-11 lg:py-12 flex flex-col justify-between"
      >
        <div className="grid flex-1 grid-cols-1 items-stretch gap-8 lg:grid-cols-12">
          {/* Left Dominant Welcome Typography */}
          <div className="flex flex-col justify-between lg:col-span-8">
            <div>
              <p className="text-[13.5px] font-medium text-[#444746]">
                <span>{dateLabel}</span>
                <span className="mx-2 text-[#9aa0a6]" aria-hidden="true">·</span>
                <span>{greetingPart}</span>
                {roleName && (
                  <>
                    <span className="mx-2 text-[#9aa0a6]" aria-hidden="true">·</span>
                    <span className="text-[#0b57d0]">{roleName}</span>
                  </>
                )}
              </p>

              <h1 className="mt-4 font-display text-[44px] font-bold leading-[1.04] tracking-[-0.035em] text-[#1f1f1f] sm:text-[58px] lg:text-[68px]">
                Hola <span className="text-[#0b57d0]">{heroName}</span>
              </h1>

              <p className="mt-4 max-w-2xl text-[15.5px] leading-[1.6] text-[#444746] sm:text-[16.5px]">
                Welcome back to Shreyas Media Galaxy. You currently have{' '}
                <strong className="font-semibold text-[#1f1f1f] tabular-nums">
                  {activeEmployees.length} active squad
                </strong>
                {draftCount > 0 ? (
                  <>
                    , <strong className="font-semibold text-[#0b57d0] tabular-nums">{draftCount} in onboarding queue</strong>
                  </>
                ) : null}
                {upcomingBirthdays.length > 0 ? (
                  <>
                    , and <strong className="font-semibold text-[#1f1f1f] tabular-nums">{upcomingBirthdays.length} upcoming birthdays</strong>
                  </>
                ) : null}
                .
              </p>
            </div>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigateDirectory({ targetView: 'squad-active' })}
                className="inline-flex h-11 items-center gap-2 rounded-full bg-[#0b57d0] px-6 text-[14px] font-medium text-white transition-colors duration-150 hover:bg-[#0842a0] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0b57d0] whitespace-nowrap shrink-0"
              >
                <Users className="h-4 w-4" aria-hidden="true" />
                <span>Open Active Squad</span>
              </button>

              <button
                type="button"
                onClick={onOpenInviteModal}
                className="inline-flex h-11 items-center gap-2 rounded-full border border-[#c2d7fa] bg-white px-5 text-[14px] font-medium text-[#0b57d0] transition-colors duration-150 hover:bg-[#e8f0fe] whitespace-nowrap shrink-0"
              >
                <UserPlus className="h-4 w-4" aria-hidden="true" />
                <span>Add / Invite</span>
              </button>

              <button
                type="button"
                onClick={onOpenUniversalSearch}
                className="inline-flex h-11 items-center gap-2 rounded-full border border-[#dce2eb] bg-white px-5 text-[14px] font-medium text-[#444746] transition-colors duration-150 hover:border-[#c2d7fa] hover:text-[#1f1f1f] whitespace-nowrap shrink-0"
              >
                <Search className="h-4 w-4 text-[#5f6368]" aria-hidden="true" />
                <span>Quick Search</span>
                <span className="ml-1 text-[11.5px] font-mono text-[#747775]">Ctrl K</span>
              </button>
            </div>
          </div>

          {/* Right Live Squad Breakdown Panel */}
          <div className="flex flex-col justify-center border-t border-[#dfe7f4] pt-6 lg:col-span-4 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
            <p className="text-[12.5px] font-medium text-[#5f6368]">Squad Breakdown</p>
            <div className="mt-4 flex flex-col gap-3 text-[14px]">
              <button
                type="button"
                onClick={() => onNavigateDirectory({ targetView: 'squad-active', type: 'Full-Time' })}
                className="flex items-center justify-between text-left text-[#1f1f1f] hover:text-[#0b57d0] transition-colors"
              >
                <span>Full-Time Employees</span>
                <span className="font-semibold tabular-nums">{fullTimeCount}</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigateDirectory({ targetView: 'squad-active', type: 'Freelance' })}
                className="flex items-center justify-between text-left text-[#1f1f1f] hover:text-[#0b57d0] transition-colors"
              >
                <span>Freelance Consultants</span>
                <span className="font-semibold tabular-nums">{freelanceCount}</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigateDirectory({ targetView: 'squad-interns' })}
                className="flex items-center justify-between text-left text-[#1f1f1f] hover:text-[#0b57d0] transition-colors"
              >
                <span>Active Interns</span>
                <span className="font-semibold tabular-nums">{internCount}</span>
              </button>
              <div className="my-0.5 border-t border-[#e3eaf5]" />
              <button
                type="button"
                onClick={() => onNavigateDirectory({ targetView: 'squad-drafts' })}
                className="flex items-center justify-between text-left text-[#0b57d0] hover:underline transition-colors"
              >
                <span>Drafts / Queue</span>
                <span className="font-semibold tabular-nums">{draftCount}</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigateDirectory({ targetView: 'formalities-exit' })}
                className="flex items-center justify-between text-left text-[#b3261e] hover:underline transition-colors"
              >
                <span>Exit Checklist Queue</span>
                <span className="font-semibold tabular-nums">{exitQueueCount}</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigateDirectory({ targetView: 'squad-past' })}
                className="flex items-center justify-between text-left text-[#5f6368] hover:text-[#0b57d0] transition-colors"
              >
                <span>Past Squad</span>
                <span className="font-semibold tabular-nums">{pastCount}</span>
              </button>
            </div>
          </div>
        </div>
      </motion.section>

      {/* Primary KPI Strip */}
      <section aria-label="Squad snapshots" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {summaryMetrics.map((metric, idx) => (
          <motion.button
            key={metric.label}
            type="button"
            onClick={metric.onClick}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.28, delay: idx * 0.04, ease: [0.16, 1, 0.3, 1] }}
            className="group flex flex-col justify-between rounded-[20px] border border-[#e5e8ec] bg-white p-5 text-left transition-colors duration-150 hover:border-[#c8d4e8] hover:bg-[#f8fafd] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0b57d0]"
          >
            <span className="text-[13px] font-medium text-[#5f6368]">
              {metric.label}
            </span>
            <span className="mt-3 font-display text-[34px] font-medium leading-none tracking-[-0.03em] text-[#1f1f1f] tabular-nums">
              {metric.value}
            </span>
            <span className="mt-3 flex items-center justify-between gap-2 text-[12.5px] text-[#5f6368]">
              <span className="truncate">{metric.detail}</span>
              <ArrowRight
                className="h-3.5 w-3.5 shrink-0 text-[#0b57d0] opacity-0 transition-opacity duration-150 group-hover:opacity-100"
                aria-hidden="true"
              />
            </span>
          </motion.button>
        ))}
      </section>

      {/* HR Reminders & Sticky Notes */}
      <GalaxyNotesWidget
        reminders={reminders}
        onAddReminder={onAddReminder}
        onUpdateReminder={onUpdateReminder}
        onDeleteReminder={onDeleteReminder}
      />

      {/* Birthdays & Anniversaries Row */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Upcoming Birthdays */}
        <div className="rounded-[20px] border border-[#e5e8ec] bg-white p-6">
          <div className="flex items-center justify-between gap-4 pb-4 border-b border-[#eceff3]">
            <div className="flex items-center gap-2.5">
              <Cake className="h-[18px] w-[18px] text-[#0b57d0]" aria-hidden="true" />
              <h2 className="font-display text-[17px] font-medium text-[#1f1f1f]">
                Upcoming Birthdays
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigateView('special-birthdays')}
              className="text-[12.5px] font-medium text-[#0b57d0] hover:underline whitespace-nowrap tabular-nums"
            >
              View all ({upcomingBirthdays.length})
            </button>
          </div>

          {upcomingBirthdays.length === 0 ? (
            <p className="py-8 text-center text-[14px] text-[#5f6368]">
              No birthdays falling within the next 45 days.
            </p>
          ) : (
            <ul className="divide-y divide-[#f0f2f5]">
              {upcomingBirthdays.slice(0, 6).map(({ emp, daysUntil }) => (
                <li key={emp.id} className="flex items-center justify-between gap-3 py-3.5">
                  <button
                    type="button"
                    onClick={() => onOpenProfile(emp.id)}
                    className="flex min-w-0 flex-1 items-center gap-3.5 text-left group"
                  >
                    <AvatarDP employee={emp} className="h-10 w-10" textClassName="text-[13px]" rounded="rounded-full" />
                    <div className="min-w-0">
                      <p className="truncate text-[14px] font-medium text-[#1f1f1f] group-hover:text-[#0b57d0] transition-colors">
                        {getFullName(emp)}{' '}
                        <span className="font-normal text-[#5f6368]">({emp.nickname})</span>
                      </p>
                      <p className="truncate text-[12.5px] text-[#5f6368]">
                        {emp.department} · {formatShortDayMonth(emp.dob)} ·{' '}
                        <span className="tabular-nums font-medium text-[#0b57d0]">
                          {daysUntil === 0 ? 'Today' : daysUntil === 1 ? 'Tomorrow' : `In ${daysUntil} days`}
                        </span>
                      </p>
                    </div>
                  </button>

                  <a
                    href={buildWhatsAppHref(
                      emp.whatsapp,
                      `Happy Birthday ${emp.nickname}! Wishing you a wonderful year ahead from all of us at Shreyas Media.`
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Send birthday wish on WhatsApp to ${getFullName(emp)}`}
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#188038] transition-colors hover:bg-[#e6f4ea]"
                  >
                    <MessageCircle className="h-4 w-4" aria-hidden="true" />
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Upcoming Work Anniversaries */}
        <div className="rounded-[20px] border border-[#e5e8ec] bg-white p-6">
          <div className="flex items-center justify-between gap-4 pb-4 border-b border-[#eceff3]">
            <div className="flex items-center gap-2.5">
              <Award className="h-[18px] w-[18px] text-[#0b57d0]" aria-hidden="true" />
              <h2 className="font-display text-[17px] font-medium text-[#1f1f1f]">
                Work Anniversaries
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigateView('special-anniversaries')}
              className="text-[12.5px] font-medium text-[#0b57d0] hover:underline whitespace-nowrap tabular-nums"
            >
              View all ({upcomingAnniversaries.length})
            </button>
          </div>

          {upcomingAnniversaries.length === 0 ? (
            <p className="py-8 text-center text-[14px] text-[#5f6368]">
              No work anniversaries falling within the next 45 days.
            </p>
          ) : (
            <ul className="divide-y divide-[#f0f2f5]">
              {upcomingAnniversaries.slice(0, 6).map(({ emp, daysUntil, yearsCompleting }) => (
                <li key={emp.id} className="flex items-center justify-between gap-3 py-3.5">
                  <button
                    type="button"
                    onClick={() => onOpenProfile(emp.id)}
                    className="flex min-w-0 flex-1 items-center gap-3.5 text-left group"
                  >
                    <AvatarDP employee={emp} className="h-10 w-10" textClassName="text-[13px]" rounded="rounded-full" />
                    <div className="min-w-0">
                      <p className="truncate text-[14px] font-medium text-[#1f1f1f] group-hover:text-[#0b57d0] transition-colors">
                        {getFullName(emp)}{' '}
                        <span className="font-normal text-[#5f6368]">({emp.nickname})</span>
                      </p>
                      <p className="truncate text-[12.5px] text-[#5f6368]">
                        Completing {yearsCompleting} yr{yearsCompleting === 1 ? '' : 's'} · {formatShortDayMonth(emp.joiningDate)} ·{' '}
                        <span className="tabular-nums font-medium text-[#0b57d0]">
                          {daysUntil === 0 ? 'Today' : daysUntil === 1 ? 'Tomorrow' : `In ${daysUntil} days`}
                        </span>
                      </p>
                    </div>
                  </button>

                  <a
                    href={buildWhatsAppHref(
                      emp.whatsapp,
                      `Congratulations on completing ${yearsCompleting} awesome year${yearsCompleting === 1 ? '' : 's'} with Shreyas Media, ${emp.nickname}!`
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Send anniversary wish on WhatsApp to ${getFullName(emp)}`}
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#188038] transition-colors hover:bg-[#e6f4ea]"
                  >
                    <MessageCircle className="h-4 w-4" aria-hidden="true" />
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* Team-wise & Entity-wise Distribution */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-[20px] border border-[#e5e8ec] bg-white p-6">
          <h2 className="font-display text-[17px] font-medium text-[#1f1f1f]">
            Team-wise Squad Count
          </h2>
          <p className="mt-1 text-[13px] text-[#5f6368]">
            Click any department to filter the Active Squad directory.
          </p>

          <div className="mt-5 space-y-3.5">
            {departmentCounts.map(({ dept, count }) => {
              const pct = Math.round((count / maxDeptCount) * 100);
              return (
                <button
                  key={dept}
                  type="button"
                  onClick={() => onNavigateDirectory({ targetView: 'squad-active', department: dept })}
                  className="group block w-full text-left"
                >
                  <div className="flex items-center justify-between text-[13.5px]">
                    <span className="font-medium text-[#1f1f1f] group-hover:text-[#0b57d0] transition-colors">
                      {dept}
                    </span>
                    <span className="text-[#5f6368] tabular-nums">{count}</span>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#f0f4f9]">
                    <motion.div
                      initial={{ scaleX: 0 }}
                      animate={{ scaleX: pct / 100 }}
                      transition={{ duration: 0.48, ease: [0.16, 1, 0.3, 1] }}
                      style={{ transformOrigin: 'left center' }}
                      className="h-full w-full rounded-full bg-[#0b57d0] group-hover:bg-[#0842a0] transition-colors"
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="rounded-[20px] border border-[#e5e8ec] bg-white p-6">
          <h2 className="font-display text-[17px] font-medium text-[#1f1f1f]">
            Entity-wise Distribution
          </h2>
          <p className="mt-1 text-[13px] text-[#5f6368]">
            Active headcount across Shreyas Group companies.
          </p>

          <div className="mt-5 space-y-3.5">
            {entityCounts.map(({ entity, count }) => {
              const pct = Math.round((count / maxEntityCount) * 100);
              return (
                <button
                  key={entity}
                  type="button"
                  onClick={() => onNavigateDirectory({ targetView: 'squad-active', entity })}
                  className="group block w-full text-left"
                >
                  <div className="flex items-center justify-between text-[13.5px]">
                    <span className="font-medium text-[#1f1f1f] group-hover:text-[#0b57d0] transition-colors">
                      {entity}
                    </span>
                    <span className="text-[#5f6368] tabular-nums">{count}</span>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#f0f4f9]">
                    <motion.div
                      initial={{ scaleX: 0 }}
                      animate={{ scaleX: pct / 100 }}
                      transition={{ duration: 0.48, ease: [0.16, 1, 0.3, 1] }}
                      style={{ transformOrigin: 'left center' }}
                      className="h-full w-full rounded-full bg-[#1a73e8]/80 group-hover:bg-[#0b57d0] transition-colors"
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Recent Changes Log Snapshot */}
      <section className="rounded-[20px] border border-[#e5e8ec] bg-white p-6">
        <div className="flex items-center justify-between gap-4 border-b border-[#eceff3] pb-4">
          <h2 className="font-display text-[17px] font-medium text-[#1f1f1f]">
            Recent Squad Activity
          </h2>
          <span className="text-[12.5px] text-[#5f6368]">Latest profile &amp; workspace updates</span>
        </div>

        {recentLogs.length === 0 ? (
          <p className="py-8 text-center text-[14px] text-[#5f6368]">
            No recent activity recorded yet.
          </p>
        ) : (
          <ul className="divide-y divide-[#f0f2f5]">
            {recentLogs.map((log) => (
              <li key={log.id} className="flex flex-col gap-1 py-3.5 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <button
                    type="button"
                    onClick={() => onOpenProfile(log.employeeId)}
                    className="text-left text-[14px] font-medium text-[#1f1f1f] hover:text-[#0b57d0] transition-colors"
                  >
                    {log.employeeName} · {log.action}
                  </button>
                  <p className="truncate text-[12.5px] text-[#5f6368]">
                    {log.squadId} · {log.section} · {log.details}
                  </p>
                </div>
                <span className="shrink-0 text-[12px] text-[#5f6368] tabular-nums">
                  {formatDateTime(log.timestamp)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

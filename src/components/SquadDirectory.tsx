import {listEmployeeAccounts, type Account} from '../utils/employeePortalApi';
import {useDepartments} from './DepartmentsContext';
import {departmentFilterNames} from '../utils/departments';
import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowUpDown,
  Cake,
  Calendar,
  LayoutGrid,
  List,
  Mail,
  MessageCircle,
  RotateCcw,
  Search,
  Trash2,
  Upload,
  UserMinus,
  UserPlus,
  UserX,
  X,
} from 'lucide-react';
import type {
  DepartmentName,
  Employee,
  EmploymentType,
  EntityName,
} from '../types/employee';
import { AvatarDP } from './AvatarDP';
import {

  EMPLOYMENT_TYPES,
  buildMailtoHref,
  buildWhatsAppHref,
  formatDate,
  getDaysUntilAnnualEvent,
  getFullName,
  readFileAsDataUrl,
} from '../utils/hrms';
import { CustomFieldsInlineSummary, CustomizeFieldsButton } from './CustomFieldsSection';
import { buildRecordKey } from '../utils/customFields';

export interface ExitActionPayload {
  employeeId: string;
  targetStatus: 'Resigned' | 'Terminated' | 'Active';
  decisionDate: string;
  effectiveDate: string;
  reason: string;
  notes: string;
  letterFileName?: string;
  letterDataUrl?: string;
}

export interface SquadDirectoryProps {
  mode: 'active' | 'interns' | 'past';
  employees: Employee[];
  entityNames: string[];
  departmentEntity?:string;
  initialEntity?: EntityName | 'ALL';
  initialDepartment?: DepartmentName | 'ALL';
  initialType?: EmploymentType | 'ALL';
  onOpenProfile: (employeeId: string) => void;
  onOpenInviteModal: () => void;
  canChangeStatus?:boolean;
  showPortalStatus?:boolean;
  onStatusChange: (payload: ExitActionPayload) => void;
  onDeleteEmployee?: (employeeId: string) => void;
}

type SortKey =
  | 'name_asc'
  | 'name_desc'
  | 'id_asc'
  | 'joining_desc'
  | 'joining_asc'
  | 'birthday_soon';

export function SquadDirectory({
  mode,
  employees,
  entityNames,
  departmentEntity,
  initialEntity = 'ALL',
  initialDepartment = 'ALL',
  initialType = 'ALL',
  onOpenProfile,
  onOpenInviteModal,
  canChangeStatus=true,
  showPortalStatus=false,
  onStatusChange,
  onDeleteEmployee,
}: SquadDirectoryProps) {
  const {departments,entities}=useDepartments();
  const [accounts,setAccounts]=useState<Map<string,Account>|null>(null);
  useEffect(()=>{
    if(!showPortalStatus || mode==='past')return;
    let active=true,loading=false;
    const reload=async()=>{if(loading)return;loading=true;try{const result=await listEmployeeAccounts();if(active)setAccounts(new Map(result.accounts.map(a=>[a.employeeId,a])));}catch{if(active)setAccounts(null);}finally{loading=false;}};
    const refresh=()=>{if(document.visibilityState==='visible')void reload();};
    void reload();const timer=window.setInterval(refresh,15000);
    window.addEventListener('focus',refresh);window.addEventListener('employee-accounts-changed',refresh);document.addEventListener('visibilitychange',refresh);
    return()=>{active=false;window.clearInterval(timer);window.removeEventListener('focus',refresh);window.removeEventListener('employee-accounts-changed',refresh);document.removeEventListener('visibilitychange',refresh);};
  },[showPortalStatus,mode]);
  const portalBadge=(emp:Employee)=>{
    if(!showPortalStatus||emp.status!=='Active'||!accounts)return null;
    const account=accounts.get(emp.id);
    return <span className={'mt-1 block text-xs '+(account?.enabled?'text-[#188038]':'text-[#5f6368]')}>
      {account?.enabled?'Portal enabled':account?'Portal disabled':'Portal not configured'}
    </span>;
  };
  const [viewMode, setViewMode] = useState<'card' | 'list'>('card');
  const [search, setSearch] = useState('');
  const [entityFilter, setEntityFilter] = useState<EntityName | 'ALL'>(initialEntity);
  const [departmentFilter, setDepartmentFilter] = useState<DepartmentName | 'ALL'>(initialDepartment);
  const [typeFilter, setTypeFilter] = useState<EmploymentType | 'ALL'>(
    mode === 'interns' ? 'Intern' : initialType
  );
  const [sortBy, setSortBy] = useState<SortKey>('id_asc');

  const [pendingAction, setPendingAction] = useState<{
    employee: Employee;
    action: 'Terminated' | 'Resigned' | 'Active';
  } | null>(null);
  const [decisionDate, setDecisionDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [lastDate, setLastDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [actionReason, setActionReason] = useState('');
  const [actionNotes, setActionNotes] = useState('');
  const [letterName, setLetterName] = useState('');
  const [letterUrl, setLetterUrl] = useState('');

  const baseEmployees = useMemo(() => {
    if (mode === 'active') return employees.filter((e) => e.status === 'Active');
    if (mode === 'interns') {
      return employees.filter((e) => e.status === 'Active' && e.employmentType === 'Intern');
    }
    return employees.filter((e) => e.status === 'Resigned' || e.status === 'Terminated');
  }, [employees, mode]);

  const departmentNames=departmentFilterNames(departments,entities,baseEmployees,entityFilter==='ALL'?departmentEntity:entityFilter);
  useEffect(()=>{if(departmentFilter!=='ALL'&&!departmentNames.includes(departmentFilter))setDepartmentFilter('ALL');},[departmentFilter,departmentNames]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = baseEmployees.filter((emp) => {
      if (entityFilter !== 'ALL' && emp.entity !== entityFilter) return false;
      if (departmentFilter !== 'ALL' && emp.department !== departmentFilter) return false;
      if (mode !== 'interns' && typeFilter !== 'ALL' && emp.employmentType !== typeFilter) {
        return false;
      }
      if (!q) return true;
      const haystack = [
        getFullName(emp),
        emp.nickname,
        emp.squadId,
        emp.email,
        emp.phone,
        emp.department,
        emp.designation,
        emp.entity,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });

    const sorted = [...list];
    sorted.sort((a, b) => {
      switch (sortBy) {
        case 'name_asc':
          return getFullName(a).localeCompare(getFullName(b));
        case 'name_desc':
          return getFullName(b).localeCompare(getFullName(a));
        case 'id_asc':
          return a.squadId.localeCompare(b.squadId);
        case 'joining_desc':
          return b.joiningDate.localeCompare(a.joiningDate);
        case 'joining_asc':
          return a.joiningDate.localeCompare(b.joiningDate);
        case 'birthday_soon':
          return (
            getDaysUntilAnnualEvent(a.dob).daysUntil -
            getDaysUntilAnnualEvent(b.dob).daysUntil
          );
        default:
          return 0;
      }
    });
    return sorted;
  }, [baseEmployees, departmentFilter, entityFilter, mode, search, sortBy, typeFilter]);

  const hasFilters =
    search.trim().length > 0 ||
    entityFilter !== 'ALL' ||
    departmentFilter !== 'ALL' ||
    (mode !== 'interns' && typeFilter !== 'ALL');

  const clearFilters = () => {
    setSearch('');
    setEntityFilter('ALL');
    setDepartmentFilter('ALL');
    if (mode !== 'interns') setTypeFilter('ALL');
  };

  const title =
    mode === 'active'
      ? 'Active Squad'
      : mode === 'interns'
        ? 'Interns'
        : 'Past Squad';

  const subtitle =
    mode === 'active'
      ? 'All existing full-time employees, freelance consultants, and active interns.'
      : mode === 'interns'
        ? 'Current interns across Shreyas Media Group entities.'
        : 'Former team members who completed exit formalities.';

  const openStatusModal = (employee: Employee, action: 'Terminated' | 'Resigned' | 'Active') => {
    const today = new Date().toISOString().slice(0, 10);
    setDecisionDate(today);
    setLastDate(today);
    setActionReason('');
    setActionNotes('');
    setLetterName('');
    setLetterUrl('');
    setPendingAction({ employee, action });
  };

  const handleLetterUpload = async (file?: File) => {
    if (!file) return;
    const url = await readFileAsDataUrl(file);
    setLetterName(file.name);
    setLetterUrl(url);
  };

  const confirmAction = () => {
    if (!pendingAction) return;
    onStatusChange({
      employeeId: pendingAction.employee.id,
      targetStatus: pendingAction.action,
      decisionDate,
      effectiveDate: lastDate,
      reason:
        actionReason.trim() ||
        (pendingAction.action === 'Terminated'
          ? 'Employment terminated by HR.'
          : pendingAction.action === 'Resigned'
            ? 'Resigned — moved to Exit Checklist.'
            : 'Restored to Active Squad.'),
      notes: actionNotes.trim(),
      letterFileName: letterName || undefined,
      letterDataUrl: letterUrl || undefined,
    });
    setPendingAction(null);
  };

  return (
    <div className="space-y-6">
      {/* Page Title & Controls */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-[13px] text-[#5f6368]">Squad / {title}</p>
          <h1 className="mt-1.5 font-display text-[28px] font-medium tracking-[-0.02em] text-[#1f1f1f] sm:text-[32px]">
            {title}
          </h1>
          <p className="mt-1 text-[15px] text-[#5f6368]">
            {subtitle}{' '}
            <span className="tabular-nums font-medium text-[#1f1f1f]">{filtered.length}</span> shown of{' '}
            <span className="tabular-nums">{baseEmployees.length}</span>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start lg:self-auto">
          <CustomizeFieldsButton scope="employee-employment" />
          {mode !== 'past' && (
            <button
              type="button"
              onClick={onOpenInviteModal}
              className="inline-flex h-10 items-center gap-2 rounded-full bg-[#0b57d0] px-5 text-[13.5px] font-medium text-white transition-colors hover:bg-[#0842a0] whitespace-nowrap shrink-0"
            >
              <UserPlus className="h-4 w-4" aria-hidden="true" />
              <span>Add / Invite Squad</span>
            </button>
          )}

          {/* Card / List View Switch */}
          <div
            className="inline-flex items-center rounded-full border border-[#dce2ea] bg-[#f8fafd] p-1"
            role="group"
            aria-label="View mode"
          >
            <button
              type="button"
              onClick={() => setViewMode('card')}
              className={`inline-flex h-8 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                viewMode === 'card'
                  ? 'bg-[#d3e3fd] text-[#001d35]'
                  : 'text-[#444746] hover:text-[#1f1f1f]'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Cards</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`inline-flex h-8 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                viewMode === 'list'
                  ? 'bg-[#d3e3fd] text-[#001d35]'
                  : 'text-[#444746] hover:text-[#1f1f1f]'
              }`}
            >
              <List className="h-3.5 w-3.5" aria-hidden="true" />
              <span>List</span>
            </button>
          </div>
        </div>
      </div>

      {/* Search, Filters & Sort Toolbar */}
      <div className="flex flex-col gap-3 rounded-[20px] border border-[#e5e8ec] bg-[#f8fafd] p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12">
          <div className="relative sm:col-span-2 lg:col-span-4">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5f6368]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, nickname, Squad ID, email…"
              className="h-10 w-full rounded-full border border-[#d6dce4] bg-white pl-10 pr-4 text-[14px] text-[#1f1f1f] outline-none transition-colors focus:border-[#0b57d0]"
            />
          </div>

          <select
            aria-label="Filter by entity"
            value={entityFilter}
            onChange={(e) => {setEntityFilter(e.target.value as EntityName | 'ALL');setDepartmentFilter('ALL');}}
            className="h-10 rounded-full border border-[#d6dce4] bg-white px-3.5 text-[13.5px] text-[#1f1f1f] outline-none focus:border-[#0b57d0] lg:col-span-2"
          >
            <option value="ALL">All Entities</option>
            {entityNames.map((ent) => (
              <option key={ent} value={ent}>{ent}</option>
            ))}
          </select>

          <select
            aria-label="Filter by department"
            value={departmentFilter}
            onChange={(e) => setDepartmentFilter(e.target.value as DepartmentName | 'ALL')}
            className="h-10 rounded-full border border-[#d6dce4] bg-white px-3.5 text-[13.5px] text-[#1f1f1f] outline-none focus:border-[#0b57d0] lg:col-span-2"
          >
            <option value="ALL">All Departments</option>
            {departmentNames.map((dept) => (
              <option key={dept} value={dept}>{dept}</option>
            ))}
          </select>

          {mode !== 'interns' && (
            <select
              aria-label="Filter by employment type"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as EmploymentType | 'ALL')}
              className="h-10 rounded-full border border-[#d6dce4] bg-white px-3.5 text-[13.5px] text-[#1f1f1f] outline-none focus:border-[#0b57d0] lg:col-span-2"
            >
              <option value="ALL">All Types</option>
              {EMPLOYMENT_TYPES.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          )}

          <div className={`relative ${mode !== 'interns' ? 'lg:col-span-2' : 'sm:col-span-2 lg:col-span-4'}`}>
            <ArrowUpDown
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#5f6368]"
              aria-hidden="true"
            />
            <select
              aria-label="Sort employees"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortKey)}
              className="h-10 w-full rounded-full border border-[#d6dce4] bg-white pl-8 pr-3 text-[13.5px] text-[#1f1f1f] outline-none focus:border-[#0b57d0]"
            >
              <option value="id_asc">Squad ID</option>
              <option value="name_asc">Name A–Z</option>
              <option value="name_desc">Name Z–A</option>
              <option value="joining_desc">Newest Joiners</option>
              <option value="joining_asc">Oldest Joiners</option>
              <option value="birthday_soon">Upcoming Birthday</option>
            </select>
          </div>
        </div>

        {hasFilters && (
          <div className="flex items-center justify-between text-[12.5px] text-[#5f6368]">
            <span>Showing filtered results</span>
            <button
              type="button"
              onClick={clearFilters}
              className="font-medium text-[#0b57d0] hover:underline"
            >
              Clear filters
            </button>
          </div>
        )}
      </div>

      {/* Empty State */}
      {filtered.length === 0 ? (
        <div className="rounded-[20px] border border-[#e5e8ec] bg-white py-16 text-center">
          <p className="font-display text-[17px] font-medium text-[#1f1f1f]">
            No squad members match these filters
          </p>
          <p className="mt-1 text-[14px] text-[#5f6368]">
            Try adjusting your search query, entity, department, or type selection.
          </p>
          {hasFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="mt-5 h-9 rounded-full bg-[#e8f0fe] px-5 text-[13.5px] font-medium text-[#0b57d0] hover:bg-[#d3e3fd]"
            >
              Reset filters
            </button>
          )}
        </div>
      ) : viewMode === 'card' ? (
        /* CARD VIEW (Default) — Name & Nickname BIG, Designation subtle/small */
        <motion.div
          key="card-grid"
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
          className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4"
        >
          {filtered.map((emp) => (
            <article
              key={emp.id}
              className="flex flex-col overflow-hidden rounded-[22px] border border-[#e5e8ec] bg-white transition-colors duration-150 hover:border-[#c8d4e8]"
            >
              {/* Big DP hero block */}
              <button
                type="button"
                onClick={() => onOpenProfile(emp.id)}
                className="group relative block aspect-[4/3] w-full overflow-hidden bg-[#f0f4f9] text-left focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#0b57d0]"
              >
                <AvatarDP
                  employee={emp}
                  className="h-full w-full transition-transform duration-300 group-hover:scale-[1.03]"
                  textClassName="text-[48px] tracking-[-0.03em]"
                  rounded="rounded-none"
                />
                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/75 via-black/30 to-transparent" />
                <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between gap-2 text-white">
                  <span className="font-mono text-[12px] font-medium tracking-wide text-white/95 tabular-nums">
                    {emp.squadId}
                  </span>
                  <span className="shrink-0 text-[12px] font-medium text-white/90">
                    {emp.employmentType}
                  </span>
                </div>
              </button>

              {/* Details Body — Big Nickname & Name, Small Designation */}
              <div className="flex flex-1 flex-col p-4">
                <div className="min-w-0">
                  <button
                    type="button"
                    onClick={() => onOpenProfile(emp.id)}
                    className="block w-full text-left group"
                  >
                    <h2 className="truncate font-display text-[22px] font-semibold leading-tight tracking-[-0.02em] text-[#1f1f1f] group-hover:text-[#0b57d0] transition-colors">
                      {emp.nickname}
                    </h2>
                    <p className="mt-0.5 truncate font-display text-[16px] font-medium text-[#303336]">
                      {getFullName(emp)}
                    </p>
                  </button>

                  <p className="mt-1.5 truncate text-[12.5px] text-[#5f6368]">
                    {emp.designation}
                  </p>
                  <p className="truncate text-[12px] text-[#70757a]">
                    {emp.department} · {emp.entity}
                  </p>
                  {portalBadge(emp)}
                </div>

                <div className="mt-4 grid grid-cols-2 gap-2 border-t border-[#f0f2f5] pt-3 text-[12px] text-[#444746]">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <Cake className="h-3.5 w-3.5 shrink-0 text-[#5f6368]" aria-hidden="true" />
                    <span className="truncate tabular-nums">{formatDate(emp.dob)}</span>
                  </div>
                  <div className="flex items-center gap-1.5 min-w-0">
                    <Calendar className="h-3.5 w-3.5 shrink-0 text-[#5f6368]" aria-hidden="true" />
                    <span className="truncate tabular-nums">{formatDate(emp.joiningDate)}</span>
                  </div>
                </div>

                {emp.status !== 'Active' && (
                  <p className="mt-2.5 text-[12px] font-medium text-[#b3261e]">
                    {emp.status} {emp.exitDate ? `· ${formatDate(emp.exitDate)}` : ''}
                  </p>
                )}

                <CustomFieldsInlineSummary
                  scope="employee-employment"
                  recordKey={buildRecordKey('employee', emp.id)}
                />

                <div className="mt-4 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenProfile(emp.id)}
                    className="h-9 flex-1 rounded-full bg-[#e8f0fe] px-3 text-[13px] font-medium text-[#0b57d0] transition-colors hover:bg-[#d3e3fd] whitespace-nowrap"
                  >
                    View Profile
                  </button>

                  <a
                    href={buildWhatsAppHref(emp.whatsapp)}
                    target="_blank"
                    rel="noopener noreferrer"
                    title="WhatsApp"
                    aria-label={`WhatsApp ${getFullName(emp)}`}
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#dce2ea] text-[#188038] transition-colors hover:bg-[#e6f4ea] hover:border-[#b7dfbe]"
                  >
                    <MessageCircle className="h-4 w-4" aria-hidden="true" />
                  </a>

                  <a
                    href={buildMailtoHref(emp.email)}
                    title="Email"
                    aria-label={`Email ${getFullName(emp)}`}
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#dce2ea] text-[#0b57d0] transition-colors hover:bg-[#e8f0fe] hover:border-[#c2d7fa]"
                  >
                    <Mail className="h-4 w-4" aria-hidden="true" />
                  </a>
                </div>

                <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#f0f2f5] pt-2.5">
                  {emp.status === 'Active' ? (
                    <>
                      <button
                        type="button"
                        disabled={!canChangeStatus} onClick={() => openStatusModal(emp, 'Resigned')}
                        className="inline-flex items-center gap-1 text-[12px] font-medium text-[#5f6368] transition-colors hover:text-[#1f1f1f] whitespace-nowrap"
                      >
                        <UserMinus className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Mark Resigned</span>
                      </button>
                      <button
                        type="button"
                        disabled={!canChangeStatus} onClick={() => openStatusModal(emp, 'Terminated')}
                        className="inline-flex items-center gap-1 text-[12px] font-medium text-[#b3261e] transition-colors hover:underline whitespace-nowrap"
                      >
                        <UserX className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Terminate</span>
                      </button>
                      {onDeleteEmployee && (
                        <button
                          type="button"
                          onClick={() => onDeleteEmployee(emp.id)}
                          title="Move to Trash"
                          aria-label={`Move ${getFullName(emp)} to Trash`}
                          className="inline-flex items-center gap-1 text-[12px] font-medium text-[#5f6368] transition-colors hover:text-[#b3261e] whitespace-nowrap"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Delete</span>
                        </button>
                      )}
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        disabled={!canChangeStatus} onClick={() => openStatusModal(emp, 'Active')}
                        className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#0b57d0] transition-colors hover:underline whitespace-nowrap"
                      >
                        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Restore to Active Squad</span>
                      </button>
                      {onDeleteEmployee && (
                        <button
                          type="button"
                          onClick={() => onDeleteEmployee(emp.id)}
                          title="Move to Trash"
                          aria-label={`Move ${getFullName(emp)} to Trash`}
                          className="inline-flex items-center gap-1 text-[12px] font-medium text-[#5f6368] transition-colors hover:text-[#b3261e] whitespace-nowrap"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Delete</span>
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>
            </article>
          ))}
        </motion.div>
      ) : (
        /* LIST VIEW */
        <motion.div
          key="list-table"
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
          className="overflow-hidden rounded-[20px] border border-[#e5e8ec] bg-white"
        >
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] border-collapse text-left text-[13.5px]">
              <thead>
                <tr className="border-b border-[#e5e8ec] bg-[#f8fafd] text-[12.5px] font-medium text-[#5f6368]">
                  <th className="px-4 py-3">Squad ID</th>
                  <th className="px-4 py-3">Nickname & Name</th>
                  <th className="px-4 py-3">Entity</th>
                  <th className="px-4 py-3">Department & Role</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">DOB</th>
                  <th className="px-4 py-3">Joined</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f0f2f5]">
                {filtered.map((emp) => (
                  <tr key={emp.id} className="transition-colors hover:bg-[#f8fafd]">
                    <td className="px-4 py-3 font-mono text-[12.5px] text-[#444746] tabular-nums whitespace-nowrap">
                      {emp.squadId}
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => onOpenProfile(emp.id)}
                        className="flex items-center gap-3 text-left group"
                      >
                        <AvatarDP
                          employee={emp}
                          className="h-10 w-10"
                          textClassName="text-[12px]"
                          rounded="rounded-full"
                        />
                        <div className="min-w-0">
                          <p className="font-display text-[15px] font-semibold text-[#1f1f1f] group-hover:text-[#0b57d0] transition-colors whitespace-nowrap">
                            {emp.nickname}{' '}
                            <span className="font-medium text-[#444746]">· {getFullName(emp)}</span>
                          </p>
                          <p className="text-[12px] text-[#5f6368]">{emp.email}</p>
                          {portalBadge(emp)}
                        </div>
                      </button>
                    </td>
                    <td className="px-4 py-3 text-[#444746] whitespace-nowrap">{emp.entity}</td>
                    <td className="px-4 py-3">
                      <p className="text-[12.5px] text-[#444746] whitespace-nowrap">{emp.designation}</p>
                      <p className="text-[11.5px] text-[#70757a] whitespace-nowrap">{emp.department}</p>
                    </td>
                    <td className="px-4 py-3 text-[#444746] whitespace-nowrap">
                      {emp.status === 'Active' ? emp.employmentType : emp.status}
                    </td>
                    <td className="px-4 py-3 text-[#444746] tabular-nums whitespace-nowrap">
                      {formatDate(emp.dob)}
                    </td>
                    <td className="px-4 py-3 text-[#444746] tabular-nums whitespace-nowrap">
                      {formatDate(emp.joiningDate)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <a
                          href={buildWhatsAppHref(emp.whatsapp)}
                          target="_blank"
                          rel="noopener noreferrer"
                          title="WhatsApp"
                          className="flex h-8 w-8 items-center justify-center rounded-full text-[#188038] hover:bg-[#e6f4ea]"
                        >
                          <MessageCircle className="h-4 w-4" aria-hidden="true" />
                        </a>
                        <a
                          href={buildMailtoHref(emp.email)}
                          title="Email"
                          className="flex h-8 w-8 items-center justify-center rounded-full text-[#0b57d0] hover:bg-[#e8f0fe]"
                        >
                          <Mail className="h-4 w-4" aria-hidden="true" />
                        </a>
                        <button
                          type="button"
                          onClick={() => onOpenProfile(emp.id)}
                          className="h-8 rounded-full bg-[#e8f0fe] px-3 text-[12.5px] font-medium text-[#0b57d0] hover:bg-[#d3e3fd] whitespace-nowrap"
                        >
                          View
                        </button>
                        {emp.status === 'Active' ? (
                          <>
                            <button
                              type="button"
                              title="Mark as Resigned"
                              disabled={!canChangeStatus} onClick={() => openStatusModal(emp, 'Resigned')}
                              className="flex h-8 w-8 items-center justify-center rounded-full text-[#5f6368] hover:bg-[#eaedf2] hover:text-[#1f1f1f]"
                            >
                              <UserMinus className="h-4 w-4" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              title="Terminate"
                              disabled={!canChangeStatus} onClick={() => openStatusModal(emp, 'Terminated')}
                              className="flex h-8 w-8 items-center justify-center rounded-full text-[#b3261e] hover:bg-[#fce8e6]"
                            >
                              <UserX className="h-4 w-4" aria-hidden="true" />
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            title="Restore to Active Squad"
                            disabled={!canChangeStatus} onClick={() => openStatusModal(emp, 'Active')}
                            className="flex h-8 w-8 items-center justify-center rounded-full text-[#0b57d0] hover:bg-[#e8f0fe]"
                          >
                            <RotateCcw className="h-4 w-4" aria-hidden="true" />
                          </button>
                        )}
                        {onDeleteEmployee && (
                          <button
                            type="button"
                            title="Move to Trash"
                            aria-label={`Move ${getFullName(emp)} to Trash`}
                            onClick={() => onDeleteEmployee(emp.id)}
                            className="flex h-8 w-8 items-center justify-center rounded-full text-[#5f6368] hover:bg-[#fce8e6] hover:text-[#b3261e]"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </motion.div>
      )}

      {/* Enhanced Mark Resigned / Terminate Modal (routes to Formalities -> Exit Checklist) */}
      <AnimatePresence>
        {pendingAction && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-label="Update employee status"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setPendingAction(null)}
              className="fixed inset-0 bg-[#1f1f1f]/35 backdrop-blur-[1px]"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 10 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="relative z-10 max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-[24px] bg-white p-6 shadow-[0_12px_40px_rgba(31,31,31,0.18)]"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="font-display text-[20px] font-medium text-[#1f1f1f]">
                    {pendingAction.action === 'Terminated'
                      ? 'Initiate Termination'
                      : pendingAction.action === 'Resigned'
                        ? 'Mark as Resigned'
                        : 'Restore to Active Squad'}
                  </h2>
                  <p className="mt-1 text-[13.5px] text-[#5f6368]">
                    {pendingAction.employee.nickname} · {getFullName(pendingAction.employee)} ({pendingAction.employee.squadId})
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPendingAction(null)}
                  className="flex h-9 w-9 items-center justify-center rounded-full text-[#5f6368] hover:bg-[#f0f4f9]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              {pendingAction.action !== 'Active' && (
                <p className="mt-3 rounded-[12px] bg-[#f8fafd] px-3.5 py-2.5 text-[12.5px] text-[#444746]">
                  This employee will move to <strong>Formalities → Exit Checklist</strong>. Once every checklist item is completed, they can be moved to Past Squad.
                </p>
              )}

              <div className="mt-4 space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {pendingAction.action !== 'Active' && (
                    <div>
                      <label className="block text-[12.5px] font-medium text-[#444746]">
                        Date Decision Taken
                      </label>
                      <input
                        type="date"
                        value={decisionDate}
                        onChange={(e) => setDecisionDate(e.target.value)}
                        className="mt-1.5 h-10 w-full rounded-[8px] border border-[#c4c9d0] px-3 text-[14px] outline-none focus:border-[#0b57d0]"
                      />
                    </div>
                  )}

                  <div>
                    <label className="block text-[12.5px] font-medium text-[#444746]">
                      {pendingAction.action === 'Active' ? 'Rejoining Date' : 'Last Working Date'}
                    </label>
                    <input
                      type="date"
                      value={lastDate}
                      onChange={(e) => setLastDate(e.target.value)}
                      className="mt-1.5 h-10 w-full rounded-[8px] border border-[#c4c9d0] px-3 text-[14px] outline-none focus:border-[#0b57d0]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[12.5px] font-medium text-[#444746]">
                    Reason *
                  </label>
                  <input
                    type="text"
                    value={actionReason}
                    onChange={(e) => setActionReason(e.target.value)}
                    placeholder="e.g. Better opportunity, relocation, policy violation…"
                    className="mt-1.5 h-10 w-full rounded-[8px] border border-[#c4c9d0] px-3 text-[14px] outline-none focus:border-[#0b57d0]"
                  />
                </div>

                <div>
                  <label className="block text-[12.5px] font-medium text-[#444746]">
                    Notes / Handover Remarks
                  </label>
                  <textarea
                    rows={3}
                    value={actionNotes}
                    onChange={(e) => setActionNotes(e.target.value)}
                    placeholder="Add handover details or internal remarks…"
                    className="mt-1.5 w-full rounded-[8px] border border-[#c4c9d0] p-3 text-[14px] outline-none focus:border-[#0b57d0]"
                  />
                </div>

                {pendingAction.action !== 'Active' && (
                  <div>
                    <label className="block text-[12.5px] font-medium text-[#444746]">
                      Upload Letter ({pendingAction.action === 'Terminated' ? 'Termination Letter' : 'Resignation / Acceptance Letter'})
                    </label>
                    <label className="mt-1.5 flex h-11 cursor-pointer items-center gap-2 rounded-[8px] border border-dashed border-[#c4c9d0] px-3.5 text-[13.5px] text-[#444746] hover:bg-[#f8fafd]">
                      <Upload className="h-4 w-4 text-[#0b57d0]" aria-hidden="true" />
                      <span className="truncate">{letterName || 'Choose PDF or image letter…'}</span>
                      <input
                        type="file"
                        accept="image/*,.pdf"
                        className="hidden"
                        onChange={(e) => void handleLetterUpload(e.target.files?.[0])}
                      />
                    </label>
                  </div>
                )}
              </div>

              <div className="mt-6 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setPendingAction(null)}
                  className="h-10 rounded-full px-5 text-[14px] font-medium text-[#444746] hover:bg-[#f0f4f9]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={confirmAction}
                  className={`h-10 rounded-full px-5 text-[14px] font-medium text-white transition-colors ${
                    pendingAction.action === 'Terminated'
                      ? 'bg-[#b3261e] hover:bg-[#8c1d18]'
                      : 'bg-[#0b57d0] hover:bg-[#0842a0]'
                  }`}
                >
                  {pendingAction.action === 'Terminated'
                    ? 'Send to Exit Checklist'
                    : pendingAction.action === 'Resigned'
                      ? 'Send to Exit Checklist'
                      : 'Restore Employee'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

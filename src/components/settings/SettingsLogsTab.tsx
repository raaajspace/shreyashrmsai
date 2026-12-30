import { useMemo, useState } from 'react';
import { Download, Search } from 'lucide-react';
import type { Employee, WorkspaceLogEntry } from '../../types/employee';
import {
  downloadTextFile,
  escapeCsvCell,
  formatDateTime,
  getFullName,
} from '../../utils/hrms';

interface SettingsLogsTabProps {
  workspaceLogs: WorkspaceLogEntry[];
  employees: Employee[];
  onOpenProfile: (employeeId: string) => void;
}

interface UnifiedLog {
  id: string;
  source: 'workspace' | 'employee';
  timestamp: string;
  actor: string;
  section: string;
  action: string;
  details: string;
  subject?: string;
  employeeId?: string;
}

export function SettingsLogsTab({
  workspaceLogs,
  employees,
  onOpenProfile,
}: SettingsLogsTabProps) {
  const [search, setSearch] = useState('');
  const [sourceFilter, setSourceFilter] = useState<'all' | 'workspace' | 'employee'>('all');
  const [sectionFilter, setSectionFilter] = useState('ALL');
  const [limit, setLimit] = useState(60);

  const allLogs = useMemo<UnifiedLog[]>(() => {
    const ws: UnifiedLog[] = workspaceLogs.map((l) => ({
      id: `ws-${l.id}`,
      source: 'workspace',
      timestamp: l.timestamp,
      actor: l.actor,
      section: l.section,
      action: l.action,
      details: l.details,
    }));

    const empLogs: UnifiedLog[] = employees.flatMap((emp) =>
      emp.activityLogs.map((l) => ({
        id: `emp-${emp.id}-${l.id}`,
        source: 'employee',
        timestamp: l.timestamp,
        actor: l.actor,
        section: l.section,
        action: l.action,
        details: l.details,
        subject: `${getFullName(emp)} (${emp.squadId})`,
        employeeId: emp.id,
      }))
    );

    return [...ws, ...empLogs].sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  }, [employees, workspaceLogs]);

  const sections = useMemo(() => {
    const set = new Set<string>();
    for (const l of allLogs) set.add(l.section);
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [allLogs]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allLogs.filter((l) => {
      if (sourceFilter !== 'all' && l.source !== sourceFilter) return false;
      if (sectionFilter !== 'ALL' && l.section !== sectionFilter) return false;
      if (q) {
        const hay = `${l.actor} ${l.section} ${l.action} ${l.details} ${l.subject || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [allLogs, search, sectionFilter, sourceFilter]);

  const handleExportCsv = () => {
    const header = ['Timestamp', 'Source', 'Actor', 'Section', 'Action', 'Subject', 'Details'];
    const rows = filtered.map((l) =>
      [
        l.timestamp,
        l.source,
        l.actor,
        l.section,
        l.action,
        l.subject || 'Workspace',
        l.details,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
    downloadTextFile(
      `shreyas-hrms-logs-${new Date().toISOString().slice(0, 10)}.csv`,
      [header.join(','), ...rows].join('\n'),
      'text/csv;charset=utf-8'
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-[19px] font-medium text-[#1f1f1f]">
            Activity & Audit Logs
          </h2>
          <p className="mt-0.5 text-[13.5px] text-[#5f6368] tabular-nums">
            {filtered.length} recorded event{filtered.length === 1 ? '' : 's'} across workspace settings, admins, and employee records.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex h-9 items-center gap-1.5 self-start rounded-full border border-[#d6dce4] bg-white px-4 text-[13.5px] font-medium text-[#1f1f1f] hover:bg-[#f0f4f9] sm:self-auto whitespace-nowrap shrink-0"
        >
          <Download className="h-4 w-4" aria-hidden="true" />
          <span>Export CSV</span>
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 rounded-[20px] border border-[#e5e8ec] bg-[#f8fafd] p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-full border border-[#e5e8ec] bg-white p-1">
            {(
              [
                { id: 'all', label: 'All Logs' },
                { id: 'workspace', label: 'Workspace' },
                { id: 'employee', label: 'Employees' },
              ] as const
            ).map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setSourceFilter(s.id)}
                className={`rounded-full px-3 py-1.5 text-[12.5px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                  sourceFilter === s.id
                    ? 'bg-[#0b57d0] text-white'
                    : 'text-[#444746] hover:bg-[#f0f4f9]'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>

          <select
            aria-label="Filter by module section"
            value={sectionFilter}
            onChange={(e) => setSectionFilter(e.target.value)}
            className="h-9 rounded-full border border-[#dce2ea] bg-white px-3.5 text-[13px] outline-none focus:border-[#0b57d0]"
          >
            <option value="ALL">All Sections</option>
            {sections.map((sec) => (
              <option key={sec} value={sec}>
                {sec}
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
            placeholder="Search actor, action, employee..."
            className="h-9 w-full rounded-full border border-[#dce2ea] bg-white pl-9 pr-4 text-[13.5px] outline-none focus:border-[#0b57d0]"
          />
        </div>
      </div>

      {/* Log Table */}
      <div className="overflow-hidden rounded-[20px] border border-[#e5e8ec] bg-white">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[740px] text-left text-[13px]">
            <thead>
              <tr className="border-b border-[#eceff3] bg-[#f8fafd] text-[12px] font-medium text-[#5f6368]">
                <th className="px-5 py-3">Timestamp</th>
                <th className="px-4 py-3">Actor</th>
                <th className="px-4 py-3">Module</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-5 py-3">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f0f2f5]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-10 text-center text-[#5f6368]">
                    No logs match your current filter.
                  </td>
                </tr>
              ) : (
                filtered.slice(0, limit).map((log) => (
                  <tr key={log.id} className="hover:bg-[#f8fafd]">
                    <td className="whitespace-nowrap px-5 py-3 text-[12.5px] text-[#5f6368] tabular-nums">
                      {formatDateTime(log.timestamp)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-medium text-[#1f1f1f]">
                      {log.actor}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-[#444746]">
                      {log.section}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-medium text-[#1f1f1f]">
                      {log.action}
                    </td>
                    <td className="px-5 py-3 text-[#444746]">
                      {log.subject && log.employeeId && (
                        <button
                          type="button"
                          onClick={() => onOpenProfile(log.employeeId!)}
                          className="mr-1.5 font-medium text-[#0b57d0] hover:underline"
                        >
                          {log.subject}
                        </button>
                      )}
                      <span>{log.details}</span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {filtered.length > limit && (
          <div className="border-t border-[#f0f2f5] bg-[#f8fafd] px-5 py-3 text-center">
            <button
              type="button"
              onClick={() => setLimit((prev) => prev + 60)}
              className="text-[13px] font-medium text-[#0b57d0] hover:underline"
            >
              Load more logs ({filtered.length - limit} remaining)
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

import {
  AlertTriangle,
  CheckCircle2,
  Circle,
  Download,
  ExternalLink,
  Laptop,
  RotateCcw,
} from 'lucide-react';
import type { Employee, ManagedAsset } from '../types/employee';
import { AvatarDP } from './AvatarDP';
import { CustomFieldsSection, CustomizeFieldsButton } from './CustomFieldsSection';
import { buildRecordKey } from '../utils/customFields';
import { formatDate, formatDateTime, getFullName } from '../utils/hrms';

interface FormalitiesViewProps {
  mode: 'entry' | 'exit';
  employees: Employee[];
  managedAssets?: ManagedAsset[];
  onReturnAssetForExit?: (assetId: string) => void;
  onToggleChecklistItem: (
    employeeId: string,
    kind: 'entry' | 'exit',
    itemId: string
  ) => void;
  onCompleteExitToPastSquad: (employeeId: string) => void;
  onOpenProfile: (employeeId: string) => void;
  onRestore?: (employeeId:string)=>void;
}

export function FormalitiesView({
  mode,
  employees,
  managedAssets = [],
  onReturnAssetForExit,
  onToggleChecklistItem,
  onCompleteExitToPastSquad,
  onOpenProfile,
  onRestore,
}: FormalitiesViewProps) {
  const isExit = mode === 'exit';

  const relevantEmployees = isExit
    ? employees.filter((e) => e.status === 'Exit In Progress')
    : employees.filter(
        (e) =>
          e.status === 'Active' &&
          e.entryChecklist.length > 0 &&
          e.entryChecklist.some((c) => !c.completed)
      );

  const completedCountLabel = isExit
    ? `${relevantEmployees.length} active exit${relevantEmployees.length === 1 ? '' : 's'}`
    : `${relevantEmployees.length} onboarding in progress`;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[13px] text-[#5f6368]">
            Formalities / {isExit ? 'Exit Checklist' : 'Entry Checklist'}
          </p>
          <h1 className="mt-1.5 font-display text-[28px] font-medium tracking-[-0.02em] text-[#1f1f1f] sm:text-[32px]">
            {isExit ? 'Exit Checklist & Asset Clearance' : 'Entry Checklist'}
          </h1>
          <p className="mt-1 text-[15px] text-[#5f6368]">
            {isExit
              ? 'Employees marked as Resigned or Terminated stay here until all checklist items and company asset handovers are completed.'
              : 'Track onboarding formalities for newly joined and published squad members.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <span className="text-[13px] font-medium text-[#5f6368] tabular-nums">
            {completedCountLabel}
          </span>
          <CustomizeFieldsButton scope="employee-formalities" />
        </div>
      </div>

      {relevantEmployees.length === 0 ? (
        <div className="rounded-[20px] border border-[#e5e8ec] bg-white px-6 py-16 text-center">
          <p className="font-display text-[17px] font-medium text-[#1f1f1f]">
            {isExit ? 'No pending exit formalities' : 'All onboarding checklists are complete'}
          </p>
          <p className="mt-1 text-[14px] text-[#5f6368]">
            {isExit
              ? 'When you mark an employee as Resigned or Terminated, their clearance checklist appears here.'
              : 'Newly published members from Drafts / Queue will automatically appear here.'}
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {relevantEmployees.map((emp) => {
            const list = isExit ? emp.exitChecklist : emp.entryChecklist;
            const done = list.filter((i) => i.completed).length;
            const total = Math.max(1, list.length);
            const unreturnedAssets = isExit
              ? managedAssets.filter(
                  (a) =>
                    a.assignedEmployeeId === emp.id &&
                    a.status !== 'Available' &&
                    a.status !== 'Retired'
                )
              : [];
            const allDone =
              list.length > 0 && done === list.length && unreturnedAssets.length === 0;
            const pct = Math.round((done / total) * 100);

            return (
              <section
                key={emp.id}
                className="overflow-hidden rounded-[22px] border border-[#e5e8ec] bg-white p-5 sm:p-6"
              >
                <div className="flex flex-col gap-4 border-b border-[#eceff3] pb-5 lg:flex-row lg:items-center lg:justify-between">
                  <div className="flex items-start gap-4">
                    <AvatarDP
                      employee={emp}
                      className="h-14 w-14 shrink-0"
                      textClassName="text-[18px]"
                      rounded="rounded-2xl"
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-[12.5px] text-[#5f6368]">
                        <span className="font-mono font-medium text-[#0b57d0] tabular-nums">
                          {emp.squadId}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{emp.entity}</span>
                        {isExit && emp.exitTargetStatus && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-medium text-[#b3261e]">
                              Pending {emp.exitTargetStatus}
                            </span>
                          </>
                        )}
                      </div>
                      <h2 className="mt-0.5 font-display text-[20px] sm:text-[22px] font-semibold leading-tight text-[#1f1f1f]">
                        {emp.nickname}{' '}
                        <span className="text-[15px] font-normal text-[#5f6368]">
                          · {getFullName(emp)}
                        </span>
                      </h2>
                      <p className="mt-0.5 text-[13.5px] text-[#5f6368]">
                        {emp.designation} · {emp.department}
                      </p>
                      {isExit && (
                        <p className="mt-1.5 text-[12.5px] text-[#444746]">
                          Decision: <strong className="tabular-nums">{formatDate(emp.exitDecisionDate || '')}</strong> · Last Day:{' '}
                          <strong className="tabular-nums">{formatDate(emp.exitDate || '')}</strong> · Reason: {emp.exitReason || '—'}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                    {isExit && emp.exitLetterDataUrl && (
                      <a
                        href={emp.exitLetterDataUrl}
                        download={emp.exitLetterFileName || 'exit_letter.pdf'}
                        className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#d6dce4] px-3.5 text-[13px] font-medium text-[#1f1f1f] hover:bg-[#f0f4f9]"
                      >
                        <Download className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Letter</span>
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => onOpenProfile(emp.id)}
                      className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#d6dce4] px-3.5 text-[13px] font-medium text-[#1f1f1f] hover:bg-[#f0f4f9]"
                    >
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Profile</span>
                    </button>
                    {isExit&&onRestore&&<button type="button" onClick={()=>onRestore(emp.id)} className="inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm text-[#0b57d0]"><RotateCcw size={15}/> Restore to Active Squad</button>}
                    {isExit && (
                      <button
                        type="button"
                        disabled={!allDone}
                        onClick={() => onCompleteExitToPastSquad(emp.id)}
                        className="h-9 rounded-full bg-[#0b57d0] px-5 text-[13px] font-medium text-white transition-colors hover:bg-[#0842a0] disabled:bg-[#c4c9d0] disabled:text-white whitespace-nowrap"
                      >
                        {unreturnedAssets.length > 0
                          ? `Return ${unreturnedAssets.length} Asset${unreturnedAssets.length === 1 ? '' : 's'} First`
                          : allDone
                          ? 'Move to Past Squad'
                          : `${done}/${list.length} Completed`}
                      </button>
                    )}
                  </div>
                </div>

                {/* Integrated Company Assets Pending Return (Exit Clearance) */}
                {isExit && unreturnedAssets.length > 0 && (
                  <div className="mt-4 rounded-2xl border border-[#f2c4c0] bg-[#fef7f6] p-4">
                    <div className="flex items-center gap-2 text-[13px] font-semibold text-[#8c1d18]">
                      <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>
                        Asset Clearance Hold · {unreturnedAssets.length} unreturned company asset
                        {unreturnedAssets.length === 1 ? '' : 's'}
                      </span>
                    </div>
                    <div className="mt-3 grid grid-cols-1 gap-2.5 md:grid-cols-2">
                      {unreturnedAssets.map((asset) => (
                        <div
                          key={asset.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#f4d4d0] bg-white px-3.5 py-2.5"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#fce8e6] text-[#b3261e]">
                              <Laptop className="h-4 w-4" aria-hidden="true" />
                            </span>
                            <div className="min-w-0">
                              <p className="truncate text-[13px] font-semibold text-[#1f1f1f]">
                                {asset.name}{' '}
                                <span className="font-mono text-[11.5px] font-normal text-[#5f6368]">
                                  ({asset.assetCode})
                                </span>
                              </p>
                              <p className="truncate text-[11.5px] text-[#5f6368] tabular-nums">
                                {asset.brand} {asset.model}
                                {asset.serialOrImei ? ` · S/N: ${asset.serialOrImei}` : ''} ·{' '}
                                {asset.condition}
                              </p>
                            </div>
                          </div>
                          {onReturnAssetForExit && (
                            <button
                              type="button"
                              onClick={() => onReturnAssetForExit(asset.id)}
                              className="inline-flex h-8 shrink-0 items-center gap-1 rounded-full bg-[#0c6b3a] px-3 text-[12px] font-medium text-white hover:bg-[#09532d] whitespace-nowrap"
                            >
                              <RotateCcw className="h-3 w-3" aria-hidden="true" />
                              <span>Mark Returned</span>
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Progress bar */}
                <div className="mt-4">
                  <div className="flex items-center justify-between text-[12.5px] text-[#5f6368]">
                    <span>Checklist Progress</span>
                    <span className="font-medium tabular-nums text-[#1f1f1f]">{pct}% ({done}/{list.length})</span>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#f0f4f9]">
                    <div
                      style={{ width: `${pct}%` }}
                      className={`h-full rounded-full transition-all duration-300 ${
                        allDone ? 'bg-[#188038]' : 'bg-[#0b57d0]'
                      }`}
                    />
                  </div>
                </div>

                {/* Checklist items */}
                <div className="mt-5 grid grid-cols-1 gap-2.5 md:grid-cols-2 lg:grid-cols-3">
                  {list.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onToggleChecklistItem(emp.id, mode, item.id)}
                      className={`flex items-start gap-2.5 rounded-[12px] border px-3.5 py-3 text-left transition-colors ${
                        item.completed
                          ? 'border-[#b7dfbe] bg-[#f4fbf6] text-[#137333]'
                          : 'border-[#e5e8ec] bg-white text-[#1f1f1f] hover:bg-[#f8fafd]'
                      }`}
                    >
                      {item.completed ? (
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#188038]" aria-hidden="true" />
                      ) : (
                        <Circle className="mt-0.5 h-4 w-4 shrink-0 text-[#80868b]" aria-hidden="true" />
                      )}
                      <div className="min-w-0">
                        <p className={`text-[13.5px] font-medium ${item.completed ? 'line-through decoration-[#188038]/50' : ''}`}>
                          {item.label}
                        </p>
                        {item.completed && item.completedAt && (
                          <p className="mt-0.5 text-[11px] text-[#137333]/80 tabular-nums">
                            {formatDateTime(item.completedAt)}
                          </p>
                        )}
                      </div>
                    </button>
                  ))}
                </div>

                <CustomFieldsSection
                  scope="employee-formalities"
                  recordKey={buildRecordKey('formalities', emp.id)}
                  editing
                  title="Custom Formalities Fields"
                  compact
                />
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}


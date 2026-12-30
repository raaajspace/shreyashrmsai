import { useState } from 'react';
import { RotateCcw, Trash2 } from 'lucide-react';
import type { Employee } from '../types/employee';
import { AvatarDP } from './AvatarDP';
import { formatDateTime, getFullName } from '../utils/hrms';

export interface TrashedEmployeeEntry {
  employee: Employee;
  deletedAt: string;
  previousStatus: Employee['status'];
}

interface TrashViewProps {
  items: TrashedEmployeeEntry[];
  onRestore: (employeeId: string) => void;
  onDeleteForever: (employeeId: string) => void;
  onEmptyTrash: () => void;
}

export function TrashView({
  items,
  onRestore,
  onDeleteForever,
  onEmptyTrash,
}: TrashViewProps) {
  const [confirmEmpty, setConfirmEmpty] = useState(false);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[13px] text-[#5f6368]">Squad / Trash</p>
          <h1 className="mt-1.5 font-display text-[28px] font-medium tracking-[-0.02em] text-[#1f1f1f] sm:text-[32px]">
            Trash
          </h1>
          <p className="mt-1 text-[15px] text-[#5f6368]">
            Deleted Active Squad, Intern, Past Squad, and Draft profiles are kept here until you restore them or delete them permanently.{' '}
            <span className="font-medium text-[#1f1f1f] tabular-nums">{items.length}</span> in Trash.
          </p>
        </div>

        {items.length > 0 && (
          <div className="flex items-center gap-2 self-start sm:self-auto">
            {confirmEmpty ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    onEmptyTrash();
                    setConfirmEmpty(false);
                  }}
                  className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#b3261e] px-5 text-[13.5px] font-medium text-white hover:bg-[#8c1d18] whitespace-nowrap"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                  <span>Confirm Empty Trash</span>
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmEmpty(false)}
                  className="inline-flex h-10 items-center rounded-full border border-[#d6dce4] bg-white px-4 text-[13.5px] font-medium text-[#444746] hover:bg-[#f0f4f9] whitespace-nowrap"
                >
                  Cancel
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmEmpty(true)}
                className="inline-flex h-10 items-center gap-2 rounded-full border border-[#f2c4c0] bg-[#fef7f6] px-5 text-[13.5px] font-medium text-[#b3261e] hover:bg-[#fce8e6] whitespace-nowrap"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                <span>Empty Trash</span>
              </button>
            )}
          </div>
        )}
      </div>

      {items.length === 0 ? (
        <div className="rounded-[20px] border border-[#e5e8ec] bg-white px-6 py-16 text-center">
          <Trash2 className="mx-auto h-9 w-9 text-[#9aa0a6]" aria-hidden="true" />
          <p className="mt-3 font-display text-[17px] font-medium text-[#1f1f1f]">
            Trash is empty
          </p>
          <p className="mt-1 text-[14px] text-[#5f6368]">
            Any employee or draft deleted from Active Squad or Drafts / Queue will appear here so you can restore it anytime.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {items.map(({ employee, deletedAt, previousStatus }) => (
            <article
              key={`${employee.id}-${deletedAt}`}
              className="flex flex-col justify-between rounded-[20px] border border-[#e5e8ec] bg-white p-5"
            >
              <div>
                <div className="flex items-start gap-3.5">
                  <AvatarDP
                    employee={employee}
                    className="h-14 w-14 shrink-0 opacity-85"
                    textClassName="text-[18px]"
                    rounded="rounded-2xl"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono text-[11.5px] font-medium text-[#5f6368] tabular-nums">
                        {employee.squadId || 'PENDING'}
                      </span>
                      <span className="rounded-full bg-[#f0f2f5] px-2 py-0.5 text-[10.5px] font-semibold text-[#444746]">
                        Was {previousStatus}
                      </span>
                    </div>
                    <h2 className="mt-0.5 truncate font-display text-[18px] font-semibold text-[#1f1f1f]">
                      {employee.nickname || employee.firstName}
                    </h2>
                    <p className="truncate text-[13px] text-[#444746]">
                      {getFullName(employee)}
                    </p>
                  </div>
                </div>

                <div className="mt-4 space-y-1 border-t border-[#f0f2f5] pt-3 text-[12.5px] text-[#5f6368]">
                  <p className="truncate">
                    {employee.entity} · {employee.department} · {employee.designation || 'Unassigned'}
                  </p>
                  <p className="truncate">{employee.email}</p>
                  <p className="text-[11.5px] text-[#8c1d18]">
                    Deleted {formatDateTime(deletedAt)}
                  </p>
                </div>
              </div>

              <div className="mt-5 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onRestore(employee.id)}
                  className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-full bg-[#e8f0fe] px-4 text-[13px] font-medium text-[#0b57d0] hover:bg-[#d3e3fd] whitespace-nowrap"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Restore</span>
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteForever(employee.id)}
                  title="Delete permanently"
                  aria-label={`Delete ${getFullName(employee)} permanently`}
                  className="inline-flex h-9 items-center justify-center gap-1.5 rounded-full border border-[#f2c4c0] bg-[#fef7f6] px-3.5 text-[12.5px] font-medium text-[#b3261e] hover:bg-[#fce8e6] whitespace-nowrap"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Delete Forever</span>
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

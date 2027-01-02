export type EmployeeSheetRemarks = Record<string, string>;

/** Draft remarks follow the employee and month across entity filters; saved runs are isolated. */
export function salarySheetRemarksScope(runId: string | undefined, monthValue: string): string {
  return runId ? `run:${runId}` : `draft:${monthValue}`;
}

export function getEmployeeSheetRemark(remarks: EmployeeSheetRemarks | undefined, employeeId: string): string {
  const value = remarks && Object.hasOwn(remarks, employeeId) ? remarks[employeeId] : '';
  return typeof value === 'string' ? value : '';
}

/** Only save notes belonging to employees included in this sheet. */
export function snapshotSalarySheetRemarks(
  remarks: EmployeeSheetRemarks | undefined,
  employeeIds: string[],
): EmployeeSheetRemarks {
  return Object.fromEntries(employeeIds
    .map((employeeId) => [employeeId, getEmployeeSheetRemark(remarks, employeeId)] as const)
    .filter(([, remark]) => remark.trim() !== ''));
}

/** Reload the selected employees' notes without disturbing other employees' notes. */
export function restoreSalarySheetRemarks(
  previous: EmployeeSheetRemarks | undefined,
  saved: EmployeeSheetRemarks | undefined,
  employeeIds: string[],
): EmployeeSheetRemarks {
  const selected = new Set(employeeIds);
  return {
    ...Object.fromEntries(Object.entries(previous ?? {}).filter(([employeeId]) => !selected.has(employeeId))),
    ...snapshotSalarySheetRemarks(saved, employeeIds),
  };
}

/** The printed sheet and CSV preserve the automatic note and append the manual remark. */
export function formatSalarySheetRemarks(automatic: string, manual: string): string {
  return manual.trim() ? [automatic, manual].filter(Boolean).join('\n') : automatic;
}

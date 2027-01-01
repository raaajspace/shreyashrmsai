import type { Employee, PayrollRunRecord, PayslipLineItem } from '../types/employee';
import {
  escapeCsvCell,
  formatDate,
  formatExcelExactText,
  getFullName,
  getMonthlyAdvanceDeduction,
} from './hrms.ts';
import { parseCsvMatrix } from './bulkImportUtils.ts';
import { getCalendarDaysInMonth } from './payslipUtils.ts';
import {grossOf,isPfEnabled,isManualPf,isManualPt,defaultPt,importedEarnings,importedPf,parsePfChoice,type PayrollPolicy} from './payrollDivision.ts';

export type ModerationState = 'pending' | 'approved' | 'flagged';

export interface PayrollEligibilityResult {
  eligible: boolean;
  blockReason?: string;
  paidDays: number;
  lopDays: number;
  isMidMonthJoiner: boolean;
  isMidMonthReliever: boolean;
  prorataNote?: string;
}

/**
 * Enforces joining date & relieving (exit) date payroll rules:
 * 1. Prevents salary generation before the joining date.
 * 2. Prevents salary generation after the relieving date.
 * 3. Pro-rates payable days for mid-month joiners and mid-month relievers.
 */
export function computePayrollEligibility(
  emp: Pick<Employee, 'joiningDate' | 'exitDate' | 'status' | 'salaryConfig'>,
  monthValue: string,
  totalDays: number
): PayrollEligibilityResult {
  const match = monthValue.match(/^(\d{4})-(\d{2})$/);
  const calDays = getCalendarDaysInMonth(monthValue);
  const safeTotal = Math.max(1, Math.min(31, totalDays || calDays));

  if (!match) {
    const lop = Math.min(safeTotal, Math.max(0, emp.salaryConfig.lopDays || 0));
    return {
      eligible: true,
      paidDays: Math.max(0, safeTotal - lop),
      lopDays: lop,
      isMidMonthJoiner: false,
      isMidMonthReliever: false,
    };
  }

  const year = match[1];
  const month = match[2];
  const monthStart = `${year}-${month}-01`;
  const monthEnd = `${year}-${month}-${String(calDays).padStart(2, '0')}`;

  const joinDate = (emp.joiningDate || '').trim();
  const exitDate = (emp.exitDate || '').trim();

  // Rule 1: Prevent salary generation before joining date
  if (/^\d{4}-\d{2}-\d{2}$/.test(joinDate) && joinDate > monthEnd) {
    return {
      eligible: false,
      blockReason: `Joined after payroll month (DOJ ${formatDate(joinDate)})`,
      paidDays: 0,
      lopDays: safeTotal,
      isMidMonthJoiner: false,
      isMidMonthReliever: false,
    };
  }

  // Rule 2: Prevent regular payroll after relieving date
  if (/^\d{4}-\d{2}-\d{2}$/.test(exitDate) && exitDate < monthStart) {
    return {
      eligible: false,
      blockReason: `Relieved before payroll month (LWD ${formatDate(exitDate)})`,
      paidDays: 0,
      lopDays: safeTotal,
      isMidMonthJoiner: false,
      isMidMonthReliever: false,
    };
  }

  let activeStartDay = 1;
  let activeEndDay = calDays;
  let isMidMonthJoiner = false;
  let isMidMonthReliever = false;

  if (/^\d{4}-\d{2}-\d{2}$/.test(joinDate) && joinDate > monthStart && joinDate <= monthEnd) {
    activeStartDay = Number(joinDate.slice(8, 10));
    isMidMonthJoiner = activeStartDay > 1;
  }

  if (/^\d{4}-\d{2}-\d{2}$/.test(exitDate) && exitDate >= monthStart && exitDate < monthEnd) {
    activeEndDay = Number(exitDate.slice(8, 10));
    isMidMonthReliever = activeEndDay < calDays;
  }

  if (activeStartDay > activeEndDay) {
    return {
      eligible: false,
      blockReason: 'Relieving date precedes joining date in this month',
      paidDays: 0,
      lopDays: safeTotal,
      isMidMonthJoiner,
      isMidMonthReliever,
    };
  }

  if (isMidMonthJoiner || isMidMonthReliever) {
    const activeCalendarDays = Math.max(0, activeEndDay - activeStartDay + 1);
    const prorataPaid =
      safeTotal === calDays
        ? activeCalendarDays
        : Math.max(0, Math.min(safeTotal, Math.round((activeCalendarDays / calDays) * safeTotal)));
    const lopDays = Math.max(0, safeTotal - prorataPaid);
    const parts: string[] = [];
    if (isMidMonthJoiner) parts.push(`Joined ${formatDate(joinDate)}`);
    if (isMidMonthReliever) parts.push(`Relieved ${formatDate(exitDate)}`);
    return {
      eligible: true,
      paidDays: prorataPaid,
      lopDays,
      isMidMonthJoiner,
      isMidMonthReliever,
      prorataNote: `Pro-rata (${parts.join(' · ')}) — ${prorataPaid}/${safeTotal} days`,
    };
  }

  const configuredLop = Math.min(safeTotal, Math.max(0, emp.salaryConfig.lopDays || 0));
  return {
    eligible: true,
    paidDays: Math.max(0, safeTotal - configuredLop),
    lopDays: configuredLop,
    isMidMonthJoiner: false,
    isMidMonthReliever: false,
  };
}

/** Finds an active (non-reversed) payroll run for the same entity & month to block duplicates */
export function findActiveRunForMonth(
  payrollRuns: PayrollRunRecord[],
  entityName: string,
  monthLabel: string
): PayrollRunRecord | null {
  return (
    payrollRuns.find(
      (r) =>
        r.status !== 'Reversed' &&
        !r.isFinalSettlement &&
        r.entityName.toLowerCase() === entityName.toLowerCase() &&
        r.month.toLowerCase() === monthLabel.toLowerCase()
    ) || null
  );
}

/** Checks if a given entity & month is locked by a completed/locked run */
export function isPayrollMonthLocked(
  payrollRuns: PayrollRunRecord[],
  entityName: string,
  monthLabel: string
): PayrollRunRecord | null {
  return (
    payrollRuns.find(
      (r) =>
        r.status !== 'Reversed' &&
        Boolean(r.locked) &&
        r.entityName.toLowerCase() === entityName.toLowerCase() &&
        r.month.toLowerCase() === monthLabel.toLowerCase()
    ) || null
  );
}

/** Prevents duplicate active (non-reversed) payslips for the same employee & month */
export function hasActivePayslipForMonth(
  emp: Pick<Employee, 'payslips'>,
  monthLabel: string,
  isFinalSettlement = false
): boolean {
  return emp.payslips.some(
    (p) =>
      p.status !== 'Reversed' &&
      Boolean(p.isFinalSettlement) === isFinalSettlement &&
      p.month.trim().toLowerCase() === monthLabel.trim().toLowerCase()
  );
}

export interface PayrollDraftRow {
  attendanceDays?: number;
  employeeId: string;
  selected: boolean;
  totalDaysInMonth: number;
  paidDays: number;
  lopDays: number;
  basicSalary: number;
  hra: number;
  otherAllowances: number;
  additions: PayslipLineItem[];
  tds: number;
  employeePf: number;
  employerPf: number;
  pfEnabled?: boolean;
  pfManual?: boolean;
  ptManual?: boolean;
  pt: number;
  customDeductions: PayslipLineItem[];
  configuredAdvance: number;
  advanceAmount: number;
  advanceSkipped: boolean;
  transactionId: string;
  status: 'Paid' | 'Pending';
  isMidMonthJoiner: boolean;
  isMidMonthReliever?: boolean;
  ineligible?: boolean;
  ineligibleReason?: string;
  prorataNote?: string;
  moderationStatus?: ModerationState;
  moderationNote?: string;
  uploadedSource?: boolean;
  manualGroup?: 'existing' | 'new';
  hasHikeExpectation?: boolean;
  hikeExpectedSalary?: number;
  hikeManagementRemarks?: string;
}

export interface ParsedSalaryFileResult {
  updates: Record<string, PayrollDraftRow>;
  matchedCount: number;
  flaggedCount: number;
  unmatchedRows: Array<{ rowNumber: number; identifier: string; reason: string }>;
  error?: string;
}

export const SALARY_FILE_HEADERS = [
  'Squad ID',
  'Employee Name',
  'Total Days',
  'Paid Days',
  'LOP Days',
  'Gross Salary',
  'Basic',
  'HRA',
  'Other Allowances',
  'Bonus / Additions',
  'Addition Label',
  'TDS',
  'PF Applicable (Yes/No)',
  'Employee PF',
  'Employer PF',
  'PT',
  'Advance Deduction',
  'Hold Advance (Yes/No)',
  'Other Deduction',
  'Other Deduction Label',
  'Transaction ID / UTR',
  'Status (Pending)',
  'Remarks',
] as const;

export function computePayrollRowTotals(row: PayrollDraftRow) {
  const baseEarnings =
    Math.max(0, row.basicSalary) +
    Math.max(0, row.hra) +
    Math.max(0, row.otherAllowances);
  const extraAdditions = row.additions.reduce(
    (sum, item) => sum + Math.max(0, item.amount || 0),
    0
  );
  const grossSalary = Math.round(baseEarnings + extraAdditions);

  const safeTotalDays = Math.max(1, row.totalDaysInMonth || 30);
  const nonPaidDays = Math.max(
    row.lopDays,
    Math.max(0, safeTotalDays - Math.min(safeTotalDays, Math.max(0, row.paidDays)))
  );
  const lopDeduction =
    nonPaidDays > 0 ? Math.round((baseEarnings / safeTotalDays) * nonPaidDays) : 0;

  const advanceDeduction = row.advanceSkipped ? 0 : Math.max(0, Math.round(row.advanceAmount));
  const extraDeductions = row.customDeductions.reduce(
    (sum, item) => sum + Math.max(0, item.amount || 0),
    0
  );

  const totalDeductions = Math.round(
    Math.max(0, row.tds) +
      (isPfEnabled(row)?Math.max(0, row.employeePf):0) +
      Math.max(0, row.pt) +
      lopDeduction +
      advanceDeduction +
      extraDeductions
  );

  const netSalary = Math.max(0, grossSalary - totalDeductions);
  return {
    baseEarnings,
    extraAdditions,
    grossSalary,
    lopDeduction,
    advanceDeduction,
    extraDeductions,
    totalDeductions,
    netSalary,
  };
}

export function buildInitialPayrollRow(
  emp: Employee,
  monthValue: string,
  totalDays: number
): PayrollDraftRow {
  const eligibility = computePayrollEligibility(emp, monthValue, totalDays);
  const configuredAdvance = eligibility.eligible ? getMonthlyAdvanceDeduction(emp) : 0;

  return {
    employeeId: emp.id,
    selected: eligibility.eligible,
    totalDaysInMonth: totalDays,
    paidDays: eligibility.paidDays,
    lopDays: eligibility.lopDays,
    basicSalary: emp.salaryConfig.basicSalary || 0,
    hra: emp.salaryConfig.hra || 0,
    otherAllowances: emp.salaryConfig.otherAllowances || 0,
    additions: [],
    tds: emp.salaryConfig.tds || 0,
    employeePf: isPfEnabled(emp.salaryConfig)?emp.salaryConfig.employeePf || 0:0,
    employerPf: isPfEnabled(emp.salaryConfig)?emp.salaryConfig.employerPf || 0:0,
    pfEnabled:isPfEnabled(emp.salaryConfig),
    pfManual:isManualPf(emp.salaryConfig),
    ...(emp.salaryConfig.ptManual!==undefined?{ptManual:emp.salaryConfig.ptManual}:{}),
    pt: emp.salaryConfig.pt || 0,
    customDeductions: [],
    configuredAdvance,
    advanceAmount: configuredAdvance,
    advanceSkipped: false,
    transactionId: '',
    // Default payment status MUST be Pending until payment confirmation
    status: 'Pending',
    isMidMonthJoiner: eligibility.isMidMonthJoiner,
    isMidMonthReliever: eligibility.isMidMonthReliever,
    ineligible: !eligibility.eligible,
    ineligibleReason: eligibility.blockReason,
    prorataNote: eligibility.prorataNote,
    moderationStatus: 'pending',
    moderationNote: eligibility.prorataNote || '',
    uploadedSource: false,
  };
}

export function buildSalarySheetTemplateCsv(
  employees: Employee[],
  monthValue: string,
  totalDays: number
): string {
  const headerLine = SALARY_FILE_HEADERS.map((h) => escapeCsvCell(h)).join(',');
  const lines = employees
    .map((emp) => ({ emp, row: buildInitialPayrollRow(emp, monthValue, totalDays) }))
    .filter(({ row }) => !row.ineligible)
    .map(({ emp, row }) => {
      return [
        emp.squadId,
        getFullName(emp),
        row.totalDaysInMonth,
        row.paidDays,
        row.lopDays || '',
        grossOf(row) || '',
        row.basicSalary || '',
        row.hra || '',
        row.otherAllowances || '',
        '',
        'Bonus / Incentive',
        row.tds || '',
        isPfEnabled(row)?'Yes':'No',
        row.employeePf || '',
        row.employerPf || '',
        row.pt || (row.ptManual?0:''),
        row.configuredAdvance || '',
        'No',
        '',
        '',
        formatExcelExactText(row.transactionId),
        'Pending',
        row.prorataNote || '',
      ]
        .map(escapeCsvCell)
        .join(',');
    });
  return `\uFEFF${[headerLine, ...lines].join('\n')}`;
}

function normHeader(s: string): string {
  return s
    .toLowerCase()
    .replace(/\(.*?\)/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function parseNum(raw: string, fallback = 0): number {
  const cleaned = (raw || '').replace(/[₹Rs,\s]/gi, '');
  if (!cleaned) return fallback;
  const n = Number(cleaned);
  return Number.isFinite(n) && n >= 0 ? Math.round(n) : fallback;
}

const COLUMN_ALIASES: Record<string, string[]> = {
  squadId: ['squad id', 'employee id', 'emp id', 'emp code', 'id'],
  employeeName: ['employee name', 'name', 'full name', 'emp name'],
  email: ['email', 'email id', 'company email'],
  totalDays: ['total days', 'month days', 'working days', 'days in month'],
  paidDays: ['paid days', 'present days', 'payable days'],
  lopDays: ['lop days', 'lop', 'absent days', 'unpaid days'],
  gross: ['gross salary','gross','monthly gross','monthly gross salary'],
  basic: ['basic', 'basic salary'],
  hra: ['hra', 'house rent allowance'],
  special: ['special allowance', 'other allowances', 'other allowance', 'allowances','da','dearness allowance','da other allowances'],
  bonus: ['bonus additions', 'bonus', 'additions', 'incentive', 'incentives', 'extra earnings'],
  bonusLabel: ['addition label', 'bonus label', 'bonus name'],
  tds: ['tds', 'income tax', 'tax'],
  pfChoice: ['pf applicable','pf enabled','pf opt in','provident fund applicable'],
  empPf: ['employee pf', 'emp pf', 'pf', 'provident fund'],
  emprPf: ['employer pf', 'empr pf'],
  pt: ['pt', 'professional tax'],
  advance: ['advance deduction', 'salary advance', 'advance'],
  holdAdvance: ['hold advance', 'skip advance', 'do not deduct advance'],
  otherDed: ['other deduction', 'custom deduction', 'deductions'],
  otherDedLabel: ['other deduction label', 'deduction label'],
  utr: ['transaction id utr', 'transaction id', 'utr', 'ref no', 'reference number'],
  status: ['status', 'payout status', 'payment status'],
  remarks: ['remarks', 'notes', 'comment', 'comments'],
};

export function parseSalaryFileCsv(
  rawText: string,
  eligibleEmployees: Employee[],
  monthValue: string,
  defaultTotalDays: number,
  defaults?:Partial<PayrollPolicy>
): ParsedSalaryFileResult {
  const matrix = parseCsvMatrix(rawText);
  if (matrix.length < 2) {
    return {
      updates: {},
      matchedCount: 0,
      flaggedCount: 0,
      unmatchedRows: [],
      error: 'Salary file must include a header row and at least one employee row.',
    };
  }

  const normalizedHeaders = matrix[0].map(normHeader);
  const idxMap: Record<string, number> = {};
  for (const [key, aliases] of Object.entries(COLUMN_ALIASES)) {
    const idx = normalizedHeaders.findIndex((h) => aliases.includes(h));
    if (idx !== -1) idxMap[key] = idx;
  }

  if (idxMap.squadId === undefined && idxMap.employeeName === undefined && idxMap.email === undefined) {
    return {
      updates: {},
      matchedCount: 0,
      flaggedCount: 0,
      unmatchedRows: [],
      error: 'Could not find Squad ID, Employee Name, or Email column. Download the pre-filled template for best accuracy.',
    };
  }

  const bySquadId = new Map<string, Employee>();
  const byName = new Map<string, Employee>();
  const byEmail = new Map<string, Employee>();
  for (const emp of eligibleEmployees) {
    bySquadId.set(emp.squadId.trim().toLowerCase(), emp);
    byName.set(getFullName(emp).trim().toLowerCase(), emp);
    if (emp.email) byEmail.set(emp.email.trim().toLowerCase(), emp);
    if (emp.companyEmail) byEmail.set(emp.companyEmail.trim().toLowerCase(), emp);
  }

  const updates: Record<string, PayrollDraftRow> = {};
  const unmatchedRows: Array<{ rowNumber: number; identifier: string; reason: string }> = [];
  let matchedCount = 0;
  let flaggedCount = 0;

  for (let i = 1; i < matrix.length; i++) {
    const r = matrix[i];
    const get = (key: string): string => {
      const idx = idxMap[key];
      return idx !== undefined ? (r[idx] || '').trim() : '';
    };

    const rawId = get('squadId');
    const rawName = get('employeeName');
    const rawEmail = get('email');

    const emp =
      (rawId && bySquadId.get(rawId.toLowerCase())) ||
      (rawEmail && byEmail.get(rawEmail.toLowerCase())) ||
      (rawName && byName.get(rawName.toLowerCase())) ||
      null;

    if (!emp) {
      unmatchedRows.push({
        rowNumber: i + 1,
        identifier: rawId || rawName || rawEmail || `Row ${i + 1}`,
        reason: 'No matching active employee found in selected entity',
      });
      continue;
    }

    const base = buildInitialPayrollRow(emp, monthValue, defaultTotalDays);
    if (base.ineligible) {
      unmatchedRows.push({
        rowNumber: i + 1,
        identifier: `${emp.squadId} (${getFullName(emp)})`,
        reason: base.ineligibleReason || 'Ineligible for this payroll month',
      });
      continue;
    }

    const totalDaysInMonth = Math.max(
      1,
      Math.min(31, idxMap.totalDays !== undefined ? parseNum(get('totalDays'), defaultTotalDays) : defaultTotalDays)
    );
    const rawLop = idxMap.lopDays !== undefined ? get('lopDays') : '';
    const rawPaid = idxMap.paidDays !== undefined ? get('paidDays') : '';

    let lopDays = rawLop !== '' ? Math.min(totalDaysInMonth, parseNum(rawLop, 0)) : base.lopDays;
    let paidDays =
      rawPaid !== ''
        ? Math.min(totalDaysInMonth, parseNum(rawPaid, totalDaysInMonth - lopDays))
        : Math.max(0, totalDaysInMonth - lopDays);
    if (rawPaid !== '' && rawLop === '') {
      lopDays = Math.max(0, totalDaysInMonth - paidDays);
    }

    const optionalNum=(key:string,fallback:number)=>get(key)===''?undefined:parseNum(get(key),fallback);
    const gross=optionalNum('gross',grossOf(base));
    const component=(key:string,old:number)=>optionalNum(key,old)??(idxMap[key]!==undefined&&old===0?0:undefined);
    const basic=component('basic',base.basicSalary), hra=component('hra',base.hra), other=component('special',base.otherAllowances);
    const earnings=gross===undefined
      ? {basicSalary:basic??base.basicSalary,hra:hra??base.hra,otherAllowances:other??base.otherAllowances}
      : importedEarnings(gross,basic,hra,other,defaults);
    const earningsChanged=grossOf(earnings)!==grossOf(base)||earnings.basicSalary!==base.basicSalary||earnings.otherAllowances!==base.otherAllowances;
    const pfChoice=parsePfChoice(get('pfChoice'));
    let empPf=optionalNum('empPf',base.employeePf), emprPf=optionalNum('emprPf',base.employerPf);
    // Template columns contain existing values. Only treat changed amounts as
    // overrides when changing gross/PF, rather than freezing an old policy.
    if(earningsChanged||pfChoice!==undefined&&pfChoice!==isPfEnabled(base)){
      if(empPf===base.employeePf)empPf=undefined;
      if(emprPf===base.employerPf)emprPf=undefined;
    }
    const pfInput={...base,...earnings};
    const pfChanged=pfChoice!==undefined&&pfChoice!==isPfEnabled(base)||empPf!==undefined&&empPf!==base.employeePf||emprPf!==undefined&&emprPf!==base.employerPf;
    const pf=earningsChanged||pfChanged?importedPf(pfInput,pfChoice,empPf,emprPf,defaults):pfInput;
    const {basicSalary,hra:rowHra,otherAllowances,employeePf,employerPf,pfEnabled,pfManual}=pf;

    const bonusAmt = parseNum(get('bonus'), 0);
    const bonusLabel = get('bonusLabel') || 'Bonus / Addition';
    const additions: PayslipLineItem[] =
      bonusAmt > 0 ? [{ id: `upl-add-${i}-${Date.now()}`, label: bonusLabel, amount: bonusAmt }] : [];

    const otherDedAmt = parseNum(get('otherDed'), 0);
    const otherDedLabel = get('otherDedLabel') || 'Other Deduction';
    const customDeductions: PayslipLineItem[] =
      otherDedAmt > 0 ? [{ id: `upl-ded-${i}-${Date.now()}`, label: otherDedLabel, amount: otherDedAmt }] : [];

    const tds = idxMap.tds !== undefined ? parseNum(get('tds'), 0) : base.tds;
    const explicitPt=optionalNum('pt',base.pt);
    const ptOverride=explicitPt!==undefined&&explicitPt!==base.pt;
    const ptManual=ptOverride||isManualPt(base,defaults);
    const pt=ptOverride?explicitPt:earningsChanged&&!ptManual?defaultPt(grossOf(earnings),defaults):base.pt;

    const advanceAmount =
      idxMap.advance !== undefined && get('advance') !== ''
        ? parseNum(get('advance'), base.configuredAdvance)
        : base.configuredAdvance;
    const holdRaw = get('holdAdvance').toLowerCase();
    const advanceSkipped = holdRaw === 'yes' || holdRaw === 'true' || holdRaw === 'hold' || holdRaw === '1';

    // Always import as Pending — payment confirmation is required before marking Paid
    const status: 'Paid' | 'Pending' = 'Pending';
    const remarks = get('remarks');
    const utr = get('utr');

    const row: PayrollDraftRow = {
      ...base,
      selected: true,
      totalDaysInMonth,
      paidDays,
      lopDays,
      basicSalary,
      hra:rowHra,
      otherAllowances,
      additions,
      tds,
      employeePf,
      employerPf,
      pfEnabled,
      pfManual,
      pt,
      ptManual,
      customDeductions,
      advanceAmount,
      advanceSkipped,
      transactionId: utr,
      status,
      moderationStatus: 'pending',
      moderationNote: remarks,
      uploadedSource: true,
    };

    const totals = computePayrollRowTotals(row);
    const flags: string[] = [];
    if(get('pfChoice')&&pfChoice===undefined)flags.push('Invalid PF Applicable value; use Yes or No');
    if (totals.grossSalary <= 0) flags.push('Gross is ₹0');
    if (lopDays > 5) flags.push(`High LOP (${lopDays} days)`);
    if (bonusAmt > totals.baseEarnings * 0.5 && totals.baseEarnings > 0) flags.push('Large bonus');
    if (totals.totalDeductions > totals.grossSalary) flags.push('Deductions exceed gross');
    if ((base.isMidMonthJoiner || base.isMidMonthReliever) && paidDays > base.paidDays) {
      flags.push(`Paid days (${paidDays}) exceed pro-rata limit (${base.paidDays})`);
    }

    if (flags.length > 0) {
      row.moderationStatus = 'flagged';
      row.moderationNote = remarks ? `${remarks} · ${flags.join(', ')}` : flags.join(', ');
      flaggedCount += 1;
    }

    updates[emp.id] = row;
    matchedCount += 1;
  }

  return {
    updates,
    matchedCount,
    flaggedCount,
    unmatchedRows,
  };
}

const MONTH_NAME_TO_NUM: Record<string, string> = {
  jan: '01',
  january: '01',
  feb: '02',
  february: '02',
  mar: '03',
  march: '03',
  apr: '04',
  april: '04',
  may: '05',
  jun: '06',
  june: '06',
  jul: '07',
  july: '07',
  aug: '08',
  august: '08',
  sep: '09',
  sept: '09',
  september: '09',
  oct: '10',
  october: '10',
  nov: '11',
  november: '11',
  dec: '12',
  december: '12',
};

export function parseMonthLabelToValue(label: string): string | null {
  const trimmed = (label || '').trim();
  const iso = trimmed.match(/^(\d{4})-(\d{2})/);
  if (iso) return `${iso[1]}-${iso[2]}`;
  const named = trimmed.match(/^([A-Za-z]+)\s+(\d{4})$/);
  if (named) {
    const mm = MONTH_NAME_TO_NUM[named[1].toLowerCase()];
    if (mm) return `${named[2]}-${mm}`;
  }
  return null;
}

export function findPriorPayrollRun(
  payrollRuns: PayrollRunRecord[],
  entityName: string | 'ALL',
  currentMonthValue: string
): PayrollRunRecord | null {
  const scoped = payrollRuns.filter((run) => {
    if (entityName !== 'ALL' && run.entityName.toLowerCase() !== entityName.toLowerCase()) {
      return false;
    }
    const mv = parseMonthLabelToValue(run.month);
    if (mv && mv >= currentMonthValue) return false;
    return true;
  });

  if (scoped.length === 0) return null;

  return [...scoped].sort((a, b) => {
    const ma = parseMonthLabelToValue(a.month) || '';
    const mb = parseMonthLabelToValue(b.month) || '';
    if (ma !== mb) return mb.localeCompare(ma);
    return b.createdAt.localeCompare(a.createdAt);
  })[0];
}

export interface PartitionedPayrollEmployees {
  existing: Employee[];
  newAdditions: Employee[];
  exited: Employee[];
  priorRun: PayrollRunRecord | null;
}

export function isEmployeeExitedInOrForMonth(emp: Employee, currentMonthValue: string): boolean {
  if (emp.status === 'Exit In Progress' || emp.status === 'Resigned' || emp.status === 'Terminated') {
    return true;
  }
  const exitDate = (emp.exitDate || '').trim();
  if (/^\d{4}-\d{2}/.test(exitDate) && exitDate.slice(0, 7) === currentMonthValue) {
    return true;
  }
  return false;
}

/**
 * Keeps existing payroll employees in the exact same order as the previous run
 * (or joining date/Squad ID order if no prior run exists), places newly joined
 * or manually marked "new" additions in a middle section, and always puts
 * exited / exit-in-progress / resigned / terminated employees at the very bottom.
 */
export function partitionExistingAndNewPayrollEmployees(
  employees: Employee[],
  payrollRuns: PayrollRunRecord[],
  entityName: string | 'ALL',
  currentMonthValue: string,
  draftRows: Record<string, PayrollDraftRow> = {}
): PartitionedPayrollEmployees {
  const priorRun = findPriorPayrollRun(payrollRuns, entityName, currentMonthValue);
  const priorOrder = new Map<string, number>();
  const priorSquadOrder = new Map<string, number>();

  if (priorRun) {
    priorRun.entries.forEach((entry, idx) => {
      if (!priorOrder.has(entry.employeeId)) priorOrder.set(entry.employeeId, idx);
      if (entry.squadId && !priorSquadOrder.has(entry.squadId.toLowerCase())) {
        priorSquadOrder.set(entry.squadId.toLowerCase(), idx);
      }
    });
  }

  const getPriorIdx = (emp: Employee): number | undefined => {
    const byId = priorOrder.get(emp.id);
    if (byId !== undefined) return byId;
    return priorSquadOrder.get((emp.squadId || '').toLowerCase());
  };

  const isJoinedInOrAfterMonth = (emp: Employee): boolean => {
    const join = (emp.joiningDate || '').trim();
    if (/^\d{4}-\d{2}/.test(join)) {
      return join.slice(0, 7) >= currentMonthValue;
    }
    return false;
  };

  const existing: Employee[] = [];
  const newAdditions: Employee[] = [];
  const exited: Employee[] = [];

  for (const emp of employees) {
    if (isEmployeeExitedInOrForMonth(emp, currentMonthValue)) {
      exited.push(emp);
      continue;
    }

    const manual = draftRows[emp.id]?.manualGroup;
    if (manual === 'new') {
      newAdditions.push(emp);
      continue;
    }
    if (manual === 'existing') {
      existing.push(emp);
      continue;
    }

    if (priorRun) {
      if (getPriorIdx(emp) !== undefined) {
        existing.push(emp);
      } else if (isJoinedInOrAfterMonth(emp)) {
        newAdditions.push(emp);
      } else {
        existing.push(emp);
      }
    } else {
      if (isJoinedInOrAfterMonth(emp)) {
        newAdditions.push(emp);
      } else {
        existing.push(emp);
      }
    }
  }

  existing.sort((a, b) => {
    const pa = getPriorIdx(a);
    const pb = getPriorIdx(b);
    if (pa !== undefined && pb !== undefined) return pa - pb;
    if (pa !== undefined) return -1;
    if (pb !== undefined) return 1;
    const ja = a.joiningDate || '9999-99-99';
    const jb = b.joiningDate || '9999-99-99';
    if (ja !== jb) return ja.localeCompare(jb);
    return (a.squadId || '').localeCompare(b.squadId || '');
  });

  newAdditions.sort((a, b) => {
    const ja = a.joiningDate || '9999-99-99';
    const jb = b.joiningDate || '9999-99-99';
    if (ja !== jb) return ja.localeCompare(jb);
    return (a.squadId || '').localeCompare(b.squadId || '');
  });

  exited.sort((a, b) => {
    const ea = a.exitDate || '9999-99-99';
    const eb = b.exitDate || '9999-99-99';
    if (ea !== eb) return ea.localeCompare(eb);
    return (a.squadId || '').localeCompare(b.squadId || '');
  });

  return { existing, newAdditions, exited, priorRun };
}


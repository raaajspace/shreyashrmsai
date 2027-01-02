import {NumberInput} from './NumberInput';
import {isPfEnabled} from '../utils/payrollDivision';
import { workspaceStorage } from '../utils/workspaceStorage';
import { useEffect,useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Building2,
  Calendar,
  CheckCircle2,
  Columns3,
  Download,
  FileSpreadsheet,
  FolderOpen,
  Printer,
  Save,
  Trash2,
  TrendingUp,
  Upload,
  X,
} from 'lucide-react';
import type { Employee, EntityRecord, PayrollRunRecord } from '../types/employee';
import {
  downloadTextFile,
  escapeCsvCell,
  formatExcelExactText,
  getFullName,
} from '../utils/hrms';
import {
  formatDisplayPayDate,
  formatINRWithPaise,
  formatMonthInputToLabel,
  getCalendarDaysInMonth,
  numberToIndianWords,
} from '../utils/payslipUtils';
import {
  buildInitialPayrollRow,
  buildSalarySheetTemplateCsv,
  computePayrollRowTotals,
  findPriorPayrollRun,
  isEmployeeExitedInOrForMonth,
  parseMonthLabelToValue,
  parseSalaryFileCsv,
  partitionExistingAndNewPayrollEmployees,
  type PayrollDraftRow,
} from '../utils/salarySheetUtils';
import { isSafeImageOrDocUrl } from '../utils/settingsDefaults';
import {
  formatSalarySheetRemarks,
  getEmployeeSheetRemark,
  restoreSalarySheetRemarks,
  salarySheetRemarksScope,
  snapshotSalarySheetRemarks,
  type EmployeeSheetRemarks,
} from '../utils/salarySheetRemarks';
import { CustomizeFieldsButton } from './CustomFieldsSection';

interface SalarySheetGeneratorViewProps {
  employees: Employee[];
  entities: EntityRecord[];
  payrollRuns: PayrollRunRecord[];
  sharedDraftRows: Record<string, PayrollDraftRow>;
  onUpdateSharedDraftRows: (next: Record<string, PayrollDraftRow>) => void;
  defaultEntityName?: string;
  defaultMonthValue?: string;
}

type ApprovalStatus = 'Draft' | 'Pending Management Approval' | 'Approved';

export const SAVED_SALARY_SHEETS_KEY = 'shreyas_hrms_saved_salary_sheets_v1';

interface VisibleFieldsConfig {
  id: boolean;
  designation: boolean;
  bankDetails: boolean;
  paidLop: boolean;
  earningsSplit: boolean;
  additions: boolean;
  gross: boolean;
  empPf: boolean;
  employerPf: boolean;
  tds: boolean;
  pt: boolean;
  lopDed: boolean;
  advance: boolean;
  totalDed: boolean;
  net: boolean;
  remarks: boolean;
  hikeInfo: boolean;
}

const DEFAULT_VISIBLE_FIELDS: VisibleFieldsConfig = {
  id: true,
  designation: true,
  bankDetails: true,
  paidLop: true,
  earningsSplit: true,
  additions: true,
  gross: true,
  empPf: true,
  employerPf: false,
  tds: true,
  pt: true,
  lopDed: true,
  advance: true,
  totalDed: true,
  net: true,
  remarks: true,
  hikeInfo: true,
};

const COMPACT_VISIBLE_FIELDS: VisibleFieldsConfig = {
  id: true,
  designation: true,
  bankDetails: false,
  paidLop: true,
  earningsSplit: false,
  additions: false,
  gross: true,
  empPf: false,
  employerPf: false,
  tds: false,
  pt: false,
  lopDed: false,
  advance: false,
  totalDed: true,
  net: true,
  remarks: true,
  hikeInfo: true,
};

const FIELD_LABELS: Array<{ key: keyof VisibleFieldsConfig; label: string }> = [
  { key: 'id', label: 'Squad ID' },
  { key: 'designation', label: 'Designation / Entity' },
  { key: 'bankDetails', label: 'Bank A/C & IFSC' },
  { key: 'paidLop', label: 'Paid / LOP Days' },
  { key: 'earningsSplit', label: 'Basic / HRA / Special' },
  { key: 'additions', label: 'Additions / Bonus' },
  { key: 'gross', label: 'Gross Earnings' },
  { key: 'empPf', label: 'Employee PF' },
  { key: 'employerPf', label: 'Employer PF' },
  { key: 'tds', label: 'TDS' },
  { key: 'pt', label: 'PT' },
  { key: 'lopDed', label: 'LOP Deduction' },
  { key: 'advance', label: 'Advance' },
  { key: 'totalDed', label: 'Total Deductions' },
  { key: 'net', label: 'Net Payable' },
  { key: 'remarks', label: 'Remarks / UTR' },
  { key: 'hikeInfo', label: 'Hike Info' },
];

export interface SavedSalarySheetRecord {
  id: string;
  title: string;
  entityScope: string;
  monthValue: string;
  monthLabel: string;
  payDate: string;
  totalDays: number;
  approvalStatus: ApprovalStatus;
  preparedBy: string;
  sheetNote: string;
  selectedEmployeeIds: string[];
  employeeRemarks?: EmployeeSheetRemarks;
  sourceRunId?: string;
  visibleFields: VisibleFieldsConfig;
  rowCount: number;
  totalGross: number;
  totalNet: number;
  savedAt: string;
}

function loadSavedSalarySheets(): SavedSalarySheetRecord[] {
  try {
    const raw = workspaceStorage.getItem(SAVED_SALARY_SHEETS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function getDefaultMonth(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function getDefaultPayDate(monthValue: string): string {
  const match = monthValue.match(/^(\d{4})-(\d{2})$/);
  if (!match) return new Date().toISOString().slice(0, 10);
  const year = Number(match[1]);
  const monthIdx = Number(match[2]) - 1;
  const maxDay = new Date(year, monthIdx + 1, 0).getDate();
  return `${year}-${String(monthIdx + 1).padStart(2, '0')}-${String(Math.min(10, maxDay)).padStart(2, '0')}`;
}

export function SalarySheetGeneratorView({
  employees,
  entities,
  payrollRuns,
  sharedDraftRows,
  onUpdateSharedDraftRows,
  defaultEntityName,
  defaultMonthValue,
}: SalarySheetGeneratorViewProps) {
  const initialMonth = defaultMonthValue || getDefaultMonth();
  const [sourceMode, setSourceMode] = useState<'draft' | string>('draft'); // 'draft' or run.id
  const [entityScope, setEntityScope] = useState<string>(defaultEntityName || 'ALL');
  const [monthValue, setMonthValue] = useState<string>(initialMonth);
  const [payDate, setPayDate] = useState<string>(() => getDefaultPayDate(initialMonth));
  const [totalDays, setTotalDays] = useState<number>(() => getCalendarDaysInMonth(initialMonth));
  const [approvalStatus, setApprovalStatus] = useState<ApprovalStatus>(
    'Pending Management Approval'
  );
  const [preparedBy, setPreparedBy] = useState('HR & Payroll Team');
  const [sheetNote, setSheetNote] = useState(
    'Presented for management verification and disbursement sign-off.'
  );

  // Printable column visibility toggles (every field customizable)
  const [visibleFields, setVisibleFields] = useState<VisibleFieldsConfig>(DEFAULT_VISIBLE_FIELDS);
  const [fieldsPanelOpen, setFieldsPanelOpen] = useState(false);

  // Employee selection (null = all employees in scope selected)
  const [deselectedIds, setDeselectedIds] = useState<Set<string>>(() => new Set());
  // Submission-only remarks are independent of payroll amounts and moderation notes.
  const [remarksByScope, setRemarksByScope] = useState<Record<string, EmployeeSheetRemarks>>({});

  // Saved Salary Sheets persisted in localStorage
  const [savedSheets, setSavedSheets] = useState<SavedSalarySheetRecord[]>(() =>
    loadSavedSalarySheets()
  );
  const [savedPanelOpen, setSavedPanelOpen] = useState(false);
  useEffect(()=>{const refresh=()=>setSavedSheets(loadSavedSalarySheets());window.addEventListener('workspace-extras-refreshed',refresh);return()=>window.removeEventListener('workspace-extras-refreshed',refresh);},[]);

  const [uploadMsg, setUploadMsg] = useState('');
  const [uploadErr, setUploadErr] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const toggleField = (key: keyof VisibleFieldsConfig) => {
    setVisibleFields((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  // Hike Expectation quick editor modal state
  const [hikeEditEmpId, setHikeEditEmpId] = useState<string | null>(null);
  const [hikeToggle, setHikeToggle] = useState(false);
  const [hikeExpectedInput, setHikeExpectedInput] = useState('');
  const [hikeRemarksInput, setHikeRemarksInput] = useState('');

  const selectedRun = sourceMode !== 'draft'
    ? payrollRuns.find((r) => r.id === sourceMode) || null
    : null;

  const remarksScope = salarySheetRemarksScope(selectedRun?.id, monthValue);
  const employeeRemarks = remarksByScope[remarksScope];
  const updateEmployeeRemark = (employeeId: string, value: string) => {
    setRemarksByScope((prev) => ({
      ...prev,
      [remarksScope]: { ...prev[remarksScope], [employeeId]: value },
    }));
  };

  const activeEntityRecord =
    entityScope !== 'ALL'
      ? entities.find((e) => e.name.toLowerCase() === entityScope.toLowerCase()) || null
      : null;

  const scopedActiveEmployees = useMemo(() => {
    return employees.filter((e) => {
      if (entityScope !== 'ALL' && e.entity.toLowerCase() !== entityScope.toLowerCase()) {
        return false;
      }
      if (e.status === 'Active' || e.status === 'Exit In Progress') return true;
      // Include mid-month resigned / terminated employees whose exitDate falls in the selected month
      if (e.status === 'Resigned' || e.status === 'Terminated') {
        const exitDate = (e.exitDate || '').trim();
        return /^\d{4}-\d{2}/.test(exitDate) && exitDate.slice(0, 7) === monthValue;
      }
      return false;
    });
  }, [employees, entityScope, monthValue]);

  const partitionedDraft = useMemo(() => {
    return partitionExistingAndNewPayrollEmployees(
      scopedActiveEmployees,
      payrollRuns,
      entityScope,
      monthValue,
      sharedDraftRows
    );
  }, [scopedActiveEmployees, payrollRuns, entityScope, monthValue, sharedDraftRows]);

  const sheetRows = useMemo(() => {
    if (selectedRun) {
      const runMonthVal = parseMonthLabelToValue(selectedRun.month) || monthValue;
      const priorRun = findPriorPayrollRun(payrollRuns, selectedRun.entityName, runMonthVal);
      const priorIds = new Set((priorRun?.entries || []).map((en) => en.employeeId));
      const priorSquads = new Set(
        (priorRun?.entries || []).map((en) => (en.squadId || '').toLowerCase())
      );

      const mapped = selectedRun.entries.map((entry, idx) => {
        const emp = employees.find((e) => e.id === entry.employeeId);
        const ps = emp?.payslips.find(
          (p) => p.id === entry.payslipId || p.runId === selectedRun.id
        );
        const draftRow = emp ? sharedDraftRows[emp.id] : undefined;
        const extraAdd = (ps?.additions || []).reduce((s, a) => s + a.amount, 0);
        const extraDed = (ps?.customDeductions || []).reduce((s, d) => s + d.amount, 0);
        const inPrior =
          priorIds.has(entry.employeeId) ||
          (entry.squadId ? priorSquads.has(entry.squadId.toLowerCase()) : false);
        const joinedThisMonth = Boolean(
          emp?.joiningDate && /^\d{4}-\d{2}/.test(emp.joiningDate) && emp.joiningDate.slice(0, 7) >= runMonthVal
        );
        const isExited = emp ? isEmployeeExitedInOrForMonth(emp, runMonthVal) : false;
        const isNewAddition = !isExited && (priorRun ? !inPrior && joinedThisMonth : joinedThisMonth);
        const existingSalary = emp?.salaryConfig?.grossSalary || entry.grossSalary;
        return {
          sNo: idx + 1,
          employeeId: entry.employeeId,
          isNewAddition,
          isExited,
          exitLabel: emp?.status === 'Terminated' ? 'Terminated' : emp?.status === 'Resigned' ? 'Resigned' : emp?.status === 'Exit In Progress' ? 'Exit In Progress' : '',
          exitDate: emp?.exitDate || '',
          hasHikeExpectation: Boolean(draftRow?.hasHikeExpectation),
          existingSalary,
          hikeExpectedSalary: draftRow?.hikeExpectedSalary || 0,
          hikeManagementRemarks: draftRow?.hikeManagementRemarks || '',
          squadId: entry.squadId || emp?.squadId || '',
          name: entry.employeeName,
          designation: emp?.designation || '',
          entity: emp?.entity || selectedRun.entityName,
          bankAccount: emp?.accountNumber || '',
          ifsc: emp?.ifscCode || '',
          paidDays: ps?.paidDays ?? ps?.workingDays ?? selectedRun.totalDaysInMonth,
          totalDays: ps?.totalDaysInMonth ?? selectedRun.totalDaysInMonth,
          lopDays: ps?.lopDays ?? 0,
          basic: ps?.basicSalary ?? 0,
          hra: ps?.hra ?? 0,
          special: ps?.otherAllowances ?? 0,
          additions: extraAdd,
          gross: entry.grossSalary,
          empPf: ps?.employeePf ?? 0,
          emprPf: ps?.employerPf ?? 0,
          tds: ps?.tds ?? 0,
          pt: ps?.pt ?? 0,
          lopDed: ps?.lopDeduction ?? 0,
          advance: entry.advanceSkipped ? 0 : (ps?.advanceDeduction ?? 0),
          advanceHeld: entry.advanceSkipped,
          otherDed: extraDed,
          totalDed: entry.totalDeductions,
          net: entry.netSalary,
          remarks: entry.transactionId || (entry.advanceSkipped ? 'Adv. Held' : ''),
        };
      });

      const existing = mapped.filter((r) => !r.isNewAddition && !r.isExited);
      const added = mapped.filter((r) => r.isNewAddition && !r.isExited);
      const exited = mapped.filter((r) => r.isExited);
      return [...existing, ...added, ...exited].map((r, i) => ({ ...r, sNo: i + 1 }));
    }

    const orderedDraft = [
      ...partitionedDraft.existing.map((emp) => ({ emp, isNewAddition: false, isExited: false })),
      ...partitionedDraft.newAdditions.map((emp) => ({ emp, isNewAddition: true, isExited: false })),
      ...partitionedDraft.exited.map((emp) => ({ emp, isNewAddition: false, isExited: true })),
    ];

    const eligibleDraft = orderedDraft.filter(({ emp, isExited }) => {
      if (isExited) return true; // Always show mid-month exited employees in red at bottom
      const row = sharedDraftRows[emp.id] || buildInitialPayrollRow(emp, monthValue, totalDays);
      return !row.ineligible;
    });

    return eligibleDraft.map(({ emp, isNewAddition, isExited }, idx) => {
      const row = sharedDraftRows[emp.id] || buildInitialPayrollRow(emp, monthValue, totalDays);
      const calc = computePayrollRowTotals(row);
      const existingSalary = emp.salaryConfig?.grossSalary || calc.grossSalary;
      return {
        sNo: idx + 1,
        employeeId: emp.id,
        isNewAddition,
        isExited,
        exitLabel: emp.status === 'Terminated' ? 'Terminated' : emp.status === 'Resigned' ? 'Resigned' : emp.status === 'Exit In Progress' ? 'Exit In Progress' : 'Exited',
        exitDate: emp.exitDate || '',
        hasHikeExpectation: Boolean(row.hasHikeExpectation),
        existingSalary,
        hikeExpectedSalary: row.hikeExpectedSalary || 0,
        hikeManagementRemarks: row.hikeManagementRemarks || '',
        squadId: emp.squadId,
        name: getFullName(emp),
        designation: emp.designation,
        entity: emp.entity,
        bankAccount: emp.accountNumber,
        ifsc: emp.ifscCode,
        paidDays: row.paidDays,
        totalDays: row.totalDaysInMonth,
        lopDays: row.lopDays,
        basic: row.basicSalary,
        hra: row.hra,
        special: row.otherAllowances,
        additions: calc.extraAdditions,
        gross: calc.grossSalary,
        empPf: isPfEnabled(row)?row.employeePf:0,
        emprPf: isPfEnabled(row)?row.employerPf:0,
        tds: row.tds,
        pt: row.pt,
        lopDed: calc.lopDeduction,
        advance: calc.advanceDeduction,
        advanceHeld: row.advanceSkipped && row.configuredAdvance > 0,
        otherDed: calc.extraDeductions,
        totalDed: calc.totalDeductions,
        net: calc.netSalary,
        remarks:
          row.moderationNote ||
          row.transactionId ||
          row.prorataNote ||
          (row.advanceSkipped && row.configuredAdvance > 0 ? 'Adv. Held' : ''),
      };
    });
  }, [
    selectedRun,
    payrollRuns,
    employees,
    partitionedDraft,
    sharedDraftRows,
    monthValue,
    totalDays,
  ]);

  const activeSheetRows = useMemo(
    () => sheetRows.filter((r) => !deselectedIds.has(r.employeeId)),
    [sheetRows, deselectedIds]
  );

  const existingSheetRows = useMemo(
    () => activeSheetRows.filter((r) => !r.isNewAddition && !r.isExited),
    [activeSheetRows]
  );
  const newAdditionSheetRows = useMemo(
    () => activeSheetRows.filter((r) => r.isNewAddition && !r.isExited),
    [activeSheetRows]
  );
  const exitedSheetRows = useMemo(
    () => activeSheetRows.filter((r) => r.isExited),
    [activeSheetRows]
  );
  const hikeExpectationRows = useMemo(
    () => (visibleFields.hikeInfo ? activeSheetRows.filter((r) => r.hasHikeExpectation) : []),
    [activeSheetRows, visibleFields.hikeInfo]
  );

  const showTds=visibleFields.tds&&activeSheetRows.some(row=>row.tds>0);
  const visibleColCount =
    2 + // S.No + Name (always visible)
    (visibleFields.id ? 1 : 0) +
    (visibleFields.bankDetails ? 1 : 0) +
    (visibleFields.paidLop ? 1 : 0) +
    (visibleFields.earningsSplit ? 3 : 0) +
    (visibleFields.additions ? 1 : 0) +
    (visibleFields.gross ? 1 : 0) +
    (visibleFields.empPf ? 1 : 0) +
    (visibleFields.employerPf ? 1 : 0) +
    (showTds ? 1 : 0) +
    (visibleFields.pt ? 1 : 0) +
    (visibleFields.lopDed ? 1 : 0) +
    (visibleFields.advance ? 1 : 0) +
    (visibleFields.totalDed ? 1 : 0) +
    (visibleFields.net ? 1 : 0) +
    (visibleFields.remarks ? 1 : 0);

  const leadingColCountForTotal =
    2 + // S.No + Name
    (visibleFields.id ? 1 : 0) +
    (visibleFields.bankDetails ? 1 : 0) +
    (visibleFields.paidLop ? 1 : 0);

  const toggleEmployeeSelected = (employeeId: string) => {
    setDeselectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(employeeId)) next.delete(employeeId);
      else next.add(employeeId);
      return next;
    });
  };

  const selectAllEmployees = () => setDeselectedIds(new Set());
  const deselectAllEmployees = () =>
    setDeselectedIds(new Set(sheetRows.map((r) => r.employeeId)));
  const selectActiveOnly = () =>
    setDeselectedIds(new Set(sheetRows.filter((r) => r.isExited).map((r) => r.employeeId)));

  const openHikeModal = (employeeId: string) => {
    const emp = employees.find((e) => e.id === employeeId);
    if (!emp) return;
    const row = sharedDraftRows[employeeId] || buildInitialPayrollRow(emp, monthValue, totalDays);
    setHikeEditEmpId(employeeId);
    setHikeToggle(Boolean(row.hasHikeExpectation));
    setHikeExpectedInput(
      row.hikeExpectedSalary && row.hikeExpectedSalary > 0
        ? String(row.hikeExpectedSalary)
        : String(Math.round((emp.salaryConfig?.grossSalary || 0) * 1.15))
    );
    setHikeRemarksInput(row.hikeManagementRemarks || '');
  };

  const saveHikeExpectation = () => {
    if (!hikeEditEmpId) return;
    const emp = employees.find((e) => e.id === hikeEditEmpId);
    if (!emp) return;
    const baseRow =
      sharedDraftRows[hikeEditEmpId] || buildInitialPayrollRow(emp, monthValue, totalDays);
    const parsedExpected = Math.max(0, Math.round(Number(hikeExpectedInput) || 0));
    onUpdateSharedDraftRows({
      ...sharedDraftRows,
      [hikeEditEmpId]: {
        ...baseRow,
        hasHikeExpectation: hikeToggle,
        hikeExpectedSalary: hikeToggle ? parsedExpected : 0,
        hikeManagementRemarks: hikeToggle ? hikeRemarksInput.trim() : '',
      },
    });
    setHikeEditEmpId(null);
  };

  const totals = useMemo(() => {
    return activeSheetRows.reduce(
      (acc, r) => ({
        basic: acc.basic + r.basic,
        hra: acc.hra + r.hra,
        special: acc.special + r.special,
        additions: acc.additions + r.additions,
        gross: acc.gross + r.gross,
        empPf: acc.empPf + r.empPf,
        emprPf: acc.emprPf + r.emprPf,
        tds: acc.tds + r.tds,
        pt: acc.pt + r.pt,
        lopDed: acc.lopDed + r.lopDed,
        advance: acc.advance + r.advance,
        otherDed: acc.otherDed + r.otherDed,
        totalDed: acc.totalDed + r.totalDed,
        net: acc.net + r.net,
      }),
      {
        basic: 0,
        hra: 0,
        special: 0,
        additions: 0,
        gross: 0,
        empPf: 0,
        emprPf: 0,
        tds: 0,
        pt: 0,
        lopDed: 0,
        advance: 0,
        otherDed: 0,
        totalDed: 0,
        net: 0,
      }
    );
  }, [activeSheetRows]);

  const monthLabel = selectedRun ? selectedRun.month : formatMonthInputToLabel(monthValue);
  const displayEntityName = selectedRun
    ? selectedRun.entityName
    : entityScope === 'ALL'
      ? 'Shreyas Group (All Entities)'
      : activeEntityRecord?.legalName || entityScope;
  const displayEntityAddress =
    activeEntityRecord?.address || 'Hyderabad, Telangana, India';
  const displayPayDate = selectedRun ? selectedRun.payDate : payDate;

  const handleDownloadTemplate = () => {
    const csv = buildSalarySheetTemplateCsv(scopedActiveEmployees, monthValue, totalDays);
    const label = entityScope === 'ALL' ? 'All_Entities' : entityScope;
    downloadTextFile(
      `${label.replace(/[^a-zA-Z0-9_-]+/g, '_')}_${monthValue}_Salary_Sheet_Template.csv`,
      csv,
      'text/csv;charset=utf-8'
    );
  };

  const handleUploadSalaryFile = async (file: File) => {
    setUploadErr('');
    setUploadMsg('');
    if (!file.name.toLowerCase().endsWith('.csv')) {
      setUploadErr('Please upload a .csv salary file (Excel/Sheets → Save As CSV).');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setUploadErr('File must be 2 MB or smaller.');
      return;
    }
    try {
      const text = await file.text();
      const result = parseSalaryFileCsv(text, scopedActiveEmployees, monthValue, totalDays);
      if (result.error) {
        setUploadErr(result.error);
        return;
      }
      setSourceMode('draft');
      onUpdateSharedDraftRows({ ...sharedDraftRows, ...result.updates });
      setUploadMsg(
        `Loaded ${result.matchedCount} employee rows into the approval sheet${
          result.unmatchedRows.length > 0
            ? ` (${result.unmatchedRows.length} unmatched skipped)`
            : ''
        }.`
      );
    } catch {
      setUploadErr('Could not read the uploaded salary file.');
    }
  };

  const persistSavedSheets = (next: SavedSalarySheetRecord[]) => {
    setSavedSheets(next);
    try {
      workspaceStorage.setItem(SAVED_SALARY_SHEETS_KEY, JSON.stringify(next));
    } catch {
      // Storage full fallback
    }
  };

  const handleSaveSalarySheet = () => {
    if (activeSheetRows.length === 0) {
      setUploadErr('Select at least one employee before saving the salary sheet.');
      return;
    }
    const record: SavedSalarySheetRecord = {
      id: `ss-${Date.now()}`,
      title: `${displayEntityName} · ${monthLabel}`,
      entityScope: selectedRun?.entityName ?? entityScope,
      monthValue: selectedRun ? parseMonthLabelToValue(selectedRun.month) || monthValue : monthValue,
      monthLabel,
      payDate: displayPayDate,
      totalDays: selectedRun?.totalDaysInMonth ?? totalDays,
      approvalStatus,
      preparedBy,
      sheetNote,
      selectedEmployeeIds: activeSheetRows.map((r) => r.employeeId),
      employeeRemarks: snapshotSalarySheetRemarks(employeeRemarks, activeSheetRows.map((r) => r.employeeId)),
      ...(selectedRun ? { sourceRunId: selectedRun.id } : {}),
      visibleFields: { ...visibleFields },
      rowCount: activeSheetRows.length,
      totalGross: totals.gross,
      totalNet: totals.net,
      savedAt: new Date().toISOString(),
    };
    persistSavedSheets([record, ...savedSheets]);
    setUploadErr('');
    setUploadMsg(
      `Saved salary sheet "${record.title}" (${record.rowCount} selected employees, Net ₹${fmt(record.totalNet)}).`
    );
    window.setTimeout(() => setUploadMsg(''), 4500);
  };

  const handleLoadSavedSheet = (saved: SavedSalarySheetRecord) => {
    const savedRun = saved.sourceRunId ? payrollRuns.find((run) => run.id === saved.sourceRunId) : undefined;
    if (saved.sourceRunId && !savedRun) {
      setUploadMsg('');
      setUploadErr('The original payroll run for this saved sheet is no longer available.');
      return;
    }
    setSourceMode(savedRun?.id ?? 'draft');
    setEntityScope(saved.entityScope);
    setMonthValue(saved.monthValue);
    setPayDate(saved.payDate);
    setTotalDays(saved.totalDays);
    setApprovalStatus(saved.approvalStatus);
    setPreparedBy(saved.preparedBy);
    setSheetNote(saved.sheetNote);
    setVisibleFields({ ...DEFAULT_VISIBLE_FIELDS, ...saved.visibleFields });
    const savedScope = salarySheetRemarksScope(savedRun?.id, saved.monthValue);
    setRemarksByScope((prev) => ({
      ...prev,
      [savedScope]: restoreSalarySheetRemarks(prev[savedScope], saved.employeeRemarks, saved.selectedEmployeeIds),
    }));
    const allowSet = new Set(saved.selectedEmployeeIds);
    const availableIds = savedRun ? savedRun.entries.map((entry) => entry.employeeId) : employees.map((employee) => employee.id);
    const nextDeselected = new Set(availableIds.filter((id) => !allowSet.has(id)));
    setDeselectedIds(nextDeselected);
    setSavedPanelOpen(false);
    setUploadErr('');
    setUploadMsg(`Loaded saved sheet "${saved.title}".`);
  };

  const handleDeleteSavedSheet = (id: string) => {
    persistSavedSheets(savedSheets.filter((s) => s.id !== id));
    setUploadMsg('Deleted saved salary sheet.');
  };

  const handleExportCsv = () => {
    const cols: Array<{ header: string; value: (r: (typeof activeSheetRows)[number]) => string | number; total?: string | number }> = [
      { header: 'S.No', value: (r) => r.sNo },
      { header: 'Group', value: (r) => (r.isExited ? `Exited (${r.exitLabel})` : r.isNewAddition ? 'New Addition' : 'Existing') },
    ];
    if (visibleFields.id) cols.push({ header: 'Squad ID', value: (r) => r.squadId });
    cols.push({ header: 'Employee Name', value: (r) => r.name, total: `GRAND TOTAL (${activeSheetRows.length})` });
    if (visibleFields.designation) {
      cols.push({ header: 'Entity', value: (r) => r.entity });
      cols.push({ header: 'Designation', value: (r) => r.designation });
    }
    if (visibleFields.bankDetails) {
      cols.push({ header: 'Bank Account', value: (r) => formatExcelExactText(r.bankAccount) });
      cols.push({ header: 'IFSC', value: (r) => r.ifsc });
    }
    if (visibleFields.paidLop) {
      cols.push({ header: 'Paid Days', value: (r) => r.paidDays });
      cols.push({ header: 'Total Days', value: (r) => r.totalDays });
      cols.push({ header: 'LOP Days', value: (r) => r.lopDays });
    }
    if (visibleFields.earningsSplit) {
      cols.push({ header: 'Basic', value: (r) => r.basic || '', total: totals.basic });
      cols.push({ header: 'HRA', value: (r) => r.hra || '', total: totals.hra });
      cols.push({ header: 'Other Allowances', value: (r) => r.special || '', total: totals.special });
    }
    if (visibleFields.additions) cols.push({ header: 'Additions / Bonus', value: (r) => r.additions || '', total: totals.additions });
    if (visibleFields.gross) cols.push({ header: 'Gross Earnings', value: (r) => r.gross, total: totals.gross });
    if (visibleFields.empPf) cols.push({ header: 'Employee PF', value: (r) => r.empPf || '', total: totals.empPf });
    if (visibleFields.employerPf) cols.push({ header: 'Employer PF', value: (r) => r.emprPf || '', total: totals.emprPf });
    if (showTds) cols.push({ header: 'TDS', value: (r) => r.tds || '', total: totals.tds });
    if (visibleFields.pt) cols.push({ header: 'PT', value: (r) => r.pt || '', total: totals.pt });
    if (visibleFields.lopDed) cols.push({ header: 'LOP Deduction', value: (r) => r.lopDed || '', total: totals.lopDed });
    if (visibleFields.advance) cols.push({ header: 'Advance Deduction', value: (r) => r.advance || '', total: totals.advance });
    if (visibleFields.totalDed) {
      cols.push({ header: 'Other Deduction', value: (r) => r.otherDed || '', total: totals.otherDed });
      cols.push({ header: 'Total Deductions', value: (r) => r.totalDed, total: totals.totalDed });
    }
    if (visibleFields.net) cols.push({ header: 'Net Payable', value: (r) => r.net, total: totals.net });
    if (visibleFields.remarks) cols.push({
      header: 'Remarks / UTR',
      value: (r) => formatSalarySheetRemarks(r.remarks, getEmployeeSheetRemark(employeeRemarks, r.employeeId)),
    });
    if (visibleFields.hikeInfo) {
      cols.push({ header: 'Hike Expected', value: (r) => (r.hasHikeExpectation ? 'Yes' : 'No') });
      cols.push({ header: 'Existing Salary', value: (r) => (r.hasHikeExpectation ? r.existingSalary : '') });
      cols.push({ header: 'Expected Salary', value: (r) => (r.hasHikeExpectation ? r.hikeExpectedSalary : '') });
      cols.push({ header: 'Hike Management Remarks', value: (r) => (r.hasHikeExpectation ? r.hikeManagementRemarks : '') });
    }

    const headers = cols.map((c) => escapeCsvCell(c.header)).join(',');
    const body = activeSheetRows.map((r) => cols.map((c) => escapeCsvCell(c.value(r))).join(','));
    const totalLine = cols.map((c) => escapeCsvCell(c.total ?? '')).join(',');
    const csv = `\uFEFF${[headers, ...body, totalLine].join('\n')}`;
    const safeName = `${displayEntityName}_${monthLabel}`.replace(/[^a-zA-Z0-9_-]+/g, '_');
    downloadTextFile(`${safeName}_Approval_Sheet.csv`, csv, 'text/csv;charset=utf-8');
  };

  const fmt = (n: number) =>
    n.toLocaleString('en-IN', { maximumFractionDigits: 0 });

  return (
    <div className="space-y-6">
      {/* Screen Header (hidden on print) */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between print:hidden">
        <div>
          <p className="text-[13px] text-[#5f6368]">Payroll / Salary Sheet Generator</p>
          <h1 className="mt-1 font-display text-[28px] font-medium tracking-[-0.02em] text-[#1f1f1f] sm:text-[32px]">
            Management Approval Sheet
          </h1>
          <p className="mt-1 text-[15px] text-[#5f6368]">
            Generate a clean, printable salary approval sheet with column totals and signature blocks for HR, Finance, and Management sign-off.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <CustomizeFieldsButton scope="payroll" />
          <button
            type="button"
            onClick={handleDownloadTemplate}
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#d6dce4] bg-white px-3.5 text-[13px] font-medium text-[#444746] hover:bg-[#f0f4f9] whitespace-nowrap"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Template</span>
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#c2d7fa] bg-[#f4f8ff] px-3.5 text-[13px] font-medium text-[#0b57d0] hover:bg-[#e8f0fe] whitespace-nowrap"
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Upload Salary File</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv"
            className="sr-only"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (f) void handleUploadSalaryFile(f);
            }}
          />
          <button
            type="button"
            onClick={() => setSavedPanelOpen((p) => !p)}
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#d6dce4] bg-white px-3.5 text-[13px] font-medium text-[#444746] hover:bg-[#f0f4f9] whitespace-nowrap"
          >
            <FolderOpen className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Saved ({savedSheets.length})</span>
          </button>
          <button
            type="button"
            onClick={handleSaveSalarySheet}
            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#0c6b3a] px-4 text-[13px] font-medium text-white hover:bg-[#09532d] whitespace-nowrap"
          >
            <Save className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Save Sheet</span>
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#d6dce4] bg-white px-3.5 text-[13px] font-medium text-[#444746] hover:bg-[#f0f4f9] whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#0b57d0] px-4 text-[13px] font-medium text-white hover:bg-[#0842a0] whitespace-nowrap"
          >
            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Print Approval Sheet</span>
          </button>
        </div>
      </div>

      {/* Feedback messages */}
      {(uploadMsg || uploadErr) && (
        <div
          className={`flex items-center gap-2 rounded-2xl border px-4 py-2.5 text-[13.5px] font-medium print:hidden ${
            uploadErr
              ? 'border-[#f2c4c0] bg-[#fce8e6]/60 text-[#8c1d18]'
              : 'border-[#cdebd6] bg-[#f2fbf5] text-[#0c6b3a]'
          }`}
        >
          {!uploadErr && <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />}
          <span>{uploadErr || uploadMsg}</span>
        </div>
      )}

      {/* Saved Salary Sheets Drawer */}
      <AnimatePresence>
        {savedPanelOpen && (
          <motion.section
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            className="rounded-[20px] border border-[#d6dce4] bg-white p-5 print:hidden"
          >
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#eceff3]">
              <h2 className="font-display text-[15px] font-semibold text-[#1f1f1f]">
                Saved Salary Sheets ({savedSheets.length})
              </h2>
              <button
                type="button"
                onClick={() => setSavedPanelOpen(false)}
                className="flex h-7 w-7 items-center justify-center rounded-full text-[#5f6368] hover:bg-[#f0f4f9]"
                aria-label="Close saved sheets"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            {savedSheets.length === 0 ? (
              <p className="py-6 text-center text-[13px] text-[#5f6368]">
                No saved salary sheets yet. Configure your filters, employees, and columns, then click <strong>Save Sheet</strong>.
              </p>
            ) : (
              <ul className="divide-y divide-[#f0f2f5] mt-1">
                {savedSheets.map((s) => (
                  <li
                    key={s.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3 text-[13px]"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-[#1f1f1f] truncate">{s.title}</p>
                      <p className="text-[12px] text-[#5f6368] tabular-nums">
                        {s.rowCount} employees · Gross ₹{fmt(s.totalGross)} · Net ₹{fmt(s.totalNet)} · {s.approvalStatus} · Saved {new Date(s.savedAt).toLocaleString('en-IN')}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleLoadSavedSheet(s)}
                        className="h-8 rounded-full bg-[#e8f0fe] px-3.5 text-[12px] font-medium text-[#0b57d0] hover:bg-[#d3e3fd]"
                      >
                        Load
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteSavedSheet(s.id)}
                        className="flex h-8 w-8 items-center justify-center rounded-full text-[#b3261e] hover:bg-[#fce8e6]"
                        title="Delete saved sheet"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </motion.section>
        )}
      </AnimatePresence>

      {/* Controls Bar (hidden on print) */}
      <section className="rounded-[20px] border border-[#e5e8ec] bg-[#f8fafd] p-5 space-y-4 print:hidden">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <label className="block text-[12px] font-medium text-[#5f6368]">Data Source</label>
            <select
              value={sourceMode}
              onChange={(e) => setSourceMode(e.target.value)}
              className="mt-1 h-9 w-full rounded-xl border border-[#dce2ea] bg-white px-3 text-[13px] outline-none focus:border-[#0b57d0]"
            >
              <option value="draft">Live / Moderated Draft</option>
              {payrollRuns.map((run) => (
                <option key={run.id} value={run.id}>
                  Saved: {run.entityName} · {run.month}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[12px] font-medium text-[#5f6368]">Entity</label>
            <select
              value={entityScope}
              disabled={Boolean(selectedRun)}
              onChange={(e) => setEntityScope(e.target.value)}
              className="mt-1 h-9 w-full rounded-xl border border-[#dce2ea] bg-white px-3 text-[13px] outline-none focus:border-[#0b57d0] disabled:bg-[#eef1f5]"
            >
              <option value="ALL">All Entities (Consolidated)</option>
              {entities.map((ent) => (
                <option key={ent.id} value={ent.name}>
                  {ent.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[12px] font-medium text-[#5f6368]">Payroll Month</label>
            <div className="relative mt-1">
              <Calendar className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#5f6368]" aria-hidden="true" />
              <input
                type="month"
                value={monthValue}
                disabled={Boolean(selectedRun)}
                onChange={(e) => {
                  const v = e.target.value;
                  if (!v) return;
                  setMonthValue(v);
                  setPayDate(getDefaultPayDate(v));
                  setTotalDays(getCalendarDaysInMonth(v));
                }}
                className="h-9 w-full rounded-xl border border-[#dce2ea] bg-white pl-8 pr-2.5 text-[13px] tabular-nums outline-none focus:border-[#0b57d0] disabled:bg-[#eef1f5]"
              />
            </div>
          </div>

          <div>
            <label className="block text-[12px] font-medium text-[#5f6368]">Payment Date</label>
            <input
              type="date"
              value={payDate}
              disabled={Boolean(selectedRun)}
              onChange={(e) => setPayDate(e.target.value)}
              className="mt-1 h-9 w-full rounded-xl border border-[#dce2ea] bg-white px-2.5 text-[13px] tabular-nums outline-none focus:border-[#0b57d0] disabled:bg-[#eef1f5]"
            />
          </div>

          <div>
            <label className="block text-[12px] font-medium text-[#5f6368]">Approval Status</label>
            <select
              value={approvalStatus}
              onChange={(e) => setApprovalStatus(e.target.value as ApprovalStatus)}
              className="mt-1 h-9 w-full rounded-xl border border-[#dce2ea] bg-white px-3 text-[13px] outline-none focus:border-[#0b57d0]"
            >
              <option value="Draft">Draft</option>
              <option value="Pending Management Approval">Pending Management Approval</option>
              <option value="Approved">Approved</option>
            </select>
          </div>
        </div>

        <div className="space-y-3 border-t border-[#e5e8ec] pt-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setFieldsPanelOpen((p) => !p)}
                className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[12.5px] font-medium transition-colors whitespace-nowrap ${
                  fieldsPanelOpen
                    ? 'border-[#0b57d0] bg-[#e8f0fe] text-[#0b57d0]'
                    : 'border-[#d6dce4] bg-white text-[#1f1f1f] hover:bg-[#f0f4f9]'
                }`}
              >
                <Columns3 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  Fields to Show ({Object.values(visibleFields).filter(Boolean).length}/{FIELD_LABELS.length})
                </span>
              </button>

              <div className="inline-flex items-center gap-1.5 rounded-full border border-[#d6dce4] bg-white px-2.5 py-1 text-[12px]">
                <span className="font-semibold text-[#1f1f1f] tabular-nums">
                  {activeSheetRows.length}/{sheetRows.length} selected
                </span>
                <span className="text-[#cbd5e1]">|</span>
                <button
                  type="button"
                  onClick={selectAllEmployees}
                  className="font-medium text-[#0b57d0] hover:underline"
                >
                  All
                </button>
                <button
                  type="button"
                  onClick={selectActiveOnly}
                  className="font-medium text-[#444746] hover:text-[#1f1f1f] hover:underline"
                >
                  Active Only
                </button>
                <button
                  type="button"
                  onClick={deselectAllEmployees}
                  className="font-medium text-[#b3261e] hover:underline"
                >
                  None
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={preparedBy}
                onChange={(e) => setPreparedBy(e.target.value)}
                placeholder="Prepared by..."
                aria-label="Prepared by"
                className="h-8 w-40 rounded-lg border border-[#dce2ea] bg-white px-2.5 text-[12.5px] outline-none focus:border-[#0b57d0]"
              />
              <input
                type="text"
                value={sheetNote}
                onChange={(e) => setSheetNote(e.target.value)}
                placeholder="Approval note..."
                aria-label="Approval note"
                className="h-8 w-64 rounded-lg border border-[#dce2ea] bg-white px-2.5 text-[12.5px] outline-none focus:border-[#0b57d0]"
              />
            </div>
          </div>

          {fieldsPanelOpen && (
            <div className="rounded-2xl border border-[#dce2ea] bg-white p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[12.5px] font-semibold text-[#1f1f1f]">
                  Choose which fields appear in the Salary Sheet, Export CSV, and Printout:
                </p>
                <div className="flex items-center gap-2 text-[12px]">
                  <button
                    type="button"
                    onClick={() => setVisibleFields({ ...DEFAULT_VISIBLE_FIELDS, employerPf: true })}
                    className="font-medium text-[#0b57d0] hover:underline"
                  >
                    Select All
                  </button>
                  <button
                    type="button"
                    onClick={() => setVisibleFields(COMPACT_VISIBLE_FIELDS)}
                    className="font-medium text-[#444746] hover:underline"
                  >
                    Compact Summary
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-3 lg:grid-cols-6 text-[12.5px] text-[#334155]">
                {FIELD_LABELS.map((f) => (
                  <label key={f.key} className="inline-flex cursor-pointer items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={visibleFields[f.key]}
                      onChange={() => toggleField(f.key)}
                      className="h-3.5 w-3.5 accent-[#0b57d0]"
                    />
                    <span className="truncate">{f.label}</span>
                  </label>
                ))}
              </div>
            </div>
          )}

          {/* Quick Employee Selector Strip */}
          {sheetRows.length > 0 && (
            <details className="rounded-2xl border border-[#e5e8ec] bg-white px-4 py-2.5">
              <summary className="cursor-pointer select-none text-[12.5px] font-semibold text-[#1f1f1f]">
                Select Employees to Include ({activeSheetRows.length} of {sheetRows.length})
              </summary>
              <div className="mt-3 grid max-h-52 grid-cols-1 gap-1.5 overflow-y-auto sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 text-[12.5px]">
                {sheetRows.map((r) => {
                  const checked = !deselectedIds.has(r.employeeId);
                  return (
                    <label
                      key={`pick-${r.employeeId}`}
                      className={`flex cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-1.5 transition-colors ${
                        checked
                          ? r.isExited
                            ? 'border-[#f5c2c0] bg-[#fce8e6]/60'
                            : 'border-[#c2d7fa] bg-[#f4f8ff]'
                          : 'border-[#e5e8ec] bg-[#fafbfd] text-[#5f6368]'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleEmployeeSelected(r.employeeId)}
                        className="h-3.5 w-3.5 shrink-0 accent-[#0b57d0]"
                      />
                      <span className="truncate font-medium">{r.name}</span>
                      <span className="ml-auto shrink-0 font-mono text-[10.5px] text-[#5f6368]">
                        {r.squadId}
                      </span>
                    </label>
                  );
                })}
              </div>
            </details>
          )}
        </div>
      </section>

      {/* PRINT-READY MANAGEMENT APPROVAL SHEET */}
      <motion.article
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className="rounded-[20px] border border-[#dce2ea] bg-white p-6 text-[#1f1f1f] shadow-[0_2px_12px_rgba(31,31,31,0.04)] print:rounded-none print:border-0 print:p-0 print:shadow-none"
      >
        {/* Sheet Header */}
        <header className="flex flex-col justify-between gap-4 border-b-2 border-[#1f1f1f] pb-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3.5">
            {isSafeImageOrDocUrl(activeEntityRecord?.logoDataUrl) ? (
              <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[#e5e8ec] p-1">
                <img
                  src={activeEntityRecord?.logoDataUrl}
                  alt={displayEntityName}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-contain"
                />
              </div>
            ) : (
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-[#0f172a] text-white">
                <Building2 className="h-5 w-5" aria-hidden="true" />
              </div>
            )}
            <div>
              <h2 className="font-display text-[20px] font-bold tracking-[-0.015em] text-[#111827] print:text-[17px]">
                {displayEntityName}
              </h2>
              <p className="text-[12px] text-[#4b5563]">{displayEntityAddress}</p>
            </div>
          </div>

          <div className="sm:text-right">
            <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#0b57d0]">
              Monthly Salary Approval Sheet
            </p>
            <p className="mt-0.5 font-display text-[17px] font-bold text-[#111827]">
              {monthLabel}
            </p>
            <p className="text-[11.5px] text-[#4b5563] tabular-nums">
              Pay Date: {formatDisplayPayDate(displayPayDate)} · Status:{' '}
              <span className="font-semibold text-[#111827]">{approvalStatus}</span>
            </p>
          </div>
        </header>

        {/* Executive Summary Strip */}
        <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl border border-[#e5e8ec] bg-[#f8fafd] p-4 sm:grid-cols-5 print:bg-[#f8fafd] print:p-2.5">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.04em] text-[#5f6368]">
              Headcount
            </p>
            <p className="mt-0.5 font-display text-[20px] font-bold text-[#111827] tabular-nums print:text-[15px]">
              {activeSheetRows.length}
            </p>
            <p className="text-[10.5px] text-[#5f6368] tabular-nums print:text-[8.5px]">
              {existingSheetRows.length} existing · {newAdditionSheetRows.length} new ·{' '}
              <span className={exitedSheetRows.length > 0 ? 'font-semibold text-[#b3261e]' : ''}>
                {exitedSheetRows.length} exited
              </span>
              {hikeExpectationRows.length > 0 && (
                <span className="font-semibold text-[#c25900]">
                  {' '}· {hikeExpectationRows.length} hike
                </span>
              )}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.04em] text-[#5f6368]">
              Gross Earnings
            </p>
            <p className="mt-0.5 font-display text-[20px] font-bold text-[#111827] tabular-nums print:text-[15px]">
              ₹{fmt(totals.gross)}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.04em] text-[#5f6368]">
              Total Deductions
            </p>
            <p className="mt-0.5 font-display text-[20px] font-bold text-[#b3261e] tabular-nums print:text-[15px]">
              ₹{fmt(totals.totalDed)}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.04em] text-[#5f6368]">
              Employer PF
            </p>
            <p className="mt-0.5 font-display text-[20px] font-bold text-[#444746] tabular-nums print:text-[15px]">
              ₹{fmt(totals.emprPf)}
            </p>
          </div>
          <div className="col-span-2 sm:col-span-1">
            <p className="text-[11px] font-medium uppercase tracking-[0.04em] text-[#0c6b3a]">
              Net Payable
            </p>
            <p className="mt-0.5 font-display text-[20px] font-bold text-[#0c6b3a] tabular-nums print:text-[15px]">
              ₹{fmt(totals.net)}
            </p>
          </div>
        </div>

        {sheetNote && (
          <p className="mt-2.5 text-[12px] text-[#4b5563]">
            <span className="font-semibold text-[#111827]">Note:</span> {sheetNote}
          </p>
        )}

        {/* Color Legend */}
        <div className="mt-3 flex flex-wrap items-center gap-4 text-[11.5px] text-[#4b5563]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded border border-[#f5c2c0] bg-[#fce8e6]" />
            <span>Exited / Resigned / Terminated (Bottom)</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded border border-[#f7b97c] bg-[#fff4e5]" />
            <span>Hike Expectation Flagged</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded border border-[#c2d7fa] bg-[#e8f0fe]" />
            <span>New Addition</span>
          </span>
        </div>

        {/* Approval Table */}
        <div className="mt-4 overflow-x-auto print:overflow-visible">
          {activeSheetRows.length === 0 ? (
            <p className="py-12 text-center text-[14px] text-[#5f6368]">
              {sheetRows.length === 0
                ? 'No active employees found for this entity selection.'
                : 'No employees are currently selected. Use the selector above to include employees.'}
            </p>
          ) : (
            <table className="w-full border-collapse border border-[#cbd5e1] text-left text-[11.5px] print:text-[9px]">
              <thead>
                <tr className="bg-[#f1f5f9] text-[#0f172a] font-semibold">
                  <th className="border border-[#cbd5e1] px-2 py-2 text-center w-8">#</th>
                  {visibleFields.id && (
                    <th className="border border-[#cbd5e1] px-2 py-2 whitespace-nowrap">ID</th>
                  )}
                  <th className="border border-[#cbd5e1] px-2 py-2 min-w-[145px]">Employee Name</th>
                  {visibleFields.bankDetails && (
                    <th className="border border-[#cbd5e1] px-2 py-2 whitespace-nowrap">
                      Bank A/C · IFSC
                    </th>
                  )}
                  {visibleFields.paidLop && (
                    <th className="border border-[#cbd5e1] px-2 py-2 text-center whitespace-nowrap">
                      Paid / LOP
                    </th>
                  )}
                  {visibleFields.earningsSplit && (
                    <>
                      <th className="border border-[#cbd5e1] px-2 py-2 text-right">Basic</th>
                      <th className="border border-[#cbd5e1] px-2 py-2 text-right">HRA</th>
                      <th className="border border-[#cbd5e1] px-2 py-2 text-right">Special</th>
                    </>
                  )}
                  {visibleFields.additions && (
                    <th className="border border-[#cbd5e1] px-2 py-2 text-right">Add.</th>
                  )}
                  {visibleFields.gross && (
                    <th className="border border-[#cbd5e1] px-2 py-2 text-right bg-[#eef2ff]">Gross</th>
                  )}
                  {visibleFields.empPf && (
                    <th className="border border-[#cbd5e1] px-2 py-2 text-right">PF</th>
                  )}
                  {visibleFields.employerPf && (
                    <th className="border border-[#cbd5e1] px-2 py-2 text-right">Empr PF</th>
                  )}
                  {showTds && (
                    <th className="border border-[#cbd5e1] px-2 py-2 text-right">TDS</th>
                  )}
                  {visibleFields.pt && (
                    <th className="border border-[#cbd5e1] px-2 py-2 text-right">PT</th>
                  )}
                  {visibleFields.lopDed && (
                    <th className="border border-[#cbd5e1] px-2 py-2 text-right">LOP</th>
                  )}
                  {visibleFields.advance && (
                    <th className="border border-[#cbd5e1] px-2 py-2 text-right">Adv.</th>
                  )}
                  {visibleFields.totalDed && (
                    <th className="border border-[#cbd5e1] px-2 py-2 text-right bg-[#fef2f2]">
                      Total Ded.
                    </th>
                  )}
                  {visibleFields.net && (
                    <th className="border border-[#cbd5e1] px-2 py-2 text-right bg-[#ecfdf5] text-[#065f46]">
                      Net Payable
                    </th>
                  )}
                  {visibleFields.remarks && (
                    <th className="border border-[#cbd5e1] px-2 py-2 min-w-[100px]">
                      Remarks / UTR
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                {[
                  {
                    key: 'existing',
                    label: partitionedDraft.priorRun && !selectedRun
                      ? `Existing Employees — Same order as ${partitionedDraft.priorRun.month}`
                      : 'Existing Employees',
                    rows: existingSheetRows,
                    style: 'bg-[#f8fafc] text-[#334155] font-bold',
                  },
                  {
                    key: 'new',
                    label: 'New Additions',
                    rows: newAdditionSheetRows,
                    style: 'bg-[#e8f0fe] text-[#0b57d0] font-bold',
                  },
                  {
                    key: 'exited',
                    label: 'Exited / Resigned / Terminated / Exit In Progress',
                    rows: exitedSheetRows,
                    style: 'bg-[#f8d7da] text-[#8c1d18] font-bold',
                  },
                ]
                  .filter((group) => group.rows.length > 0)
                  .flatMap((group) => [
                    <tr
                      key={`grp-${group.key}`}
                      className={group.style}
                    >
                      <td
                        colSpan={visibleColCount}
                        className="border border-[#cbd5e1] px-2.5 py-1.5 text-[10.5px] uppercase tracking-[0.05em] print:text-[8.5px]"
                      >
                        {group.label} ({group.rows.length})
                      </td>
                    </tr>,
                    ...group.rows.map((r) => {
                      const rowBg = r.isExited
                        ? 'bg-[#fce8e6] text-[#5f1f1c]'
                        : r.hasHikeExpectation
                        ? 'bg-[#fff4e5]'
                        : r.isNewAddition
                        ? 'bg-[#fcfdff]'
                        : 'even:bg-[#fafbfd]';
                      return (
                        <tr
                          key={`${r.squadId}-${r.sNo}`}
                          className={`${rowBg} break-inside-avoid`}
                        >
                          <td
                            className={`border border-[#cbd5e1] px-2 py-1.5 text-center tabular-nums text-[#64748b] ${
                              r.isExited
                                ? 'border-l-4 border-l-[#b3261e]'
                                : r.hasHikeExpectation
                                ? 'border-l-4 border-l-[#f57c00]'
                                : ''
                            }`}
                          >
                            {r.sNo}
                          </td>
                          {visibleFields.id && (
                            <td className="border border-[#cbd5e1] px-2 py-1.5 font-mono whitespace-nowrap tabular-nums">
                              {r.squadId}
                            </td>
                          )}
                          <td className="border border-[#cbd5e1] px-2 py-1.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-semibold text-[#111827] leading-tight">
                                {r.name}
                              </span>
                              {r.isNewAddition && (
                                <span className="rounded bg-[#e8f0fe] px-1 py-0.5 text-[9px] font-bold uppercase text-[#0b57d0]">
                                  New
                                </span>
                              )}
                              {r.isExited && (
                                <span className="rounded bg-[#f5c2c0] px-1 py-0.5 text-[9px] font-bold uppercase text-[#8c1d18]">
                                  {r.exitLabel}
                                  {r.exitDate ? ` · ${formatDisplayPayDate(r.exitDate)}` : ''}
                                </span>
                              )}
                              {visibleFields.hikeInfo && r.hasHikeExpectation && (
                                <span className="rounded bg-[#ffe0b2] px-1 py-0.5 text-[9px] font-bold uppercase text-[#b45309]">
                                  Hike Expected
                                </span>
                              )}
                            </div>
                            {visibleFields.designation && (
                              <p className="text-[10.5px] text-[#64748b] leading-tight print:text-[8px]">
                                {r.designation}
                                {entityScope === 'ALL' ? ` · ${r.entity}` : ''}
                              </p>
                            )}
                            {visibleFields.hikeInfo && r.hasHikeExpectation && (
                              <p className="mt-0.5 text-[10px] font-medium text-[#b45309] tabular-nums">
                                Current: ₹{fmt(r.existingSalary)} → Expected: ₹
                                {fmt(r.hikeExpectedSalary)}
                                {r.hikeManagementRemarks ? ` · ${r.hikeManagementRemarks}` : ''}
                              </p>
                            )}
                          </td>
                          {visibleFields.bankDetails && (
                            <td className="border border-[#cbd5e1] px-2 py-1.5 font-mono text-[10.5px] leading-tight tabular-nums print:text-[8px]">
                              <p>{r.bankAccount || '—'}</p>
                              <p className="text-[#64748b]">{r.ifsc || ''}</p>
                            </td>
                          )}
                          {visibleFields.paidLop && (
                            <td className="border border-[#cbd5e1] px-2 py-1.5 text-center whitespace-nowrap tabular-nums">
                              <span className="font-medium text-[#0c6b3a]">{r.paidDays}</span>
                              <span className="text-[#94a3b8]"> / </span>
                              <span className={r.lopDays > 0 ? 'font-medium text-[#b3261e]' : 'text-[#64748b]'}>
                                {r.lopDays}
                              </span>
                            </td>
                          )}
                          {visibleFields.earningsSplit && (
                            <>
                              <td className="border border-[#cbd5e1] px-2 py-1.5 text-right tabular-nums">
                                {r.basic !== 0 ? fmt(r.basic) : ''}
                              </td>
                              <td className="border border-[#cbd5e1] px-2 py-1.5 text-right tabular-nums">
                                {r.hra !== 0 ? fmt(r.hra) : ''}
                              </td>
                              <td className="border border-[#cbd5e1] px-2 py-1.5 text-right tabular-nums">
                                {r.special !== 0 ? fmt(r.special) : ''}
                              </td>
                            </>
                          )}
                          {visibleFields.additions && (
                            <td className="border border-[#cbd5e1] px-2 py-1.5 text-right tabular-nums">
                              {r.additions > 0 ? fmt(r.additions) : '—'}
                            </td>
                          )}
                          {visibleFields.gross && (
                            <td className="border border-[#cbd5e1] px-2 py-1.5 text-right font-semibold tabular-nums">
                              {fmt(r.gross)}
                            </td>
                          )}
                          {visibleFields.empPf && (
                            <td className="border border-[#cbd5e1] px-2 py-1.5 text-right tabular-nums">
                              {r.empPf !== 0 ? fmt(r.empPf) : ''}
                            </td>
                          )}
                          {visibleFields.employerPf && (
                            <td className="border border-[#cbd5e1] px-2 py-1.5 text-right tabular-nums text-[#64748b]">
                              {r.emprPf !== 0 ? fmt(r.emprPf) : ''}
                            </td>
                          )}
                          {showTds && (
                            <td className="border border-[#cbd5e1] px-2 py-1.5 text-right tabular-nums">
                              {r.tds > 0 ? fmt(r.tds) : ''}
                            </td>
                          )}
                          {visibleFields.pt && (
                            <td className="border border-[#cbd5e1] px-2 py-1.5 text-right tabular-nums">
                              {r.pt !== 0 ? fmt(r.pt) : ''}
                            </td>
                          )}
                          {visibleFields.lopDed && (
                            <td className="border border-[#cbd5e1] px-2 py-1.5 text-right tabular-nums">
                              {r.lopDed > 0 ? fmt(r.lopDed) : '—'}
                            </td>
                          )}
                          {visibleFields.advance && (
                            <td className="border border-[#cbd5e1] px-2 py-1.5 text-right tabular-nums">
                              {r.advanceHeld ? (
                                <span className="text-[10px] font-medium text-[#9a6700]">Held</span>
                              ) : r.advance > 0 ? (
                                fmt(r.advance)
                              ) : (
                                '—'
                              )}
                            </td>
                          )}
                          {visibleFields.totalDed && (
                            <td className="border border-[#cbd5e1] px-2 py-1.5 text-right font-semibold text-[#b3261e] tabular-nums">
                              {fmt(r.totalDed)}
                            </td>
                          )}
                          {visibleFields.net && (
                            <td className="border border-[#cbd5e1] px-2 py-1.5 text-right font-bold text-[#065f46] tabular-nums">
                              {fmt(r.net)}
                            </td>
                          )}
                          {visibleFields.remarks && (
                            <td className="border border-[#cbd5e1] px-2 py-1.5 text-[10.5px] text-[#475569] print:text-[8px]">
                              <div className="space-y-1.5 print:hidden">
                                <div className="flex items-start justify-between gap-1.5">
                                  <span className="whitespace-pre-wrap break-words">{r.remarks}</span>
                                  <button
                                    type="button"
                                    onClick={() => openHikeModal(r.employeeId)}
                                    title="Configure hike expectation & remarks"
                                    className="shrink-0 inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[10px] font-semibold text-[#b45309] bg-[#fff4e5] border border-[#f7b97c] hover:bg-[#ffe0b2]"
                                  >
                                    <TrendingUp className="h-2.5 w-2.5" aria-hidden="true" />
                                    <span>Hike</span>
                                  </button>
                                </div>
                                <textarea
                                  aria-label={`Remarks for ${r.name}`}
                                  placeholder="Add remarks"
                                  rows={2}
                                  value={getEmployeeSheetRemark(employeeRemarks, r.employeeId)}
                                  onChange={(e) => updateEmployeeRemark(r.employeeId, e.target.value)}
                                  className="block w-full min-w-[150px] resize-y rounded-md border border-[#dce2ea] bg-white px-2 py-1.5 text-[12px] text-[#334155] outline-none focus:border-[#0b57d0]"
                                />
                              </div>
                              <div className="hidden whitespace-pre-wrap break-words print:block">
                                {formatSalarySheetRemarks(r.remarks, getEmployeeSheetRemark(employeeRemarks, r.employeeId))}
                              </div>
                            </td>
                          )}
                        </tr>
                      );
                    }),
                  ])}
              </tbody>
              <tfoot>
                <tr className="bg-[#f1f5f9] font-bold text-[#0f172a]">
                  <td
                    colSpan={leadingColCountForTotal}
                    className="border border-[#cbd5e1] px-2 py-2.5 text-right uppercase tracking-[0.03em]"
                  >
                    Grand Total ({activeSheetRows.length} Employees)
                  </td>
                  {visibleFields.earningsSplit && (
                    <>
                      <td className="border border-[#cbd5e1] px-2 py-2.5 text-right tabular-nums">
                        {fmt(totals.basic)}
                      </td>
                      <td className="border border-[#cbd5e1] px-2 py-2.5 text-right tabular-nums">
                        {fmt(totals.hra)}
                      </td>
                      <td className="border border-[#cbd5e1] px-2 py-2.5 text-right tabular-nums">
                        {fmt(totals.special)}
                      </td>
                    </>
                  )}
                  {visibleFields.additions && (
                    <td className="border border-[#cbd5e1] px-2 py-2.5 text-right tabular-nums">
                      {fmt(totals.additions)}
                    </td>
                  )}
                  {visibleFields.gross && (
                    <td className="border border-[#cbd5e1] px-2 py-2.5 text-right tabular-nums bg-[#e0e7ff]">
                      ₹{fmt(totals.gross)}
                    </td>
                  )}
                  {visibleFields.empPf && (
                    <td className="border border-[#cbd5e1] px-2 py-2.5 text-right tabular-nums">
                      {fmt(totals.empPf)}
                    </td>
                  )}
                  {visibleFields.employerPf && (
                    <td className="border border-[#cbd5e1] px-2 py-2.5 text-right tabular-nums">
                      {fmt(totals.emprPf)}
                    </td>
                  )}
                  {showTds && (
                    <td className="border border-[#cbd5e1] px-2 py-2.5 text-right tabular-nums">
                      {fmt(totals.tds)}
                    </td>
                  )}
                  {visibleFields.pt && (
                    <td className="border border-[#cbd5e1] px-2 py-2.5 text-right tabular-nums">
                      {fmt(totals.pt)}
                    </td>
                  )}
                  {visibleFields.lopDed && (
                    <td className="border border-[#cbd5e1] px-2 py-2.5 text-right tabular-nums">
                      {fmt(totals.lopDed)}
                    </td>
                  )}
                  {visibleFields.advance && (
                    <td className="border border-[#cbd5e1] px-2 py-2.5 text-right tabular-nums">
                      {fmt(totals.advance)}
                    </td>
                  )}
                  {visibleFields.totalDed && (
                    <td className="border border-[#cbd5e1] px-2 py-2.5 text-right tabular-nums text-[#b3261e] bg-[#fee2e2]">
                      ₹{fmt(totals.totalDed)}
                    </td>
                  )}
                  {visibleFields.net && (
                    <td className="border border-[#cbd5e1] px-2 py-2.5 text-right tabular-nums text-[#065f46] bg-[#dcfce7]">
                      ₹{fmt(totals.net)}
                    </td>
                  )}
                  {visibleFields.remarks && <td className="border border-[#cbd5e1] px-2 py-2.5" />}
                </tr>
              </tfoot>
            </table>
          )}
        </div>

        {/* Amount in Words */}
        <p className="mt-3 text-right text-[12px] text-[#374151]">
          Total Net Payable In Words:{' '}
          <span className="font-semibold text-[#111827]">
            {numberToIndianWords(totals.net)} ({formatINRWithPaise(totals.net)})
          </span>
        </p>

        {/* Hike Expectation Review Panel (shown whenever any row is flagged) */}
        {hikeExpectationRows.length > 0 && (
          <section className="mt-6 rounded-xl border border-[#f7b97c] bg-[#fff8ef] p-4 break-inside-avoid">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-[#c25900]" aria-hidden="true" />
                <h3 className="font-display text-[14px] font-bold text-[#9a3412]">
                  Hike Expectations &amp; Management Remarks ({hikeExpectationRows.length})
                </h3>
              </div>
              <p className="text-[11.5px] font-medium text-[#b45309] tabular-nums">
                Total Incremental Ask: ₹
                {fmt(
                  hikeExpectationRows.reduce(
                    (sum, r) => sum + Math.max(0, r.hikeExpectedSalary - r.existingSalary),
                    0
                  )
                )}
                /mo
              </p>
            </div>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full border-collapse border border-[#f7b97c] text-left text-[11.5px] bg-white">
                <thead>
                  <tr className="bg-[#ffe8cc] text-[#9a3412]">
                    <th className="border border-[#f7b97c] px-2.5 py-1.5">Employee</th>
                    <th className="border border-[#f7b97c] px-2.5 py-1.5 text-right">Existing Salary</th>
                    <th className="border border-[#f7b97c] px-2.5 py-1.5 text-right">Expected Salary</th>
                    <th className="border border-[#f7b97c] px-2.5 py-1.5 text-right">Difference</th>
                    <th className="border border-[#f7b97c] px-2.5 py-1.5">Management Remarks</th>
                    <th className="border border-[#f7b97c] px-2 py-1.5 print:hidden text-center">Edit</th>
                  </tr>
                </thead>
                <tbody>
                  {hikeExpectationRows.map((r) => {
                    const diff = r.hikeExpectedSalary - r.existingSalary;
                    const pct =
                      r.existingSalary > 0 ? Math.round((diff / r.existingSalary) * 100) : 0;
                    return (
                      <tr key={`hike-${r.employeeId}`} className="bg-[#fff4e5]/60">
                        <td className="border border-[#f7b97c] px-2.5 py-1.5">
                          <span className="font-semibold text-[#111827]">{r.name}</span>
                          <span className="ml-1.5 font-mono text-[10.5px] text-[#6b7280]">
                            ({r.squadId})
                          </span>
                        </td>
                        <td className="border border-[#f7b97c] px-2.5 py-1.5 text-right tabular-nums">
                          ₹{fmt(r.existingSalary)}
                        </td>
                        <td className="border border-[#f7b97c] px-2.5 py-1.5 text-right font-bold text-[#9a3412] tabular-nums">
                          ₹{fmt(r.hikeExpectedSalary)}
                        </td>
                        <td className="border border-[#f7b97c] px-2.5 py-1.5 text-right font-semibold text-[#b45309] tabular-nums">
                          {diff >= 0 ? '+' : ''}₹{fmt(diff)} ({pct >= 0 ? '+' : ''}
                          {pct}%)
                        </td>
                        <td className="border border-[#f7b97c] px-2.5 py-1.5 text-[#374151]">
                          {r.hikeManagementRemarks || '—'}
                        </td>
                        <td className="border border-[#f7b97c] px-2 py-1.5 print:hidden text-center">
                          <button
                            type="button"
                            onClick={() => openHikeModal(r.employeeId)}
                            className="text-[11px] font-semibold text-[#0b57d0] hover:underline"
                          >
                            Edit
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* Signature & Approval Block */}
        <div className="mt-10 grid grid-cols-1 gap-8 border-t border-[#cbd5e1] pt-6 sm:grid-cols-3 break-inside-avoid">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.05em] text-[#64748b]">
              Prepared By
            </p>
            <div className="mt-14 border-t border-dashed border-[#64748b] pt-1.5">
              <p className="text-[12.5px] font-semibold text-[#111827]">{preparedBy || 'HR & Payroll'}</p>
              <p className="text-[11px] text-[#64748b]">Signature &amp; Date: ______________</p>
            </div>
          </div>

          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.05em] text-[#64748b]">
              Verified By
            </p>
            <div className="mt-14 border-t border-dashed border-[#64748b] pt-1.5">
              <p className="text-[12.5px] font-semibold text-[#111827]">Finance &amp; Accounts</p>
              <p className="text-[11px] text-[#64748b]">Signature &amp; Date: ______________</p>
            </div>
          </div>

          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.05em] text-[#0b57d0]">
              Approved By
            </p>
            {(isSafeImageOrDocUrl(activeEntityRecord?.stampDataUrl) ||
              isSafeImageOrDocUrl(activeEntityRecord?.signatureDataUrl)) && (
              <div className="mt-2 flex items-end gap-3">
                {isSafeImageOrDocUrl(activeEntityRecord?.stampDataUrl) && (
                  <img
                    src={activeEntityRecord?.stampDataUrl}
                    alt="Company stamp"
                    referrerPolicy="no-referrer"
                    className="h-14 w-14 object-contain opacity-95"
                  />
                )}
                {isSafeImageOrDocUrl(activeEntityRecord?.signatureDataUrl) && (
                  <img
                    src={activeEntityRecord?.signatureDataUrl}
                    alt="Authorized signature"
                    referrerPolicy="no-referrer"
                    className="h-11 max-w-[130px] object-contain"
                  />
                )}
              </div>
            )}
            <div
              className={`${
                isSafeImageOrDocUrl(activeEntityRecord?.stampDataUrl) ||
                isSafeImageOrDocUrl(activeEntityRecord?.signatureDataUrl)
                  ? 'mt-1.5'
                  : 'mt-14'
              } border-t border-dashed border-[#0b57d0] pt-1.5`}
            >
              <p className="text-[12.5px] font-semibold text-[#111827]">
                {activeEntityRecord?.signatoryName || 'Management / Director'}
              </p>
              {activeEntityRecord?.signatoryDesignation && (
                <p className="text-[11px] text-[#4b5563]">
                  {activeEntityRecord.signatoryDesignation}
                </p>
              )}
              {activeEntityRecord?.signatoryEmail && (
                <p className="text-[10.5px] text-[#64748b]">{activeEntityRecord.signatoryEmail}</p>
              )}
              {!activeEntityRecord?.signatoryName && (
                <p className="text-[11px] text-[#64748b]">Signature &amp; Date: ______________</p>
              )}
            </div>
          </div>
        </div>

        <footer className="mt-6 border-t border-[#e5e7eb] pt-3 text-center text-[11px] text-[#6b7280]">
          -- Confidential · Generated for internal management approval · {displayEntityName} --
        </footer>
      </motion.article>

      {/* Hike Expectation Editor Modal */}
      <AnimatePresence>
        {hikeEditEmpId && (() => {
          const targetEmp = employees.find((e) => e.id === hikeEditEmpId);
          if (!targetEmp) return null;
          const currentGross = targetEmp.salaryConfig?.grossSalary || 0;
          const parsedExp = Math.max(0, Math.round(Number(hikeExpectedInput) || 0));
          const diff = parsedExp - currentGross;
          const pct = currentGross > 0 ? Math.round((diff / currentGross) * 100) : 0;
          return (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center p-4 print:hidden"
              role="dialog"
              aria-modal="true"
            >
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setHikeEditEmpId(null)}
                className="fixed inset-0 bg-[#1f1f1f]/35 backdrop-blur-[1px]"
              />
              <motion.div
                initial={{ opacity: 0, scale: 0.96, y: 10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96, y: 6 }}
                className="relative z-10 w-full max-w-md rounded-[24px] border border-[#e5e8ec] bg-white p-6 shadow-[0_16px_48px_rgba(31,31,31,0.18)]"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="font-display text-[19px] font-medium text-[#1f1f1f]">
                      Hike Expectation
                    </h2>
                    <p className="mt-0.5 text-[13px] text-[#5f6368]">
                      {getFullName(targetEmp)} · {targetEmp.squadId}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setHikeEditEmpId(null)}
                    aria-label="Close modal"
                    className="flex h-8 w-8 items-center justify-center rounded-full text-[#444746] hover:bg-[#f0f4f9]"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>

                <div className="mt-4 space-y-4">
                  <label className="flex cursor-pointer items-center justify-between rounded-2xl border border-[#f7b97c] bg-[#fff4e5] px-4 py-3">
                    <div>
                      <p className="text-[13.5px] font-semibold text-[#9a3412]">
                        Highlight Hike Expectation
                      </p>
                      <p className="text-[12px] text-[#b45309]">
                        Highlights this row in orange on the salary sheet.
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={hikeToggle}
                      onChange={(e) => setHikeToggle(e.target.checked)}
                      className="h-4 w-4 accent-[#f57c00]"
                    />
                  </label>

                  <div className="grid grid-cols-2 gap-3 rounded-xl border border-[#e5e8ec] bg-[#f8fafd] p-3">
                    <div>
                      <p className="text-[11px] font-medium uppercase tracking-[0.04em] text-[#5f6368]">
                        Existing Gross
                      </p>
                      <p className="mt-0.5 font-display text-[18px] font-bold text-[#1f1f1f] tabular-nums">
                        ₹{fmt(currentGross)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] font-medium uppercase tracking-[0.04em] text-[#b45309]">
                        Proposed Delta
                      </p>
                      <p className="mt-0.5 font-display text-[18px] font-bold text-[#c25900] tabular-nums">
                        {hikeToggle ? `${diff >= 0 ? '+' : ''}₹${fmt(diff)} (${pct >= 0 ? '+' : ''}${pct}%)` : '—'}
                      </p>
                    </div>
                  </div>

                  {hikeToggle && (
                    <>
                      <div>
                        <label className="block text-[13px] font-medium text-[#444746]">
                          Expected Monthly Salary (₹)
                        </label>
                        <NumberInput
                          min={0}
                          value={hikeExpectedInput}
                          onChange={(e) => setHikeExpectedInput(e.target.value)}
                          className="mt-1.5 h-10 w-full rounded-xl border border-[#dce2ea] px-3.5 text-[14px] tabular-nums outline-none focus:border-[#f57c00]"
                        />
                      </div>
                      <div>
                        <label className="block text-[13px] font-medium text-[#444746]">
                          Management Remarks
                        </label>
                        <textarea
                          rows={3}
                          value={hikeRemarksInput}
                          onChange={(e) => setHikeRemarksInput(e.target.value)}
                          placeholder="e.g., Strong event execution Q4; review after March closing..."
                          className="mt-1.5 w-full rounded-xl border border-[#dce2ea] px-3.5 py-2.5 text-[13.5px] outline-none focus:border-[#f57c00]"
                        />
                      </div>
                    </>
                  )}
                </div>

                <div className="mt-6 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setHikeEditEmpId(null)}
                    className="h-9 rounded-full px-4 text-[13.5px] font-medium text-[#444746] hover:bg-[#f0f4f9]"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={saveHikeExpectation}
                    className="h-9 rounded-full bg-[#e65100] px-5 text-[13.5px] font-medium text-white hover:bg-[#bf360c]"
                  >
                    Save Hike Note
                  </button>
                </div>
              </motion.div>
            </div>
          );
        })()}
      </AnimatePresence>
    </div>
  );
}

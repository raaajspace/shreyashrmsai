import {useDepartments} from './DepartmentsContext';
import {departmentFilterNames} from '../utils/departments';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Download,
  Eye,
  FileSpreadsheet,
  Flag,
  Lock,
  Mail,
  MessageCircle,
  PauseCircle,
  Pencil,
  PlayCircle,
  Plus,
  Printer,
  RotateCcw,
  Search,
  Send,
  ShieldCheck,
  Trash2,
  Unlock,
  Upload,
  X,
} from 'lucide-react';
import type {
  Employee,
  EntityRecord,
  ManagedAsset,
  PayrollRunRecord,
  PayslipRecord,
  PayslipTemplateConfig,
} from '../types/employee';
import {
  buildMailtoHref,
  buildWhatsAppHref,
  downloadTextFile,
  escapeCsvCell,
  formatDate,
  formatExcelExactText,
  formatINR,
  getFullName,
} from '../utils/hrms';
import {
  buildPayslipShareMessage,
  formatDisplayPayDate,
  formatINRWithPaise,
  formatMonthInputToLabel,
  getCalendarDaysInMonth,
} from '../utils/payslipUtils';
import {
  buildInitialPayrollRow,
  buildSalarySheetTemplateCsv,
  computePayrollRowTotals,
  findActiveRunForMonth,
  hasActivePayslipForMonth,
  isPayrollMonthLocked,
  parseSalaryFileCsv,
  partitionExistingAndNewPayrollEmployees,
  type ModerationState,
  type ParsedSalaryFileResult,
  type PayrollDraftRow,
} from '../utils/salarySheetUtils';
import { isSafeImageOrDocUrl } from '../utils/settingsDefaults';
import { printSinglePayslip } from '../utils/printPayslip';
import { PayslipDocument } from './PayslipDocument';
import { CustomFieldsSection, CustomizeFieldsButton } from './CustomFieldsSection';
import { buildRecordKey } from '../utils/customFields';
import { FinalSettlementTab } from './FinalSettlementTab';
import {grossOf,withGross,editEarnings,editPf,isPfEnabled,type PayrollPolicy} from '../utils/payrollDivision';
import {PayrollPfControl} from './PayrollPfControl';

interface PayrollGeneratorViewProps {
  employees: Employee[];
  entities: EntityRecord[];
  payslipTemplate: PayslipTemplateConfig;
  payrollRuns: PayrollRunRecord[];
  payrollDefaults:PayrollPolicy;
  managedAssets?: ManagedAsset[];
  canGenerate: boolean;
  canUnlockPayroll?: boolean;
  sharedDraftRows: Record<string, PayrollDraftRow>;
  onUpdateSharedDraftRows: (next: Record<string, PayrollDraftRow>) => void;
  onOpenSalarySheet: (entityName: string, monthValue: string) => void;
  onPushPayrollRun: (payload: {
    entityName: string;
    monthLabel: string;
    monthValue: string;
    payDate: string;
    totalDaysInMonth: number;
    entries: Array<{ employeeId: string; payslip: PayslipRecord }>;
  }) => PayrollRunRecord | null;
  onGenerateSinglePayslip: (employeeId: string, payslip: PayslipRecord) => void;
  onConfirmRunPayment?: (
    runId: string,
    details: { paymentMode: string; paymentBatchRef: string; payDate: string }
  ) => void;
  onUpdateSinglePayslipPayment?: (payload: {
    employeeId: string;
    payslipId: string;
    status: 'Pending' | 'Paid';
    transactionId?: string;
    paymentMode?: string;
    payDate?: string;
  }) => void;
  onReverseRun?: (runId: string, reason: string) => void;
  onToggleLockRun?: (runId: string, locked: boolean) => void;
  onOpenProfile: (employeeId: string) => void;
  onOpenPayslipSettings: () => void;
}

function defaultMonthValue(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

function defaultPayDate(monthValue: string): string {
  const match = monthValue.match(/^(\d{4})-(\d{2})$/);
  if (!match) return new Date().toISOString().slice(0, 10);
  const year = Number(match[1]);
  const monthIdx = Number(match[2]) - 1;
  const maxDay = new Date(year, monthIdx + 1, 0).getDate();
  const day = Math.min(10, maxDay);
  return `${year}-${String(monthIdx + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function PayrollGeneratorView({
  employees,
  entities,
  payslipTemplate,
  payrollRuns,
  payrollDefaults,
  managedAssets = [],
  canGenerate,
  canUnlockPayroll = true,
  sharedDraftRows,
  onUpdateSharedDraftRows,
  onOpenSalarySheet,
  onPushPayrollRun,
  onGenerateSinglePayslip,
  onConfirmRunPayment,
  onUpdateSinglePayslipPayment,
  onReverseRun,
  onToggleLockRun,
  onOpenProfile,
  onOpenPayslipSettings,
}: PayrollGeneratorViewProps) {
  const [subTab, setSubTab] = useState<'run' | 'fnf' | 'history'>('run');
  const [selectedEntityName, setSelectedEntityName] = useState<string>(
    entities[0]?.name || 'Wassap Media'
  );
  const [monthValue, setMonthValue] = useState<string>(() => defaultMonthValue());
  const [payDate, setPayDate] = useState<string>(() => defaultPayDate(defaultMonthValue()));
  const [totalDays, setTotalDays] = useState<number>(() =>
    getCalendarDaysInMonth(defaultMonthValue())
  );
  const [search, setSearch] = useState('');
  const {departments,entities:departmentEntities}=useDepartments();
  const [departmentFilter,setDepartmentFilter]=useState('ALL');
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'Full-Time' | 'Freelance' | 'Intern'>('ALL');
  const [moderationFilter, setModerationFilter] = useState<'ALL' | ModerationState>('ALL');
  const [uploadSummary, setUploadSummary] = useState<ParsedSalaryFileResult | null>(null);
  const uploadInputRef = useRef<HTMLInputElement | null>(null);

  // Payment confirmation modal state
  const [confirmPayRun, setConfirmPayRun] = useState<PayrollRunRecord | null>(null);
  const [confirmPayMode, setConfirmPayMode] = useState('Bank Transfer (NEFT/RTGS)');
  const [singlePayUtr, setSinglePayUtr] = useState('');
  const [singlePayMode, setSinglePayMode] = useState('Bank Transfer (NEFT/RTGS)');
  const [singlePayEditorOpen, setSinglePayEditorOpen] = useState(false);
  const [confirmPayRef, setConfirmPayRef] = useState('');
  const [confirmPayDate, setConfirmPayDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [confirmPayChecked, setConfirmPayChecked] = useState(false);

  // Reversal / controlled correction modal state
  const [reverseRunTarget, setReverseRunTarget] = useState<PayrollRunRecord | null>(null);
  const [reverseReason, setReverseReason] = useState('');

  const rowMap = sharedDraftRows;
  const setRowMap = (
    updater:
      | Record<string, PayrollDraftRow>
      | ((prev: Record<string, PayrollDraftRow>) => Record<string, PayrollDraftRow>)
  ) => {
    const next = typeof updater === 'function' ? updater(sharedDraftRows) : updater;
    onUpdateSharedDraftRows(next);
  };

  const [editingRowId, setEditingRowId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<PayrollDraftRow | null>(null);
  const [newAddLabel, setNewAddLabel] = useState('');
  const [newAddAmount, setNewAddAmount] = useState('');
  const [newDedLabel, setNewDedLabel] = useState('');
  const [newDedAmount, setNewDedAmount] = useState('');

  const [previewState, setPreviewState] = useState<{
    employee: Employee;
    payslip: PayslipRecord;
  } | null>(null);
  const [verifyOpen, setVerifyOpen] = useState(false);
  const [lastCompletedRun, setLastCompletedRun] = useState<{
    run: PayrollRunRecord;
    items: Array<{ employee: Employee; payslip: PayslipRecord }>;
  } | null>(null);
  const [expandedRunId, setExpandedRunId] = useState<string | null>(null);
  const [toast, setToast] = useState('');

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? '' : cur)), 3800);
  };

  const monthLabel = formatMonthInputToLabel(monthValue);
  const activeEntityRecord =
    entities.find((e) => e.name.toLowerCase() === selectedEntityName.toLowerCase()) || null;

  // Duplicate & Lock detection for selected entity + month
  const existingActiveRunForMonth = useMemo(
    () => findActiveRunForMonth(payrollRuns, selectedEntityName, monthLabel),
    [payrollRuns, selectedEntityName, monthLabel]
  );
  const lockedRunForMonth = useMemo(
    () => isPayrollMonthLocked(payrollRuns, selectedEntityName, monthLabel),
    [payrollRuns, selectedEntityName, monthLabel]
  );

  // Include Active and Exit In Progress employees so relieving date pro-rata is handled cleanly
  const eligibleEmployees = useMemo(() => {
    return employees.filter(
      (e) =>
        (e.status === 'Active' || e.status === 'Exit In Progress') &&
        e.entity.toLowerCase() === selectedEntityName.toLowerCase()
    );
  }, [employees, selectedEntityName]);

  const entityCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const emp of employees) {
      if (emp.status !== 'Active' && emp.status !== 'Exit In Progress') continue;
      const key = emp.entity.toLowerCase();
      map[key] = (map[key] || 0) + 1;
    }
    return map;
  }, [employees]);

  const exitingCountForEntity = useMemo(
    () =>
      employees.filter(
        (e) =>
          e.entity.toLowerCase() === selectedEntityName.toLowerCase() &&
          (e.status === 'Exit In Progress' || e.status === 'Resigned' || e.status === 'Terminated')
      ).length,
    [employees, selectedEntityName]
  );

  const getRow = (emp: Employee): PayrollDraftRow => {
    const fresh = buildInitialPayrollRow(emp, monthValue, totalDays);
    const existing = rowMap[emp.id];
    if (!existing) return fresh;
    // Always enforce joining/relieving eligibility for the active month
    if (fresh.ineligible) {
      return {
        ...existing,
        selected: false,
        ineligible: true,
        ineligibleReason: fresh.ineligibleReason,
        paidDays: 0,
        lopDays: totalDays,
      };
    }
    return {
      ...existing,
      ineligible: false,
      ineligibleReason: undefined,
      isMidMonthJoiner: fresh.isMidMonthJoiner,
      isMidMonthReliever: fresh.isMidMonthReliever,
      prorataNote: fresh.prorataNote,
    };
  };

  const updateRow = (emp: Employee, patch: Partial<PayrollDraftRow>) => {
    setRowMap((prev) => {
      const current = prev[emp.id] || buildInitialPayrollRow(emp, monthValue, totalDays);
      return { ...prev, [emp.id]: { ...current, ...patch } };
    });
  };

  const handleSelectEntity = (name: string) => {
    setSelectedEntityName(name);
    setUploadSummary(null);
    setModerationFilter('ALL');
    setLastCompletedRun(null);
  };

  const handleMonthChange = (nextMonth: string) => {
    if (!nextMonth) return;
    const days = getCalendarDaysInMonth(nextMonth);
    setMonthValue(nextMonth);
    setPayDate(defaultPayDate(nextMonth));
    setTotalDays(days);
    // Recompute eligibility & pro-rata days for the new month
    setRowMap((prev) => {
      const next: Record<string, PayrollDraftRow> = { ...prev };
      for (const emp of eligibleEmployees) {
        const fresh = buildInitialPayrollRow(emp, nextMonth, days);
        const cur = next[emp.id];
        if (cur) {
          next[emp.id] = {
            ...cur,
            selected: fresh.ineligible ? false : cur.selected,
            totalDaysInMonth: days,
            paidDays: fresh.paidDays,
            lopDays: fresh.lopDays,
            isMidMonthJoiner: fresh.isMidMonthJoiner,
            isMidMonthReliever: fresh.isMidMonthReliever,
            ineligible: fresh.ineligible,
            ineligibleReason: fresh.ineligibleReason,
            prorataNote: fresh.prorataNote,
          };
        }
      }
      return next;
    });
  };

  const handleGlobalTotalDaysChange = (nextDays: number) => {
    const clamped = Math.max(1, Math.min(31, Math.round(nextDays || 30)));
    setTotalDays(clamped);
    setRowMap((prev) => {
      const next: Record<string, PayrollDraftRow> = { ...prev };
      for (const emp of eligibleEmployees) {
        const cur = next[emp.id];
        if (!cur) continue;
        const nextLop = Math.min(clamped, cur.lopDays);
        next[emp.id] = {
          ...cur,
          totalDaysInMonth: clamped,
          lopDays: nextLop,
          paidDays: Math.max(0, clamped - nextLop),
        };
      }
      return next;
    });
  };

  const handleDownloadTemplate = () => {
    const csv = buildSalarySheetTemplateCsv(eligibleEmployees, monthValue, totalDays);
    const safeName = `${selectedEntityName}-${monthLabel}`.replace(/[^a-zA-Z0-9_-]+/g, '_');
    downloadTextFile(`${safeName}_Salary_Upload_Template.csv`, csv, 'text/csv;charset=utf-8');
    showToast(`Downloaded template for ${eligibleEmployees.length} active members`);
  };

  const handleUploadSalaryFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const result = parseSalaryFileCsv(text, eligibleEmployees, monthValue, totalDays,payrollDefaults);
      if (result.error) {
        setUploadSummary(result);
        showToast(result.error);
        return;
      }
      setRowMap((prev) => ({ ...prev, ...result.updates }));
      setUploadSummary(result);
      showToast(
        `Loaded ${result.matchedCount} rows for moderation${
          result.flaggedCount > 0 ? ` · ${result.flaggedCount} flagged` : ''
        }`
      );
    } catch {
      showToast('Could not read the uploaded salary CSV file.');
    }
  };

  const cycleModerationStatus = (emp: Employee) => {
    const cur = getRow(emp).moderationStatus || 'pending';
    const next: ModerationState =
      cur === 'pending' ? 'approved' : cur === 'approved' ? 'flagged' : 'pending';
    updateRow(emp, { moderationStatus: next });
  };

  const handleApproveAllPending = () => {
    const next = { ...rowMap };
    let count = 0;
    for (const emp of eligibleEmployees) {
      const cur = next[emp.id] || buildInitialPayrollRow(emp, monthValue, totalDays);
      if ((cur.moderationStatus || 'pending') !== 'flagged') {
        next[emp.id] = { ...cur, moderationStatus: 'approved' };
        count += 1;
      }
    }
    setRowMap(next);
    showToast(`Approved ${count} clean payroll row${count === 1 ? '' : 's'} for sheet & payout`);
  };

  const handleClearEntityDrafts = () => {
    setRowMap((prev) => {
      const next = { ...prev };
      for (const emp of eligibleEmployees) {
        delete next[emp.id];
      }
      return next;
    });
    setUploadSummary(null);
    setModerationFilter('ALL');
    showToast(`Reset drafts for ${selectedEntityName} back to employee defaults`);
  };

  const moderationStats = useMemo(() => {
    let pending = 0;
    let approved = 0;
    let flagged = 0;
    let uploaded = 0;
    for (const emp of eligibleEmployees) {
      const r = getRow(emp);
      const st = r.moderationStatus || 'pending';
      if (st === 'approved') approved += 1;
      else if (st === 'flagged') flagged += 1;
      else pending += 1;
      if (r.uploadedSource) uploaded += 1;
    }
    return { pending, approved, flagged, uploaded };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eligibleEmployees, rowMap, monthValue, totalDays]);

  const partitionedEligible = useMemo(() => {
    return partitionExistingAndNewPayrollEmployees(
      eligibleEmployees,
      payrollRuns,
      selectedEntityName,
      monthValue,
      rowMap
    );
  }, [eligibleEmployees, payrollRuns, selectedEntityName, monthValue, rowMap]);

  const orderedEligibleEmployees = useMemo(() => {
    return [...partitionedEligible.existing, ...partitionedEligible.newAdditions];
  }, [partitionedEligible]);

  const newAdditionIdSet = useMemo(() => {
    return new Set(partitionedEligible.newAdditions.map((e) => e.id));
  }, [partitionedEligible.newAdditions]);

  useEffect(()=>setDepartmentFilter('ALL'),[selectedEntityName]);
  const filteredEmployees = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orderedEligibleEmployees.filter((emp) => {
      if(departmentFilter!=='ALL'&&emp.department!==departmentFilter)return false;
      if (typeFilter !== 'ALL' && emp.employmentType !== typeFilter) return false;
      if (moderationFilter !== 'ALL') {
        const st = getRow(emp).moderationStatus || 'pending';
        if (st !== moderationFilter) return false;
      }
      if (!q) return true;
      return `${getFullName(emp)} ${emp.nickname} ${emp.squadId} ${emp.designation} ${emp.department}`
        .toLowerCase()
        .includes(q);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderedEligibleEmployees, search, typeFilter, departmentFilter,moderationFilter, rowMap, monthValue, totalDays]);

  const filteredExisting = useMemo(
    () => filteredEmployees.filter((emp) => !newAdditionIdSet.has(emp.id)),
    [filteredEmployees, newAdditionIdSet]
  );
  const filteredNewAdditions = useMemo(
    () => filteredEmployees.filter((emp) => newAdditionIdSet.has(emp.id)),
    [filteredEmployees, newAdditionIdSet]
  );

  const selectableFiltered = useMemo(
    () =>
      filteredEmployees.filter(
        (emp) => !getRow(emp).ineligible && !hasActivePayslipForMonth(emp, monthLabel)
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [filteredEmployees, rowMap, monthValue, totalDays, monthLabel]
  );

  const allFilteredSelected =
    selectableFiltered.length > 0 &&
    selectableFiltered.every((emp) => getRow(emp).selected);

  const toggleSelectAllFiltered = () => {
    const nextVal = !allFilteredSelected;
    setRowMap((prev) => {
      const copy = { ...prev };
      for (const emp of selectableFiltered) {
        const cur = copy[emp.id] || buildInitialPayrollRow(emp, monthValue, totalDays);
        if (!cur.ineligible) {
          copy[emp.id] = { ...cur, selected: nextVal };
        }
      }
      return copy;
    });
  };

  const selectedSummary = useMemo(() => {
    let count = 0;
    let gross = 0;
    let deductions = 0;
    let net = 0;
    let skippedAdvances = 0;
    let flaggedSelected = 0;
    let unapprovedSelected = 0;
    let duplicateSelected = 0;
    let ineligibleCount = 0;
    for (const emp of eligibleEmployees) {
      const r = getRow(emp);
      if (r.ineligible) {
        ineligibleCount += 1;
        continue;
      }
      if (!r.selected) continue;
      count += 1;
      const calc = computePayrollRowTotals(r);
      gross += calc.grossSalary;
      deductions += calc.totalDeductions;
      net += calc.netSalary;
      if (r.advanceSkipped && r.configuredAdvance > 0) skippedAdvances += 1;
      if (r.moderationStatus === 'flagged') flaggedSelected += 1;
      if ((r.moderationStatus || 'pending') !== 'approved') unapprovedSelected += 1;
      if (hasActivePayslipForMonth(emp, monthLabel)) duplicateSelected += 1;
    }
    return {
      count,
      gross,
      deductions,
      net,
      skippedAdvances,
      flaggedSelected,
      unapprovedSelected,
      duplicateSelected,
      ineligibleCount,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eligibleEmployees, rowMap, monthValue, totalDays, monthLabel]);

  const pushBlockReason = useMemo(() => {
    if (!canGenerate) return 'Your role does not have payroll generation permission.';
    if (lockedRunForMonth)
      return `${monthLabel} is locked for ${selectedEntityName}. Unlock or reverse the run first.`;
    if (existingActiveRunForMonth)
      return `An active payroll run already exists for ${selectedEntityName} (${monthLabel}). Reverse it in Saved Runs to issue a correction.`;
    if (selectedSummary.count === 0) return 'Select at least one eligible employee.';
    if (selectedSummary.flaggedSelected > 0)
      return `Resolve ${selectedSummary.flaggedSelected} flagged record${selectedSummary.flaggedSelected === 1 ? '' : 's'} before pushing payroll.`;
    if (selectedSummary.unapprovedSelected > 0)
      return `Approve ${selectedSummary.unapprovedSelected} pending record${selectedSummary.unapprovedSelected === 1 ? '' : 's'} before pushing payroll.`;
    if (selectedSummary.duplicateSelected > 0)
      return `${selectedSummary.duplicateSelected} selected employee${selectedSummary.duplicateSelected === 1 ? ' already has' : 's already have'} an active payslip for ${monthLabel}.`;
    return '';
  }, [
    canGenerate,
    lockedRunForMonth,
    existingActiveRunForMonth,
    selectedSummary,
    monthLabel,
    selectedEntityName,
  ]);

  const buildPayslipFromRow = (emp: Employee, row: PayrollDraftRow): PayslipRecord => {
    const calc = computePayrollRowTotals(row);
    const ent =
      entities.find((e) => e.name.toLowerCase() === emp.entity.toLowerCase()) ||
      activeEntityRecord;

    return {
      id: `ps-${emp.squadId}-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      month: monthLabel,
      payDate,
      generatedAt: new Date().toISOString(),
      totalDaysInMonth: row.totalDaysInMonth,
      workingDays: row.totalDaysInMonth,
      paidDays: row.paidDays,
      lopDays: row.lopDays,
      grossSalary: calc.grossSalary,
      basicSalary: row.basicSalary,
      hra: row.hra,
      otherAllowances: row.otherAllowances,
      additions: row.additions.filter((i) => i.label.trim() && i.amount > 0),
      employeePf: isPfEnabled(row)?row.employeePf:0,
      employerPf: isPfEnabled(row)?row.employerPf:0,
      tds: row.tds,
      pt: row.pt,
      lopDeduction: calc.lopDeduction,
      advanceDeduction: calc.advanceDeduction,
      advanceSkipped: row.advanceSkipped && row.configuredAdvance > 0,
      customDeductions: row.customDeductions.filter((i) => i.label.trim() && i.amount > 0),
      totalDeductions: calc.totalDeductions,
      netSalary: calc.netSalary,
      transactionId: row.transactionId.trim() || undefined,
      // Always created as Pending — requires explicit Payment Confirmation to mark Paid
      status: 'Pending',
      relievingDate: emp.exitDate || undefined,
      entityName: ent?.name || emp.entity,
      entityLegalName: ent?.legalName || ent?.name || emp.entity,
      entityAddress: ent?.address || 'Hyderabad, Telangana, India',
      entityLogoDataUrl: ent?.logoDataUrl,
      entitySignatoryName: ent?.signatoryName,
      entitySignatoryDesignation: ent?.signatoryDesignation,
      entitySignatoryEmail: ent?.signatoryEmail,
      entityStampDataUrl: ent?.stampDataUrl,
      entitySignatureDataUrl: ent?.signatureDataUrl,
    };
  };

  const openEditModal = (emp: Employee) => {
    const cur = getRow(emp);
    setEditingRowId(emp.id);
    setEditDraft({
      ...cur,
      additions: cur.additions.map((a) => ({ ...a })),
      customDeductions: cur.customDeductions.map((d) => ({ ...d })),
    });
    setNewAddLabel('');
    setNewAddAmount('');
    setNewDedLabel('');
    setNewDedAmount('');
  };

  const saveEditModal = () => {
    if (!editingRowId || !editDraft) return;
    setRowMap((prev) => ({ ...prev, [editingRowId]: editDraft }));
    setEditingRowId(null);
    setEditDraft(null);
    showToast('Payroll line items updated');
  };

  const handleConfirmPush = () => {
    if (pushBlockReason) {
      showToast(pushBlockReason);
      return;
    }
    const items = orderedEligibleEmployees
      .filter((emp) => {
        const r = getRow(emp);
        return (
          r.selected &&
          !r.ineligible &&
          r.moderationStatus === 'approved' &&
          !hasActivePayslipForMonth(emp, monthLabel)
        );
      })
      .map((emp) => ({
        employee: emp,
        payslip: buildPayslipFromRow(emp, getRow(emp)),
      }));
    if (items.length === 0) return;

    const run = onPushPayrollRun({
      entityName: selectedEntityName,
      monthLabel,
      monthValue,
      payDate,
      totalDaysInMonth: totalDays,
      entries: items.map((item) => ({
        employeeId: item.employee.id,
        payslip: item.payslip,
      })),
    });

    setVerifyOpen(false);
    if (!run) {
      showToast(
        `No new payslips pushed — all selected members already have an active payslip for ${monthLabel}`
      );
      return;
    }
    setLastCompletedRun({ run, items });
    showToast(
      `Pushed ${run.employeeCount} Pending payslip${run.employeeCount === 1 ? '' : 's'} — confirm bank disbursement in Saved Runs to mark Paid`
    );
  };

  const openConfirmPaymentModal = (run: PayrollRunRecord) => {
    setConfirmPayRun(run);
    setConfirmPayMode(run.paymentMode || 'Bank Transfer (NEFT/RTGS)');
    setConfirmPayRef(run.paymentBatchRef || '');
    setConfirmPayDate(run.payDate || new Date().toISOString().slice(0, 10));
    setConfirmPayChecked(false);
  };

  const submitConfirmPayment = () => {
    if (!confirmPayRun || !confirmPayRef.trim() || !confirmPayChecked) return;
    onConfirmRunPayment?.(confirmPayRun.id, {
      paymentMode: confirmPayMode,
      paymentBatchRef: confirmPayRef.trim(),
      payDate: confirmPayDate,
    });
    showToast(
      `Payment confirmed for ${confirmPayRun.entityName} (${confirmPayRun.month}) — marked Paid & Locked`
    );
    setConfirmPayRun(null);
  };

  const submitReversal = () => {
    if (!reverseRunTarget || !reverseReason.trim()) return;
    onReverseRun?.(reverseRunTarget.id, reverseReason.trim());
    showToast(
      `Reversed ${reverseRunTarget.entityName} (${reverseRunTarget.month}) — month unlocked for corrected payroll`
    );
    setReverseRunTarget(null);
    setReverseReason('');
  };

  const exportBankCsv = (
    entityName: string,
    label: string,
    items: Array<{ employee: Employee; payslip: PayslipRecord }>
  ) => {
    const headers = [
      'Squad ID',
      'Employee Name',
      'Bank Account',
      'IFSC',
      'Gross Earnings',
      'Total Deductions',
      'Advance Deduction',
      'LOP Deduction',
      'Net Payable',
      'Paid Days',
      'LOP Days',
      'Transaction ID',
      'Pay Date',
      'Status',
    ];
    const rows = items.map(({ employee, payslip }) =>
      [
        employee.squadId,
        getFullName(employee),
        formatExcelExactText(employee.accountNumber),
        employee.ifscCode,
        payslip.grossSalary,
        payslip.totalDeductions,
        payslip.advanceDeduction,
        payslip.lopDeduction,
        payslip.netSalary,
        payslip.paidDays ?? payslip.workingDays,
        payslip.lopDays,
        formatExcelExactText(payslip.transactionId || ''),
        payslip.payDate || '',
        payslip.status,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
    const csv = `\uFEFF${[headers.map(escapeCsvCell).join(','), ...rows].join('\n')}`;
    const safeName = `${entityName}-${label}`.replace(/[^a-zA-Z0-9_-]+/g, '_');
    downloadTextFile(`${safeName}_Payroll.csv`, csv, 'text/csv;charset=utf-8');
  };

  const editingEmployee = editingRowId
    ? employees.find((e) => e.id === editingRowId) || null
    : null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between print:hidden">
        <div>
          <p className="text-[13px] text-[#5f6368]">Payroll Generator</p>
          <h1 className="mt-1 font-display text-[28px] font-medium tracking-[-0.02em] text-[#1f1f1f] sm:text-[32px]">
            Entity Payroll Runner
          </h1>
          <p className="mt-1 text-[15px] text-[#5f6368]">
            Select an entity, review additions, deductions, LOP, mid-month joiners, advance holds, and transaction IDs, then push finalized payslips directly to employee profiles.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <CustomizeFieldsButton scope="payroll" />
          <input
            ref={uploadInputRef}
            type="file"
            accept=".csv,text/csv"
            onChange={handleUploadSalaryFile}
            className="hidden"
          />
          <button
            type="button"
            onClick={handleDownloadTemplate}
            disabled={eligibleEmployees.length === 0}
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#d6dce4] bg-white px-3.5 text-[13px] font-medium text-[#444746] hover:bg-[#f0f4f9] disabled:opacity-45 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Template</span>
          </button>
          <button
            type="button"
            onClick={() => uploadInputRef.current?.click()}
            disabled={eligibleEmployees.length === 0}
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#0b57d0] bg-[#f4f8ff] px-4 text-[13px] font-medium text-[#0b57d0] hover:bg-[#e8f0fe] disabled:opacity-45 whitespace-nowrap"
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Upload Salary File</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenSalarySheet(selectedEntityName, monthValue)}
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#d6dce4] bg-white px-3.5 text-[13px] font-medium text-[#1f1f1f] hover:bg-[#f0f4f9] whitespace-nowrap"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-[#0b57d0]" aria-hidden="true" />
            <span>Approval Sheet</span>
          </button>
          <button
            type="button"
            onClick={onOpenPayslipSettings}
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#d6dce4] bg-white px-3.5 text-[13px] font-medium text-[#444746] hover:bg-[#f0f4f9] whitespace-nowrap"
          >
            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Payslip Format</span>
          </button>
        </div>
      </div>

      {/* Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="flex items-center gap-2 rounded-2xl border border-[#cdebd6] bg-[#f2fbf5] px-4 py-2.5 text-[13.5px] font-medium text-[#0c6b3a] print:hidden"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{toast}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Sub-tabs (wrapped cleanly for mobile/tablet) */}
      <div className="flex flex-wrap items-center gap-1 border-b border-[#e5e8ec] print:hidden">
        <button
          type="button"
          onClick={() => setSubTab('run')}
          className={`relative px-4 py-2.5 text-[14px] font-medium whitespace-nowrap ${
            subTab === 'run' ? 'text-[#0b57d0]' : 'text-[#5f6368] hover:text-[#1f1f1f]'
          }`}
        >
          Run Payroll
          {subTab === 'run' && (
            <motion.span
              layoutId="payroll-subtab-line"
              className="absolute inset-x-2 bottom-0 h-[2.5px] rounded-t-full bg-[#0b57d0]"
            />
          )}
        </button>
        <button
          type="button"
          onClick={() => setSubTab('fnf')}
          className={`relative px-4 py-2.5 text-[14px] font-medium whitespace-nowrap ${
            subTab === 'fnf' ? 'text-[#0b57d0]' : 'text-[#5f6368] hover:text-[#1f1f1f]'
          }`}
        >
          Final Settlement (F&amp;F) ({exitingCountForEntity})
          {subTab === 'fnf' && (
            <motion.span
              layoutId="payroll-subtab-line"
              className="absolute inset-x-2 bottom-0 h-[2.5px] rounded-t-full bg-[#0b57d0]"
            />
          )}
        </button>
        <button
          type="button"
          onClick={() => setSubTab('history')}
          className={`relative px-4 py-2.5 text-[14px] font-medium whitespace-nowrap ${
            subTab === 'history' ? 'text-[#0b57d0]' : 'text-[#5f6368] hover:text-[#1f1f1f]'
          }`}
        >
          Saved Runs ({payrollRuns.length})
          {subTab === 'history' && (
            <motion.span
              layoutId="payroll-subtab-line"
              className="absolute inset-x-2 bottom-0 h-[2.5px] rounded-t-full bg-[#0b57d0]"
            />
          )}
        </button>
      </div>

      {subTab === 'run' && (
        <div className="rounded-[20px] border border-[#e5e8ec] bg-white px-5 pb-4 pt-1 print:hidden">
          <CustomFieldsSection
            scope="payroll"
            recordKey={buildRecordKey('payroll', `${selectedEntityName}:${monthValue}`)}
            editing
            title={`Custom Payroll Fields (${selectedEntityName} · ${formatMonthInputToLabel(monthValue)})`}
            compact
          />
        </div>
      )}

      {subTab === 'fnf' ? (
        <FinalSettlementTab
          employees={employees}
          entities={entities}
          selectedEntityName={selectedEntityName}
          managedAssets={managedAssets}
          canGenerate={canGenerate}
          onGenerateFinalSettlement={onGenerateSinglePayslip}
          onPreviewPayslip={(employee, payslip) => setPreviewState({ employee, payslip })}
          onShowToast={showToast}
        />
      ) : subTab === 'run' ? (
        <div className="space-y-6">
          {/* 1. Entity Picker */}
          <section>
            <p className="mb-2.5 text-[12px] font-semibold uppercase tracking-[0.05em] text-[#5f6368]">
              1 · Select Entity
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {entities.map((ent) => {
                const count = entityCounts[ent.name.toLowerCase()] || 0;
                const active = ent.name.toLowerCase() === selectedEntityName.toLowerCase();
                return (
                  <button
                    key={ent.id}
                    type="button"
                    onClick={() => handleSelectEntity(ent.name)}
                    className={`flex items-center gap-3.5 rounded-[18px] border p-4 text-left transition-colors ${
                      active
                        ? 'border-[#0b57d0] bg-[#f4f8ff]'
                        : 'border-[#e5e8ec] bg-white hover:border-[#cfd6df] hover:bg-[#fafbfd]'
                    }`}
                  >
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#e5e8ec] bg-white">
                      {isSafeImageOrDocUrl(ent.logoDataUrl) ? (
                        <img
                          src={ent.logoDataUrl}
                          alt={ent.name}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-contain p-1"
                        />
                      ) : (
                        <Building2
                          className={`h-5 w-5 ${active ? 'text-[#0b57d0]' : 'text-[#5f6368]'}`}
                          aria-hidden="true"
                        />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-display text-[15px] font-semibold text-[#1f1f1f]">
                        {ent.name}
                      </p>
                      <p className="truncate text-[12.5px] text-[#5f6368] tabular-nums">
                        {count} active member{count === 1 ? '' : 's'}
                      </p>
                    </div>
                    {active && (
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#0b57d0] text-white">
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </section>

          {/* 2. Period Controls */}
          <section className="rounded-[20px] border border-[#e5e8ec] bg-white p-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-6 lg:items-end">
              <div>
                <label className="block text-[12px] font-medium text-[#5f6368]">
                  Payroll Month
                </label>
                <div className="relative mt-1.5">
                  <Calendar
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5f6368]"
                    aria-hidden="true"
                  />
                  <input
                    type="month"
                    value={monthValue}
                    onChange={(e) => handleMonthChange(e.target.value)}
                    className="h-10 w-full rounded-xl border border-[#dce2ea] pl-9 pr-3 text-[13.5px] outline-none focus:border-[#0b57d0] tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[12px] font-medium text-[#5f6368]">
                  Payment Date
                </label>
                <input
                  type="date"
                  value={payDate}
                  onChange={(e) => setPayDate(e.target.value)}
                  className="mt-1.5 h-10 w-full rounded-xl border border-[#dce2ea] px-3 text-[13.5px] outline-none focus:border-[#0b57d0] tabular-nums"
                />
              </div>

              <div>
                <label className="block text-[12px] font-medium text-[#5f6368]">
                  Total Days
                </label>
                <input
                  type="number"
                  min={1}
                  max={31}
                  value={totalDays}
                  onChange={(e) => handleGlobalTotalDaysChange(Number(e.target.value))}
                  className="mt-1.5 h-10 w-full rounded-xl border border-[#dce2ea] px-3 text-[13.5px] outline-none focus:border-[#0b57d0] tabular-nums"
                />
              </div>

              <div>
                <label className="block text-[12px] font-medium text-[#5f6368]">
                  Filter Type
                </label>
                <select
                  value={typeFilter}
                  onChange={(e) =>
                    setTypeFilter(e.target.value as 'ALL' | 'Full-Time' | 'Freelance' | 'Intern')
                  }
                  className="mt-1.5 h-10 w-full rounded-xl border border-[#dce2ea] bg-white px-3 text-[13.5px] outline-none focus:border-[#0b57d0]"
                >
                  <option value="ALL">All Types</option>
                  <option value="Full-Time">Full-Time</option>
                  <option value="Freelance">Freelance</option>
                  <option value="Intern">Intern</option>
                </select>
              </div>

              <div>
                <label className="block text-[12px] font-medium text-[#5f6368]">Department</label>
                <select value={departmentFilter} onChange={e=>setDepartmentFilter(e.target.value)} className="mt-1.5 h-10 w-full rounded-xl border border-[#dce2ea] bg-white px-3 text-[13.5px]">
                  <option value="ALL">All departments</option>
                  {departmentFilterNames(departments,departmentEntities,eligibleEmployees,selectedEntityName).map(d=><option key={d} value={d}>{d}</option>)}
                </select>
              </div>

              <div>
                <label className="block text-[12px] font-medium text-[#5f6368]">
                  Moderation
                </label>
                <select
                  value={moderationFilter}
                  onChange={(e) => setModerationFilter(e.target.value as 'ALL' | ModerationState)}
                  className="mt-1.5 h-10 w-full rounded-xl border border-[#dce2ea] bg-white px-3 text-[13.5px] outline-none focus:border-[#0b57d0]"
                >
                  <option value="ALL">All ({eligibleEmployees.length})</option>
                  <option value="pending">Pending ({moderationStats.pending})</option>
                  <option value="flagged">Flagged ({moderationStats.flagged})</option>
                  <option value="approved">Approved ({moderationStats.approved})</option>
                </select>
              </div>

              <div>
                <label className="block text-[12px] font-medium text-[#5f6368]">
                  Search Squad
                </label>
                <div className="relative mt-1.5">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5f6368]"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Name or ID..."
                    className="h-10 w-full rounded-xl border border-[#dce2ea] pl-9 pr-3 text-[13.5px] outline-none focus:border-[#0b57d0]"
                  />
                </div>
              </div>
            </div>
          </section>

          {/* Moderation Queue Banner */}
          <AnimatePresence>
            {(uploadSummary || moderationStats.uploaded > 0 || moderationStats.flagged > 0) && (
              <motion.section
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                className={`rounded-[20px] border p-4 sm:p-5 print:hidden ${
                  uploadSummary?.error || moderationStats.flagged > 0
                    ? 'border-[#f4c7c3] bg-[#fef7f6]'
                    : 'border-[#c2d7fa] bg-[#f4f8ff]'
                }`}
              >
                <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                  <div className="flex items-start gap-3">
                    {uploadSummary?.error || moderationStats.flagged > 0 ? (
                      <AlertTriangle
                        className="mt-0.5 h-5 w-5 shrink-0 text-[#b3261e]"
                        aria-hidden="true"
                      />
                    ) : (
                      <ClipboardCheck
                        className="mt-0.5 h-5 w-5 shrink-0 text-[#0b57d0]"
                        aria-hidden="true"
                      />
                    )}
                    <div className="min-w-0">
                      <p className="font-display text-[15px] font-semibold text-[#1f1f1f]">
                        {uploadSummary?.error
                          ? 'Salary File Upload Issue'
                          : 'Moderation Queue Ready'}
                      </p>
                      <p className="mt-0.5 text-[13px] text-[#444746] tabular-nums">
                        {uploadSummary?.error
                          ? uploadSummary.error
                          : `${moderationStats.uploaded} imported from CSV · ${moderationStats.approved} approved · ${moderationStats.pending} pending · ${moderationStats.flagged} flagged for review`}
                      </p>
                    </div>
                  </div>

                  {!uploadSummary?.error && (
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={handleApproveAllPending}
                        className="inline-flex h-8 items-center gap-1.5 rounded-full bg-[#0c6b3a] px-3.5 text-[12.5px] font-medium text-white hover:bg-[#09532d] whitespace-nowrap"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Approve All Clean</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenSalarySheet(selectedEntityName, monthValue)}
                        className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[#0b57d0] bg-white px-3.5 text-[12.5px] font-medium text-[#0b57d0] hover:bg-[#e8f0fe] whitespace-nowrap"
                      >
                        <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Send to Approval Sheet</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleClearEntityDrafts}
                        className="inline-flex h-8 items-center gap-1 rounded-full border border-[#d6dce4] bg-white px-3 text-[12.5px] font-medium text-[#5f6368] hover:bg-[#f0f4f9] whitespace-nowrap"
                      >
                        <span>Reset Drafts</span>
                      </button>
                    </div>
                  )}
                </div>

                {uploadSummary && uploadSummary.unmatchedRows.length > 0 && (
                  <div className="mt-3 rounded-xl border border-[#f4c7c3] bg-white px-3.5 py-2.5 text-[12.5px] text-[#7c231c]">
                    <p className="font-semibold">
                      {uploadSummary.unmatchedRows.length} unmatched CSV row
                      {uploadSummary.unmatchedRows.length === 1 ? '' : 's'} skipped:
                    </p>
                    <ul className="mt-1 space-y-0.5 list-disc pl-4">
                      {uploadSummary.unmatchedRows.slice(0, 5).map((u) => (
                        <li key={`${u.rowNumber}-${u.identifier}`}>
                          Row {u.rowNumber} ({u.identifier || 'blank'}): {u.reason}
                        </li>
                      ))}
                      {uploadSummary.unmatchedRows.length > 5 && (
                        <li>+{uploadSummary.unmatchedRows.length - 5} more rows</li>
                      )}
                    </ul>
                  </div>
                )}
              </motion.section>
            )}
          </AnimatePresence>

          {/* Post-push Dispatch Banner */}
          <AnimatePresence>
            {lastCompletedRun && (
              <motion.section
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                className="rounded-[20px] border border-[#cdebd6] bg-[#f2fbf5] p-5"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="font-display text-[16px] font-semibold text-[#0c6b3a]">
                      Payroll Pushed · {lastCompletedRun.run.entityName} ({lastCompletedRun.run.month})
                    </p>
                    <p className="mt-0.5 text-[13px] text-[#2d5a3f] tabular-nums">
                      {lastCompletedRun.run.employeeCount} payslips stored inside employee profiles · Total Net {formatINRWithPaise(lastCompletedRun.run.totalNet)}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        exportBankCsv(
                          lastCompletedRun.run.entityName,
                          lastCompletedRun.run.month,
                          lastCompletedRun.items
                        )
                      }
                      className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#8fd0a6] bg-white px-4 text-[13px] font-medium text-[#0c6b3a] hover:bg-[#e7f8ed] whitespace-nowrap"
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Export Bank CSV</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setLastCompletedRun(null)}
                      className="flex h-9 w-9 items-center justify-center rounded-full text-[#2d5a3f] hover:bg-[#dff5e6]"
                      aria-label="Dismiss banner"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <div className="mt-4 max-h-56 divide-y divide-[#d8eedf] overflow-y-auto rounded-xl border border-[#cdebd6] bg-white">
                  {lastCompletedRun.items.map(({ employee, payslip }) => {
                    const msg = buildPayslipShareMessage(employee, payslip);
                    return (
                      <div
                        key={payslip.id}
                        className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-[13px]"
                      >
                        <div className="min-w-0">
                          <span className="font-medium text-[#1f1f1f]">{getFullName(employee)}</span>
                          <span className="ml-2 font-mono text-[12px] text-[#5f6368] tabular-nums">
                            {employee.squadId}
                          </span>
                          <span className="ml-3 font-semibold text-[#0c6b3a] tabular-nums">
                            {formatINRWithPaise(payslip.netSalary)}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setPreviewState({ employee, payslip })}
                            className="inline-flex h-7 items-center gap-1 rounded-full bg-[#f0f4f9] px-2.5 text-[12px] font-medium text-[#1f1f1f] hover:bg-[#e2e8f0]"
                          >
                            <Eye className="h-3 w-3" aria-hidden="true" />
                            <span>View</span>
                          </button>
                          <a
                            href={buildWhatsAppHref(employee.whatsapp || employee.phone, msg)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex h-7 items-center gap-1 rounded-full bg-[#e6f4ea] px-2.5 text-[12px] font-medium text-[#137333] hover:bg-[#d2ebd9]"
                          >
                            <MessageCircle className="h-3 w-3" aria-hidden="true" />
                            <span>WhatsApp</span>
                          </a>
                          <a
                            href={buildMailtoHref(
                              employee.companyEmail || employee.email,
                              `Payslip for ${payslip.month} — ${payslip.entityLegalName || employee.entity}`,
                              msg
                            )}
                            className="inline-flex h-7 items-center gap-1 rounded-full bg-[#e8f0fe] px-2.5 text-[12px] font-medium text-[#0b57d0] hover:bg-[#d3e3fd]"
                          >
                            <Mail className="h-3 w-3" aria-hidden="true" />
                            <span>Email</span>
                          </a>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </motion.section>
            )}
          </AnimatePresence>

          {/* Duplicate Run / Locked Month Guardrail Banner */}
          {(existingActiveRunForMonth || lockedRunForMonth) && (
            <section className="flex flex-col gap-3 rounded-[20px] border border-[#f2c4c0] bg-[#fef7f6] p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5 print:hidden">
              <div className="flex items-start gap-3">
                <Lock className="mt-0.5 h-5 w-5 shrink-0 text-[#b3261e]" aria-hidden="true" />
                <div>
                  <p className="font-display text-[15px] font-semibold text-[#8c1d18]">
                    {lockedRunForMonth
                      ? `Payroll Locked · ${selectedEntityName} (${monthLabel})`
                      : `Duplicate Payroll Prevented · ${selectedEntityName} (${monthLabel})`}
                  </p>
                  <p className="mt-0.5 text-[13px] text-[#7c231c]">
                    {lockedRunForMonth
                      ? `This month was locked after completion (${lockedRunForMonth.status || 'Paid'}). To make corrections, open Saved Runs and reverse or unlock it.`
                      : `An active payroll run (${existingActiveRunForMonth?.status || 'Pending'}) already exists for this month. Duplicate payroll generation is blocked — reverse the existing run in Saved Runs to issue a controlled correction.`}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSubTab('history')}
                className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-[#b3261e] px-4 text-[13px] font-medium text-white hover:bg-[#8c1d18] whitespace-nowrap"
              >
                <span>Open Saved Runs</span>
              </button>
            </section>
          )}

          {/* 3. Summary Bar & Push Button */}
          <section className="space-y-3 rounded-[20px] border border-[#e5e8ec] bg-[#f8fafd] p-5">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="grid grid-cols-2 gap-x-6 gap-y-2 sm:grid-cols-4">
                <div>
                  <p className="text-[11.5px] font-medium text-[#5f6368]">Selected Squad</p>
                  <p className="font-display text-[20px] font-semibold text-[#1f1f1f] tabular-nums">
                    {selectedSummary.count}{' '}
                    <span className="text-[13px] font-normal text-[#5f6368]">
                      / {eligibleEmployees.length}
                    </span>
                  </p>
                  <p className="text-[11px] text-[#5f6368] tabular-nums">
                    {partitionedEligible.existing.length} existing · {partitionedEligible.newAdditions.length} new
                    {selectedSummary.ineligibleCount > 0
                      ? ` · ${selectedSummary.ineligibleCount} blocked`
                      : ''}
                  </p>
                </div>
                <div>
                  <p className="text-[11.5px] font-medium text-[#5f6368]">Gross Earnings</p>
                  <p className="font-display text-[20px] font-semibold text-[#1f1f1f] tabular-nums">
                    {formatINR(selectedSummary.gross)}
                  </p>
                </div>
                <div>
                  <p className="text-[11.5px] font-medium text-[#5f6368]">Total Deductions</p>
                  <p className="font-display text-[20px] font-semibold text-[#b3261e] tabular-nums">
                    {formatINR(selectedSummary.deductions)}
                  </p>
                </div>
                <div>
                  <p className="text-[11.5px] font-medium text-[#5f6368]">Total Net Payable</p>
                  <p className="font-display text-[20px] font-semibold text-[#0b57d0] tabular-nums">
                    {formatINR(selectedSummary.net)}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {selectedSummary.unapprovedSelected > 0 && selectedSummary.flaggedSelected === 0 && (
                  <button
                    type="button"
                    onClick={handleApproveAllPending}
                    className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#0c6b3a] px-4 text-[13px] font-medium text-white hover:bg-[#09532d] whitespace-nowrap"
                  >
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    <span>Approve {selectedSummary.unapprovedSelected} Pending</span>
                  </button>
                )}
                <button
                  type="button"
                  disabled={selectedSummary.count === 0}
                  onClick={() => {
                    const items = orderedEligibleEmployees
                      .filter((emp) => getRow(emp).selected && !getRow(emp).ineligible)
                      .map((emp) => ({
                        employee: emp,
                        payslip: buildPayslipFromRow(emp, getRow(emp)),
                      }));
                    exportBankCsv(selectedEntityName, monthLabel, items);
                  }}
                  className="inline-flex h-10 items-center gap-1.5 rounded-full border border-[#d6dce4] bg-white px-4 text-[13.5px] font-medium text-[#444746] hover:bg-[#f0f4f9] disabled:opacity-45 whitespace-nowrap"
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  <span>Draft CSV</span>
                </button>
                <button
                  type="button"
                  disabled={Boolean(pushBlockReason)}
                  title={pushBlockReason || 'Push approved payroll as Pending'}
                  onClick={() => setVerifyOpen(true)}
                  className="inline-flex h-10 items-center gap-2 rounded-full bg-[#0b57d0] px-5 text-[13.5px] font-medium text-white hover:bg-[#0842a0] disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap"
                >
                  <Send className="h-4 w-4" aria-hidden="true" />
                  <span>Verify &amp; Push (Pending)</span>
                </button>
              </div>
            </div>

            {pushBlockReason && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#f6d99a] bg-[#fef7e0] px-3.5 py-2 text-[12.5px] text-[#7c5100]">
                <span className="flex items-center gap-2 font-medium">
                  <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{pushBlockReason}</span>
                </span>
                {selectedSummary.skippedAdvances > 0 && (
                  <span className="font-medium">
                    {selectedSummary.skippedAdvances} advance{selectedSummary.skippedAdvances === 1 ? '' : 's'} held
                  </span>
                )}
              </div>
            )}
          </section>

          {/* 4. Processing Table */}
          <section className="overflow-hidden rounded-[20px] border border-[#e5e8ec] bg-white">
            {filteredEmployees.length === 0 ? (
              <div className="px-6 py-14 text-center">
                <p className="font-display text-[17px] font-medium text-[#1f1f1f]">
                  No active members found in {selectedEntityName}
                </p>
                <p className="mt-1 text-[13.5px] text-[#5f6368]">
                  Try picking another entity above or clearing your search filter.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[1220px] border-collapse text-left text-[13px]">
                  <thead className="bg-[#f8fafd] text-[12px] font-medium text-[#5f6368]">
                    <tr className="border-b border-[#e5e8ec]">
                      <th className="w-10 px-4 py-3">
                        <input
                          type="checkbox"
                          checked={allFilteredSelected}
                          onChange={toggleSelectAllFiltered}
                          aria-label="Select all filtered employees"
                          className="h-4 w-4 rounded accent-[#0b57d0]"
                        />
                      </th>
                      <th className="px-3 py-3">Employee</th>
                      <th className="px-3 py-3">Days (Total / Paid / LOP)</th>
                      <th className="px-3 py-3 text-right">Gross</th>
                      <th className="px-3 py-3">Advance Deduction</th>
                      <th className="px-3 py-3 text-right">Deductions</th>
                      <th className="px-3 py-3 text-right">Net Payable</th>
                      <th className="px-3 py-3">Transaction ID / UTR</th>
                      <th className="px-3 py-3">Moderation</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#f0f2f5]">
                    {[
                      {
                        key: 'existing',
                        title: partitionedEligible.priorRun
                          ? `Existing Squad — Same order as ${partitionedEligible.priorRun.month}`
                          : 'Existing Squad',
                        list: filteredExisting,
                        isNewSection: false,
                      },
                      {
                        key: 'new',
                        title: 'New Additions',
                        list: filteredNewAdditions,
                        isNewSection: true,
                      },
                    ]
                      .filter((section) => section.list.length > 0)
                      .flatMap((section) => [
                        <tr
                          key={`section-${section.key}`}
                          className={
                            section.isNewSection
                              ? 'bg-[#e8f0fe]/70 border-y border-[#c5d8fa]'
                              : 'bg-[#f8fafd] border-b border-[#e5e8ec]'
                          }
                        >
                          <td
                            colSpan={10}
                            className={`px-4 py-2 text-[11.5px] font-semibold uppercase tracking-[0.05em] ${
                              section.isNewSection ? 'text-[#0b57d0]' : 'text-[#444746]'
                            }`}
                          >
                            {section.title} ({section.list.length})
                          </td>
                        </tr>,
                        ...section.list.map((emp) => {
                          const row = getRow(emp);
                          const calc = computePayrollRowTotals(row);
                          const modState: ModerationState = row.moderationStatus || 'pending';
                          const previewPs = buildPayslipFromRow(emp, row);
                          const shareMsg = buildPayslipShareMessage(emp, previewPs);
                          const isNew = section.isNewSection;
                          const alreadyPaidThisMonth = hasActivePayslipForMonth(emp, monthLabel);
                          const isRowBlocked = Boolean(row.ineligible);
                          const singlePushBlockedReason = isRowBlocked
                            ? row.ineligibleReason || 'Ineligible for this month'
                            : lockedRunForMonth
                            ? `${monthLabel} is locked`
                            : alreadyPaidThisMonth
                            ? `Active ${monthLabel} payslip already exists`
                            : modState !== 'approved'
                            ? 'Approve row before pushing payslip'
                            : '';

                          return (
                            <tr
                              key={emp.id}
                              className={`transition-colors ${
                                isRowBlocked
                                  ? 'bg-[#fef7f6]/70 opacity-75'
                                  : row.selected
                                  ? isNew
                                    ? 'bg-[#fcfdff] hover:bg-[#f2f6fe]'
                                    : 'bg-white hover:bg-[#fafbfd]'
                                  : 'bg-[#f9fafb] opacity-65'
                              }`}
                            >
                              <td className="px-4 py-3.5 align-middle">
                                <input
                                  type="checkbox"
                                  checked={!isRowBlocked && !alreadyPaidThisMonth && row.selected}
                                  disabled={isRowBlocked || alreadyPaidThisMonth}
                                  onChange={(e) => updateRow(emp, { selected: e.target.checked })}
                                  aria-label={`Select ${getFullName(emp)}`}
                                  className="h-4 w-4 rounded accent-[#0b57d0] disabled:cursor-not-allowed"
                                />
                              </td>

                              <td className="px-3 py-3.5 align-middle">
                                <div className="flex flex-col items-start gap-0.5">
                                  <button
                                    type="button"
                                    onClick={() => onOpenProfile(emp.id)}
                                    className="text-left group"
                                  >
                                    <p className="font-medium text-[#1f1f1f] group-hover:text-[#0b57d0]">
                                      {getFullName(emp)}
                                      {isNew && (
                                        <span className="ml-1.5 rounded bg-[#e8f0fe] px-1.5 py-0.5 text-[10px] font-semibold uppercase text-[#0b57d0]">
                                          New Addition
                                        </span>
                                      )}
                                      {alreadyPaidThisMonth && (
                                        <span className="ml-1.5 rounded bg-[#e6f4ea] px-1.5 py-0.5 text-[10px] font-semibold uppercase text-[#0c6b3a]">
                                          Payslip Exists
                                        </span>
                                      )}
                                    </p>
                                    <p className="text-[12px] text-[#5f6368] tabular-nums">
                                      {emp.squadId} · {emp.employmentType}
                                      {row.uploadedSource && (
                                        <span className="ml-1.5 rounded bg-[#e8f0fe] px-1.5 py-0.5 text-[10px] font-semibold uppercase text-[#0b57d0]">
                                          CSV
                                        </span>
                                      )}
                                    </p>
                                    {isRowBlocked && (
                                      <p className="mt-0.5 text-[11.5px] font-semibold text-[#b3261e]">
                                        Blocked: {row.ineligibleReason}
                                      </p>
                                    )}
                                    {!isRowBlocked && row.prorataNote && (
                                      <p className="mt-0.5 text-[11.5px] font-medium text-[#0b57d0]">
                                        {row.prorataNote}
                                      </p>
                                    )}
                                    {!isRowBlocked && !row.prorataNote && row.isMidMonthJoiner && (
                                      <p className="mt-0.5 text-[11.5px] font-medium text-[#0b57d0]">
                                        Mid-month joiner ({formatDate(emp.joiningDate)})
                                      </p>
                                    )}
                                  </button>
                                  {!isRowBlocked && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        updateRow(emp, {
                                          manualGroup: isNew ? 'existing' : 'new',
                                        })
                                      }
                                      className="text-[10.5px] font-medium text-[#5f6368] hover:text-[#0b57d0] underline-offset-2 hover:underline"
                                    >
                                      {isNew ? 'Move to Existing' : 'Move to New Additions'}
                                    </button>
                                  )}
                                </div>
                              </td>

                          <td className="px-3 py-3.5 align-middle">
                            <div className="flex items-center gap-1.5">
                              <input
                                type="number"
                                min={1}
                                max={31}
                                value={row.totalDaysInMonth}
                                aria-label={`Total days for ${getFullName(emp)}`}
                                onChange={(e) => {
                                  const nextTotal = Math.max(
                                    1,
                                    Math.min(31, Number(e.target.value) || 30)
                                  );
                                  const nextLop = Math.min(nextTotal, row.lopDays);
                                  updateRow(emp, {
                                    totalDaysInMonth: nextTotal,
                                    lopDays: nextLop,
                                    paidDays: Math.max(0, nextTotal - nextLop),
                                  });
                                }}
                                className="h-8 w-12 rounded-lg border border-[#dce2ea] px-1.5 text-center text-[12.5px] tabular-nums outline-none focus:border-[#0b57d0]"
                              />
                              <span className="text-[#9aa0a6]">/</span>
                              <input
                                type="number"
                                min={0}
                                max={row.totalDaysInMonth}
                                value={row.paidDays}
                                aria-label={`Paid days for ${getFullName(emp)}`}
                                onChange={(e) => {
                                  const nextPaid = Math.max(
                                    0,
                                    Math.min(row.totalDaysInMonth, Number(e.target.value) || 0)
                                  );
                                  updateRow(emp, {
                                    paidDays: nextPaid,
                                    lopDays: Math.max(0, row.totalDaysInMonth - nextPaid),
                                  });
                                }}
                                className="h-8 w-12 rounded-lg border border-[#dce2ea] px-1.5 text-center text-[12.5px] font-medium text-[#0c6b3a] tabular-nums outline-none focus:border-[#0b57d0]"
                              />
                              <span className="text-[#9aa0a6]">/</span>
                              <input
                                type="number"
                                min={0}
                                max={row.totalDaysInMonth}
                                value={row.lopDays}
                                aria-label={`LOP days for ${getFullName(emp)}`}
                                onChange={(e) => {
                                  const nextLop = Math.max(
                                    0,
                                    Math.min(row.totalDaysInMonth, Number(e.target.value) || 0)
                                  );
                                  updateRow(emp, {
                                    lopDays: nextLop,
                                    paidDays: Math.max(0, row.totalDaysInMonth - nextLop),
                                  });
                                }}
                                className="h-8 w-12 rounded-lg border border-[#dce2ea] px-1.5 text-center text-[12.5px] font-medium text-[#b3261e] tabular-nums outline-none focus:border-[#0b57d0]"
                              />
                            </div>
                          </td>

                          <td className="px-3 py-3.5 text-right align-middle tabular-nums">
                            <p className="font-medium text-[#1f1f1f]">
                              {formatINR(calc.grossSalary)}
                            </p>
                            {row.additions.length > 0 && (
                              <p className="text-[11.5px] text-[#0c6b3a]">
                                +{formatINR(calc.extraAdditions)} bonus/add.
                              </p>
                            )}
                          </td>

                          <td className="px-3 py-3.5 align-middle">
                            {row.configuredAdvance > 0 || row.advanceAmount > 0 ? (
                              <div className="flex flex-col gap-1">
                                <span
                                  className={`text-[12.5px] font-medium tabular-nums ${
                                    row.advanceSkipped
                                      ? 'line-through text-[#9aa0a6]'
                                      : 'text-[#1f1f1f]'
                                  }`}
                                >
                                  {formatINR(row.advanceAmount)}
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateRow(emp, { advanceSkipped: !row.advanceSkipped })
                                  }
                                  className={`inline-flex w-fit items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium transition-colors ${
                                    row.advanceSkipped
                                      ? 'bg-[#fef7e0] text-[#9a6700] hover:bg-[#feefc3]'
                                      : 'bg-[#f0f4f9] text-[#444746] hover:bg-[#e2e8f0]'
                                  }`}
                                >
                                  {row.advanceSkipped ? (
                                    <>
                                      <PlayCircle className="h-3 w-3" aria-hidden="true" />
                                      <span>Held · Resume</span>
                                    </>
                                  ) : (
                                    <>
                                      <PauseCircle className="h-3 w-3" aria-hidden="true" />
                                      <span>Hold this month</span>
                                    </>
                                  )}
                                </button>
                              </div>
                            ) : (
                              <span className="text-[12px] text-[#9aa0a6]">None</span>
                            )}
                          </td>

                          <td className="px-3 py-3.5 text-right align-middle text-[#b3261e] tabular-nums">
                            {formatINR(calc.totalDeductions)}
                          </td>

                          <td className="px-3 py-3.5 text-right align-middle font-semibold text-[#0b57d0] tabular-nums">
                            {formatINR(calc.netSalary)}
                          </td>

                          <td className="px-3 py-3.5 align-middle">
                            <input
                              type="text"
                              value={row.transactionId}
                              onChange={(e) => updateRow(emp, { transactionId: e.target.value })}
                              placeholder="UTR / Ref No."
                              className="h-8 w-36 rounded-lg border border-[#dce2ea] px-2.5 font-mono text-[12px] outline-none focus:border-[#0b57d0]"
                            />
                          </td>

                          <td className="px-3 py-3.5 align-middle">
                            <button
                              type="button"
                              onClick={() => cycleModerationStatus(emp)}
                              title="Click to cycle moderation status (Pending → Approved → Flagged)"
                              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11.5px] font-medium whitespace-nowrap transition-colors ${
                                modState === 'approved'
                                  ? 'bg-[#e6f4ea] text-[#0c6b3a] hover:bg-[#d2ebd9]'
                                  : modState === 'flagged'
                                  ? 'bg-[#fce8e6] text-[#b3261e] hover:bg-[#f6d0cc]'
                                  : 'bg-[#f0f4f9] text-[#444746] hover:bg-[#e2e8f0]'
                              }`}
                            >
                              {modState === 'approved' && (
                                <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                              )}
                              {modState === 'flagged' && (
                                <Flag className="h-3 w-3" aria-hidden="true" />
                              )}
                              <span className="capitalize">{modState}</span>
                            </button>
                            {row.moderationNote && (
                              <p
                                className="mt-1 max-w-[170px] truncate text-[11px] text-[#7c231c]"
                                title={row.moderationNote}
                              >
                                {row.moderationNote}
                              </p>
                            )}
                          </td>

                          <td className="px-4 py-3.5 text-right align-middle">
                            <div className="flex items-center justify-end gap-1">
                              <button
                                type="button"
                                onClick={() => openEditModal(emp)}
                                title="Edit additions, deductions & breakdown"
                                className="flex h-8 w-8 items-center justify-center rounded-full text-[#444746] hover:bg-[#f0f4f9] hover:text-[#0b57d0]"
                              >
                                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setPreviewState({ employee: emp, payslip: previewPs })}
                                title="Preview payslip"
                                className="flex h-8 w-8 items-center justify-center rounded-full text-[#444746] hover:bg-[#f0f4f9] hover:text-[#0b57d0]"
                              >
                                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                              <a
                                href={buildWhatsAppHref(emp.whatsapp || emp.phone, shareMsg)}
                                target="_blank"
                                rel="noopener noreferrer"
                                title="Send payslip summary on WhatsApp"
                                className="flex h-8 w-8 items-center justify-center rounded-full text-[#137333] hover:bg-[#e6f4ea]"
                              >
                                <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                              </a>
                              <a
                                href={buildMailtoHref(
                                  emp.companyEmail || emp.email,
                                  `Payslip for ${monthLabel} — ${previewPs.entityLegalName || emp.entity}`,
                                  shareMsg
                                )}
                                title="Email payslip summary"
                                className="flex h-8 w-8 items-center justify-center rounded-full text-[#0b57d0] hover:bg-[#e8f0fe]"
                              >
                                <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                              </a>
                              {canGenerate && (
                                <button
                                  type="button"
                                  disabled={Boolean(singlePushBlockedReason)}
                                  onClick={() => {
                                    if (singlePushBlockedReason) {
                                      showToast(singlePushBlockedReason);
                                      return;
                                    }
                                    onGenerateSinglePayslip(emp.id, previewPs);
                                    showToast(`Saved Pending ${monthLabel} payslip for ${getFullName(emp)}`);
                                  }}
                                  title={
                                    singlePushBlockedReason ||
                                    'Generate & push single Pending payslip to profile'
                                  }
                                  className="ml-1 h-7 rounded-full bg-[#e8f0fe] px-2.5 text-[11.5px] font-medium text-[#0b57d0] hover:bg-[#d3e3fd] disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap"
                                >
                                  {alreadyPaidThisMonth ? 'Exists' : 'Push 1'}
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                          );
                        }),
                      ])}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      ) : (
        /* Saved Payroll Runs History — Payment Confirmation, Locking & Controlled Reversals */
        <section className="space-y-4">
          {payrollRuns.length === 0 ? (
            <div className="rounded-[20px] border border-[#e5e8ec] bg-white px-6 py-14 text-center">
              <p className="font-display text-[17px] font-medium text-[#1f1f1f]">
                No payroll runs saved yet
              </p>
              <p className="mt-1 text-[13.5px] text-[#5f6368]">
                Approve payroll records and click &ldquo;Verify &amp; Push (Pending)&rdquo; to archive runs here for payment confirmation and month locking.
              </p>
            </div>
          ) : (
            payrollRuns.map((run) => {
              const isExpanded = expandedRunId === run.id;
              const runStatus = run.status || 'Pending';
              const isReversed = runStatus === 'Reversed';
              const isPaid = runStatus === 'Paid';
              const isLocked = Boolean(run.locked);
              const runItems = run.entries
                .map((entry) => {
                  const emp = employees.find((e) => e.id === entry.employeeId);
                  const ps = emp?.payslips.find(
                    (p) => p.id === entry.payslipId || p.runId === run.id
                  );
                  return emp && ps ? { employee: emp, payslip: ps } : null;
                })
                .filter((x): x is { employee: Employee; payslip: PayslipRecord } => Boolean(x));

              return (
                <article
                  key={run.id}
                  className={`overflow-hidden rounded-[20px] border bg-white ${
                    isReversed ? 'border-[#f2c4c0] opacity-80' : 'border-[#e5e8ec]'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-4 p-5">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-display text-[17px] font-semibold text-[#1f1f1f]">
                          {run.entityName} · {run.month}
                        </h3>
                        <span
                          className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                            isReversed
                              ? 'bg-[#fce8e6] text-[#b3261e]'
                              : isPaid
                              ? 'bg-[#e6f4ea] text-[#0c6b3a]'
                              : 'bg-[#fef7e0] text-[#9a6700]'
                          }`}
                        >
                          {runStatus}
                        </span>
                        {isLocked && !isReversed && (
                          <span className="inline-flex items-center gap-1 rounded-md bg-[#f0f4f9] px-2 py-0.5 text-[11px] font-semibold text-[#444746]">
                            <Lock className="h-3 w-3" aria-hidden="true" />
                            Locked
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-[13px] text-[#5f6368] tabular-nums">
                        Pay Date {formatDisplayPayDate(run.payDate)} · {run.employeeCount} employees · Pushed by {run.createdBy}
                      </p>
                      {isPaid && run.paymentConfirmedBy && (
                        <p className="mt-0.5 text-[12px] text-[#0c6b3a] tabular-nums">
                          Paid via {run.paymentMode || 'Bank Transfer'}
                          {run.paymentBatchRef ? ` · Batch/UTR: ${run.paymentBatchRef}` : ''} · Confirmed by {run.paymentConfirmedBy}
                        </p>
                      )}
                      {isReversed && run.reversalReason && (
                        <p className="mt-0.5 text-[12px] text-[#b3261e]">
                          Reversed by {run.reversedBy || 'Admin'}: {run.reversalReason}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                      <div className="mr-1 text-right tabular-nums">
                        <p className="text-[11.5px] text-[#5f6368]">Total Net</p>
                        <p className="font-display text-[18px] font-semibold text-[#0b57d0]">
                          {formatINRWithPaise(run.totalNet)}
                        </p>
                      </div>

                      {!isPaid && !isReversed && canGenerate && onConfirmRunPayment && (
                        <button
                          type="button"
                          onClick={() => openConfirmPaymentModal(run)}
                          className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#0c6b3a] px-3.5 text-[12.5px] font-medium text-white hover:bg-[#09532d] whitespace-nowrap"
                        >
                          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Confirm Payment</span>
                        </button>
                      )}

                      {!isReversed && onToggleLockRun && (isLocked ? canUnlockPayroll : canGenerate) && (
                        <button
                          type="button"
                          onClick={() => {
                            onToggleLockRun(run.id, !isLocked);
                            showToast(
                              isLocked
                                ? `Unlocked ${run.entityName} (${run.month})`
                                : `Locked ${run.entityName} (${run.month})`
                            );
                          }}
                          className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#d6dce4] bg-white px-3 text-[12.5px] font-medium text-[#444746] hover:bg-[#f0f4f9] whitespace-nowrap"
                        >
                          {isLocked ? (
                            <>
                              <Unlock className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Unlock</span>
                            </>
                          ) : (
                            <>
                              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Lock Month</span>
                            </>
                          )}
                        </button>
                      )}

                      {!isReversed && canGenerate && onReverseRun && (
                        <button
                          type="button"
                          onClick={() => {
                            setReverseRunTarget(run);
                            setReverseReason('');
                          }}
                          className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#f2c4c0] bg-[#fef7f6] px-3 text-[12.5px] font-medium text-[#b3261e] hover:bg-[#fce8e6] whitespace-nowrap"
                        >
                          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Reverse</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => exportBankCsv(run.entityName, run.month, runItems)}
                        className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#d6dce4] px-3 text-[12.5px] font-medium text-[#444746] hover:bg-[#f0f4f9] whitespace-nowrap"
                      >
                        <Download className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>CSV</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setExpandedRunId(isExpanded ? null : run.id)}
                        className="inline-flex h-9 items-center gap-1 rounded-full bg-[#f0f4f9] px-3.5 text-[12.5px] font-medium text-[#1f1f1f] hover:bg-[#e2e8f0] whitespace-nowrap"
                      >
                        <span>{isExpanded ? 'Hide' : 'Details'}</span>
                        {isExpanded ? (
                          <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="border-t border-[#eceff3] bg-[#fafbfd] divide-y divide-[#eceff3]">
                      {runItems.map(({ employee, payslip }) => {
                        const msg = buildPayslipShareMessage(employee, payslip);
                        const entryPending = payslip.status === 'Pending';
                        const entryPaid = payslip.status === 'Paid';
                        return (
                          <div
                            key={payslip.id}
                            className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-[13px]"
                          >
                            <div className="flex flex-wrap items-center gap-2 min-w-0">
                              <span className="font-medium text-[#1f1f1f]">
                                {getFullName(employee)}
                              </span>
                              <span className="font-mono text-[12px] text-[#5f6368] tabular-nums">
                                {employee.squadId}
                              </span>
                              <span
                                className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                                  entryPaid
                                    ? 'bg-[#e6f4ea] text-[#0c6b3a]'
                                    : entryPending
                                    ? 'bg-[#fef7e0] text-[#9a6700]'
                                    : 'bg-[#fce8e6] text-[#b3261e]'
                                }`}
                              >
                                {payslip.status}
                              </span>
                              {payslip.transactionId && (
                                <span className="font-mono text-[11.5px] text-[#5f6368]">
                                  UTR: {payslip.transactionId}
                                </span>
                              )}
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-semibold text-[#0b57d0] tabular-nums mr-1">
                                {formatINRWithPaise(payslip.netSalary)}
                              </span>
                              {entryPending && canGenerate && onUpdateSinglePayslipPayment && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (payslip.transactionId) {
                                      onUpdateSinglePayslipPayment({
                                        employeeId: employee.id,
                                        payslipId: payslip.id,
                                        status: 'Paid',
                                        transactionId: payslip.transactionId,
                                        paymentMode: payslip.paymentMode || 'Bank Transfer (NEFT/RTGS)',
                                        payDate: payslip.payDate,
                                      });
                                      showToast(`Marked ${getFullName(employee)}'s payslip as Paid`);
                                    } else {
                                      setSinglePayUtr('');
                                      setSinglePayMode(payslip.paymentMode || 'Bank Transfer (NEFT/RTGS)');
                                      setSinglePayEditorOpen(true);
                                      setPreviewState({ employee, payslip });
                                    }
                                  }}
                                  className="inline-flex h-7 items-center gap-1 rounded-full bg-[#0c6b3a] px-2.5 text-[11.5px] font-medium text-white hover:bg-[#09532d] whitespace-nowrap"
                                >
                                  <Check className="h-3 w-3" aria-hidden="true" />
                                  <span>Mark Paid</span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  setSinglePayUtr(payslip.transactionId || '');
                                  setSinglePayMode(payslip.paymentMode || 'Bank Transfer (NEFT/RTGS)');
                                  setSinglePayEditorOpen(false);
                                  setPreviewState({ employee, payslip });
                                }}
                                className="inline-flex h-7 items-center gap-1 rounded-full bg-white border border-[#d6dce4] px-2.5 text-[12px] font-medium text-[#1f1f1f] hover:bg-[#f0f4f9]"
                              >
                                <Eye className="h-3 w-3" aria-hidden="true" />
                                <span>View</span>
                              </button>
                              <a
                                href={buildWhatsAppHref(employee.whatsapp || employee.phone, msg)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex h-7 items-center gap-1 rounded-full bg-[#e6f4ea] px-2.5 text-[12px] font-medium text-[#137333]"
                              >
                                <MessageCircle className="h-3 w-3" aria-hidden="true" />
                                <span>WhatsApp</span>
                              </a>
                              <a
                                href={buildMailtoHref(
                                  employee.companyEmail || employee.email,
                                  `Payslip for ${payslip.month}`,
                                  msg
                                )}
                                className="inline-flex h-7 items-center gap-1 rounded-full bg-[#e8f0fe] px-2.5 text-[12px] font-medium text-[#0b57d0]"
                              >
                                <Mail className="h-3 w-3" aria-hidden="true" />
                                <span>Email</span>
                              </a>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </article>
              );
            })
          )}
        </section>
      )}

      {/* Edit Employee Payroll Line Items Modal */}
      <AnimatePresence>
        {editDraft && editingEmployee && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setEditingRowId(null)}
              className="fixed inset-0 bg-[#1f1f1f]/40"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              className="relative z-10 max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-[24px] border border-[#e5e8ec] bg-white p-6 shadow-[0_16px_48px_rgba(31,31,31,0.18)]"
            >
              <div className="flex items-start justify-between gap-4 border-b border-[#eceff3] pb-4">
                <div>
                  <h2 className="font-display text-[20px] font-medium text-[#1f1f1f]">
                    Edit Payroll · {getFullName(editingEmployee)}
                  </h2>
                  <p className="text-[13px] text-[#5f6368] tabular-nums">
                    {editingEmployee.squadId} · {monthLabel}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingRowId(null)}
                  className="flex h-9 w-9 items-center justify-center rounded-full text-[#444746] hover:bg-[#f0f4f9]"
                  aria-label="Close"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <div className="mt-5 space-y-5">
                {/* Base Earnings */}
                <div>
                  <p className="text-[12px] font-semibold uppercase tracking-[0.04em] text-[#5f6368]">
                    Core Earnings
                  </p>
                  <label className="mt-2 block text-[12px] font-medium text-[#5f6368]">Gross Salary (₹, before additions)
                    <input type="number" min={0} value={grossOf(editDraft)} onChange={e=>{const {grossSalary,...next}=withGross(editDraft,Number(e.target.value)||0,payrollDefaults);setEditDraft(next);}} className="mt-1 h-9 w-full rounded-xl border border-[#dce2ea] px-3 text-[13.5px] tabular-nums outline-none focus:border-[#0b57d0]"/>
                  </label>
                  <div className="mt-2.5 grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div>
                      <label className="text-[12px] font-medium text-[#5f6368]">Basic (₹)</label>
                      <input
                        type="number"
                        min={0}
                        value={editDraft.basicSalary}
                        onChange={(e) =>
                          setEditDraft(editEarnings(editDraft,'basicSalary',Number(e.target.value)||0,payrollDefaults))
                        }
                        className="mt-1 h-9 w-full rounded-xl border border-[#dce2ea] px-3 text-[13.5px] tabular-nums outline-none focus:border-[#0b57d0]"
                      />
                    </div>
                    <div>
                      <label className="text-[12px] font-medium text-[#5f6368]">HRA (₹)</label>
                      <input
                        type="number"
                        min={0}
                        value={editDraft.hra}
                        onChange={(e) =>
                          setEditDraft(editEarnings(editDraft,'hra',Number(e.target.value)||0,payrollDefaults))
                        }
                        className="mt-1 h-9 w-full rounded-xl border border-[#dce2ea] px-3 text-[13.5px] tabular-nums outline-none focus:border-[#0b57d0]"
                      />
                    </div>
                    <div>
                      <label className="text-[12px] font-medium text-[#5f6368]">
                        DA / Other Allowances (₹)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={editDraft.otherAllowances}
                        onChange={(e) =>
                          setEditDraft(editEarnings(editDraft,'otherAllowances',Number(e.target.value)||0,payrollDefaults))
                        }
                        className="mt-1 h-9 w-full rounded-xl border border-[#dce2ea] px-3 text-[13.5px] tabular-nums outline-none focus:border-[#0b57d0]"
                      />
                    </div>
                  </div>
                </div>

                {/* Custom Additions (e.g. Diwali Bonus) */}
                <div className="rounded-2xl border border-[#e5e8ec] bg-[#f8fafd] p-4">
                  <p className="text-[12.5px] font-semibold text-[#1f1f1f]">
                    Custom Additions (e.g., Diwali Bonus, Incentives)
                  </p>
                  <div className="mt-2.5 space-y-2">
                    {editDraft.additions.map((item) => (
                      <div key={item.id} className="flex items-center justify-between gap-2 text-[13px]">
                        <span className="font-medium text-[#1f1f1f]">{item.label}</span>
                        <div className="flex items-center gap-2">
                          <span className="tabular-nums font-semibold text-[#0c6b3a]">
                            +{formatINR(item.amount)}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setEditDraft({
                                ...editDraft,
                                additions: editDraft.additions.filter((a) => a.id !== item.id),
                              })
                            }
                            className="text-[#5f6368] hover:text-[#b3261e]"
                            aria-label={`Remove ${item.label}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <input
                      type="text"
                      value={newAddLabel}
                      onChange={(e) => setNewAddLabel(e.target.value)}
                      placeholder="Label (e.g. Diwali Bonus)"
                      className="h-9 flex-1 min-w-[140px] rounded-xl border border-[#dce2ea] bg-white px-3 text-[13px] outline-none focus:border-[#0b57d0]"
                    />
                    <input
                      type="number"
                      min={0}
                      value={newAddAmount}
                      onChange={(e) => setNewAddAmount(e.target.value)}
                      placeholder="Amount ₹"
                      className="h-9 w-28 rounded-xl border border-[#dce2ea] bg-white px-3 text-[13px] tabular-nums outline-none focus:border-[#0b57d0]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const amt = Number(newAddAmount) || 0;
                        if (!newAddLabel.trim() || amt <= 0) return;
                        setEditDraft({
                          ...editDraft,
                          additions: [
                            ...editDraft.additions,
                            { id: `add-${Date.now()}`, label: newAddLabel.trim(), amount: amt },
                          ],
                        });
                        setNewAddLabel('');
                        setNewAddAmount('');
                      }}
                      className="inline-flex h-9 items-center gap-1 rounded-full bg-[#1f1f1f] px-3.5 text-[12.5px] font-medium text-white hover:bg-[#333]"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Add</span>
                    </button>
                  </div>
                </div>

                {/* Deductions */}
                <div>
                  <p className="text-[12px] font-semibold uppercase tracking-[0.04em] text-[#5f6368]">
                    Statutory &amp; Deductions
                  </p>
                  <div className="mt-2"><PayrollPfControl value={editDraft} onChange={setEditDraft} policy={payrollDefaults} monthlyOnly/></div>
                  <div className="mt-2.5 grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <div>
                      <label className="text-[12px] font-medium text-[#5f6368]">TDS / Tax (₹)</label>
                      <input
                        type="number"
                        min={0}
                        value={editDraft.tds}
                        onChange={(e) =>
                          setEditDraft({ ...editDraft, tds: Number(e.target.value) || 0 })
                        }
                        className="mt-1 h-9 w-full rounded-xl border border-[#dce2ea] px-3 text-[13.5px] tabular-nums outline-none focus:border-[#0b57d0]"
                      />
                    </div>
                    <div>
                      <label className="text-[12px] font-medium text-[#5f6368]">Employee PF (₹)</label>
                      <input
                        type="number"
                        min={0}
                        disabled={!isPfEnabled(editDraft)}
                        value={isPfEnabled(editDraft)?editDraft.employeePf:0}
                        onChange={(e) =>
                          setEditDraft(editPf(editDraft,'employeePf',Number(e.target.value)||0))
                        }
                        className="mt-1 h-9 w-full rounded-xl border border-[#dce2ea] px-3 text-[13.5px] tabular-nums outline-none focus:border-[#0b57d0]"
                      />
                    </div>
                    <div>
                      <label className="text-[12px] font-medium text-[#5f6368]">Employer PF (₹)</label>
                      <input
                        type="number"
                        min={0}
                        disabled={!isPfEnabled(editDraft)}
                        value={isPfEnabled(editDraft)?editDraft.employerPf:0}
                        onChange={(e) =>
                          setEditDraft(editPf(editDraft,'employerPf',Number(e.target.value)||0))
                        }
                        className="mt-1 h-9 w-full rounded-xl border border-[#dce2ea] px-3 text-[13.5px] tabular-nums outline-none focus:border-[#0b57d0]"
                      />
                    </div>
                    <div>
                      <label className="text-[12px] font-medium text-[#5f6368]">PT (₹)</label>
                      <input
                        type="number"
                        min={0}
                        value={editDraft.pt}
                        onChange={(e) =>
                          setEditDraft({ ...editDraft, pt: Number(e.target.value) || 0 })
                        }
                        className="mt-1 h-9 w-full rounded-xl border border-[#dce2ea] px-3 text-[13.5px] tabular-nums outline-none focus:border-[#0b57d0]"
                      />
                    </div>
                  </div>
                </div>

                {/* Advance Override & Hold */}
                <div className="flex flex-wrap items-end gap-4 rounded-2xl border border-[#e5e8ec] p-4">
                  <div className="flex-1 min-w-[160px]">
                    <label className="text-[12px] font-medium text-[#5f6368]">
                      Salary Advance Deduction (₹)
                    </label>
                    <input
                      type="number"
                      min={0}
                      disabled={editDraft.advanceSkipped}
                      value={editDraft.advanceAmount}
                      onChange={(e) =>
                        setEditDraft({ ...editDraft, advanceAmount: Number(e.target.value) || 0 })
                      }
                      className="mt-1 h-9 w-full rounded-xl border border-[#dce2ea] px-3 text-[13.5px] tabular-nums outline-none focus:border-[#0b57d0] disabled:bg-[#f4f6f8] disabled:text-[#9aa0a6]"
                    />
                  </div>
                  <label className="flex h-9 cursor-pointer items-center gap-2 text-[13px] font-medium text-[#9a6700]">
                    <input
                      type="checkbox"
                      checked={editDraft.advanceSkipped}
                      onChange={(e) =>
                        setEditDraft({ ...editDraft, advanceSkipped: e.target.checked })
                      }
                      className="h-4 w-4 accent-[#9a6700]"
                    />
                    <span>Do not deduct advance this month</span>
                  </label>
                </div>

                {/* Custom Deductions */}
                <div className="rounded-2xl border border-[#e5e8ec] bg-[#fafbfd] p-4">
                  <p className="text-[12.5px] font-semibold text-[#1f1f1f]">
                    Custom Deductions (Optional)
                  </p>
                  <div className="mt-2 space-y-2">
                    {editDraft.customDeductions.map((item) => (
                      <div key={item.id} className="flex items-center justify-between gap-2 text-[13px]">
                        <span className="font-medium text-[#1f1f1f]">{item.label}</span>
                        <div className="flex items-center gap-2">
                          <span className="tabular-nums font-semibold text-[#b3261e]">
                            -{formatINR(item.amount)}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setEditDraft({
                                ...editDraft,
                                customDeductions: editDraft.customDeductions.filter(
                                  (d) => d.id !== item.id
                                ),
                              })
                            }
                            className="text-[#5f6368] hover:text-[#b3261e]"
                            aria-label={`Remove ${item.label}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <input
                      type="text"
                      value={newDedLabel}
                      onChange={(e) => setNewDedLabel(e.target.value)}
                      placeholder="Label (e.g. Damage Recovery)"
                      className="h-9 flex-1 min-w-[140px] rounded-xl border border-[#dce2ea] bg-white px-3 text-[13px] outline-none focus:border-[#0b57d0]"
                    />
                    <input
                      type="number"
                      min={0}
                      value={newDedAmount}
                      onChange={(e) => setNewDedAmount(e.target.value)}
                      placeholder="Amount ₹"
                      className="h-9 w-28 rounded-xl border border-[#dce2ea] bg-white px-3 text-[13px] tabular-nums outline-none focus:border-[#0b57d0]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const amt = Number(newDedAmount) || 0;
                        if (!newDedLabel.trim() || amt <= 0) return;
                        setEditDraft({
                          ...editDraft,
                          customDeductions: [
                            ...editDraft.customDeductions,
                            { id: `ded-${Date.now()}`, label: newDedLabel.trim(), amount: amt },
                          ],
                        });
                        setNewDedLabel('');
                        setNewDedAmount('');
                      }}
                      className="inline-flex h-9 items-center gap-1 rounded-full bg-[#1f1f1f] px-3.5 text-[12.5px] font-medium text-white hover:bg-[#333]"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Add</span>
                    </button>
                  </div>
                </div>

                {/* Payment & Moderation Metadata */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className="text-[12px] font-medium text-[#5f6368]">
                      Transaction ID / UTR
                    </label>
                    <input
                      type="text"
                      value={editDraft.transactionId}
                      onChange={(e) =>
                        setEditDraft({ ...editDraft, transactionId: e.target.value })
                      }
                      placeholder="e.g. HDFCN2026111044821"
                      className="mt-1 h-9 w-full rounded-xl border border-[#dce2ea] px-3 font-mono text-[13px] outline-none focus:border-[#0b57d0]"
                    />
                  </div>
                  <div>
                    <label className="text-[12px] font-medium text-[#5f6368]">Payout Status</label>
                    <div className="mt-1 flex h-9 items-center rounded-xl border border-[#dce2ea] bg-[#f8fafd] px-3 text-[12px] font-medium text-[#9a6700]">
                      {editDraft.transactionId.trim()
                        ? 'UTR Saved · Click Mark Paid in Saved Runs'
                        : 'Pending (Mark Paid in Saved Runs)'}
                    </div>
                  </div>
                  <div>
                    <label className="text-[12px] font-medium text-[#5f6368]">Moderation</label>
                    <select
                      value={editDraft.moderationStatus || 'pending'}
                      onChange={(e) =>
                        setEditDraft({
                          ...editDraft,
                          moderationStatus: e.target.value as ModerationState,
                        })
                      }
                      className="mt-1 h-9 w-full rounded-xl border border-[#dce2ea] bg-white px-3 text-[13px] outline-none focus:border-[#0b57d0]"
                    >
                      <option value="pending">Pending Review</option>
                      <option value="approved">Approved</option>
                      <option value="flagged">Flagged</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="text-[12px] font-medium text-[#5f6368]">
                    Moderation / Approval Note
                  </label>
                  <input
                    type="text"
                    value={editDraft.moderationNote || ''}
                    onChange={(e) =>
                      setEditDraft({ ...editDraft, moderationNote: e.target.value })
                    }
                    placeholder="Reason for flag, bonus approval note, or LOP clarification..."
                    className="mt-1 h-9 w-full rounded-xl border border-[#dce2ea] px-3 text-[13px] outline-none focus:border-[#0b57d0]"
                  />
                </div>

                {/* Live Modal Summary */}
                {(() => {
                  const calc = computePayrollRowTotals(editDraft);
                  return (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#f2fbf5] border border-[#cdebd6] px-4 py-3 text-[13px]">
                      <span className="text-[#2d5a3f] tabular-nums">
                        Gross {formatINR(calc.grossSalary)} − Deductions {formatINR(calc.totalDeductions)}
                        {calc.lopDeduction > 0 ? ` (incl. LOP ${formatINR(calc.lopDeduction)})` : ''}
                      </span>
                      <span className="font-display text-[18px] font-bold text-[#0c6b3a] tabular-nums">
                        Net {formatINRWithPaise(calc.netSalary)}
                      </span>
                    </div>
                  );
                })()}
              </div>

              <div className="mt-6 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setEditingRowId(null)}
                  className="h-10 rounded-full px-5 text-[13.5px] font-medium text-[#444746] hover:bg-[#f0f4f9]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={saveEditModal}
                  className="h-10 rounded-full bg-[#0b57d0] px-6 text-[13.5px] font-medium text-white hover:bg-[#0842a0]"
                >
                  Apply Changes
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Verify & Push Confirmation Modal */}
      <AnimatePresence>
        {verifyOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setVerifyOpen(false)}
              className="fixed inset-0 bg-[#1f1f1f]/40"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="relative z-10 w-full max-w-md rounded-[24px] border border-[#e5e8ec] bg-white p-6 shadow-[0_16px_48px_rgba(31,31,31,0.18)]"
            >
              <h2 className="font-display text-[20px] font-medium text-[#1f1f1f]">
                Verify &amp; Push Payroll
              </h2>
              <p className="mt-1 text-[13.5px] text-[#5f6368]">
                Confirm pushing <strong>{monthLabel}</strong> payslips for{' '}
                <strong>{selectedEntityName}</strong> directly into each employee&rsquo;s profile.
              </p>

              <dl className="mt-4 space-y-2 rounded-2xl bg-[#f8fafd] border border-[#e5e8ec] p-4 text-[13.5px]">
                <div className="flex justify-between">
                  <dt className="text-[#5f6368]">Selected Employees</dt>
                  <dd className="font-semibold text-[#1f1f1f] tabular-nums">
                    {selectedSummary.count}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[#5f6368]">Payment Date</dt>
                  <dd className="font-medium text-[#1f1f1f] tabular-nums">
                    {formatDisplayPayDate(payDate)}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[#5f6368]">Gross Earnings</dt>
                  <dd className="font-medium text-[#1f1f1f] tabular-nums">
                    {formatINRWithPaise(selectedSummary.gross)}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[#5f6368]">Total Deductions</dt>
                  <dd className="font-medium text-[#b3261e] tabular-nums">
                    {formatINRWithPaise(selectedSummary.deductions)}
                  </dd>
                </div>
                <div className="flex justify-between border-t border-[#e5e8ec] pt-2">
                  <dt className="font-semibold text-[#1f1f1f]">Total Net Payable</dt>
                  <dd className="font-display text-[17px] font-bold text-[#0b57d0] tabular-nums">
                    {formatINRWithPaise(selectedSummary.net)}
                  </dd>
                </div>
              </dl>

              <p className="mt-3 rounded-xl border border-[#f6d99a] bg-[#fef7e0] px-3 py-2 text-[12px] text-[#7c5100]">
                All generated payslips start as <strong>Pending</strong>. After bank disbursement, confirm payment in <strong>Saved Runs</strong> to mark salaries as Paid and lock the month.
              </p>

              {selectedSummary.skippedAdvances > 0 && (
                <p className="mt-3 text-[12.5px] text-[#9a6700]">
                  {selectedSummary.skippedAdvances} advance deduction
                  {selectedSummary.skippedAdvances === 1 ? '' : 's'} marked on hold — their advance balances will remain untouched.
                </p>
              )}

              <div className="mt-6 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setVerifyOpen(false)}
                  className="h-10 rounded-full px-5 text-[13.5px] font-medium text-[#444746] hover:bg-[#f0f4f9]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmPush}
                  className="h-10 rounded-full bg-[#0b57d0] px-6 text-[13.5px] font-medium text-white hover:bg-[#0842a0]"
                >
                  Push as Pending
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Payment Confirmation Modal (Required before marking Paid) */}
      <AnimatePresence>
        {confirmPayRun && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setConfirmPayRun(null)}
              className="fixed inset-0 bg-[#1f1f1f]/45"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="relative z-10 w-full max-w-md rounded-[24px] border border-[#e5e8ec] bg-white p-6 shadow-[0_16px_48px_rgba(31,31,31,0.18)]"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-display text-[20px] font-medium text-[#1f1f1f]">
                    Confirm Salary Payment
                  </h2>
                  <p className="mt-1 text-[13px] text-[#5f6368]">
                    {confirmPayRun.entityName} · {confirmPayRun.month} ({confirmPayRun.employeeCount} employees ·{' '}
                    <strong className="tabular-nums text-[#0c6b3a]">
                      {formatINRWithPaise(confirmPayRun.totalNet)}
                    </strong>
                    )
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setConfirmPayRun(null)}
                  className="flex h-8 w-8 items-center justify-center rounded-full text-[#5f6368] hover:bg-[#f0f4f9]"
                  aria-label="Close"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <div className="mt-4 space-y-3.5">
                <div>
                  <label className="text-[12px] font-medium text-[#5f6368]">Payment Mode</label>
                  <select
                    value={confirmPayMode}
                    onChange={(e) => setConfirmPayMode(e.target.value)}
                    className="mt-1 h-10 w-full rounded-xl border border-[#dce2ea] bg-white px-3 text-[13.5px] outline-none focus:border-[#0b57d0]"
                  >
                    <option value="Bank Transfer (NEFT/RTGS)">Bank Transfer (NEFT/RTGS)</option>
                    <option value="IMPS">IMPS Instant Transfer</option>
                    <option value="UPI">UPI Corporate Payout</option>
                    <option value="Cheque">Cheque / DD</option>
                    <option value="Cash">Cash</option>
                  </select>
                </div>

                <div>
                  <label className="text-[12px] font-medium text-[#5f6368]">
                    Bank Batch Reference / UTR Number *
                  </label>
                  <input
                    type="text"
                    value={confirmPayRef}
                    onChange={(e) => setConfirmPayRef(e.target.value)}
                    placeholder="e.g. HDFCBATCH202612050091"
                    className="mt-1 h-10 w-full rounded-xl border border-[#dce2ea] px-3 font-mono text-[13px] outline-none focus:border-[#0b57d0]"
                  />
                </div>

                <div>
                  <label className="text-[12px] font-medium text-[#5f6368]">
                    Actual Disbursement Date
                  </label>
                  <input
                    type="date"
                    value={confirmPayDate}
                    onChange={(e) => setConfirmPayDate(e.target.value)}
                    className="mt-1 h-10 w-full rounded-xl border border-[#dce2ea] px-3 text-[13.5px] tabular-nums outline-none focus:border-[#0b57d0]"
                  />
                </div>

                <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-[#cdebd6] bg-[#f2fbf5] p-3 text-[12.5px] text-[#0c6b3a]">
                  <input
                    type="checkbox"
                    checked={confirmPayChecked}
                    onChange={(e) => setConfirmPayChecked(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-[#0c6b3a]"
                  />
                  <span>
                    I confirm bank funds have been disbursed. This will mark all payslips in this run as <strong>Paid</strong> and <strong>lock {confirmPayRun.month}</strong>.
                  </span>
                </label>
              </div>

              <div className="mt-5 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmPayRun(null)}
                  className="h-10 rounded-full px-5 text-[13.5px] font-medium text-[#444746] hover:bg-[#f0f4f9]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!confirmPayRef.trim() || !confirmPayChecked}
                  onClick={submitConfirmPayment}
                  className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#0c6b3a] px-5 text-[13.5px] font-medium text-white hover:bg-[#09532d] disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  <span>Mark Paid &amp; Lock Month</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Controlled Reversal & Correction Modal */}
      <AnimatePresence>
        {reverseRunTarget && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setReverseRunTarget(null)}
              className="fixed inset-0 bg-[#1f1f1f]/45"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="relative z-10 w-full max-w-md rounded-[24px] border border-[#f2c4c0] bg-white p-6 shadow-[0_16px_48px_rgba(31,31,31,0.18)]"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-display text-[20px] font-medium text-[#8c1d18]">
                    Reverse Payroll Run
                  </h2>
                  <p className="mt-1 text-[13px] text-[#5f6368]">
                    {reverseRunTarget.entityName} · {reverseRunTarget.month}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setReverseRunTarget(null)}
                  className="flex h-8 w-8 items-center justify-center rounded-full text-[#5f6368] hover:bg-[#f0f4f9]"
                  aria-label="Close"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <p className="mt-3 rounded-xl border border-[#f2c4c0] bg-[#fef7f6] p-3 text-[12.5px] text-[#8c1d18]">
                Reversing marks this run and all its linked payslips as <strong>Reversed</strong> (retained in audit history) and unlocks <strong>{reverseRunTarget.month}</strong> so you can generate a corrected payroll run.
              </p>

              <div className="mt-4">
                <label className="text-[12px] font-medium text-[#5f6368]">
                  Mandatory Audit Reason for Reversal / Correction *
                </label>
                <textarea
                  rows={3}
                  value={reverseReason}
                  onChange={(e) => setReverseReason(e.target.value)}
                  placeholder="e.g. Incorrect LOP count for 2 employees; re-issuing corrected payslips..."
                  className="mt-1 w-full rounded-xl border border-[#dce2ea] p-3 text-[13px] outline-none focus:border-[#b3261e]"
                />
              </div>

              <div className="mt-5 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setReverseRunTarget(null)}
                  className="h-10 rounded-full px-5 text-[13.5px] font-medium text-[#444746] hover:bg-[#f0f4f9]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!reverseReason.trim()}
                  onClick={submitReversal}
                  className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#b3261e] px-5 text-[13.5px] font-medium text-white hover:bg-[#8c1d18] disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  <span>Confirm Reversal</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Payslip Preview Modal */}
      <AnimatePresence>
        {previewState && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setPreviewState(null)}
              className="fixed inset-0 bg-[#1f1f1f]/45 print:hidden"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="relative z-10 flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-[24px] bg-white shadow-[0_20px_56px_rgba(31,31,31,0.22)] print:max-h-none print:max-w-none print:rounded-none print:shadow-none"
            >
              <div className="flex items-center justify-between border-b border-[#eceff3] px-5 py-3.5 print:hidden">
                <div>
                  <h2 className="font-display text-[17px] font-medium text-[#1f1f1f]">
                    Payslip Preview · {previewState.payslip.month}
                  </h2>
                  <p className="text-[12.5px] text-[#5f6368]">
                    {getFullName(previewState.employee)} ({previewState.employee.squadId})
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPreviewState(null)}
                  className="flex h-9 w-9 items-center justify-center rounded-full text-[#444746] hover:bg-[#f0f4f9]"
                  aria-label="Close preview"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto bg-[#f4f6fa] p-4 sm:p-6 print:overflow-visible print:bg-white print:p-0">
                <PayslipDocument
                  payslip={previewState.payslip}
                  employee={previewState.employee}
                  entity={
                    entities.find(
                      (e) =>
                        e.name.toLowerCase() === previewState.employee.entity.toLowerCase()
                    ) || null
                  }
                  template={payslipTemplate}
                />
              </div>

              <div className="border-t border-[#eceff3] bg-white px-5 py-3.5 print:hidden space-y-3">
                {previewState.payslip.status !== 'Reversed' &&
                  canGenerate &&
                  onUpdateSinglePayslipPayment &&
                  singlePayEditorOpen && (
                    <div className="flex flex-wrap items-end gap-2.5 rounded-2xl border border-[#cdebd6] bg-[#f2fbf5] p-3">
                      <div className="min-w-[180px] flex-1">
                        <label className="text-[11px] font-semibold uppercase tracking-wide text-[#0c6b3a]">
                          Transaction ID / UTR *
                        </label>
                        <input
                          type="text"
                          value={singlePayUtr}
                          onChange={(e) => setSinglePayUtr(e.target.value)}
                          placeholder="e.g. HDFCN2026111044821"
                          className="mt-1 h-9 w-full rounded-xl border border-[#b7e1c4] bg-white px-3 font-mono text-[12.5px] outline-none focus:border-[#0c6b3a]"
                        />
                      </div>
                      <div className="min-w-[170px]">
                        <label className="text-[11px] font-semibold uppercase tracking-wide text-[#0c6b3a]">
                          Payment Mode
                        </label>
                        <select
                          value={singlePayMode}
                          onChange={(e) => setSinglePayMode(e.target.value)}
                          className="mt-1 h-9 w-full rounded-xl border border-[#b7e1c4] bg-white px-2.5 text-[12.5px] outline-none focus:border-[#0c6b3a]"
                        >
                          <option value="Bank Transfer (NEFT/RTGS)">Bank Transfer (NEFT/RTGS)</option>
                          <option value="IMPS">IMPS</option>
                          <option value="UPI">UPI</option>
                          <option value="Cheque">Cheque</option>
                          <option value="Cash">Cash</option>
                        </select>
                      </div>
                      <button
                        type="button"
                        disabled={!singlePayUtr.trim()}
                        onClick={() => {
                          const utr = singlePayUtr.trim();
                          if (!utr) return;
                          onUpdateSinglePayslipPayment({
                            employeeId: previewState.employee.id,
                            payslipId: previewState.payslip.id,
                            status: 'Paid',
                            transactionId: utr,
                            paymentMode: singlePayMode,
                            payDate: previewState.payslip.payDate || new Date().toISOString().slice(0, 10),
                          });
                          setPreviewState({
                            ...previewState,
                            payslip: {
                              ...previewState.payslip,
                              status: 'Paid',
                              transactionId: utr,
                              paymentMode: singlePayMode as PayslipRecord['paymentMode'],
                              paymentConfirmedAt: new Date().toISOString(),
                            },
                          });
                          setSinglePayEditorOpen(false);
                          showToast('Payslip marked as Paid');
                        }}
                        className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#0c6b3a] px-4 text-[12.5px] font-medium text-white hover:bg-[#09532d] disabled:opacity-45 whitespace-nowrap"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Confirm Paid</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setSinglePayEditorOpen(false)}
                        className="inline-flex h-9 items-center rounded-full px-3 text-[12.5px] font-medium text-[#444746] hover:bg-white"
                      >
                        Cancel
                      </button>
                    </div>
                  )}

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    {previewState.payslip.status === 'Pending' &&
                      canGenerate &&
                      onUpdateSinglePayslipPayment &&
                      !singlePayEditorOpen && (
                        <button
                          type="button"
                          onClick={() => {
                            setSinglePayUtr(previewState.payslip.transactionId || '');
                            setSinglePayMode(
                              previewState.payslip.paymentMode || 'Bank Transfer (NEFT/RTGS)'
                            );
                            setSinglePayEditorOpen(true);
                          }}
                          className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#0c6b3a] px-4 text-[13px] font-medium text-white hover:bg-[#09532d] whitespace-nowrap"
                        >
                          <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                          <span>Mark Paid / Update Status</span>
                        </button>
                      )}
                    {previewState.payslip.status === 'Paid' && (
                      <span className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#e6f4ea] px-3.5 text-[12.5px] font-semibold text-[#0c6b3a]">
                        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                        <span>Paid{previewState.payslip.transactionId ? ` · ${previewState.payslip.transactionId}` : ''}</span>
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-end gap-2">
                    {(() => {
                      const msg = buildPayslipShareMessage(
                        previewState.employee,
                        previewState.payslip
                      );
                      return (
                        <>
                          <a
                            href={buildWhatsAppHref(
                              previewState.employee.whatsapp || previewState.employee.phone,
                              msg
                            )}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#e6f4ea] px-4 text-[13px] font-medium text-[#137333] hover:bg-[#d2ebd9]"
                          >
                            <MessageCircle className="h-4 w-4" aria-hidden="true" />
                            <span>WhatsApp</span>
                          </a>
                          <a
                            href={buildMailtoHref(
                              previewState.employee.companyEmail || previewState.employee.email,
                              `Payslip for ${previewState.payslip.month} — ${previewState.payslip.entityLegalName || previewState.employee.entity}`,
                              msg
                            )}
                            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#e8f0fe] px-4 text-[13px] font-medium text-[#0b57d0] hover:bg-[#d3e3fd]"
                          >
                            <Mail className="h-4 w-4" aria-hidden="true" />
                            <span>Email</span>
                          </a>
                        </>
                      );
                    })()}
                    <button
                      type="button"
                      onClick={() => printSinglePayslip()}
                      className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#0b57d0] px-5 text-[13px] font-medium text-white hover:bg-[#0842a0]"
                    >
                      <Printer className="h-4 w-4" aria-hidden="true" />
                      <span>Print / Save PDF</span>
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

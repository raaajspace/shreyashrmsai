import {OptionalTdsField} from './OptionalTdsField';
import {NumberInput} from './NumberInput';
import {isPfEnabled} from '../utils/payrollDivision';
import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  Laptop,
  ReceiptText,
  Send,
} from 'lucide-react';
import type {
  Employee,
  EntityRecord,
  ManagedAsset,
  PayslipLineItem,
  PayslipRecord,
} from '../types/employee';
import {
  formatDate,
  formatINR,
  getFullName,
  getTotalOutstandingAdvance,
} from '../utils/hrms';
import {
  formatMonthInputToLabel,
  getCalendarDaysInMonth,
} from '../utils/payslipUtils';
import {
  computePayrollEligibility,
  hasActivePayslipForMonth,
} from '../utils/salarySheetUtils';

interface FinalSettlementTabProps {
  employees: Employee[];
  entities: EntityRecord[];
  selectedEntityName: string;
  managedAssets: ManagedAsset[];
  canGenerate: boolean;
  onGenerateFinalSettlement: (employeeId: string, payslip: PayslipRecord) => void;
  onPreviewPayslip: (employee: Employee, payslip: PayslipRecord) => void;
  onShowToast: (msg: string) => void;
}

interface FnFDraft {
  relievingDate: string;
  monthValue: string;
  leaveEncashmentDays: number;
  bonusOrGratuity: number;
  bonusLabel: string;
  noticePayAdjustment: number; // positive = payout, negative = recovery
  deductOutstandingAdvance: boolean;
  assetRecovery: number;
  tds?: number;
  otherDeduction: number;
  otherDeductionLabel: string;
  notes: string;
}

function defaultFnFDraft(emp: Employee): FnFDraft {
  const relieving =
    emp.exitDate && /^\d{4}-\d{2}-\d{2}$/.test(emp.exitDate)
      ? emp.exitDate
      : new Date().toISOString().slice(0, 10);
  return {
    relievingDate: relieving,
    monthValue: relieving.slice(0, 7),
    leaveEncashmentDays: 0,
    bonusOrGratuity: 0,
    bonusLabel: 'Gratuity / Ex-Gratia',
    noticePayAdjustment: 0,
    deductOutstandingAdvance: true,
    assetRecovery: 0,
    otherDeduction: 0,
    otherDeductionLabel: 'Other Settlement Deduction',
    notes: '',
  };
}

export function FinalSettlementTab({
  employees,
  entities,
  selectedEntityName,
  managedAssets,
  canGenerate,
  onGenerateFinalSettlement,
  onPreviewPayslip,
  onShowToast,
}: FinalSettlementTabProps) {
  const exitingEmployees = useMemo(() => {
    return employees.filter(
      (e) =>
        e.entity.toLowerCase() === selectedEntityName.toLowerCase() &&
        (e.status === 'Exit In Progress' ||
          e.status === 'Resigned' ||
          e.status === 'Terminated')
    );
  }, [employees, selectedEntityName]);

  const [selectedEmpId, setSelectedEmpId] = useState<string>(
    exitingEmployees[0]?.id || ''
  );
  const [draftsByEmp, setDraftsByEmp] = useState<Record<string, FnFDraft>>({});

  const activeEmp =
    exitingEmployees.find((e) => e.id === selectedEmpId) || exitingEmployees[0] || null;

  const draft: FnFDraft | null = activeEmp
    ? draftsByEmp[activeEmp.id] || defaultFnFDraft(activeEmp)
    : null;

  const updateDraft = (patch: Partial<FnFDraft>) => {
    if (!activeEmp) return;
    setDraftsByEmp((prev) => ({
      ...prev,
      [activeEmp.id]: {
        ...(prev[activeEmp.id] || defaultFnFDraft(activeEmp)),
        ...patch,
      },
    }));
  };

  const unreturnedAssets = useMemo(() => {
    if (!activeEmp) return [];
    return managedAssets.filter(
      (a) =>
        a.assignedEmployeeId === activeEmp.id &&
        a.status !== 'Available' &&
        a.status !== 'Retired'
    );
  }, [managedAssets, activeEmp]);

  const calculation = useMemo(() => {
    if (!activeEmp || !draft) return null;

    const totalDays = getCalendarDaysInMonth(draft.monthValue);
    const empWithRelieving = { ...activeEmp, exitDate: draft.relievingDate };
    const elig = computePayrollEligibility(empWithRelieving, draft.monthValue, totalDays);

    const basic = activeEmp.salaryConfig.basicSalary || 0;
    const hra = activeEmp.salaryConfig.hra || 0;
    const other = activeEmp.salaryConfig.otherAllowances || 0;
    const baseMonthly = basic + hra + other;
    const perDay = baseMonthly / Math.max(1, totalDays);

    const paidDays = elig.eligible ? elig.paidDays : 0;
    const lopDays = Math.max(0, totalDays - paidDays);
    const lopDeduction = !elig.eligible
      ? 0
      : lopDays >= totalDays
        ? baseMonthly
        : lopDays > 0
          ? Math.round(perDay * lopDays)
          : 0;

    const leaveEncashmentAmount = Math.round(
      Math.max(0, draft.leaveEncashmentDays) * perDay
    );
    const bonusAmount = Math.max(0, Math.round(draft.bonusOrGratuity || 0));
    const noticePayout = draft.noticePayAdjustment > 0 ? Math.round(draft.noticePayAdjustment) : 0;
    const noticeRecovery =
      draft.noticePayAdjustment < 0 ? Math.round(Math.abs(draft.noticePayAdjustment)) : 0;

    const outstandingAdvance = getTotalOutstandingAdvance(activeEmp);
    const advanceDeduction = draft.deductOutstandingAdvance ? outstandingAdvance : 0;
    const assetRecovery = Math.max(0, Math.round(draft.assetRecovery || 0));
    const otherDeduction = Math.max(0, Math.round(draft.otherDeduction || 0));

    const additions: PayslipLineItem[] = [];
    if (leaveEncashmentAmount > 0) {
      additions.push({
        id: 'fnf-leave',
        label: `Leave Encashment (${draft.leaveEncashmentDays} days)`,
        amount: leaveEncashmentAmount,
      });
    }
    if (bonusAmount > 0) {
      additions.push({
        id: 'fnf-bonus',
        label: draft.bonusLabel.trim() || 'Gratuity / Bonus',
        amount: bonusAmount,
      });
    }
    if (noticePayout > 0) {
      additions.push({
        id: 'fnf-notice-pay',
        label: 'Notice Period Payout',
        amount: noticePayout,
      });
    }

    const customDeductions: PayslipLineItem[] = [];
    if (noticeRecovery > 0) {
      customDeductions.push({
        id: 'fnf-notice-rec',
        label: 'Notice Period Recovery',
        amount: noticeRecovery,
      });
    }
    if (assetRecovery > 0) {
      customDeductions.push({
        id: 'fnf-asset-rec',
        label: 'Asset Damage / Unreturned Recovery',
        amount: assetRecovery,
      });
    }
    if (otherDeduction > 0) {
      customDeductions.push({
        id: 'fnf-other-ded',
        label: draft.otherDeductionLabel.trim() || 'Other Recovery',
        amount: otherDeduction,
      });
    }

    const empPf = elig.eligible && isPfEnabled(activeEmp.salaryConfig) ? activeEmp.salaryConfig.employeePf || 0 : 0;
    const emprPf = elig.eligible && isPfEnabled(activeEmp.salaryConfig) ? activeEmp.salaryConfig.employerPf || 0 : 0;
    const tds = Math.max(0,draft.tds??(elig.eligible ? activeEmp.salaryConfig.tds || 0 : 0));
    const pt = elig.eligible ? activeEmp.salaryConfig.pt || 0 : 0;

    const earnedBase = elig.eligible ? baseMonthly : 0;
    const grossSalary =
      earnedBase + additions.reduce((s, i) => s + i.amount, 0);
    const totalDeductions =
      empPf +
      tds +
      pt +
      lopDeduction +
      advanceDeduction +
      customDeductions.reduce((s, i) => s + i.amount, 0);
    const netSalary = Math.max(0, grossSalary - totalDeductions);

    const monthLabel = `${formatMonthInputToLabel(draft.monthValue)} (F&F)`;
    const alreadyExists = hasActivePayslipForMonth(activeEmp, monthLabel, true);

    const ent = entities.find(
      (e) => e.name.toLowerCase() === activeEmp.entity.toLowerCase()
    );

    const payslip: PayslipRecord = {
      id: `ps-fnf-${activeEmp.squadId}-${Date.now()}`,
      month: monthLabel,
      payDate: new Date().toISOString().slice(0, 10),
      generatedAt: new Date().toISOString(),
      totalDaysInMonth: totalDays,
      workingDays: totalDays,
      paidDays,
      lopDays,
      grossSalary,
      basicSalary: elig.eligible ? basic : 0,
      hra: elig.eligible ? hra : 0,
      otherAllowances: elig.eligible ? other : 0,
      additions,
      employeePf: empPf,
      employerPf: emprPf,
      tds,
      pt,
      lopDeduction,
      advanceDeduction,
      customDeductions,
      totalDeductions,
      netSalary,
      status: 'Pending',
      isFinalSettlement: true,
      relievingDate: draft.relievingDate,
      entityName: ent?.name || activeEmp.entity,
      entityLegalName: ent?.legalName || ent?.name || activeEmp.entity,
      entityAddress: ent?.address || 'Hyderabad, Telangana, India',
      entityLogoDataUrl: ent?.logoDataUrl,
      entitySignatoryName: ent?.signatoryName,
      entitySignatoryDesignation: ent?.signatoryDesignation,
      entitySignatoryEmail: ent?.signatoryEmail,
      entityStampDataUrl: ent?.stampDataUrl,
      entitySignatureDataUrl: ent?.signatureDataUrl,
    };

    return {
      elig,
      totalDays,
      paidDays,
      lopDays,
      lopDeduction,
      leaveEncashmentAmount,
      outstandingAdvance,
      advanceDeduction,
      grossSalary,
      totalDeductions,
      netSalary,
      monthLabel,
      alreadyExists,
      payslip,
    };
  }, [activeEmp, draft, entities]);

  if (exitingEmployees.length === 0) {
    return (
      <section className="rounded-[20px] border border-[#e5e8ec] bg-white px-6 py-14 text-center">
        <ReceiptText className="mx-auto h-9 w-9 text-[#9aa0a6]" aria-hidden="true" />
        <h2 className="mt-3 font-display text-[18px] font-medium text-[#1f1f1f]">
          No exited or exit-in-progress members in {selectedEntityName}
        </h2>
        <p className="mt-1 text-[13.5px] text-[#5f6368]">
          Move an employee to Exit Formalities (Resigned, Terminated, or Exit In Progress) to compute their Full &amp; Final settlement here.
        </p>
      </section>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[300px_minmax(0,1fr)]">
      {/* Left rail: Exited / Exiting Employees */}
      <aside className="rounded-[20px] border border-[#e5e8ec] bg-white p-4">
        <p className="px-2 text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#5f6368]">
          Exiting / Past Squad ({exitingEmployees.length})
        </p>
        <div className="mt-2.5 space-y-1.5">
          {exitingEmployees.map((emp) => {
            const active = activeEmp?.id === emp.id;
            const heldAssets = managedAssets.filter(
              (a) =>
                a.assignedEmployeeId === emp.id &&
                a.status !== 'Available' &&
                a.status !== 'Retired'
            ).length;
            const hasFnf = emp.payslips.some(
              (p) => p.isFinalSettlement && p.status !== 'Reversed'
            );
            return (
              <button
                key={emp.id}
                type="button"
                onClick={() => setSelectedEmpId(emp.id)}
                className={`w-full rounded-2xl border p-3 text-left transition-colors ${
                  active
                    ? 'border-[#0b57d0] bg-[#f4f8ff]'
                    : 'border-transparent hover:border-[#e5e8ec] hover:bg-[#fafbfd]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate font-medium text-[13.5px] text-[#1f1f1f]">
                    {getFullName(emp)}
                  </p>
                  {hasFnf && (
                    <span className="shrink-0 text-[10.5px] font-semibold text-[#0c6b3a]">
                      F&amp;F Ready
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-[12px] text-[#5f6368] tabular-nums">
                  {emp.squadId} · {emp.status}
                </p>
                <p className="mt-0.5 text-[11.5px] text-[#5f6368] tabular-nums">
                  LWD: {emp.exitDate ? formatDate(emp.exitDate) : 'Not set'}
                  {heldAssets > 0 && (
                    <span className="ml-2 font-medium text-[#b3261e]">
                      · {heldAssets} asset{heldAssets === 1 ? '' : 's'} held
                    </span>
                  )}
                </p>
              </button>
            );
          })}
        </div>
      </aside>

      {/* Right pane: Settlement Calculator */}
      {activeEmp && draft && calculation && (
        <section className="space-y-5 rounded-[20px] border border-[#e5e8ec] bg-white p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#eceff3] pb-4">
            <div>
              <p className="text-[12px] font-medium text-[#5f6368]">
                Full &amp; Final Settlement Calculator · {activeEmp.entity}
              </p>
              <h2 className="mt-0.5 font-display text-[21px] font-semibold text-[#1f1f1f]">
                {getFullName(activeEmp)}{' '}
                <span className="font-mono text-[14px] font-normal text-[#5f6368]">
                  ({activeEmp.squadId})
                </span>
              </h2>
              <p className="mt-0.5 text-[13px] text-[#5f6368] tabular-nums">
                DOJ {formatDate(activeEmp.joiningDate)} · Status: {activeEmp.status} · Monthly Gross{' '}
                {formatINR(
                  activeEmp.salaryConfig.basicSalary +
                    activeEmp.salaryConfig.hra +
                    activeEmp.salaryConfig.otherAllowances
                )}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onPreviewPayslip(activeEmp, calculation.payslip)}
                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#d6dce4] bg-white px-4 text-[13px] font-medium text-[#1f1f1f] hover:bg-[#f0f4f9]"
              >
                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Preview F&amp;F</span>
              </button>
              <button
                type="button"
                disabled={
                  !canGenerate ||
                  !calculation.elig.eligible ||
                  calculation.alreadyExists
                }
                onClick={() => {
                  onGenerateFinalSettlement(activeEmp.id, calculation.payslip);
                  onShowToast(
                    `Generated Pending Final Settlement (${calculation.monthLabel}) for ${getFullName(activeEmp)}`
                  );
                }}
                className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#0b57d0] px-4 text-[13px] font-medium text-white hover:bg-[#0842a0] disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {calculation.alreadyExists
                    ? 'F&F Already Generated'
                    : 'Generate Pending F&F'}
                </span>
              </button>
            </div>
          </div>

          {/* Unreturned assets warning */}
          {unreturnedAssets.length > 0 && (
            <div className="flex items-start gap-3 rounded-2xl border border-[#f2c4c0] bg-[#fef7f6] p-4 text-[13px] text-[#8c1d18]">
              <Laptop className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <div>
                <p className="font-semibold">
                  {unreturnedAssets.length} company asset{unreturnedAssets.length === 1 ? '' : 's'} still assigned to {getFullName(activeEmp)}
                </p>
                <p className="mt-0.5 text-[12.5px]">
                  {unreturnedAssets.map((a) => `${a.assetCode} (${a.name})`).join(', ')}. Collect hardware in Exit Clearance or enter an Asset Recovery deduction below before releasing final payout.
                </p>
              </div>
            </div>
          )}

          {/* Eligibility / duplicate alert */}
          {!calculation.elig.eligible && (
            <div className="flex items-start gap-2.5 rounded-2xl border border-[#f2c4c0] bg-[#fce8e6]/60 px-4 py-3 text-[13px] font-medium text-[#8c1d18]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{calculation.elig.blockReason}</span>
            </div>
          )}

          {calculation.alreadyExists && (
            <div className="flex items-center gap-2 rounded-2xl border border-[#cdebd6] bg-[#f2fbf5] px-4 py-3 text-[13px] font-medium text-[#0c6b3a]">
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                An active Final Settlement payslip for {calculation.monthLabel} already exists on this employee&rsquo;s profile. Reverse it first if you need to issue a correction.
              </span>
            </div>
          )}

          {/* Inputs Grid */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="text-[12px] font-medium text-[#5f6368]">
                Relieving Date (Last Working Day)
              </label>
              <input
                type="date"
                value={draft.relievingDate}
                onChange={(e) => {
                  const val = e.target.value;
                  updateDraft({
                    relievingDate: val,
                    monthValue: /^\d{4}-\d{2}/.test(val) ? val.slice(0, 7) : draft.monthValue,
                  });
                }}
                className="mt-1 h-10 w-full rounded-xl border border-[#dce2ea] px-3 text-[13.5px] tabular-nums outline-none focus:border-[#0b57d0]"
              />
            </div>

            <div>
              <label className="text-[12px] font-medium text-[#5f6368]">
                Settlement Month
              </label>
              <input
                type="month"
                value={draft.monthValue}
                onChange={(e) => updateDraft({ monthValue: e.target.value })}
                className="mt-1 h-10 w-full rounded-xl border border-[#dce2ea] px-3 text-[13.5px] tabular-nums outline-none focus:border-[#0b57d0]"
              />
            </div>

            <div>
              <label className="text-[12px] font-medium text-[#5f6368]">
                Leave Encashment (Days)
              </label>
              <NumberInput
                min={0}
                max={90}
                value={draft.leaveEncashmentDays}
                onChange={(e) =>
                  updateDraft({ leaveEncashmentDays: Math.max(0, Number(e.target.value) || 0) })
                }
                className="mt-1 h-10 w-full rounded-xl border border-[#dce2ea] px-3 text-[13.5px] tabular-nums outline-none focus:border-[#0b57d0]"
              />
            </div>

            <div>
              <label className="text-[12px] font-medium text-[#5f6368]">
                Gratuity / Bonus Payout (₹)
              </label>
              <NumberInput
                min={0}
                value={draft.bonusOrGratuity}
                onChange={(e) =>
                  updateDraft({ bonusOrGratuity: Math.max(0, Number(e.target.value) || 0) })
                }
                className="mt-1 h-10 w-full rounded-xl border border-[#dce2ea] px-3 text-[13.5px] tabular-nums outline-none focus:border-[#0b57d0]"
              />
            </div>

            <div>
              <label className="text-[12px] font-medium text-[#5f6368]">
                Notice Pay (+ Payout / − Recovery ₹)
              </label>
              <NumberInput
                value={draft.noticePayAdjustment}
                onChange={(e) =>
                  updateDraft({ noticePayAdjustment: Number(e.target.value) || 0 })
                }
                className="mt-1 h-10 w-full rounded-xl border border-[#dce2ea] px-3 text-[13.5px] tabular-nums outline-none focus:border-[#0b57d0]"
              />
            </div>

            <div>
              <label className="text-[12px] font-medium text-[#5f6368]">
                Asset Recovery Deduction (₹)
              </label>
              <NumberInput
                min={0}
                value={draft.assetRecovery}
                onChange={(e) =>
                  updateDraft({ assetRecovery: Math.max(0, Number(e.target.value) || 0) })
                }
                className="mt-1 h-10 w-full rounded-xl border border-[#dce2ea] px-3 text-[13.5px] tabular-nums outline-none focus:border-[#0b57d0]"
              />
            </div>

            <div>
              <label className="text-[12px] font-medium text-[#5f6368]">
                Other Deduction (₹)
              </label>
              <NumberInput
                min={0}
                value={draft.otherDeduction}
                onChange={(e) =>
                  updateDraft({ otherDeduction: Math.max(0, Number(e.target.value) || 0) })
                }
                className="mt-1 h-10 w-full rounded-xl border border-[#dce2ea] px-3 text-[13.5px] tabular-nums outline-none focus:border-[#0b57d0]"
              />
            </div>

            <OptionalTdsField key={activeEmp.id} value={calculation?.payslip.tds??0} onChange={tds=>updateDraft({tds})}/>

            <div className="sm:col-span-2 flex items-end">
              <label className="flex h-10 w-full cursor-pointer items-center justify-between rounded-xl border border-[#dce2ea] bg-[#f8fafd] px-3.5 text-[13px]">
                <span className="flex items-center gap-2 font-medium text-[#1f1f1f]">
                  <input
                    type="checkbox"
                    checked={draft.deductOutstandingAdvance}
                    onChange={(e) =>
                      updateDraft({ deductOutstandingAdvance: e.target.checked })
                    }
                    className="h-4 w-4 accent-[#0b57d0]"
                  />
                  <span>Recover Full Outstanding Salary Advance</span>
                </span>
                <span className="font-semibold text-[#b3261e] tabular-nums">
                  {formatINR(calculation.outstandingAdvance)}
                </span>
              </label>
            </div>
          </div>

          {/* Live Breakdown Card */}
          <div className="grid grid-cols-2 gap-3 rounded-2xl border border-[#e5e8ec] bg-[#f8fafd] p-4 sm:grid-cols-4">
            <div>
              <p className="text-[11.5px] font-medium text-[#5f6368]">Pro-Rata Payable Days</p>
              <p className="mt-0.5 font-display text-[19px] font-semibold text-[#1f1f1f] tabular-nums">
                {calculation.paidDays} / {calculation.totalDays}
              </p>
            </div>
            <div>
              <p className="text-[11.5px] font-medium text-[#5f6368]">Gross Settlement</p>
              <p className="mt-0.5 font-display text-[19px] font-semibold text-[#1f1f1f] tabular-nums">
                {formatINR(calculation.grossSalary)}
              </p>
            </div>
            <div>
              <p className="text-[11.5px] font-medium text-[#5f6368]">Total Recoveries</p>
              <p className="mt-0.5 font-display text-[19px] font-semibold text-[#b3261e] tabular-nums">
                {formatINR(calculation.totalDeductions)}
              </p>
            </div>
            <div>
              <p className="text-[11.5px] font-medium text-[#0c6b3a]">Net F&amp;F Payable</p>
              <p className="mt-0.5 font-display text-[20px] font-bold text-[#0c6b3a] tabular-nums">
                {formatINR(calculation.netSalary)}
              </p>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}

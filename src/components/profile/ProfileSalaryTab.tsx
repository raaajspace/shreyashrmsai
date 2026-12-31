import {PayrollPtField} from '../PayrollPtField';
import {OptionalTdsField} from '../OptionalTdsField';
import {NumberInput} from '../NumberInput';
import {withGross,editEarnings,editPf,isPfEnabled,payrollPolicy,type PayrollPolicy} from '../../utils/payrollDivision';
import {PayrollPfControl} from '../PayrollPfControl';
import { useEffect, useState } from 'react';
import { Eye, Plus, History, Upload } from 'lucide-react';
import type { Employee, SalaryAdvance, SalaryConfig, AdvanceRecoveryEntry } from '../../types/employee';
import {
  calculateSalaryBreakdown,
  formatDateTime,
  formatINR,
  getMonthlyAdvanceDeduction,
  readFileAsDataUrl,
} from '../../utils/hrms';
import { recoverySummary } from '../../utils/advanceRecovery';
import { ModalShell } from './ProfileModals';

interface ProfileSalaryTabProps {
  employee: Employee;
  payrollDefaults: PayrollPolicy;
  canConfigure?: boolean;
  canManageAdvances?: boolean;
  onSaveSalaryConfig: (config: SalaryConfig) => void;
  onAddAdvance: (advance: Omit<SalaryAdvance, 'id'>) => void;
  onToggleAdvance: (advanceId: string) => void;
  onRecordRepayment: (advanceId: string, entry: AdvanceRecoveryEntry) => boolean;
}

export function ProfileSalaryTab({
  employee,
  payrollDefaults,
  canConfigure = true,
  canManageAdvances = true,
  onSaveSalaryConfig,
  onAddAdvance,
  onToggleAdvance,
  onRecordRepayment,
}: ProfileSalaryTabProps) {
  const [draft, setDraft] = useState<SalaryConfig>(employee.salaryConfig);
  const [savedNotice, setSavedNotice] = useState(false);

  const [addModalOpen, setAddModalOpen] = useState(false);
  const [advAmount, setAdvAmount] = useState('');
  const [advMonthly, setAdvMonthly] = useState('');
  const [advDateTime, setAdvDateTime] = useState(() => new Date().toISOString().slice(0, 16));
  const [advApprovedBy, setAdvApprovedBy] = useState('');
  const [advTxDetails, setAdvTxDetails] = useState('');
  const [advProofName, setAdvProofName] = useState('');
  const [advProofUrl, setAdvProofUrl] = useState('');
  const [proofPreview, setProofPreview] = useState<SalaryAdvance | null>(null);

  const [historyId, setHistoryId] = useState<string | null>(null);
  const [repayment, setRepayment] = useState('');
  const [repaymentReference, setRepaymentReference] = useState('');
  const historyAdvance = employee.salaryAdvances.find(a=>a.id===historyId);
  const history = historyAdvance ? recoverySummary(employee,historyAdvance) : null;
  const balance = historyAdvance ? Math.max(0,historyAdvance.amount-historyAdvance.recoveredAmount) : 0;

  useEffect(() => {
    setDraft(employee.salaryConfig);
  }, [employee.id, employee.salaryConfig]);

  const monthlyAdvDeduction = getMonthlyAdvanceDeduction(employee);
  const totalOutstanding = employee.salaryAdvances.reduce((n,a)=>n+Math.max(0,a.amount-a.recoveredAmount),0);
  const totalAdvanceTaken = employee.salaryAdvances.reduce((s, a) => s + a.amount, 0);
  const totalRecovered = employee.salaryAdvances.reduce((s, a) => s + a.recoveredAmount, 0);

  const breakdown = calculateSalaryBreakdown(draft, monthlyAdvDeduction);

  const policy = payrollPolicy(payrollDefaults);
  const updateNum = (field: Exclude<keyof SalaryConfig,'pfEnabled'|'pfManual'|'ptManual'>, raw: string) => {
    const val = Math.max(0, Number(raw) || 0);
    setDraft(prev=>{
      if(field==='grossSalary') return withGross(prev,val,payrollDefaults);
      if(field==='basicSalary'||field==='hra'||field==='otherAllowances')return editEarnings(prev,field,val,payrollDefaults);
      if(field==='employeePf'||field==='employerPf')return editPf(prev,field,val);
      return {...prev,[field]:val};
    });
  };

  const handleSaveSalary = () => {
    if (!canConfigure) return;
    onSaveSalaryConfig(draft);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2200);
  };

  const handleCreateAdvance = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageAdvances) return;
    const amount = Number(advAmount) || 0;
    const monthlyDeduction = Number(advMonthly) || 0;
    if (amount <= 0) return;
    onAddAdvance({
      amount,
      monthlyDeduction: monthlyDeduction > 0 ? monthlyDeduction : Math.min(amount, 5000),
      recoveredAmount: 0,
      dateTime: advDateTime,
      approvedBy: advApprovedBy.trim(),
      transactionDetails: advTxDetails.trim(),
      proofFileName: advProofName || undefined,
      proofDataUrl: advProofUrl || undefined,
      active: true,
    });
    setAdvAmount('');
    setAdvMonthly('');
    setAdvTxDetails('');
    setAdvProofName('');
    setAdvProofUrl('');
    setAddModalOpen(false);
  };

  const handleProofUpload = async (file?: File) => {
    if (!file) return;
    const dataUrl = await readFileAsDataUrl(file);
    setAdvProofName(file.name);
    setAdvProofUrl(dataUrl);
  };

  const fields: { label: string; key: Exclude<keyof SalaryConfig,'pfEnabled'|'pfManual'|'ptManual'>; hint?: string }[] = [
    { label: 'Gross Salary (Monthly ₹)', key: 'grossSalary' },
    { label: 'Basic Salary (₹)', key: 'basicSalary', hint: `${policy.basicPercent}% of gross by default` },
    { label: 'HRA (₹)', key: 'hra', hint: `${policy.hraPercent}% of gross by default` },
    { label: 'Other Allowances (₹)', key: 'otherAllowances', hint: `${100-policy.basicPercent-policy.hraPercent}% of gross by default` },
    { label: 'Employee PF (₹)', key: 'employeePf' },
    { label: 'Employer PF (₹)', key: 'employerPf' },
    { label: 'Number of Working Days', key: 'workingDays' },
    { label: 'LOP Days', key: 'lopDays', hint: 'Auto-calculates LOP deduction' },
  ];

  const renderFields = (start:number,end?:number) => fields.slice(start,end).map(field=>(
    <label key={field.key} className="block text-[12.5px] font-medium text-[#444746]">
      {field.label}
      <NumberInput min={0} value={draft[field.key]} disabled={!canConfigure||(['employeePf','employerPf'].includes(field.key)&&!isPfEnabled(draft))} onChange={e=>updateNum(field.key,e.target.value)} className="mt-1.5 h-10 w-full rounded-[8px] border border-[#d6dce4] px-3 text-[14px] text-[#1f1f1f] tabular-nums outline-none focus:border-[#0b57d0]"/>
      {field.hint&&<span className="mt-1 block text-[11.5px] font-normal text-[#5f6368]">{field.hint}</span>}
    </label>
  ));

  return (
    <div className="space-y-8">
      {/* Live Salary Summary Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-[18px] border border-[#e5e8ec] bg-[#f8fafd] p-4">
          <p className="text-[12.5px] text-[#5f6368]">Gross Salary</p>
          <p className="mt-1.5 font-display text-[24px] font-medium text-[#1f1f1f] tabular-nums">
            {draft.grossSalary>0?formatINR(draft.grossSalary):"—"}
          </p>
        </div>
        <div className="rounded-[18px] border border-[#e5e8ec] bg-[#f8fafd] p-4">
          <p className="text-[12.5px] text-[#5f6368]">Monthly Deductions</p>
          <p className="mt-1.5 font-display text-[24px] font-medium text-[#b3261e] tabular-nums">
            {draft.grossSalary>0?formatINR(breakdown.totalDeductions):"—"}
          </p>
          {(breakdown.lopDeduction>0||monthlyAdvDeduction>0)&&<p className="mt-0.5 text-[11.5px] text-[#5f6368] tabular-nums">
            {[breakdown.lopDeduction>0?'LOP: '+formatINR(breakdown.lopDeduction):'',monthlyAdvDeduction>0?'Adv: '+formatINR(monthlyAdvDeduction):''].filter(Boolean).join(' · ')}
          </p>}
        </div>
        <div className="rounded-[18px] border border-[#c2d7fa] bg-[#e8f0fe] p-4">
          <p className="text-[12.5px] text-[#0b57d0]">Calculated Net Salary</p>
          <p className="mt-1.5 font-display text-[24px] font-semibold text-[#0b57d0] tabular-nums">
            {draft.grossSalary>0?formatINR(breakdown.netSalary):"—"}
          </p>
        </div>
        <div className="rounded-[18px] border border-[#e5e8ec] bg-[#f8fafd] p-4">
          <p className="text-[12.5px] text-[#5f6368]">Monthly CTC (+Employer PF)</p>
          <p className="mt-1.5 font-display text-[24px] font-medium text-[#1f1f1f] tabular-nums">
            {draft.grossSalary>0?formatINR(breakdown.ctcMonthly):"—"}
          </p>
        </div>
      </div>

      {/* Configure Salary Form */}
      <section className="rounded-[20px] border border-[#e5e8ec] bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#eceff3] pb-4">
          <div>
            <h3 className="font-display text-[17px] font-medium text-[#1f1f1f]">
              Configure Salary Structure
            </h3>
            <p className="mt-0.5 text-[13px] text-[#5f6368]">
              No attendance tracking required. Payslips pull directly from these values and active advance deductions.
            </p>
          </div>
          <div className="flex items-center gap-3">
            {savedNotice && (
              <span className="text-[13px] font-medium text-[#188038]">Saved to profile</span>
            )}
            <button
              type="button"
              disabled={!canConfigure}
              onClick={handleSaveSalary}
              className="h-9 rounded-full bg-[#0b57d0] px-5 text-[13.5px] font-medium text-white hover:bg-[#0842a0] whitespace-nowrap"
            >
              Save Configuration
            </button>
          </div>
        </div>

        {employee.salaryConfig.grossSalary === 0 && draft.grossSalary === 0 && (
          <div className="mt-4 rounded-xl border border-[#f2dca6] bg-[#fef7e0] px-4 py-3 text-[13px] text-[#7a4f01]">
            Salary is not configured yet for {employee.nickname}. Enter the agreed monthly components below and click <strong>Save Configuration</strong> before generating payroll.
          </div>
        )}

        <div className="mt-5 space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {renderFields(0,1)}
          </div>
          <div>
            <h4 className="mb-2 text-sm font-semibold text-[#1f1f1f]">Additions</h4>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {renderFields(1,4)}
            </div>
          </div>
          <div>
            <h4 className="mb-2 text-sm font-semibold text-[#1f1f1f]">Deductions</h4>
            <PayrollPfControl value={draft} policy={payrollDefaults} onChange={setDraft} disabled={!canConfigure}/>
            <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {renderFields(4,6)}
              <PayrollPtField value={draft} onChange={setDraft} policy={payrollDefaults} disabled={!canConfigure}/>
              <OptionalTdsField key={employee.id} value={draft.tds} onChange={value=>setDraft(prev=>({...prev,tds:value}))} disabled={!canConfigure}/>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {renderFields(6)}
          <div>
            <label className="block text-[12.5px] font-medium text-[#444746]">
              Salary Advance Deduction (Auto)
            </label>
            <div className="mt-1.5 flex h-10 items-center justify-between rounded-[8px] border border-[#e5e8ec] bg-[#f8fafd] px-3 text-[14px] font-medium text-[#1f1f1f] tabular-nums">
              <span>{monthlyAdvDeduction>0?formatINR(monthlyAdvDeduction):''}</span>
              <span className="text-[11.5px] font-normal text-[#5f6368]">From advances</span>
            </div>
          </div>

          <div>
            <label className="block text-[12.5px] font-medium text-[#444746]">
              LOP Deduction Amount (Auto)
            </label>
            <div className="mt-1.5 flex h-10 items-center justify-between rounded-[8px] border border-[#e5e8ec] bg-[#f8fafd] px-3 text-[14px] font-medium text-[#1f1f1f] tabular-nums">
              <span>{breakdown.lopDeduction>0?formatINR(breakdown.lopDeduction):''}</span>
              <span className="text-[11.5px] font-normal text-[#5f6368]">{formatINR(breakdown.perDay)}/day</span>
            </div>
          </div>
          </div>
        </div>
      </section>

      {/* Salary Advances Section */}
      <section className="rounded-[20px] border border-[#e5e8ec] bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#eceff3] pb-4">
          <div>
            <h3 className="font-display text-[17px] font-medium text-[#1f1f1f]">
              Salary Advances
            </h3>
            <p className="mt-0.5 text-[13px] text-[#5f6368] tabular-nums">
              Total Taken: {formatINR(totalAdvanceTaken)} · Recovered: {formatINR(totalRecovered)} · Balance: {formatINR(totalOutstanding)} · Monthly Deduction: {formatINR(monthlyAdvDeduction)}
            </p>
          </div>
          <button
            type="button"
            disabled={!canManageAdvances}
            onClick={() => setAddModalOpen(true)}
            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#e8f0fe] px-4 text-[13.5px] font-medium text-[#0b57d0] hover:bg-[#d3e3fd] whitespace-nowrap"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Add Advance</span>
          </button>
        </div>

        {employee.salaryAdvances.length === 0 ? (
          <p className="py-10 text-center text-[14px] text-[#5f6368]">
            No salary advances recorded for {employee.nickname}.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[780px] border-collapse text-left text-[13.5px]">
              <thead>
                <tr className="border-b border-[#eceff3] text-[12px] font-medium text-[#5f6368]">
                  <th className="py-2.5 pr-4">Date & Time</th>
                  <th className="py-2.5 pr-4">Advance Amount</th>
                  <th className="py-2.5 pr-4">Monthly Deduction</th>
                  <th className="py-2.5 pr-4">Balance</th>
                  <th className="py-2.5 pr-4">Approved By</th>
                  <th className="py-2.5 pr-4">Transaction / Proof</th>
                  <th className="py-2.5 pr-4">Status</th>
                  <th className="py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f0f2f5]">
                {employee.salaryAdvances.map((adv) => {
                  const balance = Math.max(0, adv.amount - adv.recoveredAmount);
                  return (
                    <tr key={adv.id}>
                      <td className="py-3 pr-4 text-[#444746] tabular-nums whitespace-nowrap">
                        {formatDateTime(adv.dateTime)}
                      </td>
                      <td className="py-3 pr-4 font-medium text-[#1f1f1f] tabular-nums whitespace-nowrap">
                        {formatINR(adv.amount)}
                      </td>
                      <td className="py-3 pr-4 text-[#1f1f1f] tabular-nums whitespace-nowrap">
                        {formatINR(adv.monthlyDeduction)}/mo
                      </td>
                      <td className="py-3 pr-4 font-medium text-[#b3261e] tabular-nums whitespace-nowrap">
                        {formatINR(balance)}
                      </td>
                      <td className="py-3 pr-4 text-[#444746] whitespace-nowrap">
                        {adv.approvedBy}
                      </td>
                      <td className="py-3 pr-4 text-[12.5px] text-[#5f6368]">
                        <p className="truncate max-w-[210px]">{adv.transactionDetails}</p>
                        {adv.proofFileName && (
                          <button
                            type="button"
                            onClick={() => setProofPreview(adv)}
                            className="inline-flex items-center gap-1 text-[#0b57d0] hover:underline"
                          >
                            <Eye className="h-3 w-3" aria-hidden="true" />
                            <span>{adv.proofFileName}</span>
                          </button>
                        )}
                      </td>
                      <td className="py-3 pr-4 whitespace-nowrap">
                        <button
                          type="button"
                          disabled={!canManageAdvances || balance===0}
                          onClick={() => onToggleAdvance(adv.id)}
                          className={`text-[12.5px] font-medium hover:underline ${
                            adv.active && balance > 0 ? 'text-[#0b57d0]' : 'text-[#5f6368]'
                          }`}
                        >
                          {balance === 0 ? 'Closed' : adv.active ? 'Deducting' : 'Paused'}
                        </button>
                      </td>
                      <td className="py-3 text-right">
                        <button
                          type="button"
                          onClick={() => {setHistoryId(adv.id);setRepayment('');setRepaymentReference('');}}
                          className="inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[#0b57d0] hover:bg-[#e8f0fe] whitespace-nowrap"
                        >
                          <History className="h-4 w-4" aria-hidden="true" /> History
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <ModalShell open={Boolean(historyAdvance)} onClose={()=>setHistoryId(null)} title="Advance Recovery History">
        {historyAdvance && history && <div className="space-y-4">
          <div className="grid grid-cols-3 gap-2 rounded-xl bg-[#f8fafd] p-3 text-sm">
            <div>Advance<strong className="block">{formatINR(historyAdvance.amount)}</strong></div>
            <div>Recovered<strong className="block">{formatINR(historyAdvance.recoveredAmount)}</strong></div>
            <div>Balance<strong className="block">{formatINR(balance)}</strong></div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead><tr className="border-b"><th className="py-2">Date / Month</th><th>Recovery</th><th className="text-right">Amount</th></tr></thead>
              <tbody>
                {[...history.entries,...history.inferred].sort((a,b)=>b.date.localeCompare(a.date)).map(r=><tr key={r.id} className="border-b">
                  <td className="py-3 pr-2">{r.date ? formatDateTime(r.date) : 'Not recorded'}{r.month&&<div className="text-xs text-[#5f6368]">{r.month}</div>}</td>
                  <td>{r.kind==='payroll'?'Payroll deduction':'Manual repayment'}{r.reference&&<div className="text-xs break-all">{r.reference}</div>}
                    {r.reversedAt?<div className="text-xs text-[#b3261e]">Reversed · {formatDateTime(r.reversedAt)}</div>:history.inferred.includes(r)?<div className="text-xs text-[#5f6368]">Matched to prior payslip</div>:null}</td>
                  <td className={'text-right '+(r.reversedAt?'line-through text-[#5f6368]':'')}>{formatINR(r.amount)}</td>
                </tr>)}
                {history.unallocated>0&&<tr className="border-b"><td className="py-3">Earlier recovery</td><td>Individual deductions not recorded</td><td className="text-right">{formatINR(history.unallocated)}</td></tr>}
              </tbody>
            </table>
            {!history.entries.length&&!history.inferred.length&&!history.unallocated&&<p className="py-4 text-center text-[#5f6368] text-sm">No recoveries yet.</p>}
          </div>
          {canManageAdvances&&balance>0&&<form onSubmit={e=>{
            e.preventDefault();
            if(onRecordRepayment(historyAdvance.id,{id:crypto.randomUUID(),kind:'manual',amount:Number(repayment),date:new Date().toISOString(),reference:repaymentReference.trim()})){
              setRepayment('');setRepaymentReference('');
            }
          }} className="space-y-2 border-t pt-4">
            <h4 className="font-medium">Record repayment outside payroll</h4>
            <label className="block text-sm">Amount (₹)<NumberInput min="1" step="1" max={balance} required value={repayment} onChange={e=>setRepayment(e.target.value)} className="mt-1 w-full rounded-lg border p-2"/></label>
            <label className="block text-sm">Transaction reference / notes<input required value={repaymentReference} onChange={e=>setRepaymentReference(e.target.value)} className="mt-1 w-full rounded-lg border p-2"/></label>
            <button className="rounded-full bg-[#0b57d0] px-4 py-2 text-sm text-white" type="submit">Record repayment</button>
          </form>}
        </div>}
      </ModalShell>

      {/* Add Advance Modal */}
      <ModalShell
        open={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        title="Add Salary Advance"
        subtitle={`Monthly deduction will automatically show on ${employee.nickname}'s payslips.`}
      >
        <form onSubmit={handleCreateAdvance} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-[12.5px] font-medium text-[#444746]">
                Advance Amount (₹) *
              </label>
              <NumberInput
                required
                min={1}
                value={advAmount}
                onChange={(e) => setAdvAmount(e.target.value)}
                placeholder="e.g. 25000"
                className="mt-1.5 h-10 w-full rounded-[8px] border border-[#d6dce4] px-3 text-[14px] tabular-nums outline-none focus:border-[#0b57d0]"
              />
            </div>
            <div>
              <label className="block text-[12.5px] font-medium text-[#444746]">
                Monthly Deduction (₹) *
              </label>
              <NumberInput
                required
                min={1}
                value={advMonthly}
                onChange={(e) => setAdvMonthly(e.target.value)}
                placeholder="e.g. 5000"
                className="mt-1.5 h-10 w-full rounded-[8px] border border-[#d6dce4] px-3 text-[14px] tabular-nums outline-none focus:border-[#0b57d0]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-[12.5px] font-medium text-[#444746]">
                Date & Time *
              </label>
              <input
                type="datetime-local"
                required
                value={advDateTime}
                onChange={(e) => setAdvDateTime(e.target.value)}
                className="mt-1.5 h-10 w-full rounded-[8px] border border-[#d6dce4] px-3 text-[14px] outline-none focus:border-[#0b57d0]"
              />
            </div>
            <div>
              <label className="block text-[12.5px] font-medium text-[#444746]">
                Approved By *
              </label>
              <input
                type="text"
                required
                value={advApprovedBy}
                onChange={(e) => setAdvApprovedBy(e.target.value)}
                className="mt-1.5 h-10 w-full rounded-[8px] border border-[#d6dce4] px-3 text-[14px] outline-none focus:border-[#0b57d0]"
              />
            </div>
          </div>

          <div>
            <label className="block text-[12.5px] font-medium text-[#444746]">
              Transaction Details (UTR / Bank / Mode)
            </label>
            <input
              type="text"
              value={advTxDetails}
              onChange={(e) => setAdvTxDetails(e.target.value)}
              placeholder="e.g. IMPS/UTR62559812004 — HDFC Corporate"
              className="mt-1.5 h-10 w-full rounded-[8px] border border-[#d6dce4] px-3 text-[14px] outline-none focus:border-[#0b57d0]"
            />
          </div>

          <div>
            <label className="block text-[12.5px] font-medium text-[#444746]">
              Proof Upload (Receipt / Transfer Screenshot)
            </label>
            <label className="mt-1.5 flex h-11 cursor-pointer items-center gap-2 rounded-[8px] border border-dashed border-[#c4c9d0] px-3.5 text-[13.5px] text-[#444746] hover:bg-[#f8fafd]">
              <Upload className="h-4 w-4 text-[#0b57d0]" aria-hidden="true" />
              <span className="truncate">{advProofName || 'Choose PDF or image receipt…'}</span>
              <input
                type="file"
                accept="image/*,.pdf"
                className="hidden"
                onChange={(e) => void handleProofUpload(e.target.files?.[0])}
              />
            </label>
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setAddModalOpen(false)}
              className="h-10 rounded-full px-5 text-[14px] font-medium text-[#444746] hover:bg-[#f0f4f9]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="h-10 rounded-full bg-[#0b57d0] px-5 text-[14px] font-medium text-white hover:bg-[#0842a0]"
            >
              Save Advance
            </button>
          </div>
        </form>
      </ModalShell>

      {/* Advance Proof Preview */}
      <ModalShell
        open={Boolean(proofPreview)}
        onClose={() => setProofPreview(null)}
        title="Transaction Proof"
        subtitle={proofPreview?.transactionDetails}
      >
        {proofPreview && (
          <div className="space-y-3">
            {proofPreview.proofDataUrl && proofPreview.proofDataUrl.startsWith('data:image/') ? (
              <img
                src={proofPreview.proofDataUrl}
                alt="Advance transaction proof"
                className="max-h-[380px] w-full rounded-[14px] border border-[#e5e8ec] object-contain"
              />
            ) : (
              <div className="rounded-[14px] border border-[#e5e8ec] bg-[#f8fafd] px-5 py-8 text-center">
                <p className="font-medium text-[#1f1f1f]">{proofPreview.proofFileName}</p>
                <p className="mt-1 text-[13px] text-[#5f6368]">
                  Approved by {proofPreview.approvedBy} · {formatINR(proofPreview.amount)}
                </p>
              </div>
            )}
          </div>
        )}
      </ModalShell>
    </div>
  );
}

import type { Employee, PayslipRecord, SalaryAdvance, AdvanceRecoveryEntry } from '../types/employee';

const amount = (n: number) => Math.round(n * 100) / 100;
const logged = (a: SalaryAdvance) => (a.recoveryHistory || []).filter(r => !r.reversedAt).reduce((n,r) => n+r.amount,0);
const outstanding = (a: SalaryAdvance) => Math.max(0, amount(a.amount-a.recoveredAmount));
const eligible = (p: PayslipRecord) => !p.advanceSkipped && p.advanceDeduction > 0 && p.status !== 'Reversed';
const record = (p: PayslipRecord, n: number): AdvanceRecoveryEntry => ({
  id: 'payroll:'+p.id, kind:'payroll', amount:n, date:p.generatedAt, payslipId:p.id, month:p.month,
});

// No writes or balance reconstruction during reads. Link historical deductions only when
// the sole advance and its saved payslips reconcile exactly; otherwise show the existing aggregate.
export function recoverySummary(emp: Pick<Employee,'salaryAdvances'|'payslips'>, a: SalaryAdvance) {
  const entries = a.recoveryHistory || [];
  const unlogged = Math.max(0, amount(a.recoveredAmount-logged(a)));
  const candidates = emp.salaryAdvances.length === 1 ? emp.payslips.filter(p =>
    eligible(p) && Date.parse(p.generatedAt) >= Date.parse(a.dateTime) && !entries.some(r=>r.payslipId===p.id)
  ) : [];
  const reconciles = unlogged > 0 && amount(candidates.reduce((n,p)=>n+p.advanceDeduction,0)) === unlogged
    && new Set(candidates.map(p=>p.id)).size === candidates.length;
  return { entries, inferred: reconciles ? candidates.map(p=>record(p,p.advanceDeduction)) : [],
    unallocated: reconciles ? 0 : unlogged };
}

export function applyAdvanceRecovery(emp: Pick<Employee,'salaryAdvances'|'payslips'>, p: PayslipRecord): SalaryAdvance[] {
  if (!eligible(p) || emp.payslips.some(s=>s.id===p.id) || emp.salaryAdvances.some(a=>a.recoveryHistory?.some(r=>r.payslipId===p.id))) return emp.salaryAdvances;
  let remaining=amount(p.advanceDeduction);
  if (!Number.isFinite(remaining) || remaining > amount(emp.salaryAdvances.filter(a=>a.active).reduce((n,a)=>n+outstanding(a),0)))
    throw Error('Advance deduction exceeds the available balance. Refresh the payroll and try again.');
  return emp.salaryAdvances.map(a=>{
    if(!a.active || remaining<=0) return a;
    const take=Math.min(remaining,outstanding(a)); if(take<=0)return a;
    remaining=amount(remaining-take);
    return {...a,recoveredAmount:amount(a.recoveredAmount+take),active:outstanding(a)>take,
      recoveryHistory:[...(a.recoveryHistory||[]),record(p,take)]};
  });
}

export function rollbackAdvanceRecovery(emp: Pick<Employee,'salaryAdvances'|'payslips'>, p: PayslipRecord, now: string): SalaryAdvance[] {
  if (!eligible(p)) return emp.salaryAdvances;
  const matches = emp.salaryAdvances.flatMap(a=>(a.recoveryHistory||[]).filter(r=>r.payslipId===p.id));
  if(matches.length && matches.every(r=>r.reversedAt)) return emp.salaryAdvances;
  const found=emp.salaryAdvances.map(a=>({a,entries:(a.recoveryHistory||[]).filter(r=>r.payslipId===p.id&&!r.reversedAt)}));
  if(!matches.length && emp.salaryAdvances.length===1){
    const a=emp.salaryAdvances[0]; const inferred=recoverySummary(emp,a).inferred.find(r=>r.payslipId===p.id);
    if(inferred)found[0].entries=[inferred];
  }
  if(amount(found.reduce((n,f)=>n+f.entries.reduce((m,r)=>m+r.amount,0),0))!==amount(p.advanceDeduction))
    throw Error('This earlier deduction cannot be safely attributed to an advance. Review the recovery records before reversing payroll.');
  return found.map(({a,entries})=>{
    const restore=amount(entries.reduce((n,r)=>n+r.amount,0));
    if(!restore)return a;
    if(restore>a.recoveredAmount)throw Error('Recovery history does not match the saved balance.');
    const history=[...(a.recoveryHistory||[])];
    for(const r of entries){const i=history.findIndex(h=>h.id===r.id);const reversed={...r,reversedAt:now};if(i<0)history.push(reversed);else history[i]=reversed;}
    return {...a,recoveredAmount:amount(a.recoveredAmount-restore),active:a.active||outstanding(a)===0,recoveryHistory:history};
  });
}

export function recordManualRecovery(a:SalaryAdvance, entry:AdvanceRecoveryEntry):SalaryAdvance{
  if(a.recoveryHistory?.some(r=>r.id===entry.id))return a;
  if(entry.kind!=='manual'||!Number.isFinite(entry.amount)||entry.amount<=0||!Number.isInteger(entry.amount)||entry.amount>outstanding(a)||!entry.reference?.trim()||!Number.isFinite(Date.parse(entry.date)))
    throw Error('Enter a valid repayment amount and reference.');
  return {...a,recoveredAmount:amount(a.recoveredAmount+entry.amount),active:a.active&&outstanding(a)>entry.amount,
    recoveryHistory:[...(a.recoveryHistory||[]),entry]};
}

// Reject unsafe concurrent merges at the server boundary. Legacy records are never
// rewritten; unchanged historic discrepancies remain untouched.
export function validateRecoveryChanges(before:Pick<Employee,'salaryAdvances'|'payslips'>,after:Pick<Employee,'salaryAdvances'|'payslips'>) {
 const counts=(slips:PayslipRecord[])=>{
   const result=new Map<string,number>();
   for(const p of slips){
     if(p.status==='Reversed'||p.isFinalSettlement||p.correctsPayslipId||!p.month)continue;
     const k=p.month.trim().toLowerCase();result.set(k,(result.get(k)||0)+1);
   }
   return result;
 };
 const previous=counts(before.payslips);
 for(const [month,n] of counts(after.payslips))if(n>1&&n>(previous.get(month)||0))throw Error('A payslip for this month already exists. Refresh and review payroll.');
 for(const a of after.salaryAdvances){
   const old=before.salaryAdvances.find(x=>x.id===a.id);
   if(!old){if(a.recoveredAmount!==0||(a.recoveryHistory?.length||0)>0)throw Error('A new salary advance cannot start with an unrecorded recovery.');continue;}
   const oldEntries=old.recoveryHistory||[],newEntries=a.recoveryHistory||[];
   if(old.recoveredAmount===a.recoveredAmount&&JSON.stringify(oldEntries)===JSON.stringify(newEntries))continue;
   if(!Array.isArray(newEntries)||new Set(newEntries.map(r=>r.id)).size!==newEntries.length)throw Error('Duplicate recovery record.');
   let delta=0;
   for(const r of oldEntries){
     const next=newEntries.find(n=>n.id===r.id);
     if(!next||JSON.stringify({...next,reversedAt:undefined})!==JSON.stringify({...r,reversedAt:undefined})||r.reversedAt&&r.reversedAt!==next.reversedAt)throw Error('Existing recovery history must be retained.');
     if(!r.reversedAt&&next.reversedAt)delta-=r.amount;
   }
   for(const r of newEntries.filter(n=>!oldEntries.some(o=>o.id===n.id))){
     if(!Number.isFinite(r.amount)||r.amount<=0)throw Error('Invalid recovery amount.');
     if(r.reversedAt){
       const inferred=recoverySummary(before,old).inferred.find(x=>x.payslipId===r.payslipId&&x.amount===r.amount);
       if(!inferred)throw Error('Earlier recovery cannot safely be attributed.');
       delta-=r.amount;
     }else delta+=r.amount;
   }
   if(amount(a.recoveredAmount-old.recoveredAmount)!==amount(delta)||a.recoveredAmount<0||a.recoveredAmount>a.amount)
     throw Error('Recovery records and balance do not agree. Refresh and review before saving.');
 }
}

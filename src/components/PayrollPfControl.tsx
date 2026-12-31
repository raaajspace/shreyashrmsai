import {isPfEnabled,isManualPf,choosePf,applyPfPolicy,type SalaryParts,type PayrollPolicy} from '../utils/payrollDivision';

export function PayrollPfControl<T extends SalaryParts>({value,onChange,policy,disabled=false,monthlyOnly=false}:{value:T;onChange:(v:T)=>void;policy?:Partial<PayrollPolicy>;disabled?:boolean;monthlyOnly?:boolean}){
 const enabled=isPfEnabled(value),manual=isManualPf(value);
 return <div className="flex flex-wrap items-center gap-3 rounded-xl border border-[#dce2ea] bg-[#f8fafd] p-3">
   <label className="flex items-center gap-2 text-sm font-medium text-[#1f1f1f]"><input type="checkbox" checked={enabled} disabled={disabled} onChange={e=>onChange(choosePf(value,e.target.checked,policy))}/> PF applicable{monthlyOnly?' for this payroll':''}</label>
   <span className="text-xs text-[#5f6368]">{enabled ? (manual?'Custom contribution amounts':value.employeePf===0&&value.employerPf===0?'Enter contribution amounts or configure PF defaults':'Workspace contribution policy') : 'No employee or employer PF'}</span>
   {enabled&&manual&&<button type="button" disabled={disabled} onClick={()=>onChange(applyPfPolicy(value,policy))} className="ml-auto rounded-full border bg-white px-3 py-1 text-xs font-medium text-[#0b57d0] disabled:opacity-50">Use default contributions</button>}
 </div>;
}

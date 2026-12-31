import {NumberInput} from './NumberInput';
import {applyPtPolicy,editPt,isManualPt,type PayrollPolicy,type SalaryParts} from '../utils/payrollDivision';

export function PayrollPtField<T extends SalaryParts>({value,onChange,policy,disabled=false}:{value:T;onChange:(value:T)=>void;policy?:Partial<PayrollPolicy>;disabled?:boolean}){
 return <div>
  <label className="block text-[12.5px] font-medium text-[#444746]">Professional Tax (PT ₹)
   <NumberInput min={0} value={value.pt??0} disabled={disabled} onChange={e=>onChange(editPt(value,Number(e.target.value)||0))} className="mt-1.5 h-10 w-full rounded-xl border border-[#dce2ea] bg-white px-3 text-sm tabular-nums outline-none focus:border-[#0b57d0]"/>
  </label>
  {isManualPt(value,policy)&&!disabled&&<button type="button" onClick={()=>onChange(applyPtPolicy(value,policy))} className="mt-1 text-xs font-medium text-[#0b57d0]">Use automatic PT</button>}
 </div>;
}

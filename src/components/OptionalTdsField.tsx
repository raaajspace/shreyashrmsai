import {useState} from 'react';
import {Plus,X} from 'lucide-react';
import {NumberInput} from './NumberInput';

/** Keep the existing TDS numeric field so stored salaries, imports and old
 * payslips are preserved. A blank/removed field contributes nothing. */
export function OptionalTdsField({value,onChange,disabled=false}:{value:number;onChange:(value:number)=>void;disabled?:boolean}){
 const [opened,setOpened]=useState(false);
 if(!opened&&!(value>0))return disabled?null:<button type="button" onClick={()=>setOpened(true)} className="inline-flex w-fit items-center gap-1.5 rounded-full border border-[#dce2ea] px-3.5 py-2 text-sm font-medium text-[#0b57d0] hover:bg-[#f0f4f9]"><Plus size={15}/> Add TDS</button>;
 return <div className="flex items-end gap-2">
  <label className="flex-1 text-[12.5px] font-medium text-[#444746]">TDS (₹) · optional
   <NumberInput min={0} step={1} value={value} disabled={disabled} onChange={e=>{setOpened(true);onChange(Math.max(0,Number(e.target.value)||0));}} className="mt-1.5 h-10 w-full rounded-xl border border-[#dce2ea] bg-white px-3 text-sm tabular-nums outline-none focus:border-[#0b57d0]"/>
  </label>
  {!disabled&&<button type="button" title="Remove TDS" aria-label="Remove TDS" onClick={()=>{onChange(0);setOpened(false);}} className="flex h-10 w-10 items-center justify-center rounded-full text-[#b3261e] hover:bg-[#fce8e6]"><X size={17}/></button>}
 </div>;
}

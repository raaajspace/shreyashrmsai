import type { WorkspaceDefaults } from '../types/employee';

export type PayrollPolicy = Pick<WorkspaceDefaults, 'defaultEmployeePf' | 'defaultEmployerPf' | 'defaultPt' | 'salaryBasicPercent' | 'salaryHraPercent' | 'pfCalculation' | 'pfRatePercent' | 'pfWageCeiling' | 'ptCalculation'>;
export type SalaryParts = { basicSalary:number; hra:number; otherAllowances:number; employeePf:number; employerPf:number; pfEnabled?:boolean; pfManual?:boolean; pt?:number; ptManual?:boolean };
const money=(n:unknown)=>typeof n==='number'&&Number.isFinite(n)?Math.max(0,Math.round(n)):0;
export function payrollPolicy(defaults?: Partial<PayrollPolicy>) {
  const basic=defaults?.salaryBasicPercent??50, hra=defaults?.salaryHraPercent??40;
  const valid=Number.isFinite(basic)&&Number.isFinite(hra)&&basic>=0&&hra>=0&&basic+hra<=100;
  const method=defaults?.pfCalculation??'basic-da-capped';
  const rate=defaults?.pfRatePercent??12;
  const ceiling=defaults?.pfWageCeiling??25000;
  return {
    basicPercent:valid?basic:50, hraPercent:valid?hra:40,
    pfCalculation:method,
    ptCalculation:defaults?.ptCalculation??'telangana',
    pfRatePercent:Number.isFinite(rate)&&rate>=0&&rate<=100?rate:12,
    pfWageCeiling:money(ceiling),
    defaultEmployeePf:money(defaults?.defaultEmployeePf),defaultEmployerPf:money(defaults?.defaultEmployerPf),defaultPt:money(defaults?.defaultPt),
  };
}

export function divideGross(gross: number, defaults?: Partial<PayrollPolicy>) {
  const grossSalary=money(gross), p=payrollPolicy(defaults);
  const basicSalary=Math.min(grossSalary,Math.round(grossSalary*p.basicPercent/100));
  const hra=Math.min(grossSalary-basicSalary,Math.round(grossSalary*p.hraPercent/100));
  return {grossSalary,basicSalary,hra,otherAllowances:grossSalary-basicSalary-hra};
}
export function grossOf(parts: Pick<SalaryParts,'basicSalary'|'hra'|'otherAllowances'>) {
  return money(parts.basicSalary)+money(parts.hra)+money(parts.otherAllowances);
}
// Old records have no explicit choice. Infer it from the saved amounts, and
// keep their old amounts as manual overrides until HR chooses the shared policy.
export function isPfEnabled(parts:Pick<SalaryParts,'employeePf'|'employerPf'|'pfEnabled'>) {
  return parts.pfEnabled ?? (money(parts.employeePf)>0||money(parts.employerPf)>0);
}
export function isManualPf(parts:SalaryParts) {
  return parts.pfManual ?? (parts.pfEnabled===undefined&&isPfEnabled(parts));
}
function defaultPf(parts:SalaryParts, defaults?:Partial<PayrollPolicy>){
 const p=payrollPolicy(defaults);
 if(grossOf(parts)<=0)return {employeePf:0,employerPf:0};
 if(p.pfCalculation==='manual')return {employeePf:0,employerPf:0};
 if(p.pfCalculation==='fixed')return {employeePf:p.defaultEmployeePf,employerPf:p.defaultEmployerPf};
 const eligibleWages=money(parts.basicSalary)+(p.pfCalculation.startsWith('basic-da-')?money(parts.otherAllowances):0);
 const wage=p.pfCalculation.endsWith('-capped')?Math.min(eligibleWages,p.pfWageCeiling):eligibleWages;
 const value=money(wage*p.pfRatePercent/100);
 return {employeePf:value,employerPf:value};
}
/** Telangana monthly salary slabs: official state PT schedule. No tax
 * on a blank salary; HR can override exemptions or use a different policy. */
export function defaultPt(gross:number,defaults?:Partial<PayrollPolicy>){
 const p=payrollPolicy(defaults),wage=money(gross);
 if(wage===0||p.ptCalculation==='manual')return 0;
 if(p.ptCalculation==='fixed')return p.defaultPt;
 return wage<=15000?0:wage<=20000?150:200;
}
export function isManualPt(parts:SalaryParts,defaults?:Partial<PayrollPolicy>){
 return parts.ptManual??(parts.pt!==undefined&&money(parts.pt)!==defaultPt(grossOf(parts),defaults));
}
export function editPt<T extends SalaryParts>(parts:T,value:number):T{
 return {...parts,pt:money(value),ptManual:true};
}
export function applyPtPolicy<T extends SalaryParts>(parts:T,defaults?:Partial<PayrollPolicy>):T{
 return {...parts,pt:defaultPt(grossOf(parts),defaults),ptManual:false};
}
function adjustPt<T extends SalaryParts>(before:SalaryParts,after:T,defaults?:Partial<PayrollPolicy>):T{
 if(before.pt===undefined)return after;
 return isManualPt(before,defaults)?{...after,ptManual:true}:applyPtPolicy(after,defaults);
}
export function withGross<T extends SalaryParts>(parts:T,gross:number,defaults?:Partial<PayrollPolicy>):T & {grossSalary:number} {
 const next={...parts,...divideGross(gross,defaults)};
 const enabled=isPfEnabled(parts), manual=isManualPf(parts);
 const pf=!enabled||next.grossSalary===0?{employeePf:0,employerPf:0}:manual?{employeePf:money(parts.employeePf),employerPf:money(parts.employerPf)}:defaultPf(next,defaults);
 return adjustPt(parts,{...next,...pf,pfEnabled:enabled,pfManual:enabled&&manual},defaults);
}
export function choosePf<T extends SalaryParts>(parts:T,enabled:boolean,defaults?:Partial<PayrollPolicy>):T{
 return {...parts,pfEnabled:enabled,pfManual:false,...(enabled?defaultPf(parts,defaults):{employeePf:0,employerPf:0})};
}
export function editPf<T extends SalaryParts>(parts:T,key:'employeePf'|'employerPf',value:number):T {
 return isPfEnabled(parts)?{...parts,[key]:money(value),pfEnabled:true,pfManual:true}:parts;
}
export function applyPfPolicy<T extends SalaryParts>(parts:T,defaults?:Partial<PayrollPolicy>):T{
 return choosePf(parts,isPfEnabled(parts),defaults);
}
export function editEarnings<T extends SalaryParts & {grossSalary?:number}>(parts:T,key:'basicSalary'|'hra'|'otherAllowances',value:number,defaults?:Partial<PayrollPolicy>):T {
 const next={...parts,[key]:money(value)};
 if('grossSalary' in parts)next.grossSalary=grossOf(next);
 return adjustPt(parts,isPfEnabled(next)&&!isManualPf(next)?{...next,...defaultPf(next,defaults)}:next,defaults);
}
// CSV values that explicitly provide a matching split retain it. Gross-only (or
// a changed gross with stale split columns) uses the same live calculation.
export function importedEarnings(gross:number|undefined,basic:number|undefined,hra:number|undefined,other:number|undefined,defaults?:Partial<PayrollPolicy>){
 if(gross===undefined){ const parts={basicSalary:money(basic),hra:money(hra),otherAllowances:money(other)};return {...parts,grossSalary:grossOf(parts)}; }
 if(basic!==undefined&&hra!==undefined&&other!==undefined&&grossOf({basicSalary:basic,hra,otherAllowances:other})===money(gross))
  return {grossSalary:money(gross),basicSalary:money(basic),hra:money(hra),otherAllowances:money(other)};
 return divideGross(gross,defaults);
}
export function parsePfChoice(value:string):boolean|undefined{
 const v=value.trim().toLowerCase();
 if(['yes','true','1','enabled','applicable','y'].includes(v))return true;
 if(['no','false','0','disabled','not applicable','n'].includes(v))return false;
 return undefined;
}
export function importedPf<T extends SalaryParts>(parts:T,choice:boolean|undefined,employeePf:number|undefined,employerPf:number|undefined,defaults?:Partial<PayrollPolicy>):T{
 const enabled=choice??(money(employeePf)>0||money(employerPf)>0||(employeePf===0&&employerPf===0?false:isPfEnabled(parts)));
 if(!enabled)return choosePf(parts,false,defaults);
 const base=!isPfEnabled(parts)||!isManualPf(parts)?choosePf(parts,true,defaults):{...parts,pfEnabled:true,pfManual:true};
 if(employeePf===undefined&&employerPf===undefined)return base;
 return {...base,pfEnabled:true,pfManual:true,employeePf:employeePf===undefined?base.employeePf:money(employeePf),employerPf:employerPf===undefined?base.employerPf:money(employerPf)};
}

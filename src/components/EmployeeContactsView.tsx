import {useMemo,useState} from 'react';
import {Download,LayoutGrid,List,Search,Users} from 'lucide-react';
import type {Employee} from '../types/employee';
import {AvatarDP} from './AvatarDP';
import {downloadTextFile,getFullName} from '../utils/hrms';

export function employeeContacts(employees:Employee[],personal:boolean){
 return employees.filter(e=>e.status==='Active').map(e=>({
  id:e.id,squadId:e.squadId,name:getFullName(e),entity:e.entity,department:e.department,designation:e.designation,
  companyEmail:e.companyEmail||'',email:personal?e.email||'':'',phone:personal?e.phone||'':'',firstName:e.firstName,lastName:e.lastName,dpColor:e.dpColor,dpDataUrl:e.dpDataUrl
 }));
}
const csv=(value:string)=>'"'+(/^[\s]*[=+@-]/.test(value)?"'"+value:value).replace(/"/g,'""')+'"';
export function ContactsView({employees,canViewPersonal,canExport}:{employees:Employee[];canViewPersonal:boolean;canExport:boolean}){
 const contacts=useMemo(()=>employeeContacts(employees,canViewPersonal),[employees,canViewPersonal]);
 const [search,setSearch]=useState(''),[company,setCompany]=useState(''),[department,setDepartment]=useState(''),[grid,setGrid]=useState(false);
 const companies=[...new Set(contacts.map(c=>c.entity).filter(Boolean))].sort();
 const teams=[...new Set(contacts.filter(c=>!company||c.entity===company).map(c=>c.department).filter(Boolean))].sort();
 const filtered=contacts.filter(c=>(!company||c.entity===company)&&(!department||c.department===department)&&[c.name,c.squadId,c.entity,c.department,c.designation,c.companyEmail,c.email,c.phone].some(v=>(v||'').toLowerCase().includes(search.trim().toLowerCase()))).sort((a,b)=>a.name.localeCompare(b.name));
 const download=()=>{const header=['Squad ID','Name','Designation','Department','Company','Company email',...(canViewPersonal?['Personal email','Mobile']:[])];const rows=filtered.map(c=>[c.squadId,c.name,c.designation,c.department,c.entity,c.companyEmail,...(canViewPersonal?[c.email,c.phone]:[])]);downloadTextFile('Squad_Contacts.csv',[header,...rows].map(row=>row.map(v=>csv(v||'')).join(',')).join('\r\n'),'text/csv;charset=utf-8');};
 const control='rounded-xl border border-[#dce2ea] bg-white px-3 py-2 text-sm';
 return <section className="space-y-5">
  <div className="flex flex-wrap justify-between gap-3"><div><p className="text-sm text-[#5f6368]">Contacts / Directory</p><h1 className="font-display text-3xl font-medium">Contacts</h1><p className="mt-2 text-sm text-[#5f6368]">Contact details of published Squad members.</p></div>{canExport&&<button disabled={!filtered.length} onClick={download} className="inline-flex items-center gap-2 self-start rounded-full border px-4 py-2 text-sm disabled:opacity-50"><Download size={16}/> Export CSV</button>}</div>
  <div className="flex flex-wrap items-center gap-3 rounded-2xl border bg-[#f8fafd] p-4">
   <div className="relative flex min-w-[200px] flex-1 items-center"><Search size={16} className="absolute left-3 text-[#5f6368]"/><input aria-label="Search contacts" placeholder="Search Squad contacts" value={search} onChange={e=>setSearch(e.target.value)} className={control+' w-full pl-9'}/></div>
   <select aria-label="Company" value={company} onChange={e=>{setCompany(e.target.value);setDepartment('');}} className={control}><option value="">All companies</option>{companies.map(c=><option key={c}>{c}</option>)}</select>
   <select aria-label="Department" value={department} onChange={e=>setDepartment(e.target.value)} className={control}><option value="">All departments</option>{teams.map(c=><option key={c}>{c}</option>)}</select>
   <div className="flex rounded-full border bg-white p-1"><button aria-label="List view" aria-pressed={!grid} onClick={()=>setGrid(false)} className={'rounded-full p-2 '+(!grid?'bg-[#e8f0fe] text-[#0b57d0]':'')}><List size={18}/></button><button aria-label="Grid view" aria-pressed={grid} onClick={()=>setGrid(true)} className={'rounded-full p-2 '+(grid?'bg-[#e8f0fe] text-[#0b57d0]':'')}><LayoutGrid size={18}/></button></div>
  </div>
  <p className="text-sm text-[#5f6368]">{filtered.length} of {contacts.length} Squad contacts</p>
  {!filtered.length?<div className="rounded-2xl border border-dashed p-12 text-center text-[#5f6368]"><Users className="mx-auto mb-3" size={32}/>{contacts.length?'No matching contacts.':'No published Squad members yet.'}</div>:grid?<div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{filtered.map(c=><article key={c.id} className="rounded-2xl border p-5"><div className="flex gap-3"><AvatarDP employee={c}/><div className="min-w-0"><h2 className="font-medium">{c.name}</h2><p className="text-xs text-[#5f6368]">{c.squadId} · {c.designation}</p></div></div><p className="mt-4 text-sm">{c.entity} · {c.department}</p><p className="mt-2 break-all text-sm">{c.companyEmail||c.email||'—'}</p>{c.companyEmail&&c.email&&c.companyEmail!==c.email&&<p className="break-all text-sm">{c.email}</p>}{canViewPersonal&&<p className="text-sm">{c.phone||'—'}</p>}</article>)}</div>:<div className="overflow-x-auto rounded-2xl border"><table className="w-full min-w-[720px] text-left text-sm"><thead className="bg-[#f8fafd] text-xs text-[#5f6368]"><tr>{['Squad member','Designation','Company / Department','Company email',...(canViewPersonal?['Personal email','Mobile']:[])].map(h=><th key={h} className="p-4 font-medium">{h}</th>)}</tr></thead><tbody className="divide-y">{filtered.map(c=><tr key={c.id}><td className="p-4"><div className="flex items-center gap-3"><AvatarDP employee={c} className="h-10 w-10"/><div><p className="font-medium">{c.name}</p><p className="text-xs text-[#5f6368]">{c.squadId}</p></div></div></td><td className="p-4">{c.designation||'—'}</td><td className="p-4">{c.entity}<p className="text-xs text-[#5f6368]">{c.department}</p></td><td className="p-4 break-all">{c.companyEmail||'—'}</td>{canViewPersonal&&<><td className="p-4 break-all">{c.email||'—'}</td><td className="p-4 whitespace-nowrap">{c.phone||'—'}</td></>}</tr>)}</tbody></table></div>}
 </section>;
}

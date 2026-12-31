import {Download, Eye, ShieldCheck, X} from 'lucide-react';
import {useEffect,useState} from 'react';
import type {Employee} from '../types/employee';
import {formatDate} from '../utils/hrms';

// Only render the supported types of attached documents, never arbitrary URLs or HTML/SVG.
function isAttachment(value:unknown):value is string {
 return typeof value==='string'&&/^data:(?:application\/pdf|image\/(?:jpeg|png|webp|gif));base64,[A-Za-z0-9+/]+={0,2}$/.test(value);
}
export function EmployeeInsurance({employee}:{employee:Employee}){
 const insurance=employee.insurance;
 const [preview,setPreview]=useState<{url:string;name:string}|null>(null);
 useEffect(()=>{if(!preview)return;const close=(e:KeyboardEvent)=>{if(e.key==='Escape')setPreview(null);};window.addEventListener('keydown',close);return()=>window.removeEventListener('keydown',close);},[preview]);
 const policyDocs=(employee.documents||[]).filter(d=>/\b(insurance|mediclaim|health\s+cover)\b/i.test((d.name||'')+' '+(d.fileName||''))&&isAttachment(d.fileDataUrl));
 const hasCard=isAttachment(insurance?.cardDataUrl);
 const hasInsurance=insurance&&!!(insurance.provider||insurance.policyNumber||insurance.memberId||insurance.planType||insurance.sumInsured||insurance.validFrom||insurance.validTill||hasCard);
 const details=insurance?[
  ['Insured name',insurance.insuredName],['Insurance provider',insurance.provider],['Policy number',insurance.policyNumber],
  ['Member ID',insurance.memberId],['Plan type',insurance.planType],['Sum insured',insurance.sumInsured>0?'₹'+insurance.sumInsured.toLocaleString('en-IN'):undefined],
  ['Valid from',insurance.validFrom?formatDate(insurance.validFrom):undefined],['Valid until',insurance.validTill?formatDate(insurance.validTill):undefined],
  ['TPA / Support contact',insurance.tpaContact],['Support email',insurance.supportEmail]
 ].filter(([,value])=>!!value):[];
 const attachment=(url:string,name:string,label:string)=><div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border squad-hr-border squad-hr-inset p-4">
   <div className="min-w-0"><p className="font-bold">{label}</p><p className="break-all text-xs squad-hr-muted">{name}</p></div>
   <div className="flex flex-wrap gap-2">
    <button type="button" onClick={()=>setPreview({url,name})} className="inline-flex min-h-10 items-center gap-2 rounded-xl border squad-hr-border squad-hr-surface px-4 text-sm font-semibold"><Eye size={16}/> View</button>
    <a href={url} download={name} className="inline-flex min-h-10 items-center gap-2 rounded-xl squad-hr-primary px-4 text-sm font-semibold text-white squad-hr-primary-hover"><Download size={16}/> Download</a>
   </div>
 </div>;
 return <section className="rounded-[24px] border squad-hr-border squad-hr-surface p-5 sm:p-7">
  <div className="flex items-center gap-3"><div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl squad-hr-icon"><ShieldCheck size={25}/></div><h2 className="font-display text-2xl font-extrabold tracking-tight">Coverage details</h2></div>
  {!hasInsurance&&!policyDocs.length?<p className="py-12 text-center squad-hr-muted">No insurance details have been added yet. Contact HR for assistance.</p>:<>
   {!!details.length&&<dl className="mt-6 grid gap-4 rounded-2xl squad-hr-inset p-5 sm:grid-cols-2 lg:grid-cols-3">{details.map(([label,value])=><div key={label}><dt className="text-xs font-medium squad-hr-muted">{label}</dt><dd className="mt-1 break-words font-semibold">{value}</dd></div>)}</dl>}
   <div className="mt-6 space-y-3">
    <h3 className="font-display text-lg font-bold">Insurance card</h3>
    {hasCard&&insurance?.cardDataUrl?attachment(insurance.cardDataUrl,insurance.cardFileName||('insurance-card.'+(insurance.cardDataUrl.startsWith('data:application/pdf')?'pdf':insurance.cardDataUrl.split('/')[1]?.split(';')[0]||'png')),'Your insurance card'):<p className="text-sm squad-hr-muted">Your insurance card has not been uploaded yet.</p>}
   </div>
   {!!policyDocs.length&&<div className="mt-6 space-y-3"><h3 className="font-display text-lg font-bold">Policy documents</h3>{policyDocs.map(d=><div key={d.id}>{attachment(d.fileDataUrl!,d.fileName||d.name||'policy-document',d.name||'Insurance document')}</div>)}</div>}
  </>}
  {preview&&<div className="fixed inset-0 squad-hr-dialog-layer flex items-center justify-center squad-hr-backdrop p-3 sm:p-6" role="dialog" aria-modal="true" aria-label="Insurance document preview" onClick={()=>setPreview(null)}>
   <div className="squad-hr-dialog flex w-full max-w-4xl flex-col overflow-hidden rounded-2xl squad-hr-surface" onClick={e=>e.stopPropagation()}>
    <header className="flex items-center justify-between gap-3 border-b p-4"><h3 className="min-w-0 break-all font-semibold">{preview.name}</h3><button autoFocus type="button" className="rounded-xl p-2 squad-hr-hover" aria-label="Close preview" onClick={()=>setPreview(null)}><X size={22}/></button></header>
    {preview.url.startsWith('data:application/pdf')?<iframe title="Insurance PDF" src={preview.url} className="h-[68vh] w-full"/>:<img src={preview.url} alt="Insurance document" className="max-h-[68vh] w-full object-contain"/>}
    <div className="flex justify-end border-t p-4"><a href={preview.url} download={preview.name} className="inline-flex items-center gap-2 rounded-xl squad-hr-primary px-4 py-3 text-sm font-semibold text-white"><Download size={16}/> Download</a></div>
   </div>
  </div>}
 </section>;
}

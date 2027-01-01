import {useState,type ReactNode} from 'react';
import {attachment} from '../utils/engagementApi';
export const categories=['Workplace misconduct','Gossiping & rumours','Sexual harassment / PoSH','Bullying & discrimination','Policy violations','Fraud & unethical practices','Other incidents'];
export const ideaCategories=['Event concept','Marketing','Creative','Cost saving','Business opportunity','Process improvement','Technology / AI','Other'];
export const fieldTypes=['text','textarea','email','phone','number','date','select','checkbox','file'];
export const caseStatuses=['Under Review','Additional Information Required','Investigation in Progress','Resolved','Substantiated','Not Substantiated','Closed'];
export const applicationStatuses=['Under Review','Shortlisted','Interview Scheduled','Selected','Offered','Joined','Rejected'];
export const formData=(f:HTMLFormElement)=>Object.fromEntries(new FormData(f)) as Record<string,string>;
export function Field({label,children}:{label:string;children:ReactNode}){return <label className="eng-label"><span>{label}</span>{children}</label>}
export function Input({label,...props}:React.InputHTMLAttributes<HTMLInputElement>&{label:string}){return <Field label={label}><input {...props}/></Field>}
export function Text({label,...props}:React.TextareaHTMLAttributes<HTMLTextAreaElement>&{label:string}){return <Field label={label}><textarea rows={3} {...props}/></Field>}
export function Select({label,options,...props}:React.SelectHTMLAttributes<HTMLSelectElement>&{label:string;options:(string|{value:string;label:string})[]}){return <Field label={label}><select {...props}>{options.map(o=>typeof o==='string'?<option key={o}>{o}</option>:<option key={o.value} value={o.value}>{o.label}</option>)}</select></Field>}
export function Attachments({label='Supporting evidence',value,set,max=3}:{label?:string;value:any[];set:(v:any[])=>void;max?:number}){
 const [error,setError]=useState(''),[busy,setBusy]=useState(false);
 return <Field label={label}><input type="file" disabled={busy||value.length>=max} accept="image/jpeg,image/png,image/webp,application/pdf" multiple={max>1} onChange={async e=>{const f=Array.from(e.target.files||[]);e.target.value='';setBusy(true);setError('');try{if(f.length+value.length>max)throw Error('Too many attachments.');set([...value,...await Promise.all(f.map(attachment))]);}catch(e){setError((e as Error).message)}finally{setBusy(false)}}}/>{value.map((v,i)=><div className="eng-row" key={i}><span>{v.name}</span><button type="button" onClick={()=>set(value.filter((_,j)=>i!==j))}>Remove</button></div>)}{busy&&<small>Reading files…</small>}{error&&<p role="alert">{error}</p>}</Field>
}
export function Files({files=[]}:{files?:any[]}){return <div className="eng-files">{files.filter(f=>typeof f.dataUrl==='string'&&/^data:(image\/(jpeg|png|webp)|application\/pdf);base64,/.test(f.dataUrl)).map((f,i)=><a key={i} href={f.dataUrl} download={f.name||'Attachment'}>{f.name||'Download attachment'}</a>)}</div>}
export function Card({title,children}:{title?:string;children:ReactNode}){return <section className="eng-card">{title&&<h3>{title}</h3>}{children}</section>}
export function Empty({children}:{children:ReactNode}){return <p className="eng-muted">{children}</p>}
export function Status({value}:{value:string}){return <span className="eng-status">{value}</span>}
export function CaseReplyForm({label,busy,send}:{label:string;busy:boolean;send:(body:{text:string;evidence:any[]})=>Promise<any>}){
 const [evidence,setEvidence]=useState<any[]>([]);
 return <form onSubmit={async e=>{e.preventDefault();const f=e.currentTarget;if(await send({text:formData(f).text,evidence})){f.reset();setEvidence([])}}}><Text label={label} name="text" required maxLength={3000}/><Attachments label="Additional evidence" value={evidence} set={setEvidence}/><button disabled={busy}>Send private reply</button></form>
}

import {useEffect,useState} from 'react';
import {getEmployeeAccount,saveEmployeeAccount} from '../utils/employeePortalApi';
export function EmployeePortalAccountPanel({employeeId,squadId}:{employeeId:string;squadId:string}){
  const [username,setUsername]=useState(''),[password,setPassword]=useState(''),[enabled,setEnabled]=useState(true),[exists,setExists]=useState(false),[busy,setBusy]=useState(false),[ready,setReady]=useState(false),[message,setMessage]=useState('');
  const load=async()=>{setBusy(true);setReady(false);setMessage('');try{const {account}=await getEmployeeAccount(employeeId);setExists(!!account);setUsername(account?.username||squadId.toLowerCase().replace(/[^a-z0-9_.-]/g,''));setEnabled(account?.enabled??true);setPassword('');setReady(true);}catch(e){setMessage((e as Error).message);}finally{setBusy(false);}};
  useEffect(()=>{void load();},[employeeId]);
  return <section className="mt-4 rounded-2xl border border-[#e5e8ec] bg-[#f8fafd] p-4 print:hidden">
    <h3 className="font-medium">Employee Portal access</h3><p className="mt-1 text-sm text-[#5f6368]">Issue or reset a server-verified employee password. This account can access only its own employee records.</p>
    {ready?<form className="mt-3 flex flex-wrap items-end gap-3" onSubmit={async e=>{e.preventDefault();if(busy)return;setBusy(true);setMessage('');try{await saveEmployeeAccount(employeeId,{username,password,enabled});setExists(true);setPassword('');setMessage('Employee account saved. Share the username and password securely.');}catch(e){setMessage((e as Error).message);}finally{setBusy(false);}}}>
      <label className="flex flex-col gap-1 text-sm">Username<input className="rounded-lg border bg-white p-2" value={username} onChange={e=>setUsername(e.target.value)} minLength={3} maxLength={64} required/></label>
      <label className="flex flex-col gap-1 text-sm">{exists?'New password (optional)':'Password (12+ characters)'}<input className="rounded-lg border bg-white p-2" type="password" autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)} minLength={12} maxLength={128} required={!exists}/></label>
      <label className="flex items-center gap-2 self-center pt-4 text-sm"><input type="checkbox" checked={enabled} onChange={e=>setEnabled(e.target.checked)}/> Enable portal</label>
      <button disabled={busy} className="rounded-full bg-[#0b57d0] px-4 py-2 text-sm text-white disabled:opacity-50">Save account</button>
      <a href="/employee" target="_blank" rel="noreferrer" className="rounded-full border px-4 py-2 text-sm text-[#0b57d0]">Employee login</a>
    </form>:<button disabled={busy} onClick={()=>void load()} className="mt-3 rounded-full border px-4 py-2 text-sm">Reload account</button>}
    {message&&<p role="status" className="mt-3 text-sm">{message}</p>}
  </section>;
}

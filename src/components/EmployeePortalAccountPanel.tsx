import {useEffect,useState,useRef} from 'react';
import {getEmployeeAccount,saveEmployeeAccount,type Account} from '../utils/employeePortalApi';
import type {PermissionKey} from '../types/employee';

type Mode='create'|'edit'|'reset';
export function EmployeePortalAccountPanel({employeeId,squadId,permissions}:{employeeId:string;squadId:string;permissions:PermissionKey[]|null}){
 const can=(p:PermissionKey)=>permissions===null||permissions.includes(p);
 const [account,setAccount]=useState<Account|null|undefined>(undefined),[username,setUsername]=useState(''),[password,setPassword]=useState(''),[enabled,setEnabled]=useState(true),[mode,setMode]=useState<Mode|null>(null),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const [failed,setFailed]=useState(false);
 const request=useRef(0);
 const load=async()=>{const seq=++request.current;try{const r=await getEmployeeAccount(employeeId);if(seq===request.current){setAccount(r.account);setFailed(false);}}catch{if(seq===request.current)setFailed(true);}};
 useEffect(()=>{void load();const refresh=()=>{if(!document.hidden)void load();};const t=window.setInterval(refresh,8000);window.addEventListener('focus',refresh);return()=>{request.current++;clearInterval(t);window.removeEventListener('focus',refresh);};},[employeeId]);
 const edit=(kind:Mode)=>{setUsername(account?.username||squadId.toLowerCase().replace(/[^a-z0-9_.-]/g,''));setPassword('');setEnabled(account?.enabled??true);setMessage('');setMode(kind);};
 const save=async(next:Account,p:string,action:Mode|'toggle')=>{if(busy)return;setBusy(true);setMessage('');request.current++;try{const r=await saveEmployeeAccount(employeeId,{...next,password:p,action});request.current++;setAccount(r.account);setPassword('');setMode(null);setFailed(false);setMessage('Portal access saved.');window.dispatchEvent(new Event('employee-accounts-changed'));}catch(e){setMessage((e as Error).message);}finally{setBusy(false);}};
 const submit=()=>{if(mode==='create'&&!account&&can('employeePortal.configure'))void save({username,enabled},password,'create');
  else if(account&&mode==='edit'&&can('employeePortal.editUsername'))void save({...account,username},'','edit');
  else if(account&&mode==='reset'&&can('employeePortal.resetPassword'))void save(account,password,'reset');
  else {setMode(null);setMessage('Account access changed. Please try again.');}
 };
 const btn='rounded-full border bg-white px-4 py-2 text-sm font-medium text-[#0b57d0] disabled:opacity-50';
 return <section className="mt-4 rounded-2xl border border-[#e5e8ec] bg-[#f8fafd] p-4 print:hidden">
  <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-medium">Employee Portal access</h3>{account&&<span className={'rounded-full px-3 py-1 text-xs font-medium '+(account.enabled?'bg-[#e6f4ea] text-[#137333]':'bg-[#fef7e0] text-[#8a5300]')}>{account.enabled?'Portal Enabled':'Portal Disabled'}</span>}</div>
  {account===undefined?<div className="mt-3 text-sm text-[#5f6368]">{failed?'Unable to check portal access.':'Checking portal access…'}{failed&&<button onClick={()=>void load()} className={btn+' ml-2'}>Retry</button>}</div>:<>
   {failed&&<p role="alert" className="mt-2 text-sm text-[#b3261e]">Unable to refresh access. <button onClick={()=>void load()} className="underline">Retry</button></p>}
   {account?<p className="mt-2 text-sm">Username: <strong>{account.username}</strong></p>:<p className="mt-2 text-sm text-[#5f6368]">Portal not configured.</p>}
   {!mode&&<div className="mt-3 flex flex-wrap gap-2">
    {account?<>{can('employeePortal.editUsername')&&<button disabled={busy||failed} className={btn} onClick={()=>edit('edit')}>Edit Username</button>}{can('employeePortal.resetPassword')&&<button disabled={busy||failed} className={btn} onClick={()=>edit('reset')}>Reset Password</button>}{can('employeePortal.toggleAccess')&&<button disabled={busy||failed} className={btn} onClick={()=>{if(confirm(account.enabled?'Disable this employee’s portal access?':'Enable this employee’s portal access?'))void save({...account,enabled:!account.enabled},'','toggle');}}>{account.enabled?'Disable Access':'Enable Access'}</button>}</>:can('employeePortal.configure')&&<button disabled={busy||failed} className={btn} onClick={()=>edit('create')}>Configure Access</button>}
    <a href="/employee" target="_blank" rel="noopener noreferrer" className={btn}>Open Employee Portal</a>
   </div>}
   {mode&&<form className="mt-3 flex flex-wrap items-end gap-3" onSubmit={e=>{e.preventDefault();submit();}}>
    {mode!=='reset'&&<label className="flex flex-col gap-1 text-sm">Username<input className="rounded-lg border bg-white p-2" value={username} onChange={e=>setUsername(e.target.value)} minLength={3} maxLength={64} required disabled={busy}/></label>}
    {mode!=='edit'&&<label className="flex flex-col gap-1 text-sm">Password (4+ characters)<input className="rounded-lg border bg-white p-2" type="password" autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)} minLength={4} maxLength={128} required disabled={busy}/></label>}
    {mode==='create'&&<label className="flex items-center gap-2 self-center pt-4 text-sm"><input type="checkbox" checked={enabled} onChange={e=>setEnabled(e.target.checked)}/> Enable portal</label>}
    <button disabled={busy||failed} className="rounded-full bg-[#0b57d0] px-4 py-2 text-sm text-white disabled:opacity-50">Save account</button><button type="button" disabled={busy} onClick={()=>{setMode(null);setPassword('');}} className={btn}>Cancel</button>
   </form>}
  </>}
  {message&&<p role="status" className="mt-3 text-sm">{message}</p>}
 </section>;
}

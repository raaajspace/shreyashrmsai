import { useEffect, useState } from 'react';
import { Shield, UserPlus, Trash2, RefreshCw, Pencil } from 'lucide-react';
import type { AdminUser, PermissionKey } from '../../types/employee';
import { API_HEADERS, readApiJson, type ActiveSession } from '../../utils/authApi';
import { ROLE_PRESETS } from '../../utils/settingsDefaults';
import { DELEGATABLE_PERMISSIONS, OWNER_ONLY, ROLE_PERMISSION_GROUPS } from '../../utils/rolePermissions';
type PublicAdmin = {username:string;displayName:string;createdAt:string;roleName:string|null;permissions:PermissionKey[]|null};
type AdminList = { configured:boolean;owner:ActiveSession;admins:PublicAdmin[] };
async function request<T>(path='',method='GET',body?:unknown):Promise<T>{
  const r=await fetch('/api/admins'+path,{method,credentials:'same-origin',cache:'no-store',headers:API_HEADERS,body:body===undefined?undefined:JSON.stringify(body)});
  const v=await readApiJson<T&{error?:string}>(r);if(!r.ok)throw new Error(v.error||'Unable to manage admins.');return v;
}
export function SettingsRolesTab({ admins, isOwner }: {admins: AdminUser[];isOwner:boolean}){
  const [list,setList]=useState<AdminList|null>(null), [loading,setLoading]=useState(false),[saving,setSaving]=useState(false);
  const [error,setError]=useState(''),[notice,setNotice]=useState('');
  const [open,setOpen]=useState(false),[editing,setEditing]=useState<PublicAdmin|null>(null);
  const [name,setName]=useState(''),[username,setUsername]=useState(''),[pin,setPin]=useState(''),[role,setRole]=useState('');
  const [permissions,setPermissions]=useState<PermissionKey[]>([]);
  const refresh=async()=>{setLoading(true);setError('');try{setList(await request<AdminList>());}catch(e){setList(null);setError((e as Error).message);}finally{setLoading(false);}};
  useEffect(()=>{if(isOwner)void refresh();},[isOwner]);
  function begin(a:PublicAdmin|null){setEditing(a);setName(a?.displayName||'');setUsername(a?.username||'');setRole(a?.roleName||'');setPin('');setPermissions(a?.permissions||[]);setError('');setNotice('');setOpen(true);}
  function toggle(keys:PermissionKey[]){const enabled=keys.filter(k=>!OWNER_ONLY.includes(k));setPermissions(old=>enabled.every(k=>old.includes(k))?old.filter(k=>!enabled.includes(k)):[...new Set([...old,...enabled])]);}
  async function save(e:React.FormEvent){e.preventDefault();if(saving||!permissions.length||!role.trim())return;setSaving(true);setError('');try{
    await request(editing?'/'+encodeURIComponent(editing.username):'',editing?'PUT':'POST',{displayName:name,username,roleName:role,password:pin,permissions});
    setNotice(editing?'Role and permissions updated. Existing sessions have been revoked.':'Administrator created. Share the PIN privately.');setPin('');setOpen(false);await refresh();
  }catch(e){setError((e as Error).message);}finally{setSaving(false);}}
  async function revoke(a:PublicAdmin){if(saving||!window.confirm('Revoke access for @'+a.username+'? Existing sessions will end.'))return;setSaving(true);setError('');try{await request('/'+encodeURIComponent(a.username),'DELETE');setNotice('Administrator access revoked.');await refresh();}catch(e){setError((e as Error).message);}finally{setSaving(false);}}
  if(!isOwner)return <section className="rounded-2xl border bg-white p-6">Only the Super Admin may manage administrator accounts.</section>;
  return <div className="space-y-5">
    <section className="rounded-2xl border border-[#dadce0] bg-white p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><h2 className="flex items-center gap-2 text-xl font-medium"><Shield size={21}/> Roles &amp; Permissions</h2><p className="mt-2 max-w-2xl text-sm text-[#5f6368]">Create administrators, set a four-digit passcode and choose module access across all companies.</p></div>
        <div className="flex gap-2"><button type="button" onClick={()=>void refresh()} disabled={loading||saving} className="flex gap-2 rounded-full border px-4 py-2 text-sm"><RefreshCw size={16}/> Refresh</button><button type="button" onClick={()=>begin(null)} disabled={!list?.configured||loading||saving||open} className="flex gap-2 rounded-full bg-[#0b57d0] px-4 py-2 text-sm font-medium text-white disabled:opacity-50"><UserPlus size={17}/> Add Admin</button></div>
      </div>
      {list&&!list.configured&&<p className="mt-4 rounded-xl bg-[#fef7e0] p-4 text-sm">Account management is unavailable. Check Settings → Database.</p>}
      {error&&!open&&<p role="alert" className="mt-4 rounded-xl bg-[#fce8e6] p-3 text-sm text-[#b3261e]">{error}</p>}
      {notice&&<p role="status" className="mt-4 rounded-xl bg-[#e6f4ea] p-3 text-sm text-[#137333]">{notice}</p>}
      {loading&&<p role="status" className="mt-4 text-sm">Loading administrators…</p>}
      <div className="mt-5 overflow-x-auto"><table className="w-full text-left text-sm"><thead className="border-b text-[#5f6368]"><tr><th className="p-3">Name</th><th className="p-3">Username</th><th className="p-3">Role</th><th className="p-3">Permissions</th><th className="p-3">Actions</th></tr></thead><tbody>
        {list&&<tr className="border-b"><td className="p-3 font-medium">{list.owner.displayName}</td><td className="p-3">{list.owner.username}</td><td className="p-3">Super Admin</td><td className="p-3">All permissions</td><td className="p-3 text-[#5f6368]">Server configured</td></tr>}
        {list?.admins.map(a=><tr key={a.username} className="border-b"><td className="p-3 font-medium">{a.displayName}</td><td className="p-3">{a.username}</td><td className="p-3">{a.roleName||'Needs setup'}</td><td className="p-3">{a.permissions?a.permissions.length+' selected':'Login disabled until updated'}</td><td className="p-3"><div className="flex gap-3"><button type="button" disabled={saving} onClick={()=>begin(a)} className="flex items-center gap-1 text-[#0b57d0]"><Pencil size={16}/> Edit</button><button type="button" disabled={saving} onClick={()=>void revoke(a)} className="flex items-center gap-1 text-[#b3261e]"><Trash2 size={16}/> Revoke</button></div></td></tr>)}
      </tbody></table></div>
    </section>
    {open&&list?.configured&&<section className="rounded-2xl border border-[#dadce0] bg-white p-5 sm:p-6">
      <h3 className="text-xl font-medium">{editing?'Edit Admin':'Add Admin'}</h3>
      <form className="mt-5 space-y-6" onSubmit={save}>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="grid gap-1 text-sm">Display name<input className="rounded-lg border p-3" value={name} onChange={e=>setName(e.target.value)} required maxLength={100}/></label>
          <label className="grid gap-1 text-sm">Username<input className="rounded-lg border p-3" value={username} disabled={!!editing} onChange={e=>setUsername(e.target.value)} required minLength={3} maxLength={64} autoComplete="off"/></label>
          <label className="grid gap-1 text-sm">4-digit passcode{editing?.permissions?' (leave blank to keep current PIN)':''}<input className="rounded-lg border p-3 tracking-widest" type="password" inputMode="numeric" pattern="[0-9]{4}" maxLength={4} value={pin} onChange={e=>setPin(e.target.value.replace(/[^0-9]/g,'').slice(0,4))} required={!editing?.permissions} autoComplete="new-password"/></label>
          <label className="grid gap-1 text-sm">Custom role name<input className="rounded-lg border p-3" value={role} onChange={e=>setRole(e.target.value)} required maxLength={100} placeholder="e.g. HR Executive"/></label>
        </div>
        <div className="flex flex-wrap items-center gap-2"><label className="text-sm font-medium">Role presets</label>{ROLE_PRESETS.filter(r=>r.name!=='Super Admin').map(r=><button key={r.name} type="button" className="rounded-full border px-3 py-1.5 text-xs text-[#0b57d0]" onClick={()=>{setRole(r.name);setPermissions(r.permissions.filter(k=>!OWNER_ONLY.includes(k)));}}>{r.name}</button>)}</div>
        <div className="flex items-center justify-between gap-2"><h4 className="font-medium">Select module permissions ({permissions.length})</h4><div className="flex gap-3 text-sm"><button type="button" className="text-[#0b57d0]" onClick={()=>setPermissions([...DELEGATABLE_PERMISSIONS])}>Select all</button><button type="button" className="text-[#5f6368]" onClick={()=>setPermissions([])}>Clear</button></div></div>
        <div className="grid gap-4 lg:grid-cols-2">{ROLE_PERMISSION_GROUPS.map(g=><div key={g.id} className="rounded-xl border p-4"><div className="mb-3 flex justify-between gap-2"><h5 className="font-medium">{g.label}</h5><button type="button" className="text-xs text-[#0b57d0]" onClick={()=>toggle(g.items.map(i=>i.key))}>Toggle group</button></div><div className="space-y-2">{g.items.map(i=><label key={i.key} className={'flex items-start gap-2 rounded-lg p-2 '+(OWNER_ONLY.includes(i.key)?'opacity-50':'hover:bg-[#f3f6fb]')}><input className="mt-0.5 h-4 w-4 accent-[#0b57d0]" type="checkbox" checked={permissions.includes(i.key)} disabled={OWNER_ONLY.includes(i.key)} onChange={()=>toggle([i.key])}/><span><span className="block text-sm font-medium">{i.label}{OWNER_ONLY.includes(i.key)?' (Super Admin only)':''}</span><span className="block text-xs text-[#5f6368]">{i.description}</span></span></label>)}</div></div>)}</div>
        <p className="rounded-xl bg-[#fef7e0] p-3 text-xs text-[#795700]">All companies are included. Grant only the necessary permissions. Four-digit PINs are weak: use trusted devices and restrict public access. Certain operations require more than one permission (for example approving a bank change requires Edit Personal &amp; Bank).</p>
        {error&&<p role="alert" className="text-sm text-[#b3261e]">{error}</p>}
        <div className="flex justify-end gap-3"><button type="button" disabled={saving} onClick={()=>{setOpen(false);setPin('');}} className="rounded-full border px-4 py-2 text-sm">Cancel</button><button type="submit" disabled={saving||!permissions.length} className="rounded-full bg-[#0b57d0] px-5 py-2 text-sm text-white disabled:opacity-50">{saving?'Saving…':editing?'Save Changes':'Create Admin'}</button></div>
      </form>
    </section>}
    {admins.length>0&&<section className="rounded-xl border bg-white p-5"><h3 className="font-medium">Legacy browser admin records</h3><p className="text-sm text-[#5f6368]">Reference only — these records do not allow login.</p><ul className="mt-2 text-sm">{admins.map(a=><li key={a.id}>{a.name} (@{a.username})</li>)}</ul></section>}
  </div>;
}

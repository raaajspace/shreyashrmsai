import { useEffect, useState } from 'react';
import { Shield, UserPlus, Trash2, RefreshCw } from 'lucide-react';
import type { AdminUser } from '../../types/employee';
import { API_HEADERS, readApiJson, type ActiveSession } from '../../utils/authApi';

type PublicAdmin = { username: string; displayName: string; createdAt: string };
type AdminList = { configured: boolean; owner: ActiveSession; admins: PublicAdmin[] };
async function adminRequest<T>(path = '', method = 'GET', body?: unknown): Promise<T> {
  const response = await fetch('/api/admins' + path, { method, credentials: 'same-origin', cache: 'no-store',
    headers: API_HEADERS, body: body === undefined ? undefined : JSON.stringify(body) });
  const data = await readApiJson<T & { error?: string }>(response);
  if (!response.ok) throw new Error(data.error || 'Unable to manage administrators.');
  return data;
}
export function SettingsRolesTab({ admins, isOwner }: { admins: AdminUser[]; isOwner: boolean }) {
  const [list, setList] = useState<AdminList | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [saving, setSaving] = useState(false);
  const refresh = async () => {
    setLoading(true); setError('');
    try { setList(await adminRequest<AdminList>()); }
    catch (e) { setList(null); setError(e instanceof Error ? e.message : 'Unable to load administrators.'); }
    finally { setLoading(false); }
  };
  useEffect(() => { if (isOwner) void refresh(); }, [isOwner]);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (saving || !confirmed || !list?.configured) return;
    setSaving(true); setError(''); setNotice('');
    try {
      await adminRequest('', 'POST', { username, displayName, password, fullAccessConfirmed: confirmed });
      setPassword(''); setOpen(false); setUsername(''); setDisplayName(''); setConfirmed(false);
      setNotice('Administrator created. Share the password securely with the authorized person.');
      await refresh();
    } catch (e) { setError(e instanceof Error ? e.message : 'Unable to add admin.'); }
    finally { setSaving(false); }
  }
  async function remove(admin: PublicAdmin) {
    if (saving || !window.confirm('Revoke access for @' + admin.username + '? Their server sessions will be invalidated. Workspace records will not be deleted.')) return;
    setSaving(true); setError(''); setNotice('');
    try {
      await adminRequest('/' + encodeURIComponent(admin.username), 'DELETE');
      setNotice('Administrator access revoked.');
      await refresh();
    } catch (e) { setError(e instanceof Error ? e.message : 'Unable to revoke access.'); }
    finally { setSaving(false); }
  }
  if (!isOwner) return <section className="rounded-2xl border border-[#dadce0] bg-white p-6">
    <h2 className="text-xl font-medium">Administrator access</h2>
    <p className="mt-2 text-sm text-[#5f6368]">You have full workspace access. Only the Super Admin can create or revoke administrator accounts.</p>
  </section>;
  return <div className="space-y-5">
    <section className="rounded-2xl border border-[#dadce0] bg-white p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-xl font-medium text-[#1f1f1f]"><Shield size={21} /> Administrators</h2>
          <p className="mt-2 max-w-2xl text-sm text-[#5f6368]">Manage server-verified accounts. Additional admins have access to all companies, employees, payroll and documents, but cannot manage accounts.</p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => void refresh()} disabled={loading || saving} className="flex items-center gap-2 rounded-full border border-[#dadce0] px-4 py-2 text-sm disabled:opacity-50"><RefreshCw size={16} /> Refresh</button>
          <button type="button" onClick={() => { setOpen(true); setNotice(''); setError(''); }} disabled={!list?.configured || loading || saving || open} className="flex items-center gap-2 rounded-full bg-[#0b57d0] px-4 py-2 text-sm font-medium text-white disabled:opacity-50"><UserPlus size={17} /> Add Admin</button>
        </div>
      </div>
      {list && !list.configured && <p className="mt-4 rounded-xl bg-[#fef7e0] p-4 text-sm text-[#795700]">Connect Hostinger MySQL in Database settings and redeploy first. Admin credentials are never stored in browser-only workspaces.</p>}
      {error && <p role="alert" className="mt-4 rounded-xl bg-[#fce8e6] p-3 text-sm text-[#b3261e]">{error}</p>}
      {notice && <p role="status" className="mt-4 rounded-xl bg-[#e6f4ea] p-3 text-sm text-[#137333]">{notice}</p>}
      {loading && <p role="status" className="mt-4 text-sm text-[#5f6368]">Loading administrator accounts…</p>}
      <div className="mt-5 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-[#dadce0] text-[#5f6368]"><tr><th className="px-3 py-3">Name</th><th className="px-3 py-3">Username</th><th className="px-3 py-3">Access</th><th className="px-3 py-3">Actions</th></tr></thead>
          <tbody>
            {list && <tr className="border-b border-[#e8eaed]"><td className="px-3 py-3 font-medium">{list.owner.displayName}</td><td className="px-3 py-3">{list.owner.username}</td><td className="px-3 py-3">Super Admin</td><td className="px-3 py-3 text-[#5f6368]">Server configured</td></tr>}
            {list?.admins.map(a => <tr key={a.username} className="border-b border-[#e8eaed]"><td className="px-3 py-3 font-medium">{a.displayName}</td><td className="px-3 py-3">{a.username}</td><td className="px-3 py-3">Full Access Admin</td><td className="px-3 py-3"><button type="button" disabled={saving} onClick={() => void remove(a)} className="inline-flex items-center gap-1 text-[#b3261e] disabled:opacity-50"><Trash2 size={16} /> Revoke</button></td></tr>)}
          </tbody>
        </table>
      </div>
      {list?.configured && <p className="mt-4 text-xs text-[#5f6368]">To reset an additional admin password, revoke the account and recreate it. This also ends existing sessions. Use one editing device at a time: database sync replaces the entire workspace snapshot.</p>}
    </section>
    {open && list?.configured && <section className="rounded-2xl border border-[#dadce0] bg-white p-6">
      <h3 className="text-lg font-medium">Add full-access administrator</h3>
      <form className="mt-4 grid max-w-xl gap-4" onSubmit={add}>
        <label className="grid gap-1 text-sm">Display name<input className="rounded-lg border border-[#dadce0] p-3" value={displayName} onChange={e => setDisplayName(e.target.value)} required maxLength={100} autoComplete="off" /></label>
        <label className="grid gap-1 text-sm">Username<input className="rounded-lg border border-[#dadce0] p-3" value={username} onChange={e => setUsername(e.target.value)} required minLength={3} maxLength={64} autoComplete="off" /></label>
        <label className="grid gap-1 text-sm">Password (at least 16 characters)<input className="rounded-lg border border-[#dadce0] p-3" type="password" value={password} onChange={e => setPassword(e.target.value)} required minLength={16} maxLength={256} autoComplete="new-password" /></label>
        <label className="flex items-start gap-3 rounded-xl bg-[#fef7e0] p-3 text-sm"><input className="mt-1" type="checkbox" checked={confirmed} onChange={e => setConfirmed(e.target.checked)} required /> I authorize this account to access and modify all HRMS records, including confidential employee and payroll information.</label>
        <div className="flex justify-end gap-3">
          <button type="button" disabled={saving} onClick={() => { setOpen(false); setPassword(''); setConfirmed(false); }} className="rounded-full border border-[#dadce0] px-4 py-2 text-sm">Cancel</button>
          <button type="submit" disabled={saving || !confirmed} className="rounded-full bg-[#0b57d0] px-5 py-2 text-sm text-white disabled:opacity-50">{saving ? 'Saving…' : 'Create Admin'}</button>
        </div>
        {error && <p role="alert" className="text-sm text-[#b3261e]">{error}</p>}
      </form>
    </section>}
    {admins.length > 0 && <section className="rounded-2xl border border-[#dadce0] bg-white p-5">
      <h3 className="font-medium">Legacy admin records</h3><p className="mt-1 text-sm text-[#5f6368]">Retained for reference only. These browser records do not grant server login. Create a new verified account above for each authorized person.</p>
      <ul className="mt-3 space-y-2 text-sm text-[#5f6368]">{admins.map(a => <li key={a.id}>{a.name} (@{a.username}) — legacy / no login</li>)}</ul>
    </section>}
  </div>;
}

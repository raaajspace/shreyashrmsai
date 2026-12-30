import type {DatabaseSyncPreferences} from '../../types/employee';
import {useEffect,useState} from 'react';
import {Database,Download,RefreshCw,ShieldCheck} from 'lucide-react';
import {fetchServerDbStatus,testServerDbConnection,pullWorkspaceFromDatabase,type ServerDatabaseStatus,type WorkspaceSnapshotPayload} from '../../utils/databaseSync';
import {exportLegacyBrowserData} from '../../utils/workspaceState';
import {downloadTextFile} from '../../utils/hrms';

interface Props{
 prefs:DatabaseSyncPreferences;
 syncStatus:string;syncLastSaved:string|null;syncMessage:string;
 counts:Record<string,number>;
 onBuildSnapshot:()=>WorkspaceSnapshotPayload;
}
export function SettingsDatabaseTab({prefs,counts,onBuildSnapshot,syncStatus,syncLastSaved,syncMessage}:Props){
 const [status,setStatus]=useState<ServerDatabaseStatus|null>(null),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
 const refresh=async()=>{try{setStatus(await fetchServerDbStatus(prefs.workspaceKey));setMessage('');}catch(e){setMessage((e as Error).message);}};
 useEffect(()=>{void refresh();},[prefs.workspaceKey]);
 const test=async()=>{setBusy(true);try{const r=await testServerDbConnection({provider:'mysql',workspaceKey:prefs.workspaceKey,tableName:status?.tableName||prefs.tableName});setMessage(r.message);}catch(e){setMessage((e as Error).message);}finally{setBusy(false);}};
 const backup=async()=>{setBusy(true);try{const w=await pullWorkspaceFromDatabase({provider:'mysql',workspaceKey:status?.workspaceKey||prefs.workspaceKey,tableName:status?.tableName||prefs.tableName});if(!w.found||!w.snapshot)throw Error('No saved workspace yet.');const snapshot=w.snapshot;downloadTextFile('Shreyas_HRMS_MySQL_'+new Date().toISOString().slice(0,10)+'.json',JSON.stringify(snapshot,null,2),'application/json');}catch(e){setMessage((e as Error).message);}finally{setBusy(false);}};
 const legacy=()=>{const data=exportLegacyBrowserData();if(!Object.keys(data).length){setMessage('No legacy browser records were found on this device.');return;}downloadTextFile('Shreyas_HRMS_Legacy_Browser_'+new Date().toISOString().slice(0,10)+'.json',JSON.stringify({...onBuildSnapshot(),data},null,2),'application/json');setMessage('Legacy browser backup exported. It has not been merged into or overwritten in MySQL. Keep it secure.');};
 return <div className="space-y-5">
 <section className="rounded-2xl border bg-white p-6"><div className="flex flex-wrap items-start justify-between gap-4"><div><h2 className="font-display text-2xl font-medium">MySQL Database & Synchronization</h2><p className="mt-2 text-sm text-[#5f6368]">The server is the source of truth. Changes save automatically, and other signed-in devices refresh every few seconds.</p></div><button onClick={()=>void refresh()} className="inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm"><RefreshCw size={16}/> Refresh status</button></div>
 <div className="mt-5 flex gap-3 rounded-xl border border-[#cee5d6] bg-[#f3fbf5] p-4"><Database className="text-[#137333]"/><div><h3 className="font-medium">Hostinger MySQL</h3><p className="mt-1 text-sm">{status?.mysqlConfigured?'Server configuration detected':status?'MySQL not configured':'Checking server…'}</p><p className="mt-2 text-sm text-[#5f6368]">Workspace: {status?.workspaceKey||prefs.workspaceKey} · Table: {status?.tableName||prefs.tableName}</p></div></div>
 <p role="status" className="mt-4 text-sm">Synchronization: <strong>{syncStatus==='synced'?'Up to date':syncStatus}</strong>{syncLastSaved&&<> · Last saved {new Date(syncLastSaved).toLocaleString()}</>}</p>{syncMessage&&<p className="mt-2 text-sm text-[#b3261e]">{syncMessage}</p>}
 <button disabled={busy||!status?.mysqlConfigured} onClick={()=>void test()} className="mt-4 inline-flex items-center gap-2 rounded-full border bg-white px-4 py-2 text-sm disabled:opacity-50"><ShieldCheck size={17}/> Test connection</button>
 {message&&<p role="status" className="mt-3 rounded-lg bg-[#f0f4f9] p-3 text-sm">{message}</p>}
 <dl className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">{Object.entries(counts).map(([key,count])=><div key={key} className="rounded-xl bg-[#f8fafd] p-3"><dt className="text-xs text-[#5f6368]">{key.replace(/([A-Z])/g,' $1')}</dt><dd className="mt-1 text-lg font-medium">{count}</dd></div>)}</dl></section>
 <section className="rounded-2xl border bg-white p-6"><h2 className="font-display text-xl font-medium">Backups & legacy browser recovery</h2><p className="mt-2 text-sm text-[#5f6368]">Download a fresh MySQL backup. If an older browser contains records that were never pushed, export its legacy copy separately for review. No old browser snapshot is automatically replayed over the database.</p><div className="mt-4 flex flex-wrap gap-3"><button disabled={busy} onClick={()=>void backup()} className="inline-flex items-center gap-2 rounded-full bg-[#0b57d0] px-4 py-2.5 text-sm text-white"><Download size={17}/> Download MySQL backup</button><button onClick={legacy} className="inline-flex items-center gap-2 rounded-full border px-4 py-2.5 text-sm"><Download size={17}/> Export this PC's legacy data</button></div><p className="mt-4 text-xs text-[#5f6368]">Backups contain confidential records. Store securely. Bulk wipe, demo reset and manual Push/Pull are no longer available here.</p></section>
 </div>;
}

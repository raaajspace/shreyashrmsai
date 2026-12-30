import {useEffect,useState,lazy,Suspense,useRef} from 'react';
import type {ActiveSession} from '../utils/authApi';
import {enterScopedStorage,exitScopedStorage} from '../utils/workspaceStorage';
import {WORKSPACE_KEYS} from '../utils/workspaceState';
import {fetchHostedWorkspace,type HostedWorkspace} from '../utils/hostedWorkspace';
const DashboardShell=lazy(()=>import('./DashboardShell').then(m=>({default:m.DashboardShell})));
function seed(w:HostedWorkspace){
 const cache:Record<string,unknown>={shreyas_hrms_admins_v1:[],shreyas_hrms_active_company_v1:'ALL',
  shreyas_hrms_db_prefs_v1:{preferredMode:'mysql',workspaceKey:w.workspaceKey,tableName:'hrms_workspace_state',autoSync:true}};
 for(const [field,key] of Object.entries(WORKSPACE_KEYS))cache[key]=w.data[field];
 enterScopedStorage(cache);
}
function Loading({error,onRetry,onSignOut}:{error?:string;onRetry:()=>void;onSignOut:()=>void}){
 return <main className="min-h-screen bg-white"><div className="h-16 border-b bg-[#f8fafd] flex items-center justify-between px-6"><div className="h-7 w-36 rounded bg-[#e8ecf1]"/><button className="text-sm text-[#0b57d0]" onClick={onSignOut}>Sign out</button></div><div className="p-6 sm:p-10 mx-auto max-w-6xl">{error?<div role="alert" className="rounded-2xl border p-8 text-center"><h1 className="text-lg font-medium">Unable to load your workspace</h1><p className="mt-2 text-sm text-[#5f6368]">Please check your connection and try again.</p><button className="mt-4 rounded-full bg-[#0b57d0] px-5 py-2 text-white" onClick={onRetry}>Retry</button></div>:<div role="status" aria-label="Loading workspace" className="animate-pulse space-y-6"><div className="h-8 w-48 rounded-lg bg-[#e8ecf1]"/><div className="grid grid-cols-2 md:grid-cols-4 gap-4">{Array.from({length:4},(_,i)=><div key={i} className="h-28 rounded-2xl bg-[#f0f4f9]"/>)}</div><div className="h-56 rounded-2xl bg-[#f0f4f9]"/><div className="h-40 rounded-2xl bg-[#f0f4f9]"/></div>}</div></main>;
}
export function ScopedDashboard({session,onSignOut}:{session:ActiveSession;onSignOut:()=>void}){
 const [workspace,setWorkspace]=useState<HostedWorkspace|null>(null),[error,setError]=useState(''),[attempt,setAttempt]=useState(0);
 useEffect(()=>{const controller=new AbortController();let live=true;setError('');fetchHostedWorkspace(undefined,controller.signal).then(w=>{if(live){seed(w);setWorkspace(w);}}).catch(()=>{if(live)setError('Unable to load');});return()=>{live=false;controller.abort();exitScopedStorage();};},[attempt]);
 const loading=<Loading error={error} onRetry={()=>setAttempt(i=>i+1)} onSignOut={onSignOut}/>;
 if(!workspace)return loading;
 return <Suspense fallback={loading}><DashboardShell username={session.username} displayName={session.displayName} roleName={session.roleName} permissions={session.permissions} onSignOut={onSignOut} hosted={workspace}/></Suspense>;
}

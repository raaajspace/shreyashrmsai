import {useEffect,useState} from 'react';
import type {ActiveSession} from '../utils/authApi';
import {enterScopedStorage,exitScopedStorage} from '../utils/workspaceStorage';
import {WORKSPACE_KEYS} from '../utils/workspaceState';
import {fetchHostedWorkspace,type HostedWorkspace} from '../utils/hostedWorkspace';
import {DashboardShell} from './DashboardShell';

function seed(w:HostedWorkspace){
 const cache:Record<string,unknown>={shreyas_hrms_admins_v1:[],shreyas_hrms_active_company_v1:'ALL',
  shreyas_hrms_db_prefs_v1:{preferredMode:'mysql',workspaceKey:w.workspaceKey,tableName:'hrms_workspace_state',autoSync:true}};
 for(const [field,key] of Object.entries(WORKSPACE_KEYS))cache[key]=w.data[field];
 enterScopedStorage(cache);
}
export function ScopedDashboard({session,onSignOut}:{session:ActiveSession;onSignOut:()=>void}){
 const [workspace,setWorkspace]=useState<HostedWorkspace|null>(null),[error,setError]=useState('');
 const load=async()=>{setError('');try{const w=await fetchHostedWorkspace();seed(w);setWorkspace(w);}catch(e){setError((e as Error).message);}};
 useEffect(()=>{let live=true;fetchHostedWorkspace().then(w=>{if(live){seed(w);setWorkspace(w);}}).catch(e=>{if(live)setError(e.message);});return()=>{live=false;exitScopedStorage();};},[]);
 if(!workspace)return <main className="flex min-h-screen items-center justify-center bg-[#f0f4f9] p-5"><div className="w-full max-w-lg rounded-2xl bg-white p-6 text-center"><h1 className="text-xl font-medium">{error?'MySQL workspace unavailable':'Loading latest records from MySQL…'}</h1>{error&&<><p className="mt-2 text-sm">{error}</p><button type="button" className="mt-4 rounded-full bg-[#0b57d0] px-4 py-2 text-white" onClick={()=>void load()}>Retry</button></>}<button className="mt-4 ml-3 text-sm text-[#0b57d0]" onClick={onSignOut}>Sign out</button></div></main>;
 return <DashboardShell username={session.username} displayName={session.displayName} roleName={session.roleName} permissions={session.permissions} onSignOut={onSignOut} hosted={workspace}/>;
}

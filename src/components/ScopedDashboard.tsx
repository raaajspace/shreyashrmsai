import {DEPARTMENTS_STORAGE_KEY,resolveDepartments} from '../utils/departments';
import { useEffect, useState } from 'react';
import type { ActiveSession } from '../utils/authApi';
import { API_HEADERS, readApiJson } from '../utils/authApi';
import { blankEmployee, type JsonRecord, type ScopePatch } from '../utils/roleScope';
import { enterScopedStorage, exitScopedStorage } from '../utils/workspaceStorage';
import { DashboardShell } from './DashboardShell';
import { DEFAULT_APP_SETTINGS } from '../utils/hrms';

export type ScopedWorkspace={data:JsonRecord;workspaceKey:string;updatedAt:string};
const KEYS:Record<string,string>={
 employees:'shreyas_hrms_employees_v2',invites:'shreyas_hrms_invites_v1',settings:'shreyas_hrms_settings_v1',
 festivals:'shreyas_hrms_festivals_v1',reminders:'shreyas_hrms_reminders_v1',entities:'shreyas_hrms_entities_v1',
 workspaceLogs:'shreyas_hrms_workspace_logs_v1',internalNotes:'shreyas_hrms_internal_notes_v1',ktItems:'shreyas_hrms_kt_v1',
 workspaceDefaults:'shreyas_hrms_defaults_v1',payslipTemplate:'shreyas_hrms_payslip_template_v1',payrollRuns:'shreyas_hrms_payroll_runs_v1',
 sharedPayrollDrafts:'shreyas_hrms_payroll_drafts_v1',letterTemplates:'shreyas_hrms_letters_v1',stagedImports:'shreyas_hrms_bulk_import_v1',
 posterTemplates:'shreyas_hrms_poster_templates_v1',generatedPosters:'shreyas_hrms_generated_posters_v1',contacts:'shreyas_hrms_contacts_v1',
 customFields:'shreyas_hrms_custom_fields_v1',customFieldValues:'shreyas_hrms_custom_field_values_v1',managedAssets:'shreyas_hrms_managed_assets_v1',
 reimbursements:'shreyas_hrms_reimbursements_v1',employeeRequests:'shreyas_hrms_employee_requests_v1',
};
function seed(w:ScopedWorkspace){
  const data=w.data;
  const cache:Record<string,unknown>={shreyas_hrms_admins_v1:[],shreyas_hrms_trash_v1:[],shreyas_hrms_read_notifs_v1:[],
    shreyas_hrms_active_company_v1:'ALL',
    shreyas_hrms_db_prefs_v1:{preferredMode:'browser-only',workspaceKey:w.workspaceKey,tableName:'hrms_workspace_state',autoSync:false},
  };
  for(const [field,key] of Object.entries(KEYS))cache[key]=data[field]??(field==='settings'?DEFAULT_APP_SETTINGS:['workspaceDefaults','payslipTemplate','sharedPayrollDrafts','customFieldValues'].includes(field)?{}:[]);
  cache[KEYS.employees]=(Array.isArray(data.employees)?data.employees:[]).map(e=>({...blankEmployee(),...e}));
  cache[KEYS.entities]=(Array.isArray(data.entities)?data.entities:[]).map(e=>({phone:'',email:'',description:'',remarks:'',createdAt:'',updatedAt:'',...e}));
  cache[DEPARTMENTS_STORAGE_KEY]=resolveDepartments(data.departments,Array.isArray(data.employees)?data.employees:[]);
  enterScopedStorage(cache);
}
export async function scopedRequest(patch?:ScopePatch,expectedUpdatedAt?:string):Promise<ScopedWorkspace>{
  const response=await fetch('/api/scoped/workspace',{method:patch?'PUT':'GET',cache:'no-store',credentials:'same-origin',headers:API_HEADERS,body:patch?JSON.stringify({patch,expectedUpdatedAt}):undefined});
  const r=await readApiJson<ScopedWorkspace&{error?:string}>(response);
  if(!response.ok)throw Error(r.error||'Unable to load assigned workspace.');return r;
}
export function ScopedDashboard({session,onSignOut}:{session:ActiveSession;onSignOut:()=>void}){
  const [workspace,setWorkspace]=useState<ScopedWorkspace|null>(null),[error,setError]=useState(''),[version,setVersion]=useState(0);
  const load=async()=>{setError('');try{const w=await scopedRequest();seed(w);setWorkspace(w);setVersion(v=>v+1);}catch(e){setError((e as Error).message);}};
  useEffect(()=>{let live=true;scopedRequest().then(w=>{if(live){seed(w);setWorkspace(w);}}).catch(e=>{if(live)setError(e.message);});return()=>{live=false;exitScopedStorage();};},[]);
  if(!workspace)return <main className="flex min-h-screen items-center justify-center bg-[#f0f4f9] p-5"><div className="w-full max-w-lg rounded-2xl bg-white p-6 text-center"><h1 className="text-xl font-medium">{error?'Workspace unavailable':'Loading your assigned workspace…'}</h1>{error&&<><p className="mt-2 text-sm">{error}</p><button type="button" className="mt-4 rounded-full bg-[#0b57d0] px-4 py-2 text-white" onClick={()=>void load()}>Retry</button></>}<button className="mt-4 ml-3 text-sm text-[#0b57d0]" onClick={onSignOut}>Sign out</button></div></main>;
  return <DashboardShell key={version} username={session.username} displayName={session.displayName} roleName={session.roleName} permissions={session.permissions}
    onSignOut={onSignOut} scoped={{
      workspaceKey:workspace.workspaceKey,updatedAt:workspace.updatedAt,
      save:async patch=>{const w=await scopedRequest(patch,workspace.updatedAt);seed(w);setWorkspace(w);setVersion(v=>v+1);},
      reload:load,
      adoptVersion:(previous,next)=>setWorkspace(w=>w&&w.updatedAt===previous?{...w,updatedAt:next}:w),
    }}/>;
}

import type {AppSettings,WorkspaceDefaults} from '../types/employee';
import {blankEmployee} from './roleScope';
import {resolveDepartments,DEPARTMENTS_STORAGE_KEY} from './departments';
import {DEFAULT_PAYSLIP_TEMPLATE} from './payslipUtils';
import {ARRAY_FIELDS,OBJECT_FIELDS,stripLegacyCredentials,type WorkspaceData} from './workspaceMerge';
import {workspaceStorage} from './workspaceStorage';

export const EMPTY_SETTINGS:AppSettings={assetTypes:[],entryChecklistTemplate:[],exitChecklistTemplate:[]};
export const EMPTY_DEFAULTS:WorkspaceDefaults={
 organizationName:'',hrEmail:'',hrPhone:'',headquartersAddress:'',defaultWorkingDays:0,defaultEmployeePf:0,defaultEmployerPf:0,defaultPt:0,payrollCutoffDay:0,payslipFooterNote:'',holaWelcomeHeadline:'',holaTermsSummary:''
};
export const EXTRA_KEYS:Record<string,string>={
 writerDrafts:'shreyas_hrms_writer_drafts_v1',savedSalarySheets:'shreyas_hrms_saved_salary_sheets_v1',aiConfigs:'shreyas_hrms_ai_llms_v1'
};
export const WORKSPACE_KEYS:Record<string,string>={
 employees:'shreyas_hrms_employees_v2',invites:'shreyas_hrms_invites_v1',settings:'shreyas_hrms_settings_v1',
 festivals:'shreyas_hrms_festivals_v1',reminders:'shreyas_hrms_reminders_v1',entities:'shreyas_hrms_entities_v1',
 workspaceLogs:'shreyas_hrms_workspace_logs_v1',internalNotes:'shreyas_hrms_internal_notes_v1',ktItems:'shreyas_hrms_kt_v1',
 workspaceDefaults:'shreyas_hrms_defaults_v1',payslipTemplate:'shreyas_hrms_payslip_template_v1',payrollRuns:'shreyas_hrms_payroll_runs_v1',
 sharedPayrollDrafts:'shreyas_hrms_payroll_drafts_v1',letterTemplates:'shreyas_hrms_letters_v1',stagedImports:'shreyas_hrms_bulk_import_v1',
 posterTemplates:'shreyas_hrms_poster_templates_v1',generatedPosters:'shreyas_hrms_generated_posters_v1',contacts:'shreyas_hrms_contacts_v1',
 customFields:'shreyas_hrms_custom_fields_v1',customFieldValues:'shreyas_hrms_custom_field_values_v1',managedAssets:'shreyas_hrms_managed_assets_v1',
 reimbursements:'shreyas_hrms_reimbursements_v1',employeeRequests:'shreyas_hrms_employee_requests_v1',
 departments:DEPARTMENTS_STORAGE_KEY,trashedEmployees:'shreyas_hrms_trash_v1',readNotifIds:'shreyas_hrms_read_notifs_v1',...EXTRA_KEYS
};
export function normalizeWorkspace(raw:WorkspaceData):WorkspaceData{
 const data=stripLegacyCredentials(raw||{}),out:WorkspaceData={};
 for(const field of ARRAY_FIELDS)out[field]=Array.isArray(data[field])?data[field]:[];
 for(const field of OBJECT_FIELDS)out[field]=data[field]&&typeof data[field]==='object'&&!Array.isArray(data[field])?data[field]:{};
 out.settings={...EMPTY_SETTINGS,...out.settings};
 out.workspaceDefaults={...EMPTY_DEFAULTS,...out.workspaceDefaults};
 out.payslipTemplate={...DEFAULT_PAYSLIP_TEMPLATE,...out.payslipTemplate};
 out.employees=out.employees.map((e:any)=>({...blankEmployee(),...e}));
 out.entities=out.entities.map((e:any)=>({phone:'',email:'',description:'',remarks:'',createdAt:'',updatedAt:'',...e}));
 out.departments=resolveDepartments(data.departments,out.employees);
 return out;
}
export function readExtraFields():WorkspaceData{
 return Object.fromEntries(Object.entries(EXTRA_KEYS).map(([field,key])=>{try{const raw=JSON.parse(workspaceStorage.getItem(key)||'[]');return [field,Array.isArray(raw)?raw:[]];}catch{return [field,[]];}}));
}
export function exportLegacyBrowserData():WorkspaceData{
 const data:WorkspaceData={};
 // Only an explicit owner export reads the pre-upgrade local copy. Never
 // automatically replay it, because it may contain stale/deleted records.
 for(const [field,key] of Object.entries(WORKSPACE_KEYS)){
  try{const raw=window.localStorage.getItem(key);if(raw!==null)data[field]=JSON.parse(raw);}catch{/* Leave damaged value untouched. */}
 }
 delete data.readNotifIds;
 return stripLegacyCredentials(data);
}

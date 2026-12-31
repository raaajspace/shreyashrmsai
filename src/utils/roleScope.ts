import {applyAdvanceRecovery,rollbackAdvanceRecovery} from './advanceRecovery.ts';
import {resolveDepartments,validateDepartmentUpdate,renameAssignedDepartments,renameStagedDepartments,renamedDepartment,isAssignableDepartment} from './departments.ts';
// Shared policy: only explicit fields and modules cross the scoped workspace API.
// Never spread a full employee or workspace into a restricted response.
import type { Employee, PermissionKey } from '../types/employee.ts';
import { canBulkImport, EMPLOYEE_PORTAL_PERMISSIONS } from './rolePermissions.ts';

export type JsonRecord = Record<string, any>;
export type ScopePatch = { modules: JsonRecord; employees: { id: string; fields: JsonRecord; create?: boolean }[]; deletedDraftIds: string[] };
const own = (o: object, k: string) => Object.hasOwn(o, k);
const obj = (v: unknown): v is JsonRecord => !!v && typeof v === 'object' && !Array.isArray(v);
const list = (value: unknown): JsonRecord[] => Array.isArray(value) ? value.filter(obj) : [];
const has = (p: PermissionKey[], ...keys: PermissionKey[]) => keys.some(k => p.includes(k));
const equal = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const safeKey = (s: string) => !['__proto__', 'constructor', 'prototype'].includes(s);
const select = (o: JsonRecord, keys: string[]) => Object.fromEntries(keys.filter(k => own(o,k)).map(k => [k,o[k]]));
const GENERAL = 'id squadId entity department designation employmentType status poc firstName lastName nickname dpDataUrl dpColor coverUrl joiningDate companyEmail'.split(' ');
const PERSONAL = 'fatherName motherName dob gender maritalStatus bloodGroup email phone altPhone whatsapp emergencyContactName emergencyPhone permanentAddress currentAddress qualification previousCompany accountHolderName accountNumber ifscCode bankBranch upiId aadharNumber panNumber linkedin facebook instagram twitter otherSocial hobbies languagesKnown shirtSize careerGoal openBoxNote'.split(' ');
const EXIT = 'exitTargetStatus exitDecisionDate exitDate exitReason exitNotes exitLetterFileName exitLetterDataUrl'.split(' ');
const OFFER = 'sourceInviteToken offerLetterFileName offerLetterDataUrl'.split(' ');
const DRAFT = ['squad.invite','squad.publishDrafts'] as PermissionKey[];
const DRAFT_INTAKE=['email','phone','altPhone','whatsapp','qualification','previousCompany'];
const DIRECTORY = [...EMPLOYEE_PORTAL_PERMISSIONS,'contacts.manage','settings.departments','galaxy.view','squad.view','squad.edit','squad.export',...DRAFT,'squad.exitInitiate','specialDays.view','payroll.view','payroll.configureSalary','payroll.manageAdvances','payroll.generate','formalities.entry','formalities.exit','letters.manage','insurances.manage','assets.manage','mediaManager.view','reimbursements.manage','requests.manage','contentWriter.use','profile.viewPersonal','profile.editPersonal','profile.documents','profile.assets','profile.revisions','profile.notes'] as PermissionKey[];
const hasDraft = (p: PermissionKey[]) => has(p,...DRAFT);
const canSeeEmployee = (p: PermissionKey[], e: JsonRecord) => has(p,...DIRECTORY) && (e.status !== 'Draft' || hasDraft(p));
const canReadPersonal = (p: PermissionKey[]) => has(p,'profile.viewPersonal','profile.editPersonal');
export function employeeReadKeys(p: PermissionKey[], e: JsonRecord): string[] {
  const keys = new Set(GENERAL);
  const add = (...items: string[]) => items.forEach(k=>keys.add(k));
  if (canReadPersonal(p)) add(...PERSONAL);
  if(e.status==='Draft'&&hasDraft(p))add(...DRAFT_INTAKE);
  if (has(p,'specialDays.view')) add('dob');
  if (has(p,'payroll.view','payroll.configureSalary','payroll.generate','profile.revisions')) add('salaryConfig','previousCtc');
  if (has(p,'payroll.view','payroll.manageAdvances','payroll.generate')) add('salaryAdvances');
  if (has(p,'payroll.view','payroll.generate')) add('payslips');
  if (has(p,'profile.revisions')) add('salaryRevisions','designationRevisions');
  if (has(p,'profile.documents','mediaManager.view')) add('documents',...OFFER,'exitLetterFileName','exitLetterDataUrl');
  if (has(p,'squad.publishDrafts') && e.status === 'Draft') add(...OFFER);
  if (has(p,'squad.exitInitiate','formalities.exit')) add(...EXIT);
  if (has(p,'profile.assets','assets.manage','formalities.exit')) add('assets');
  if (has(p,'formalities.entry','squad.publishDrafts')) add('entryChecklist');
  if (has(p,'formalities.exit','squad.exitInitiate')) add('exitChecklist');
  if (has(p,'insurances.manage')) add('insurance');
  if (has(p,'profile.notes')) add('notes');
  if (has(p,'settings.logs')) add('activityLogs');
  return [...keys];
}

// Complete safe shape for existing UI controls; omitted fields become empty,
// never seeded with another user's local records.
export function blankEmployee(): Employee {
  const strings = Object.fromEntries([...GENERAL,...PERSONAL,...EXIT,...OFFER,'previousCtc'].filter(k=>k!=='id').map(k=>[k,'']));
  return { ...strings, id:'', entity:'', department:'', employmentType:'Full-Time', status:'Draft', gender:'Other', maritalStatus:'Others', bloodGroup:'O+', shirtSize:'M',
    salaryConfig:{grossSalary:0,basicSalary:0,hra:0,otherAllowances:0,employeePf:0,employerPf:0,tds:0,pt:0,workingDays:0,lopDays:0},
    insurance:{provider:'',policyNumber:'',memberId:'',planType:'',sumInsured:0,validFrom:'',validTill:'',tpaContact:''},
    documents:[],salaryAdvances:[],payslips:[],activityLogs:[],notes:[],salaryRevisions:[],designationRevisions:[],assets:[],entryChecklist:[],exitChecklist:[],
  } as unknown as Employee;
}

const MODULES: Record<string,{read: PermissionKey[]; write: PermissionKey[]}> = {
  invites:{read:DRAFT,write:DRAFT}, stagedImports:{read:DRAFT,write:DRAFT},
  festivals:{read:['specialDays.view','specialDays.manageFestivals'],write:['specialDays.manageFestivals']},
  reminders:{read:['galaxy.reminders'],write:['galaxy.reminders']},
  workspaceLogs:{read:['settings.logs'],write:[]},
  internalNotes:{read:['settings.internalNotes'],write:['settings.internalNotes']},
  ktItems:{read:['settings.kt'],write:['settings.kt']},
  settings:{read:['settings.checklists','formalities.entry','formalities.exit','squad.publishDrafts','profile.assets','assets.manage'],write:['settings.checklists']},
  workspaceDefaults:{read:['settings.checklists','payroll.configureSalary','payroll.generate','profile.revisions','letters.manage','squad.invite','squad.publishDrafts'],write:['settings.checklists']},
  payslipTemplate:{read:['payroll.view','payroll.generate','payroll.configureSalary','settings.checklists'],write:['payroll.configureSalary','settings.checklists']},
  payrollRuns:{read:['payroll.view','payroll.generate'],write:['payroll.generate']},
  sharedPayrollDrafts:{read:['payroll.view','payroll.generate','payroll.configureSalary'],write:['payroll.generate','payroll.configureSalary']},
  letterTemplates:{read:['letters.manage'],write:['letters.manage']},
  posterTemplates:{read:['contentWriter.use','specialDays.view'],write:['contentWriter.use']},
  generatedPosters:{read:['contentWriter.use'],write:['contentWriter.use']},
  contacts:{read:['contacts.manage'],write:['contacts.manage']},
  managedAssets:{read:['assets.manage','profile.assets','formalities.exit'],write:['assets.manage']},
  reimbursements:{read:['reimbursements.manage'],write:['reimbursements.manage']},
  employeeRequests:{read:['requests.manage'],write:['requests.manage']},
  writerDrafts:{read:['contentWriter.use'],write:['contentWriter.use']},
  savedSalarySheets:{read:['payroll.view','payroll.generate'],write:['payroll.generate']},
  aiConfigs:{read:['settings.checklists'],write:['settings.checklists']},
};
const CUSTOM_SCOPES: Record<string,{read:PermissionKey[];write:PermissionKey[]}> = {
 'employee-personal':{read:['profile.viewPersonal','profile.editPersonal'],write:['profile.editPersonal']},
 'employee-communication':{read:['profile.viewPersonal','profile.editPersonal'],write:['profile.editPersonal']},
 'employee-employment':{read:['squad.view','squad.edit'],write:['squad.edit']},
 'employee-bank':{read:['profile.viewPersonal','profile.editPersonal'],write:['profile.editPersonal']},
 'employee-salary':{read:['payroll.view','payroll.configureSalary','payroll.generate'],write:['payroll.configureSalary','payroll.generate']},
 'employee-insurance':{read:['insurances.manage'],write:['insurances.manage']},
 'employee-assets':{read:['profile.assets','assets.manage'],write:['profile.assets','assets.manage']},
 'employee-formalities':{read:['formalities.entry','formalities.exit'],write:['formalities.entry','formalities.exit']},
 'employee-social':{read:['profile.viewPersonal','profile.editPersonal'],write:['profile.editPersonal']},
 contact:{read:['contacts.manage'],write:['contacts.manage']},entity:{read:['settings.entities'],write:['settings.entities']},
 letter:{read:['letters.manage'],write:['letters.manage']},festival:{read:['specialDays.view','specialDays.manageFestivals'],write:['specialDays.manageFestivals']},
 payroll:{read:['payroll.view','payroll.generate','payroll.configureSalary'],write:['payroll.generate','payroll.configureSalary']},
 media:{read:['profile.documents','mediaManager.view'],write:['profile.documents']},
 'hr-note':{read:['settings.internalNotes'],write:['settings.internalNotes']},'kt-playbook':{read:['settings.kt'],write:['settings.kt']},
};
function canCustom(p:PermissionKey[], scope:unknown, direction:'read'|'write') {
  return typeof scope==='string' && own(CUSTOM_SCOPES,scope) && has(p,...CUSTOM_SCOPES[scope][direction]);
}
export function projectWorkspace(data: JsonRecord, p: PermissionKey[]): JsonRecord {
  const out: JsonRecord = {};
  out.employees = list(data.employees).filter(e=>canSeeEmployee(p,e)).map(e=>select(e,employeeReadKeys(p,e)));
  // Company labels are shared directory metadata. Signatures and letterheads
  // are only available to explicitly authorized letter/payroll/entity roles.
  out.departments=resolveDepartments(data.departments,list(data.employees) as {id:string;department?:string}[]);
  out.entities = list(data.entities).map(e=>has(p,'settings.entities','letters.manage','payroll.generate','payroll.view') ? e : select(e,['id','entityId','name','legalName','logoDataUrl']));
  for(const [k,rule] of Object.entries(MODULES)) if(has(p,...rule.read) && (k!=='stagedImports'||canBulkImport(p)) && own(data,k)) out[k]=data[k];
  const defs = list(data.customFields);
  out.customFields = defs.filter(f=>canCustom(p,f.scope,'read') || has(p,'settings.customFields')).map(f=>canCustom(p,f.scope,'read') ? f : select(f,['id','scope','key','label','type','required','enabled','order','createdAt']));
  const visibleIds=new Set(defs.filter(f=>canCustom(p,f.scope,'read')).map(f=>String(f.id)));
  const visibleEmployees=new Set(out.employees.map((e:JsonRecord)=>e.id));
  const recordVisible=(key:string)=>{const sep=key.indexOf(':');return !['employee','formalities','insurance','media'].includes(key.slice(0,sep))||visibleEmployees.has(key.slice(sep+1));};
  out.customFieldValues = Object.fromEntries(Object.entries(obj(data.customFieldValues)?data.customFieldValues:{}).filter(([k,v])=>safeKey(k)&&obj(v)&&recordVisible(k)).map(([k,v])=>[k,Object.fromEntries(Object.entries(v).filter(([id])=>visibleIds.has(id)&&safeKey(id)))]).filter(([,v])=>Object.keys(v).length));
  return out;
}
export class ScopeViolation extends Error {}
function deny():never { throw new ScopeViolation('This change is outside the permissions assigned to your role. No data was saved.'); }
const validId = (v:unknown):v is string => typeof v==='string' && v.length>0 && v.length<=200 && safeKey(v);
function employeeWriteKeys(p:PermissionKey[], old:JsonRecord, fields:JsonRecord, creating=false): Set<string> {
  const keys = new Set<string>();
  const add=(...a:string[])=>a.forEach(k=>keys.add(k));
  const draft=old.status==='Draft';
  if(has(p,'squad.edit') || (draft&&hasDraft(p))) add(...GENERAL.filter(k=>!['id','status'].includes(k)));
  if(has(p,'profile.editPersonal')) add(...PERSONAL,'firstName','lastName','nickname','dpDataUrl','dpColor','coverUrl');
  if(has(p,'profile.documents')) add('documents',...OFFER,'exitLetterFileName','exitLetterDataUrl');
  if(has(p,'payroll.configureSalary')) add('salaryConfig','previousCtc');
  if(has(p,'payroll.manageAdvances')) add('salaryAdvances');
  if(has(p,'payroll.generate')) add('payslips','salaryAdvances');
  if(has(p,'profile.revisions')) add('salaryRevisions','designationRevisions','salaryConfig','designation','department','entity');
  if(has(p,'profile.assets','assets.manage')) add('assets');
  if(has(p,'formalities.entry')) add('entryChecklist');
  if(has(p,'formalities.exit')) add('exitChecklist');
  if(has(p,'insurances.manage')) add('insurance');
  if(has(p,'profile.notes')) add('notes');
  if(draft&&hasDraft(p)) add(...DRAFT_INTAKE,'sourceInviteToken');
  if(draft&&has(p,'squad.publishDrafts')) {
    add(...GENERAL.filter(k=>k!=='id'),...OFFER,'entryChecklist');
    if(fields.status !== undefined && !['Draft','Active'].includes(fields.status)) deny();
  } else if (has(p,'squad.exitInitiate') && !draft) {
    add(...EXIT,'status','exitChecklist');
    if(fields.status!==undefined && !['Active','Exit In Progress','Resigned','Terminated'].includes(fields.status)) deny();
  } else if (has(p,'formalities.exit') && old.status==='Exit In Progress') {
    add('status');
    if(fields.status!==undefined && !['Exit In Progress','Resigned','Terminated'].includes(fields.status)) deny();
  }
  if(creating) add('status');
  return keys;
}
function compatible(value:unknown, template:unknown):boolean {
  if(value===null) return template===undefined || typeof template==='string';
  if(Array.isArray(template)) return Array.isArray(value)&&(!template.length || value.every(v=>compatible(v,template[0])));
  if(obj(template)) return obj(value) && Object.entries(template).every(([k,v])=>!own(value,k)||compatible(value[k],v));
  if(template===undefined) return ['string','number','boolean'].includes(typeof value);
  return typeof value===typeof template;
}
export function applyScopedPatch(data: JsonRecord, patch:unknown, p:PermissionKey[]):JsonRecord {
  if(!obj(patch)||!obj(patch.modules)||!Array.isArray(patch.employees)||!Array.isArray(patch.deletedDraftIds)) deny();
  const result=structuredClone(data);
  if(own(patch.modules,'departments')){
    if(!has(p,'settings.departments'))deny();
    try{
      const members=list(result.employees) as {id:string;department?:string;entity?:string;status?:string}[];
      const original=resolveDepartments(data.departments,members);
      const entities=list(own(patch.modules,'entities')&&has(p,'settings.entities')?patch.modules.entities:result.entities) as {id:string;name:string}[];
      const stage=list(result.stagedImports);
      const next=validateDepartmentUpdate(original,patch.modules.departments,members,entities,stage);
      result.departments=next;
      result.employees=renameAssignedDepartments(members,original,next);
      if(Array.isArray(result.stagedImports))result.stagedImports=renameStagedDepartments(stage,original,next);
    }catch(e){throw new ScopeViolation(e instanceof Error?e.message:'Invalid department settings.');}
  }
  const employees=list(result.employees);
  const seen=new Set<string>();
  for(const update of patch.employees) {
    if(!obj(update)||!validId(update.id)||seen.has(update.id)||!obj(update.fields)) deny();
    seen.add(update.id);
    let old=employees.find(e=>e.id===update.id);
    const creating=update.create===true;
    if(creating) {
      if(old||!hasDraft(p)||!['Draft','Active'].includes(update.fields.status)||update.fields.status==='Active'&&!has(p,'squad.publishDrafts')) deny();
      old={...blankEmployee(),id:update.id};
      employees.push(old);
    } else if(!old||!canSeeEmployee(p,old)) deny();
    const priorDepartment=old!.department,priorEntity=old!.entity,priorStatus=old!.status;
    const allowed=employeeWriteKeys(p,old!,update.fields,creating);
    const priorPayroll={salaryAdvances:list(old!.salaryAdvances) as Employee['salaryAdvances'],payslips:list(old!.payslips) as Employee['payslips']};
    const template=blankEmployee() as unknown as JsonRecord;
    for(const [k,v] of Object.entries(update.fields)) {
      if(!allowed.has(k)||!safeKey(k)||!compatible(v,template[k])||v===null&&!([...EXIT,...OFFER,'poc','dpDataUrl','companyEmail'].includes(k))) deny();
      if(k==='salaryAdvances'&&!has(p,'payroll.manageAdvances')) {
        if(!Array.isArray(v)||!Array.isArray(update.fields.payslips))deny();
        // Payroll permission alone may change recovery balances only through actual new/reversed payslips.
        try {
          let context=priorPayroll;
          const next=update.fields.payslips as Employee['payslips'];
          for(const slip of priorPayroll.payslips){
            const reversed=next.find(s=>s.id===slip.id&&s.status==='Reversed');
            if(slip.status!=='Reversed'&&reversed){
              context={salaryAdvances:rollbackAdvanceRecovery(context,slip,reversed.reversedAt||''),payslips:context.payslips.map(s=>s.id===slip.id?reversed:s)};
            }
          }
          for(const slip of [...next].reverse()){
            if(!context.payslips.some(s=>s.id===slip.id)){
              context={salaryAdvances:applyAdvanceRecovery(context,slip),payslips:[...context.payslips,slip]};
            }
          }
          if(!equal(context.salaryAdvances,v))deny();
        }catch{deny();}
      }
      if(v===null) delete old![k]; else old![k]=v;
    }
    if(Array.isArray(result.departments)&&(creating||priorDepartment!==old!.department||priorEntity!==old!.entity||(priorStatus==='Draft'&&old!.status==='Active'))&&
        (old!.status!=='Draft'||old!.department)&&!isAssignableDepartment(resolveDepartments(result.departments),list(own(patch.modules,'entities')&&has(p,'settings.entities')?patch.modules.entities:result.entities) as {id:string;name:string}[],old!.entity,old!.department))deny();
  }
  for(const id of patch.deletedDraftIds) {
    if(!validId(id)||seen.has(id)||!hasDraft(p)) deny();
    const index=employees.findIndex(e=>e.id===id&&e.status==='Draft');
    if(index<0) deny();
    employees.splice(index,1); seen.add(id);
  }
  result.employees=employees;
  for(const [k,value] of Object.entries(patch.modules)) {
    if(!safeKey(k)) deny();
    if(k==='departments')continue; // Validated and cascaded above.
    if(k==='entities') {
      if(!has(p,'settings.entities')||!Array.isArray(value)||!value.every(obj)) deny();
      result.entities=value; continue;
    }
    if(k==='customFields') {
      // Editing definitions does not imply access to unrelated custom values.
      if(!has(p,'settings.customFields')||!Array.isArray(value)||!value.every(f=>obj(f)&&validId(f.id)&&own(CUSTOM_SCOPES,f.scope))) deny();
      const old=list(result.customFields);
      const restricted=value.filter(f=>canCustom(p,f.scope,'write'));
      const untouched=old.filter(f=>!canCustom(p,f.scope,'write'));
      // Reject edits/removals of definitions belonging to disallowed modules.
      const viewUntouched=value.filter(f=>!canCustom(p,f.scope,'write'));
      if(!equal(viewUntouched,projectWorkspace({...result,customFields:untouched},p).customFields)) deny();
      const unavailable=new Set(untouched.map(f=>f.id));
      if(restricted.some(f=>unavailable.has(f.id))) deny();
      result.customFields=[...untouched,...restricted]; continue;
    }
    if(k==='customFieldValues') {
      if(!obj(value)) deny();
      const defs=new Map(list(result.customFields).map(f=>[f.id,f]));
      const values=obj(result.customFieldValues)?result.customFieldValues:{};
      for(const [record,changes] of Object.entries(value)) {
        if(!safeKey(record)||!obj(changes)) deny();
        const sep=record.indexOf(':');
        if(['employee','formalities','insurance','media'].includes(record.slice(0,sep))&&!employees.some(e=>e.id===record.slice(sep+1)&&canSeeEmployee(p,e)))deny();
        const row=obj(values[record])?values[record]:{};
        for(const [id,v] of Object.entries(changes)) {
          if(!safeKey(id)||!canCustom(p,defs.get(id)?.scope,'write')||(v!==null&&typeof v!=='string')) deny();
          if(v===null) delete row[id]; else row[id]=v;
        }
        values[record]=row;
      }
      result.customFieldValues=values;continue;
    }
    if(!own(MODULES,k)||!has(p,...MODULES[k].write)||(k==='stagedImports'&&!canBulkImport(p))) deny();
    if(!compatible(value,result[k]??(['settings','workspaceDefaults','payslipTemplate','sharedPayrollDrafts'].includes(k)?{}:[]))) deny();
    if(k==='invites'){
      const old=list(result.invites),next=list(value);
      const issued=(i:JsonRecord)=>typeof i.expiresAt==='string';
      // Public capabilities are created/revoked/consumed only through the
      // dedicated server routes; generic role patches cannot mint or reuse them.
      for(const i of old.filter(issued)){
        const n=next.find(x=>x.token===i.token);
        if(!n)deny();
        const {employeeId:_a,...before}=i,{employeeId:_b,...after}=n!;
        if(!equal(before,after)||i.status!=='Drafted'&&!equal(i.employeeId,n!.employeeId))deny();
      }
      if(next.some(i=>issued(i)&&!old.some(x=>issued(x)&&x.token===i.token)))deny();
    }
    result[k]=value;
  }
  return result;
}
// Generate changes from the hydrated initial dashboard state. Hidden fields
// never leave the browser unless changed; the server independently checks each
// requested field. Client-generated activity logs aren't trusted.
export function createScopedPatch(before:JsonRecord, after:JsonRecord,p:PermissionKey[]):ScopePatch {
  const patch:ScopePatch={modules:{},employees:[],deletedDraftIds:[]};
  const departmentChanged=!equal(before.departments,after.departments)&&has(p,'settings.departments');
  const originalDepartments=resolveDepartments(before.departments,list(before.employees) as {id:string;department?:string}[]);
  const newDepartments=resolveDepartments(after.departments);
  const old=new Map(list(before.employees).map(e=>[e.id,e]));
  for(const e of list(after.employees)) {
    const prior=old.get(e.id);
    old.delete(e.id);
    const fields:JsonRecord={};
    if(!prior) {
      const allowed=employeeWriteKeys(p,blankEmployee() as unknown as JsonRecord,e,true);
      for(const k of allowed) if(own(e,k)&&e[k]!==undefined) fields[k]=e[k];
      patch.employees.push({id:e.id,create:true,fields});continue;
    }
    for(const k of new Set([...Object.keys(prior),...Object.keys(e)])) {
      if(['id','activityLogs','portalPassword','portalLoginId','portalEnabled'].includes(k)||equal(prior[k],e[k])) continue;
      if(k==='department'&&departmentChanged&&renamedDepartment(originalDepartments,newDepartments,String(prior.department||''))===e.department)continue;
      // The old dashboard creates document copies during publish/exit; copy
      // attachments only when the independent documents permission is given.
      if(k==='documents'&&!has(p,'profile.documents')&&(prior.status!==e.status)) continue;
      fields[k]=e[k]??null;
    }
    if(Object.keys(fields).length) patch.employees.push({id:e.id,fields});
  }
  patch.deletedDraftIds=[...old.keys()];
  for(const [k,v] of Object.entries(after)) {
    if(['employees','workspaceLogs','customFieldValues'].includes(k)||equal(before[k],v)) continue;
    if(k==='stagedImports'&&departmentChanged&&equal(renameStagedDepartments(list(before.stagedImports),originalDepartments,newDepartments),v))continue;
    patch.modules[k]=v;
  }
  const changedValues:JsonRecord={};
  const a=obj(before.customFieldValues)?before.customFieldValues:{}, b=obj(after.customFieldValues)?after.customFieldValues:{};
  for(const record of new Set([...Object.keys(a),...Object.keys(b)])) {
    const x=obj(a[record])?a[record]:{}, y=obj(b[record])?b[record]:{};
    for(const id of new Set([...Object.keys(x),...Object.keys(y)])) if(!equal(x[id],y[id])) (changedValues[record]??={})[id]=y[id]??null;
  }
  if(Object.keys(changedValues).length) patch.modules.customFieldValues=changedValues;
  return patch;
}

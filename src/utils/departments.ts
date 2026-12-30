import {DEPARTMENTS} from './hrms.ts';

export const DEPARTMENTS_STORAGE_KEY='shreyas_hrms_departments_v1';
export type DepartmentRecord={id:string;name:string;entityId:string|null;headEmployeeId:string|null;active:boolean};
type Entity={id:string;name:string};
type Member={id:string;department?:string;entity?:string;status?:string};
type Staged={status?:string;data?:{department?:string;entity?:string}};
const key=(v:string)=>v.trim().toLowerCase();
const cleanName=(v:unknown):v is string=>typeof v==='string'&&v===v.trim()&&v.length>0&&v.length<=100&&!/[\u0000-\u001f\u007f]/.test(v)&&key(v)!=='all';
const isRecord=(v:unknown):v is DepartmentRecord=>!!v&&typeof v==='object'&&!Array.isArray(v)&&typeof (v as DepartmentRecord).id==='string'&&cleanName((v as DepartmentRecord).name)&&((v as DepartmentRecord).entityId===null||typeof (v as DepartmentRecord).entityId==='string')&&((v as DepartmentRecord).headEmployeeId===null||typeof (v as DepartmentRecord).headEmployeeId==='string')&&typeof (v as DepartmentRecord).active==='boolean';

/** Migrate only when a department master is absent; an explicit empty list is intentional. */
export function resolveDepartments(raw:unknown,employees:Member[]=[]):DepartmentRecord[]{
 if(Array.isArray(raw))return raw.filter(isRecord).map(({id,name,entityId,headEmployeeId,active})=>({id,name,entityId,headEmployeeId,active}));
 const names=new Map<string,string>();
 for(const value of [...DEPARTMENTS,...employees.map(e=>e.department||'')])if(cleanName(value)&&!names.has(key(value)))names.set(key(value),value);
 return [...names.values()].map(name=>({id:'dept-legacy-'+encodeURIComponent(key(name)),name,entityId:null,headEmployeeId:null,active:true}));
}
export function appliesToEntity(d:DepartmentRecord,entities:Entity[],entity?:string){
 return d.entityId===null||!entity||entity==='ALL'||entities.some(e=>e.id===d.entityId&&key(e.name)===key(entity));
}
export function departmentOptions(departments:DepartmentRecord[],entities:Entity[],entity?:string){
 return departments.filter(d=>d.active&&appliesToEntity(d,entities,entity)).map(d=>d.name);
}
export function isAssignableDepartment(departments:DepartmentRecord[],entities:Entity[],entity:string,department:string){
 return Boolean(entity&&entity!=='ALL'&&entities.some(e=>key(e.name)===key(entity))&&departmentOptions(departments,entities,entity).includes(department));
}
/** Include occupied historical teams in filters/counts; never silently hide staff. */
export function departmentFilterNames(departments:DepartmentRecord[],entities:Entity[],employees:Member[],entity?:string){
 const names=new Set(departmentOptions(departments,entities,entity));
 for(const e of employees)if(e.department&&(!entity||entity==='ALL'||key(e.entity||'')===key(entity)))names.add(e.department);
 return [...names];
}

export function validateDepartmentUpdate(previous:DepartmentRecord[],raw:unknown,employees:Member[],entities:Entity[],staged:Staged[]=[]):DepartmentRecord[]{
 if(!Array.isArray(raw)||raw.length>300||!raw.every(isRecord))throw Error('Invalid department settings.');
 const next=resolveDepartments(raw);
 const names=new Set<string>(),ids=new Set<string>();
 for(const d of next){
  if(!d.id||d.id.length>350||ids.has(d.id)||names.has(key(d.name)))throw Error('Department names must be unique.');
  ids.add(d.id);names.add(key(d.name));
  const old=previous.find(x=>x.id===d.id);
  if(d.entityId!==null&&!entities.some(e=>e.id===d.entityId)&&old?.entityId!==d.entityId)throw Error('Select a valid entity.');
  if(previous.some(x=>x.id!==d.id&&key(x.name)===key(d.name)))throw Error('That department name already exists. Choose another name.');
  const assigned=employees.filter(e=>key(e.department||'')===key(old?.name||d.name));
  if(d.entityId!==old?.entityId&&d.entityId!==null&&assigned.some(e=>!['Resigned','Terminated'].includes(e.status||'')&&(!e.entity||!appliesToEntity(d,entities,e.entity))))throw Error('Reassign employees outside the chosen entity before restricting this department.');
  if(d.headEmployeeId!==null&&(d.headEmployeeId!==old?.headEmployeeId||d.entityId!==old?.entityId)){
   const head=assigned.find(e=>e.id===d.headEmployeeId&&e.status==='Active'&&(d.entityId===null||Boolean(e.entity))&&appliesToEntity(d,entities,e.entity));
   if(!head)throw Error('Choose an active member of this department as department head.');
  }
 }
 for(const d of previous)if(!ids.has(d.id)&&(employees.some(e=>key(e.department||'')===key(d.name))||staged.some(r=>r.status!=='sent'&&key(r.data?.department||'')===key(d.name))))throw Error('This department is in use. Reassign its members and pending imports first, or mark it inactive.');
 return next;
}
export function renamedDepartment(before:DepartmentRecord[],after:DepartmentRecord[],name:string):string{
 const old=before.find(d=>key(d.name)===key(name||''));
 return old?after.find(d=>d.id===old.id)?.name??name:name;
}
export function renameAssignedDepartments<T extends Member>(employees:T[],before:DepartmentRecord[],after:DepartmentRecord[]):T[]{
 return employees.map(e=>{const name=renamedDepartment(before,after,e.department||'');return name!==e.department&&e.department?{...e,department:name}:e;});
}
export function renameStagedDepartments<T extends Staged>(staged:T[],before:DepartmentRecord[],after:DepartmentRecord[]):T[]{
 return staged.map(r=>r.status==='sent'||!r.data?.department?r:{...r,data:{...r.data,department:renamedDepartment(before,after,r.data.department)}});
}

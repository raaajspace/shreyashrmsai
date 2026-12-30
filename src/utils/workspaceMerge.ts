// Three-way reconciliation of JSON records. An absent value is distinct from
// null; conflicts never use last-writer-wins. Record collections merge by ID.
export type WorkspaceData=Record<string,any>;
const isObject=(v:unknown):v is WorkspaceData=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const own=(v:object,k:string)=>Object.hasOwn(v,k);
const safe=(k:string)=>!['__proto__','constructor','prototype'].includes(k);
export function equalJson(a:any,b:any):boolean {
 if(a===b)return true;
 if(Array.isArray(a)&&Array.isArray(b))return a.length===b.length&&a.every((v,i)=>equalJson(v,b[i]));
 if(isObject(a)&&isObject(b)){const ka=Object.keys(a).filter(k=>a[k]!==undefined),kb=Object.keys(b).filter(k=>b[k]!==undefined);return ka.length===kb.length&&ka.every(k=>own(b,k)&&equalJson(a[k],b[k]));}
 return false;
}
const keyOf=(row:any):string|undefined=>isObject(row)?typeof row.id==='string'&&row.id?row.id:typeof row.token==='string'&&row.token?row.token:undefined:undefined;
const keyed=(v:any[]):boolean=>v.every(row=>keyOf(row)!==undefined)&&new Set(v.map(keyOf)).size===v.length;
export class WorkspaceConflict extends Error{
 readonly paths:string[];
 constructor(paths:string[]){super('Two sessions changed the same record or field. Review the latest data before continuing.');this.paths=paths;}
}
export function mergeWorkspace(base:WorkspaceData,local:WorkspaceData,remote:WorkspaceData):WorkspaceData{
 const conflicts:string[]=[];
 function merge(b:any,l:any,r:any,path:string):any{
  if(equalJson(l,b))return r;
  if(equalJson(r,b)||equalJson(l,r))return l;
  if(isObject(b)&&isObject(l)&&isObject(r)){
   const out:WorkspaceData={};
   for(const k of new Set([...Object.keys(b),...Object.keys(l),...Object.keys(r)])){
    if(!safe(k))continue;const next=merge(b[k],l[k],r[k],path?path+'.'+k:k);if(next!==undefined)out[k]=next;
   }
   return out;
  }
  if(Array.isArray(b)&&Array.isArray(l)&&Array.isArray(r)&&[b,l,r].every(keyed)){
   const bm=new Map(b.map(x=>[keyOf(x),x])),lm=new Map(l.map(x=>[keyOf(x),x])),rm=new Map(r.map(x=>[keyOf(x),x]));
   const out=new Map<string|undefined,any>();
   for(const id of new Set([...bm.keys(),...lm.keys(),...rm.keys()])){
    if(path==='employees'&&bm.get(id)?.status==='Draft'&&lm.get(id)?.status==='Active'&&rm.get(id)?.status==='Active'&&!equalJson(lm.get(id),rm.get(id)))conflicts.push('employees[duplicate publication]');
    const next=merge(bm.get(id),lm.get(id),rm.get(id),path+'[record]');if(next!==undefined)out.set(id,next);
   }
   // Preserve deliberate reordering. Concurrent incompatible reorders conflict.
   const common=b.map(keyOf).filter(id=>lm.has(id)&&rm.has(id));
   const lorder=l.map(keyOf).filter(id=>common.includes(id)),rorder=r.map(keyOf).filter(id=>common.includes(id));
   const lc=!equalJson(common,lorder),rc=!equalJson(common,rorder);
   if(lc&&rc&&!equalJson(lorder,rorder))conflicts.push(path+' (order)');
   // Local-only insertions first; otherwise use chosen order and append all remote-only items.
   const primary=lc&&!rc?l:r,secondary=lc&&!rc?r:l;
   const order=[...secondary.map(keyOf).filter(id=>!bm.has(id)&&!primary.some(x=>keyOf(x)===id)),...primary.map(keyOf),...secondary.map(keyOf)];
   return [...new Set(order)].filter(id=>out.has(id)).map(id=>out.get(id));
  }
  // Sets of read notification IDs can merge concurrent additions, not removals.
  if(path==='readNotifIds'&&Array.isArray(b)&&Array.isArray(l)&&Array.isArray(r)&&b.every(x=>l.includes(x)&&r.includes(x)))return [...new Set([...r,...l])];
  conflicts.push(path);return r;
 }
 const value=merge(base,local,remote,'');
 if(conflicts.length)throw new WorkspaceConflict([...new Set(conflicts)]);
 return value;
}
export const ARRAY_FIELDS=['employees','invites','festivals','reminders','entities','departments','workspaceLogs','internalNotes','ktItems','payrollRuns','letterTemplates','posterTemplates','generatedPosters','contacts','stagedImports','customFields','managedAssets','reimbursements','employeeRequests','trashedEmployees','writerDrafts','savedSalarySheets','aiConfigs','readNotifIds'] as const;
export const OBJECT_FIELDS=['settings','workspaceDefaults','payslipTemplate','sharedPayrollDrafts','customFieldValues'] as const;
const fields=new Set<string>([...ARRAY_FIELDS,...OBJECT_FIELDS]);
export type OwnerPatch={replace:WorkspaceData;collections:Record<string,{upsert:any[];remove:string[];order?:string[]}>};
// Send only changed records, not an entire database of photos/documents.
export function buildOwnerPatch(before:WorkspaceData,after:WorkspaceData):OwnerPatch{
 const patch:OwnerPatch={replace:{},collections:{}};
 for(const k of fields){
  const b=before[k],a=after[k];if(equalJson(b,a)||a===undefined)continue;
  if(Array.isArray(b)&&Array.isArray(a)&&keyed(b)&&keyed(a)&&k!=='readNotifIds'){
   const old=new Map(b.map(x=>[keyOf(x),x])),next=new Map(a.map(x=>[keyOf(x),x]));
   patch.collections[k]={upsert:a.filter(x=>!equalJson(old.get(keyOf(x)),x)),remove:[...old.keys()].filter(id=>!next.has(id)) as string[],order:a.map(keyOf) as string[]};
  }else patch.replace[k]=a;
 }
 return patch;
}
// Only exposed to the owner, after a version CAS. Unknown fields are retained.
export function applyOwnerPatch(data:WorkspaceData,patch:unknown):WorkspaceData{
 if(!isObject(patch)||!isObject(patch.replace)||!isObject(patch.collections))throw Error('Invalid workspace patch.');
 const out={...data};
 for(const [k,v] of Object.entries(patch.replace)){
  if(!fields.has(k)||!safe(k)||!(ARRAY_FIELDS.includes(k as any)?Array.isArray(v):isObject(v)))throw Error('Invalid workspace field.');
  out[k]=v;
 }
 for(const [k,v] of Object.entries(patch.collections)){
  if(!ARRAY_FIELDS.includes(k as any)||k==='readNotifIds'||own(patch.replace,k)||!isObject(v)||!Array.isArray(v.upsert)||!keyed(v.upsert)||!Array.isArray(v.remove)||!v.remove.every((id:any)=>typeof id==='string')||!Array.isArray(v.order)||!v.order.every((id:any)=>typeof id==='string'))throw Error('Invalid collection changes.');
  let original=out[k]??[];
  // Missing department master is derived by caller before applying a patch.
  if(!Array.isArray(original)||!keyed(original))throw Error('Invalid existing collection.');
  const rows=new Map(original.map((x:any)=>[keyOf(x),x]));
  for(const id of v.remove)rows.delete(id);
  for(const row of v.upsert)rows.set(keyOf(row),row);
  if(new Set(v.order).size!==v.order.length||v.order.length!==rows.size||v.order.some((id:string)=>!rows.has(id)))throw Error('Collection version changed.');
  out[k]=v.order.map((id:string)=>rows.get(id));
 }
 return out;
}
export function stripLegacyCredentials(data:WorkspaceData):WorkspaceData{
 if(!Array.isArray(data.employees))return data;
 return {...data,employees:data.employees.map((e:any)=>{if(!isObject(e))return e;const {portalPassword:_password,...rest}=e;return rest;})};
}

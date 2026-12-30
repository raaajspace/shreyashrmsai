// Hosted sessions keep records only in volatile memory, never in local storage.
// Old browser records are intentionally left untouched for explicit recovery.
let scoped: Map<string,string> | null = null;
const extras=new Set(['shreyas_hrms_writer_drafts_v1','shreyas_hrms_saved_salary_sheets_v1','shreyas_hrms_ai_llms_v1']);
export function enterScopedStorage(values: Record<string,unknown>) {
  scoped=new Map(Object.entries(values).map(([k,v])=>[k,JSON.stringify(v)]));
}
export function exitScopedStorage(){scoped?.clear();scoped=null;}
export function refreshWorkspaceExtras(values:Record<string,unknown>){
 if(!scoped)return;
 for(const [k,v] of Object.entries(values))if(extras.has(k))scoped.set(k,JSON.stringify(v));
 window.dispatchEvent(new Event('workspace-extras-refreshed'));
}
function changed(key:string){if(scoped&&extras.has(key))window.dispatchEvent(new Event('workspace-extras-changed'));}
export const workspaceStorage={
  getItem(key:string){return scoped?scoped.get(key)??null:window.localStorage.getItem(key);},
  setItem(key:string,value:string){if(scoped){if(scoped.get(key)===value)return;scoped.set(key,value);changed(key);}else window.localStorage.setItem(key,value);},
  removeItem(key:string){if(scoped){scoped.delete(key);changed(key);}else window.localStorage.removeItem(key);},
};
export const workspaceSessionStorage={
  getItem(key:string){return scoped?scoped.get('session:'+key)??null:window.sessionStorage.getItem(key);},
  setItem(key:string,value:string){if(scoped)scoped.set('session:'+key,value);else window.sessionStorage.setItem(key,value);},
};

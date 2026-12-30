// Owner's existing offline workflow is preserved. Role-scoped workspaces use
// exclusively volatile storage and never read/write persisted browser data.
let scoped: Map<string,string> | null = null;
export function enterScopedStorage(values: Record<string,unknown>) {
  scoped=new Map(Object.entries(values).map(([k,v])=>[k,JSON.stringify(v)]));
}
export function exitScopedStorage(){scoped?.clear();scoped=null;}
export const workspaceStorage={
  getItem(key:string){return scoped?scoped.get(key)??null:window.localStorage.getItem(key);},
  setItem(key:string,value:string){if(scoped)scoped.set(key,value);else window.localStorage.setItem(key,value);},
  removeItem(key:string){if(scoped)scoped.delete(key);else window.localStorage.removeItem(key);},
};
export const workspaceSessionStorage={
  getItem(key:string){return scoped?scoped.get('session:'+key)??null:window.sessionStorage.getItem(key);},
  setItem(key:string,value:string){if(scoped)scoped.set('session:'+key,value);else window.sessionStorage.setItem(key,value);},
};

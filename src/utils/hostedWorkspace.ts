import {API_HEADERS,readApiJson} from './authApi';
import {buildOwnerPatch,type WorkspaceData} from './workspaceMerge';
import {createScopedPatch} from './roleScope';
import type {PermissionKey} from '../types/employee';
import {normalizeWorkspace} from './workspaceState';
export type HostedWorkspace={data:WorkspaceData;workspaceKey:string;updatedAt:string|null};
export class VersionChanged extends Error{}
export async function fetchHostedWorkspace(previous?:HostedWorkspace,signal?:AbortSignal):Promise<HostedWorkspace>{
 const path='/api/scoped/workspace'+(previous?.updatedAt?'?version='+encodeURIComponent(previous.updatedAt):'');
 const response=await fetch(path,{cache:'no-store',credentials:'same-origin',headers:API_HEADERS,signal:signal?AbortSignal.any([signal,AbortSignal.timeout(30000)]):AbortSignal.timeout(30000)});
 const result=await readApiJson<HostedWorkspace&{unchanged?:boolean;error?:string}>(response);
 if(!response.ok)throw Error(result.error||'Workspace unavailable.');
 if(result.unchanged&&previous)return previous;
 return {...result,data:normalizeWorkspace(result.data)};
}
export async function commitHostedWorkspace(previous:HostedWorkspace,next:WorkspaceData,p:PermissionKey[]|null):Promise<HostedWorkspace>{
 const patch=p===null?buildOwnerPatch(previous.data,next):createScopedPatch(previous.data,next,p);
 const response=await fetch('/api/scoped/workspace',{method:'PUT',cache:'no-store',credentials:'same-origin',headers:API_HEADERS,signal:AbortSignal.timeout(45000),body:JSON.stringify({expectedUpdatedAt:previous.updatedAt,patch})});
 const result=await readApiJson<HostedWorkspace&{error?:string}>(response);
 if(response.status===409)throw new VersionChanged();
 if(!response.ok)throw Error(result.error||'Unable to save workplace changes.');
 return {...result,data:normalizeWorkspace(result.data)};
}

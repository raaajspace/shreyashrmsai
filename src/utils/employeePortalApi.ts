import {requestSignal} from './requestTimeout';
import { API_HEADERS, readApiJson } from './authApi';
import type {Employee,EntityRecord,EmployeeRequestRecord,ReimbursementRecord} from '../types/employee';
import {blankEmployee} from './roleScope';
export type EmployeeSession={kind:'employee';username:string;displayName:string;employeeId:string};
export type PortalData={employee:Employee;entities:EntityRecord[];employeeRequests:EmployeeRequestRecord[];reimbursements:ReimbursementRecord[];updatedAt:string};
export type Account={username:string;enabled:boolean};
async function api<T>(path:string,method='GET',body?:unknown,signal?:AbortSignal):Promise<T>{
 const res=await fetch(path,{method,credentials:'same-origin',cache:'no-store',headers:API_HEADERS,signal:requestSignal(signal,30000),...(body===undefined?{}:{body:JSON.stringify(body)})});
 const data=await readApiJson<T & {error?:string}>(res);
 if(!res.ok)throw Object.assign(new Error(data.error||'Employee portal request failed.'),{status:res.status});
 return data;
}
export const getEmployeeSession=async(signal?:AbortSignal)=>{try{return (await api<{session:EmployeeSession}>('/api/employee/session','GET',undefined,signal)).session;}catch(e){if((e as any).status===401)return null;throw e;}};
export const signInEmployee=async(username:string,password:string)=>(await api<{session:EmployeeSession}>('/api/employee/login','POST',{username,password})).session;
export const signOutEmployee=()=>api('/api/employee/logout','POST');
const normalize=(d:PortalData):PortalData=>({...d,employee:{...blankEmployee(),...d.employee}});
export const getEmployeeWorkspace=async(signal?:AbortSignal)=>normalize(await api<PortalData>('/api/employee/workspace','GET',undefined,signal));
export const mutateEmployeeWorkspace=async(body:unknown)=>normalize(await api<PortalData>('/api/employee/workspace','POST',body));
export const getEmployeeAccount=(id:string)=>api<{account:Account|null}>('/api/employee-accounts/'+encodeURIComponent(id),'GET',undefined,AbortSignal.timeout(15000));
export const saveEmployeeAccount=(id:string,body:Account&{password:string;action?:'create'|'edit'|'reset'|'toggle'})=>api<{account:Account}>('/api/employee-accounts/'+encodeURIComponent(id),'PUT',body);

export const listEmployeeAccounts=()=>api<{accounts:(Account&{employeeId:string})[]}>('/api/employee-accounts','GET',undefined,AbortSignal.timeout(15000));

import type {InviteRecord,Employee} from '../types/employee';
import {API_HEADERS,readApiJson} from './authApi';
export function inviteUrl(token:string,preview=false){return new URL((preview?'/hola/preview':'/hola')+'#'+encodeURIComponent(token),window.location.origin).href;}
export function shareableInvite(inv:InviteRecord){return /^[a-f0-9]{64}$/.test(inv.token)&&inv.status==='Sent'&&Boolean(inv.expiresAt&&Date.parse(inv.expiresAt)>Date.now());}
export type InviteVersion={updatedAt:string;previousUpdatedAt:string};
export async function holaRequest<T>(path:string,body?:unknown):Promise<T>{
 const r=await fetch('/api/hola/'+path,{method:body===undefined?'GET':'POST',headers:API_HEADERS,credentials:'same-origin',cache:'no-store',body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(30000)});
 const data=await readApiJson<T&{error?:string}>(r);
 if(!r.ok)throw Error(data.error||'Unable to complete onboarding request.');
 return data;
}
export type InviteList={invites:InviteRecord[];employees:Employee[];updatedAt?:string};

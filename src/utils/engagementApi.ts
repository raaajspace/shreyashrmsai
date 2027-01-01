import {API_HEADERS,readApiJson} from './authApi';
import {requestSignal} from './requestTimeout';
export async function engagementApi(path:string,body?:unknown,signal?:AbortSignal){
 const res=await fetch(path,{method:body===undefined?'GET':'POST',credentials:path.startsWith('/api/jobs')?'omit':'same-origin',cache:'no-store',headers:API_HEADERS,signal:requestSignal(signal,30000),...(body===undefined?{}:{body:JSON.stringify(body)})});
 const data=await readApiJson<any>(res);
 if(!res.ok)throw Object.assign(Error(data.error||'Unable to connect.'),{status:res.status});
 return data;
}
export const employeeEngagement=(body?:unknown,signal?:AbortSignal)=>engagementApi('/api/employee/engagement',body,signal);
export const adminEngagement=(body?:unknown,signal?:AbortSignal)=>engagementApi('/api/engagement-admin',body,signal);
export const newId=()=>crypto.randomUUID();
export async function attachment(file:File){
 if(file.size>2_000_000||!['image/jpeg','image/png','image/webp','application/pdf'].includes(file.type))throw Error('Choose a JPG, PNG, WebP or PDF under 2 MB.');
 const dataUrl=await new Promise<string>((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result));r.onerror=()=>reject(Error('Unable to read file.'));r.readAsDataURL(file)});
 return {name:file.name,mime:file.type,dataUrl};
}
export function shareUrl(link:string){const url=new URL(link,location.origin);if(url.origin!==location.origin||!url.pathname.startsWith('/jobs/'))throw Error('Invalid job link.');return url.href}
export async function shareJob(link:string,title:string){
 const url=shareUrl(link);
 if(navigator.share){try{await navigator.share({title,url});return 'Link shared.'}catch(e){if((e as Error).name==='AbortError')return '';}}
 if(navigator.clipboard){await navigator.clipboard.writeText(url);return 'Link copied.';}
 throw Error('Copy this link: '+url);
}

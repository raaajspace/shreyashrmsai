import {requestSignal} from './requestTimeout';
import {API_HEADERS,readApiJson} from './authApi';
export type SquadPerson={id:string;name:string;designation:string;department:string;company:string;photo:string;email:string;whatsapp:string;birthday:boolean;anniversary:boolean;joined:string;social?:{bio:string;cover:string;followers:number;following:number}};
export type SquadState={people:SquadPerson[];notifications?:any[];following?:string[];followers?:string[];announcements:any[];settings:any;posts:any[];messages:any[];requests:any[];blocked:string[];donor?:any;recommendations?:any[];favorites?:string[]};
export async function squadApi<T=SquadState>(body?:unknown,admin=false):Promise<T>{
 const res=await fetch(admin?'/api/squad-admin':'/api/employee/squad',{credentials:'same-origin',cache:'no-store',signal:requestSignal(undefined,30000),headers:API_HEADERS,...body===undefined?{}:{method:'POST',body:JSON.stringify(body)}});
 const data=await readApiJson<T&{error?:string}>(res);if(!res.ok)throw Error(data.error||'Unable to connect.');return data;
}
export function readPhoto(file?:File):Promise<string>{return new Promise((resolve,reject)=>{if(!file){resolve('');return;}if(file.size>1_000_000||!['image/jpeg','image/png','image/webp'].includes(file.type)){reject(Error('Use a JPG, PNG or WebP under 1 MB.'));return;}const reader=new FileReader();reader.onerror=()=>reject(Error('Unable to read image.'));reader.onload=()=>resolve(String(reader.result));reader.readAsDataURL(file);});}
export type MediaAttachment={id:string;mime:string};
export async function uploadSquadMedia(file:File):Promise<MediaAttachment>{
 if(!['image/jpeg','image/png','image/webp','video/mp4','video/webm'].includes(file.type)||file.size>15_000_000)throw Error('Choose a supported image or video under 15 MB.');
 const res=await fetch('/api/employee/squad-media',{method:'POST',credentials:'same-origin',signal:requestSignal(undefined,60000),headers:{...API_HEADERS,'Content-Type':file.type},body:file});
 if(!res.ok)throw Error('Media upload unsuccessful. Check file type or storage quota.');
 return res.json();
}
export async function findSquadPlaces(category:string,area:string){
 const res=await fetch('/api/employee/squad-discover?'+new URLSearchParams({category,area}),{credentials:'same-origin',cache:'no-store',signal:requestSignal(),headers:API_HEADERS});
 const data=await readApiJson<{places?:{id:string;name:string;address:string;url:string}[];error?:string}>(res);
 if(!res.ok)throw Error(data.error||'Live discovery unavailable.');return data.places||[];
}

import {createSign} from 'node:crypto';
type FirebaseCredentials={project_id:string;client_email:string;private_key:string};
export function pushCredentials(raw=process.env.SQUAD_FCM_SERVICE_ACCOUNT_JSON):FirebaseCredentials|null{
 try{const c=JSON.parse(raw||'');if(!/^[a-z0-9-]{4,64}$/.test(c.project_id)||typeof c.client_email!=='string'||!c.client_email.endsWith('.gserviceaccount.com')||typeof c.private_key!=='string'||!c.private_key.includes('PRIVATE KEY'))return null;return c;}catch{return null;}
}
export function createFcmSender(credentials=pushCredentials(),request:typeof fetch=fetch){
 if(!credentials)return null;
 let access='',expiry=0;
 async function token(){
  if(access&&Date.now()<expiry-60000)return access;
  const now=Math.floor(Date.now()/1000);const enc=(data:unknown)=>Buffer.from(JSON.stringify(data)).toString('base64url');
  const content=enc({alg:'RS256',typ:'JWT'})+'.'+enc({iss:credentials!.client_email,scope:'https://www.googleapis.com/auth/firebase.messaging',aud:'https://oauth2.googleapis.com/token',iat:now,exp:now+3600});
  const assertion=content+'.'+createSign('RSA-SHA256').update(content).sign(credentials!.private_key).toString('base64url');
  const response=await request('https://oauth2.googleapis.com/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion}),signal:AbortSignal.timeout(10000)});
  if(!response.ok)throw Error('FCM authorization unavailable.');const body=await response.json();if(typeof body.access_token!=='string')throw Error('Invalid FCM authorization.');
  access=body.access_token;expiry=Date.now()+Math.min(3600,Number(body.expires_in)||3600)*1000;return access;
 }
 return async(deviceToken:string,announcementId:string)=>{
  const response=await request('https://fcm.googleapis.com/v1/projects/'+credentials.project_id+'/messages:send',{method:'POST',headers:{Authorization:'Bearer '+await token(),'Content-Type':'application/json'},body:JSON.stringify({message:{token:deviceToken,notification:{title:'Shreyas Squad',body:'You have a new company update.'},data:{announcementId},android:{priority:'HIGH',notification:{channel_id:'squad_updates',visibility:'PRIVATE'}}}}),signal:AbortSignal.timeout(12000)});
  if(response.ok)return 'accepted';let code='';try{const b=await response.json();code=b.error?.details?.find((x:any)=>x.errorCode)?.errorCode||'';}catch{}
  return code==='UNREGISTERED'?'unregistered':'failed';
 };
}
export function privateConnectUrl(raw=process.env.SQUAD_SECURE_CONNECT_URL){
 try{const u=new URL(raw||'');if(u.protocol!=='https:'||u.username||u.password||u.search||u.hash||['app.element.io','matrix.org','element.io'].includes(u.hostname))return '';return u.href;}catch{return '';}
}
export async function discoverPlaces(category:string,area:string,request:typeof fetch=fetch,key=process.env.SQUAD_PLACES_API_KEY){
 if(!key)throw Error('Discovery is not configured.');
 if(!['restaurants','cafes','weekend attractions','blood banks'].includes(category)||! /^[\p{L}\p{N} .,-]{2,80}$/u.test(area))throw Error('Invalid discovery query.');
 const res=await request('https://places.googleapis.com/v1/places:searchText',{method:'POST',headers:{'Content-Type':'application/json','X-Goog-Api-Key':key,'X-Goog-FieldMask':'places.id,places.displayName,places.formattedAddress,places.googleMapsUri'},body:JSON.stringify({textQuery:category+' near '+area+', India',pageSize:8}),signal:AbortSignal.timeout(10000)});
 if(!res.ok)throw Error('Discovery unavailable.');
 const body=await res.json();return (Array.isArray(body.places)?body.places:[]).slice(0,8).map((p:any)=>({id:String(p.id||''),name:String(p.displayName?.text||''),address:String(p.formattedAddress||''),url:typeof p.googleMapsUri==='string'&&p.googleMapsUri.startsWith('https://')?p.googleMapsUri:''})).filter((p:any)=>p.name&&p.url);
}

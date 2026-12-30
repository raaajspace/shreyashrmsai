import express, {type Express, type Request, type Response} from 'express';
import {randomBytes} from 'node:crypto';
import type {createMysqlStore} from './mysqlStore.ts';
import {blankEmployee,projectWorkspace} from '../src/utils/roleScope.ts';
import type {PermissionKey} from '../src/types/employee.ts';

type Store=ReturnType<typeof createMysqlStore>;
type Row=Record<string,any>;
const list=(v:unknown):Row[]=>Array.isArray(v)?v.filter(x=>x&&typeof x==='object'&&!Array.isArray(x)):[];
const TOKEN=/^[a-f0-9]{64}$/;
const text=(v:unknown,max=200)=>typeof v==='string'?v.trim().slice(0,max):'';
const validInvite=(inv:Row|undefined)=>Boolean(inv&&TOKEN.test(inv.token)&&inv.status==='Sent'&&typeof inv.expiresAt==='string'&&Date.parse(inv.expiresAt)>Date.now());
const required=['firstName','lastName','nickname','fatherName','motherName','dob','email','phone','altPhone','whatsapp','emergencyContactName','emergencyPhone','permanentAddress','currentAddress','qualification','joiningDate','accountHolderName','accountNumber','ifscCode','bankBranch','upiId','aadharNumber','panNumber'];
const optional=['previousCompany','previousCtc','linkedin','instagram','facebook','twitter','otherSocial','hobbies','languagesKnown','careerGoal','openBoxNote'];
const files: Record<string,string>={qualificationProof:'Qualification Proof',aadhaarUpload:'Aadhar Card',panUpload:'PAN Card',passportPhoto:'Passport Photo',regularPhoto:'Regular Photo'};
const validDate=(v:string)=>/^\d{4}-\d{2}-\d{2}$/.test(v)&&!Number.isNaN(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
function toDraft(payload:Row,invite:Row,entity:string) {
 const result:any={...blankEmployee(),id:'draft-'+randomBytes(16).toString('hex'),squadId:'PENDING',entity,department:'',designation:'Pending Assignment',status:'Draft',sourceInviteToken:invite.token,dpColor:'#0b57d0'};
 for(const k of [...required,...optional])result[k]=text(payload[k],k.includes('Address')||['openBoxNote','careerGoal','hobbies'].includes(k)?2000:300);
 if(required.some(k=>!result[k])||!validDate(result.dob)||!validDate(result.joiningDate)||!/^\S+@\S+\.\S+$/.test(result.email)||result.phone.replace(/\D/g,'').length<10||result.whatsapp.replace(/\D/g,'').length<10)throw Error('Complete all required fields with valid contact details and dates.');
 const enums:Record<string,string[]>={gender:['Male','Female','Other'],maritalStatus:['Single','Married','Others'],bloodGroup:['A+','A-','B+','B-','AB+','AB-','O+','O-'],shirtSize:['XS','S','M','L','XL','XXL','XXXL']};
 for(const [k,values] of Object.entries(enums)){if(!values.includes(payload[k]))throw Error('Invalid selection.');result[k]=payload[k];}
 if(payload.acknowledged!==true)throw Error('Complete the DNA and policy acknowledgements first.');
 const uploadedAt=new Date().toISOString(); let total=0;
 for(const [k,category] of Object.entries(files)){
  const f=payload[k];if(!f){if(['qualificationProof','passportPhoto','regularPhoto'].includes(k))throw Error('Required document or photograph is missing.');continue;}
  const mime=text(f.fileType),name=text(f.fileName,180),raw=f.fileDataUrl;
  if(!name||typeof raw!=='string'||!['image/jpeg','image/png','image/webp','application/pdf'].includes(mime)||(['passportPhoto','regularPhoto'].includes(k)&&!mime.startsWith('image/')))throw Error('Use JPEG, PNG, WebP or PDF documents and image files for photographs.');
  const prefix='data:'+mime+';base64,';if(!raw.startsWith(prefix))throw Error('Invalid document format.');
  const data=raw.slice(prefix.length);if(!/^[A-Za-z0-9+/]+={0,2}$/.test(data)||data.length>Math.ceil(4*1024*1024*4/3)+4)throw Error('Each file must be at most 4 MB.');
  const bytes=Buffer.from(data,'base64');total+=bytes.length;if(total>9*1024*1024)throw Error('Combined uploads must be at most 9 MB.');
  const magic=mime==='image/jpeg'?bytes.subarray(0,3).equals(Buffer.from([255,216,255])):mime==='image/png'?bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])):mime==='image/webp'?bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WEBP':bytes.toString('ascii',0,5)==='%PDF-';
  if(!magic)throw Error('Document content does not match its file type.');
  result.documents.push({id:'doc-'+randomBytes(12).toString('hex'),name:category,docNumber:k==='aadhaarUpload'?result.aadharNumber:k==='panUpload'?result.panNumber:'',category,fileName:name,fileType:mime,fileDataUrl:raw,uploadedAt});
  if(k==='regularPhoto')result.dpDataUrl=raw;
 }
 result.activityLogs=[{id:'log-'+randomBytes(8).toString('hex'),timestamp:uploadedAt,actor:'Candidate',section:'Onboarding',action:'Hola Submitted',details:'Candidate confirmed DNA, workplace policies, privacy notice and enrollment accuracy.'}];
 return result;
}
function publicGuard(req:Request,res:Response,next:express.NextFunction){
 // No cross-site mutation or ambient cookie authentication. Bearer token is the only capability.
 let origin='';try{origin=new URL(process.env.APP_URL||'').origin;}catch{}
 if((process.env.NODE_ENV==='production'&&!origin)||req.get('X-Requested-With')!=='ShreyasHRMS'||!req.is('application/json')||(origin&&req.get('Origin')!==origin)){res.status(403).json({error:'Request not allowed.'});return;}
 next();
}
export function installPublicHola(app:Express,store:Store){
 // Bound per-process traffic before parsing document bodies; token is cryptographically random.
 let windowStart=Date.now(),count=0;
 function budget(_req:Request,res:Response,next:express.NextFunction){if(Date.now()-windowStart>=60000){windowStart=Date.now();count=0;}if(++count>120){res.status(429).json({error:'Too many requests. Please try again shortly.'});return;}next();}
 app.post('/api/hola/lookup',budget,publicGuard,express.json({limit:'4kb'}),async(req,res)=>{
  try{if(!store){res.status(503).json({error:'Onboarding is not configured.'});return;}const token=req.body?.token;
   if(typeof token!=='string'||!TOKEN.test(token)){res.status(404).json({error:'Invitation unavailable. Ask HR for a fresh link.'});return;}
   const r=await store.read();const inv=list((r?.snapshot.data as Row)?.invites).find(i=>i.token===token);
   if(!validInvite(inv)){res.status(inv?.status==='Submitted'||inv?.status==='Drafted'?410:404).json({error:'This invitation is expired, already used, or unavailable. Contact HR.'});return;}
   res.json({invite:{token,name:inv!.name,mobile:inv!.mobile,email:inv!.email,status:'Sent',createdAt:inv!.createdAt,expiresAt:inv!.expiresAt}});
  }catch{res.status(503).json({error:'Onboarding unavailable. Try again later.'});}
 });
 app.post('/api/hola/submit',budget,publicGuard,express.json({limit:'14mb'}),async(req,res)=>{
  if(!store){res.status(503).json({error:'Onboarding is not configured.'});return;}
  const token=req.body?.inviteToken;if(typeof token!=='string'||!TOKEN.test(token)){res.status(404).json({error:'Invitation unavailable.'});return;}
  try{
   for(let n=0;n<4;n++){
    const r=await store.read();const data=r?.snapshot.data as Row|undefined;const inv=list(data?.invites).find(i=>i.token===token);
    if(!r||!data||!validInvite(inv)){res.status(410).json({error:'This invitation is expired or already used. Contact HR.'});return;}
    // The candidate cannot choose a company or manipulate roles/payroll.
    const entity=list(data.entities).find(e=>e.name===inv!.entity)?.name;
    if(!entity){res.status(409).json({error:'The company on this invitation is no longer available. Ask HR for a fresh link.'});return;}
    let draft;try{draft=toDraft(req.body,inv!,entity);}catch(e){res.status(400).json({error:(e as Error).message});return;}
    const employees=list(data.employees);
    if(employees.some(e=>e.sourceInviteToken===token)){res.status(410).json({error:'This invitation has already been used.'});return;}
    const now=new Date().toISOString();
    const next={...data,employees:[draft,...employees],invites:list(data.invites).map(i=>i.token===token?{...i,status:'Submitted',employeeId:draft.id,submittedAt:now}:i)};
    const updated=await store.writeIfCurrent(JSON.stringify({...r.snapshot,data:next,exportedAt:now}),r.updatedAt);
    if(updated){res.status(201).json({ok:true});return;}
   }
   res.status(409).json({error:'Workspace is busy. Please try submitting again.'});
  }catch{res.status(503).json({error:'Unable to save enrollment. Please retry; your form has not been cleared.'});}
 });
}
export function installAdminHola(app:Express,store:Store){
 app.get('/api/hola/invites',async(req,res)=>{
  try{if(!store){res.status(503).json({error:'Connect Hostinger MySQL first.'});return;}
   const r=await store.read();if(!r){res.json({invites:[],employees:[]});return;}
   const data=r.snapshot.data as Row, p=res.locals.adminIdentity.permissions as PermissionKey[]|null;
   const projected=p?projectWorkspace(data,p):data;
   const invites=list(projected.invites).filter(i=>TOKEN.test(i.token)&&typeof i.expiresAt==='string');
   const ids=new Set(invites.filter(i=>i.status==='Submitted').map(i=>i.employeeId));
   res.json({invites,employees:list(projected.employees).filter(e=>ids.has(e.id)&&e.status==='Draft'),updatedAt:r.updatedAt});
  }catch{res.status(503).json({error:'Unable to refresh invitations.'});}
 });
 app.post('/api/hola/invites',async(req,res)=>{
  if(!store){res.status(503).json({error:'Connect Hostinger MySQL first.'});return;}
  const name=text(req.body?.name),mobile=text(req.body?.mobile,40),email=text(req.body?.email,254),entity=text(req.body?.entity),replaceToken=text(req.body?.replaceToken,100);
  if(!name||mobile.replace(/\D/g,'').length<10||!/^\S+@\S+\.\S+$/.test(email)||!entity){res.status(400).json({error:'Name, mobile, email and configured company are required.'});return;}
  try{for(let n=0;n<4;n++){const r=await store.read();if(!r){res.status(409).json({error:'Super Admin must push the initial workspace to MySQL first.'});return;}
   const data=r.snapshot.data as Row;
   if(!list(data.entities).some(e=>e.name===entity)){res.status(409).json({error:'Company not found in the database. Save your entity settings first.'});return;}
   const old=list(data.invites);if(replaceToken&&old.some(i=>i.token===replaceToken&&i.status!=='Sent')){res.status(409).json({error:'This invite was already used.'});return;}
   const invite={token:randomBytes(32).toString('hex'),name,mobile,email,entity,status:'Sent',createdAt:new Date().toISOString(),expiresAt:new Date(Date.now()+7*86400000).toISOString()};
   const next={...data,invites:[invite,...old.filter(i=>i.token!==replaceToken)]};
   const updatedAt=await store.writeIfCurrent(JSON.stringify({...r.snapshot,data:next,exportedAt:new Date().toISOString()}),r.updatedAt);
   if(updatedAt){res.status(201).json({invite,updatedAt,previousUpdatedAt:r.updatedAt});return;}
  }res.status(409).json({error:'Workspace is busy. Retry creating the invitation.'});}catch{res.status(503).json({error:'Unable to create invitation.'});}
 });
 app.post('/api/hola/cancel',async(req,res)=>{
  const token=req.body?.token;if(typeof token!=='string'||!TOKEN.test(token)||!store){res.status(400).json({error:'Invitation unavailable.'});return;}
  try{for(let n=0;n<4;n++){const r=await store.read(),data=r?.snapshot.data as Row|undefined;const inv=list(data?.invites).find(i=>i.token===token);
   if(!r||!data||!inv||inv.status!=='Sent'){res.status(409).json({error:'Invitation already used or removed. Refresh your workspace.'});return;}
   const next={...data,invites:list(data.invites).map(i=>i.token===token?{...i,status:'Drafted'}:i)};
   const updatedAt=await store.writeIfCurrent(JSON.stringify({...r.snapshot,data:next,exportedAt:new Date().toISOString()}),r.updatedAt);
   if(updatedAt){res.json({updatedAt,previousUpdatedAt:r.updatedAt});return;}
  }res.status(409).json({error:'Workspace is busy. Retry.'});}catch{res.status(503).json({error:'Unable to close invitation.'});}
 });
}

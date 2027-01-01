import {DNA_PRINCIPLES,WORKPLACE_POLICIES,REFERENCE_DOCUMENTS,FOOTER_LEGAL_DNA,HOLA_POLICY_VERSION} from '../src/components/hola/holaData.ts';
import express,{type Express,type Request,type Response} from 'express';
import {randomUUID,randomBytes,createHmac,createCipheriv,createDecipheriv,createHash} from 'node:crypto';
import {collection,type Records,type RecordData as R,type EngagementStore} from './engagementStore.ts';
import type {createMysqlStore} from './mysqlStore.ts';
type Store=ReturnType<typeof createMysqlStore>;
type Session={e:R;data:R};
type Auth=(req:Request)=>Promise<Session|null>;
const list=(v:any):R[]=>Array.isArray(v)?v:[];
const values=(s:Records,k:string)=>Object.values(s[k]||{});
const set=(s:Records,k:string,id:string,r:R)=>{Object.defineProperty(collection(s,k),id,{value:r,writable:true,enumerable:true,configurable:true});return r};
const get=(s:Records,k:string,id:string)=>Object.hasOwn(s[k]||{},id)?s[k][id]:undefined;
const now=()=>new Date().toISOString();
const name=(e:R)=>[e.firstName,e.lastName].filter(Boolean).join(' ');
const active=(d:R)=>list(d.employees).filter(e=>e.status==='Active');
const employees=(d:R)=>list(d.employees);
const allowedId=(x:any)=>typeof x==='string'&&!['__proto__','constructor','prototype'].includes(x)&&/^[a-zA-Z0-9_-]{8,120}$/.test(x);
const txt=(x:any,max=1000,required=false):string=>{if(typeof x!=='string'||x.length>max||(required&&!x.trim()))throw Error('Invalid or missing field.');return x.trim()};
const one=(x:any,allowed:string[])=>{if(!allowed.includes(x))throw Error('Invalid selection.');return x as string};
const int=(x:any,min:number,max:number)=>{if(!Number.isSafeInteger(x)||x<min||x>max)throw Error('Invalid number.');return x as number};
const idOf=(x:any)=>{if(!allowedId(x))throw Error('Invalid submission ID.');return x as string};
const validDate=(s:any)=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
const date=(x:any)=>{if(!validDate(x))throw Error('Invalid date.');return x as string};
const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
function milestone(join:string,months:number){
 const [y,m,d]=join.split('-').map(Number),target=new Date(Date.UTC(y,m-1+months,1));
 const day=Math.min(d,new Date(Date.UTC(target.getUTCFullYear(),target.getUTCMonth()+1,0)).getUTCDate());
 target.setUTCDate(day);return target.toISOString().slice(0,10);
}
const key=()=>{const v=process.env.SQUAD_REPORT_IDENTITY_KEY||'';return /^[a-fA-F0-9]{64}$/.test(v)?Buffer.from(v,'hex'):null};
const ownerKey=(employeeId:string)=>{const k=key();if(!k)throw Error('Anonymous reporting is not configured.');return createHmac('sha256',k).update('report-owner:'+employeeId).digest('hex')};
const seal=(employeeId:string)=>{const k=key();if(!k)throw Error('Anonymous reporting is not configured.');const iv=randomBytes(12),c=createCipheriv('aes-256-gcm',k,iv);return [iv,c.update(employeeId,'utf8'),c.final(),c.getAuthTag()].map(b=>b.toString('hex')).join('.')};
const unseal=(value:string)=>{const k=key();if(!k)throw Error('Anonymous reporting is not configured.');const [iv,a,b,tag]=value.split('.').map(v=>Buffer.from(v,'hex'));const c=createDecipheriv('aes-256-gcm',k,iv);c.setAuthTag(tag);return Buffer.concat([c.update(Buffer.concat([a,b])),c.final()]).toString('utf8')};
const safeKey=(...parts:any[])=>createHash('sha256').update(JSON.stringify(parts)).digest('hex');
function file(raw:any,anonymous=false){
 if(!raw||typeof raw.dataUrl!=='string'||raw.dataUrl.length>2_800_000)throw Error('Choose a PDF or image under 2 MB.');
 const m=/^data:(image\/(?:jpeg|png|webp)|application\/pdf);base64,([A-Za-z0-9+/]+={0,2})$/.exec(raw.dataUrl);
 if(!m)throw Error('Choose JPG, PNG, WebP or PDF.');
 const b=Buffer.from(m[2],'base64'),mime=m[1];
 if(b.length>2_000_000||!(mime==='image/jpeg'?b.subarray(0,3).equals(Buffer.from([255,216,255])):mime==='image/png'?b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])):mime==='image/webp'?b.toString('ascii',0,4)==='RIFF'&&b.toString('ascii',8,12)==='WEBP':b.toString('ascii',0,5)==='%PDF-'))throw Error('Invalid file content.');
 return {name:anonymous?'Evidence.'+(mime==='application/pdf'?'pdf':mime.split('/')[1]):txt(raw.name||'Attachment',180,true),mime,dataUrl:raw.dataUrl};
}
function files(raw:any,anonymous=false){if(raw===undefined)return [];if(!Array.isArray(raw)||raw.length>3)throw Error('Attach up to three files.');return raw.map(f=>file(f,anonymous))}
const notify=(s:Records,employeeId:string,route:string,targetId:string,title:string,body='')=>{
 const id=randomUUID();set(s,'notifications',id,{id,employeeId,route,targetId,title,text:body,createdAt:now(),read:false});
};
function credit(s:Records,employeeId:string,source:string,ref:string,points:number,reason:string,privateCredit=false,actor='System'){
 const id=safeKey(employeeId,source,ref);if(get(s,'ledger',id))return false;
 set(s,'ledger',id,{id,employeeId,source,ref,points,reason,createdAt:now(),private:privateCredit,actor});
 if(!privateCredit)notify(s,employeeId,'rewards',id,points>=0?'Squad Points earned':'Squad Points adjusted',reason+' · '+points+' points');
 return true;
}
const balance=(s:Records,e:string)=>values(s,'ledger').filter(r=>r.employeeId===e).reduce((a,r)=>a+r.points,0);
const privateLedger=(r:R)=>({id:r.id,points:r.points,reason:r.reason,createdAt:r.createdAt,source:r.source});
const categories=['Workplace misconduct','Gossiping & rumours','Sexual harassment / PoSH','Bullying & discrimination','Policy violations','Fraud & unethical practices','Other incidents'];
const incidentStatuses=['Submitted','Under Review','Additional Information Required','Investigation in Progress','Resolved','Substantiated','Not Substantiated','Closed'];
const applicationStatuses=['Submitted','Under Review','Shortlisted','Interview Scheduled','Selected','Offered','Joined','Rejected'];
const permission=(res:Response,p:string)=>res.locals.adminIdentity?.permissions===null||res.locals.adminIdentity?.permissions?.includes(p)===true;
const casePermission=(res:Response,c:R)=>permission(res,c.category===categories[2]?'engagement.posh':'engagement.incidents');
const caseView=(r:R)=>{const {owner,...rest}=r;return rest};
function isOwner(s:Records,c:R,id:string){if(!c.anonymous)return c.employeeId===id;return !!key()&&get(s,'report-identities',c.id)?.owner===ownerKey(id)}
const reporter=(s:Records,c:R)=>c.anonymous?unseal(get(s,'report-identities',c.id)!.encrypted):c.employeeId;
const refStatus=(app:R)=>({id:app.id,jobId:app.jobId,jobTitle:app.jobTitle,status:app.status,createdAt:app.createdAt,joinedAt:app.joinedAt||'',yearCompleted:!!app.yearCompleted});
const availableJob=(r:R)=>r.enabled===true&&(!r.deadline||r.deadline>=today());
const jobView=(r:R)=>({id:r.id,title:r.title,company:r.company,department:r.department,location:r.location,description:r.description,experience:r.experience,employmentType:r.employmentType,deadline:r.deadline,fields:r.fields,version:r.version});
const fieldTypes=['text','textarea','email','phone','number','date','select','checkbox','file'];
function jobFields(raw:any){
 if(!Array.isArray(raw)||!raw.length||raw.length>30)throw Error('Add 1–30 fields.');
 const seen=new Set();
 return raw.map((f:any)=>{const id=idOf(f.id);if(seen.has(id))throw Error('Duplicate field ID.');seen.add(id);const type=one(f.type,fieldTypes);
 const options=type==='select'?(Array.isArray(f.options)?f.options.map((o:any)=>txt(o,120,true)):[]):[];
 if(type==='select'&&(!options.length||options.length>30||new Set(options).size!==options.length))throw Error('Invalid select options.');
 return {id,label:txt(f.label,120,true),type,required:f.required===true,options};
 });
}
function answers(job:R,raw:any){
 if(!raw||typeof raw!=='object'||Array.isArray(raw)||Object.keys(raw).some(k=>!job.fields.some((f:R)=>f.id===k)))throw Error('Invalid application fields.');
 const result:Record<string,any>=Object.create(null);
 for(const f of job.fields){const v=raw[f.id];
  if(v===undefined||v===null||v===''||(f.type==='checkbox'&&v===false)){if(f.required)throw Error('Complete required fields.');continue;}
  if(f.type==='file')result[f.id]=file(v);
  else if(f.type==='checkbox'){if(v!==true)throw Error('Invalid checkbox.');result[f.id]=v;}
  else if(f.type==='number'){if(typeof v!=='number'||!Number.isFinite(v))throw Error('Invalid number.');result[f.id]=v;}
  else {const t=txt(v,4000,true);if(f.type==='email'&&!/^\S+@\S+\.\S+$/.test(t)||f.type==='phone'&&!/^[+\d ()-]{7,25}$/.test(t)||f.type==='date'&&!validDate(t)||f.type==='select'&&!f.options.includes(t))throw Error('Invalid application answer.');result[f.id]=t;}
 }return result;
}
function ensureReferral(s:Records,e:R,jobId:string){
 const id=safeKey(e.id,jobId),old=get(s,'referral-links',id);if(old&&old.squadId===e.squadId)return old;
 return set(s,'referral-links',id,{id,employeeId:e.id,squadId:e.squadId,jobId,token:randomBytes(32).toString('hex')});
}
function pocFor(d:R,e:R){const matches=active(d).filter(p=>p.id!==e.id&&[p.id,p.squadId,name(p)].includes(e.poc));return matches.length===1?matches[0]:null}
export function employeeEngagementView(s:Records,e:R){
 const own=(k:string)=>values(s,k).filter(r=>r.employeeId===e.id);
 const ledger=own('ledger').map(privateLedger).sort((a,b)=>b.createdAt.localeCompare(a.createdAt));
 return {points:balance(s,e.id),ledger,events:own('participations'),verification:values(s,'participations').filter(r=>r.pocId===e.id&&r.employeeId!==e.id&&r.status==='Pending'),ideas:own('ideas'),
 cases:values(s,'incidents').filter(c=>isOwner(s,c,e.id)).map(caseView),anonymousConfigured:!!key(),
 availableEvents:values(s,'events').filter(r=>r.enabled),jobs:values(s,'jobs').filter(availableJob).map(jobView),referrals:values(s,'applications').filter(a=>a.referrerId===e.id).map(refStatus),
 policies:values(s,'policies').filter(p=>p.enabled).map(p=>({...p,acknowledged:!!get(s,'acknowledgements',safeKey(e.id,p.id,p.version))})),
 rewards:values(s,'items').filter(r=>r.enabled),redemptions:own('redemptions'),
 notifications:values(s,'notifications').filter(n=>n.employeeId===e.id||!!key()&&n.owner===ownerKey(e.id)).map(({employeeId,owner,...n})=>n).sort((a,b)=>b.createdAt.localeCompare(a.createdAt)).slice(0,250)};
}
export function reconcile(s:Records,d:R,squad:R,asOf=today()){
 // Existing HRMS rows are read only. Eligibility is calculated from actual
 // join date and explicitly verified payroll attendance, never paid days.
 const start=get(s,'meta','activation')||set(s,'meta','activation',{at:now(),day:asOf});
 // Seed only the new module with already-existing onboarding policy text.
 // This never changes the legacy onboarding content or acknowledgement records.
 if(!get(s,'policies','shreyas-dna')){
  const p={id:'shreyas-dna',title:'Shreyas DNA',version:1,enabled:true,content:DNA_PRINCIPLES.map(x=>x.code+' · '+x.title+'\n'+x.description).join('\n\n')+'\n\n'+FOOTER_LEGAL_DNA,createdAt:now(),updatedBy:'Existing onboarding '+HOLA_POLICY_VERSION};
  set(s,'policies',p.id,p);set(s,'policy-versions',p.id+'-1',p);
 }
 if(!get(s,'policies','workplace-policies')){
  const p={id:'workplace-policies',title:'Workplace Policies & Guidelines',version:1,enabled:true,content:WORKPLACE_POLICIES.map(x=>[x.code+' · '+x.title,...(x.leadParagraphs||[]),...(x.bullets||[]).map(t=>'• '+t),...(x.closingParagraphs||[])].join('\n')).join('\n\n'),createdAt:now(),updatedBy:'Existing onboarding '+HOLA_POLICY_VERSION};
  set(s,'policies',p.id,p);set(s,'policy-versions',p.id+'-1',p);
 }

 for(const doc of REFERENCE_DOCUMENTS){
  if(get(s,'policies',doc.id))continue;
  const p={id:doc.id,title:doc.title,version:1,enabled:true,content:[doc.summary,...doc.sections.map(x=>[x.heading,...x.paragraphs].join('\n'))].join('\n\n'),createdAt:now(),updatedBy:'Existing onboarding '+doc.version};
  set(s,'policies',p.id,p);set(s,'policy-versions',p.id+'-1',p);
 }
 for(const e of active(d)){
  if(validDate(e.joiningDate)&&e.joiningDate<=asOf){
   if(milestone(e.joiningDate,6)<=asOf)credit(s,e.id,'service','6m',500,'Six months of service');
   for(let y=1;y<=80&&milestone(e.joiningDate,y*12)<=asOf;y++)credit(s,e.id,'service',String(y)+'y',y===1?500:1000,y+' year service milestone');
  }
 }
 for(const e of employees(d)){
  const months=new Map<string,number>(),ambiguous=new Set<string>();
  for(const p of list(e.payslips)){
   if(p.status!=='Paid'||p.isFinalSettlement||!Number.isInteger(p.attendanceDays)||p.attendanceDays<0||p.attendanceDays>31||(typeof p.paidDays==='number'&&p.attendanceDays>p.paidDays)||typeof p.month!=='string')continue;
   // Existing payroll periods with attendanceDays present are verified by payroll.
   if(months.has(p.month)){ambiguous.add(p.month);continue;}months.set(p.month,p.attendanceDays);
  }
  const prior=values(s,'ledger').filter(r=>r.employeeId===e.id&&r.source==='attendance');
  for(const month of new Set([...months.keys(),...prior.map(r=>r.month).filter(Boolean)])){
   if(ambiguous.has(month))continue;
   const old=prior.filter(r=>r.month===month),total=old.reduce((n,r)=>n+r.points,0),desired=(months.get(month)||0)*10;
   if(desired!==total){const ref=month+':'+old.length;credit(s,e.id,'attendance',ref,desired-total,'Verified payroll attendance · '+month);get(s,'ledger',safeKey(e.id,'attendance',ref))!.month=month;}
  }
 }
 for(const p of list(squad.posts)){
  if(p.story!==true||p.official||p.hidden||typeof p.createdAt!=='string'||p.createdAt<start.at||!employees(d).some(e=>e.id===p.authorId))continue;
  credit(s,p.authorId,'story',p.id,5,'Story published');
 }
 for(const a of values(s,'applications')){
  if(!a.referrerId||!a.joinedEmployeeId||a.status!=='Joined')continue;
  const joined=employees(d).find(e=>e.id===a.joinedEmployeeId);
  if(!joined||!validDate(joined.joiningDate)||joined.joiningDate>asOf||!['Active','Exit In Progress','Resigned','Terminated'].includes(joined.status))continue;
  credit(s,a.referrerId,'referral-join',joined.id,50,'Referred talent joined');
  if(joined.joiningDate===a.joinedAt&&(joined.status==='Active'||joined.status==='Exit In Progress'||(validDate(joined.exitDate)&&joined.exitDate>=milestone(joined.joiningDate,12)))&&milestone(joined.joiningDate,12)<=asOf){credit(s,a.referrerId,'referral-year',joined.id,500,'Referred talent completed one year');a.yearCompleted=true;}
 }
}
export function employeeAction(s:Records,d:R,e:R,b:R){
 const action=b.action,id=typeof b.id==='string'?b.id:'',createdAt=now();
 const own=(group:string)=>{const r=get(s,group,id);if(!r||r.employeeId!==e.id)throw Error('Record unavailable.');return r};
 if(action==='event-submit'){
  const rid=idOf(id),old=get(s,'participations',rid);if(old){if(old.employeeId!==e.id)throw Error('Submission unavailable.');return;}
  const eventName=txt(b.eventName,180,true),eventDate=date(b.eventDate);if(eventDate>today())throw Error('Event date must not be in the future.');
  const eventId=typeof b.eventId==='string'?b.eventId:'',event=eventId?get(s,'events',eventId):null;
  if(eventId&&(!event||!event.enabled||event.date>today()))throw Error('Event unavailable.');
  const evidence=files(b.evidence);if(!evidence.length)throw Error('Add participation proof.');
  const canonical=event?safeKey(event.title.toLowerCase().replace(/\s+/g,' '),event.date):safeKey(eventName.toLowerCase().replace(/\s+/g,' '),eventDate);
  if(values(s,'participations').some(r=>r.employeeId===e.id&&r.canonical===canonical&&r.status!=='Rejected'))throw Error('Participation already submitted for this event.');
  const poc=pocFor(d,e);
  set(s,'participations',rid,{id:rid,employeeId:e.id,squadId:e.squadId,name:name(e),company:e.entity,department:e.department,eventId,eventName:event?.title||eventName,eventDate:event?.date||eventDate,canonical,location:txt(b.location||'',180),role:txt(b.role,180,true),description:txt(b.description,3000,true),evidence,pocId:poc?.id||'',pocStatus:poc?'Pending':'Not assigned',status:'Pending',createdAt});
  if(poc)notify(s,poc.id,'rewards',rid,'Event participation needs verification','Review the submitted participation proof.');
 }else if(action==='event-verify'){
  const r=get(s,'participations',id);if(!r||r.pocId!==e.id||r.employeeId===e.id||r.status!=='Pending'||r.pocStatus!=='Pending')throw Error('Verification unavailable.');
  r.pocStatus=one(b.decision,['Verified','Not verified']);r.pocRemarks=txt(b.remarks||'',1000);r.pocReviewedAt=createdAt;
  notify(s,r.employeeId,'rewards',id,'POC reviewed event participation',r.pocStatus);
 }else if(action==='idea-submit'){
  const rid=idOf(id),old=get(s,'ideas',rid);if(old){if(old.employeeId!==e.id)throw Error('Submission unavailable.');return;}
  set(s,'ideas',rid,{id:rid,employeeId:e.id,squadId:e.squadId,name:name(e),title:txt(b.title,180,true),category:one(b.category,['Event concept','Marketing','Creative','Cost saving','Business opportunity','Process improvement','Technology / AI','Other']),description:txt(b.description,5000,true),evidence:files(b.evidence),status:'Submitted',createdAt});
 }else if(action==='incident-submit'){
  const rid=idOf(id),old=get(s,'incidents',rid);if(old){if(!isOwner(s,old,e.id))throw Error('Submission unavailable.');return;}
  const anonymous=b.anonymous===true;if(anonymous&&!key())throw Error('Anonymous reporting is not configured. Contact HR for a confidential alternative.');
  const category=one(b.category,categories),incidentDate=date(b.incidentDate);if(incidentDate>today())throw Error('Incident date must not be in the future.');
  const r={id:rid,category,anonymous,...(!anonymous?{employeeId:e.id,name:name(e),squadId:e.squadId}:{}),incidentDate,incidentTime:txt(b.incidentTime||'',40),location:txt(b.location||'',180),involved:txt(b.involved||'',1000),witnesses:txt(b.witnesses||'',1000),description:txt(b.description,5000,true),evidence:files(b.evidence,anonymous),status:'Submitted',createdAt,replies:[]};
  set(s,'incidents',rid,r);
  if(anonymous)set(s,'report-identities',rid,{owner:ownerKey(e.id),encrypted:seal(e.id)});
 }else if(action==='incident-reply'){
  const r=get(s,'incidents',id);if(!r||!isOwner(s,r,e.id)||['Closed','Substantiated','Not Substantiated'].includes(r.status))throw Error('Case unavailable.');
  if(r.replies.length>=100)throw Error('Case reply limit reached.');
  r.replies.push({id:randomUUID(),from:'Reporter',text:txt(b.text,3000,true),evidence:files(b.evidence,r.anonymous),createdAt});
 }else if(action==='job-share'){
  const j=get(s,'jobs',id);if(!j||!availableJob(j)||typeof e.squadId!=='string'||!e.squadId)throw Error('Job unavailable.');
  const r=ensureReferral(s,e,j.id);
  return {link:'/jobs/'+encodeURIComponent(j.id)+'?squadId='+encodeURIComponent(r.squadId)+'&ref='+encodeURIComponent(r.token)};
 }else if(action==='policy-ack'){
  const p=get(s,'policies',id);if(!p||!p.enabled||b.version!==p.version)throw Error('Policy changed. Review the latest version.');
  const rid=safeKey(e.id,p.id,p.version);if(!get(s,'acknowledgements',rid))set(s,'acknowledgements',rid,{id:rid,employeeId:e.id,policyId:p.id,version:p.version,createdAt});
 }else if(action==='redeem'){
  const rid=idOf(id),old=get(s,'redemptions',rid);if(old){if(old.employeeId!==e.id)throw Error('Submission unavailable.');return;}
  const item=get(s,'items',String(b.itemId));if(!item?.enabled||item.stock<=0)throw Error('Reward unavailable.');
  if(balance(s,e.id)<item.points)throw Error('Insufficient points.');
  item.stock--;set(s,'redemptions',rid,{id:rid,employeeId:e.id,name:name(e),squadId:e.squadId,itemId:item.id,title:item.title,points:item.points,status:'Pending',createdAt});
  credit(s,e.id,'redemption',rid,-item.points,'Reward redemption');
 }else if(['notification-read','notification-archive','notification-restore','notification-hide-history'].includes(action)){const r=get(s,'notifications',id);if(!r||!(r.employeeId===e.id||!!key()&&r.owner===ownerKey(e.id)))throw Error('Record unavailable.');if(action==='notification-archive'){r.read=true;r.archivedAt=now();r.historyHidden=false;}else if(action==='notification-restore'){r.archivedAt=null;r.historyHidden=false;}else if(action==='notification-hide-history'){if(r.archivedAt)r.historyHidden=true;}else r.read=true;}
 else throw Error('Invalid action.');
}
export function adminEngagementView(s:Records,d:R,res:Response){
 const can=(p:string)=>permission(res,'engagement.'+p);
 const cases=values(s,'incidents').filter(c=>casePermission(res,c)).map(caseView);
 return {permissions:{rewards:can('rewards'),events:can('events'),ideas:can('ideas'),jobs:can('jobs'),dna:can('dna'),incidents:can('incidents'),posh:can('posh')},
  people:(can('rewards')||can('jobs')||can('events')||can('dna'))?employees(d).map(e=>({id:e.id,squadId:e.squadId,name:name(e),company:e.entity,status:e.status})):[],
  events:can('events')?values(s,'events'):[],participations:can('events')?values(s,'participations'):[],ideas:can('ideas')?values(s,'ideas'):[],
  cases,anonymousConfigured:!!key(),jobs:can('jobs')?values(s,'jobs'):[],applications:can('jobs')?values(s,'applications').map(({referrerId,submissionKey,...a})=>a):[],
  policies:can('dna')?values(s,'policies'):[],acknowledgements:can('dna')?values(s,'acknowledgements'):[],
  ledger:can('rewards')?values(s,'ledger').filter(r=>!r.private):[],
  rewards:can('rewards')?values(s,'items'):[],redemptions:can('rewards')?values(s,'redemptions'):[]};
}
export function adminAction(s:Records,d:R,res:Response,b:R){
 const id=typeof b.id==='string'?b.id:'',createdAt=now(),actor=res.locals.adminIdentity?.username||'Admin';
 const require=(p:string)=>{if(!permission(res,'engagement.'+p))throw Error('Permission required.')};
 const need=(group:string)=>{const r=get(s,group,id);if(!r)throw Error('Record unavailable.');return r};
 if(b.action==='event-save'){
  require('events');const rid=id?idOf(id):randomUUID(),old=get(s,'events',rid),title=txt(b.title,180,true),eventDate=date(b.date);
  set(s,'events',rid,{id:rid,title,date:eventDate,location:txt(b.location||'',180),enabled:b.enabled!==false,createdAt:old?.createdAt||createdAt});
 }else if(b.action==='event-review'){
  require('events');const r=need('participations');if(r.status!=='Pending')throw Error('Participation already reviewed.');
  const status=one(b.status,['Approved','Rejected']);
  if(status==='Approved'){
   if(r.pocId&&r.pocStatus!=='Verified'&&b.override!==true)throw Error('POC verification pending. Confirm an override if justified.');
   const override=r.pocId&&r.pocStatus!=='Verified';if(override)txt(b.remarks,1000,true);
   if(!credit(s,r.employeeId,'event',r.canonical,100,'Event participation · '+r.eventName,false,actor))throw Error('Reward already credited for this event.');
  }
  r.status=status;r.reviewRemarks=txt(b.remarks||'',1000);r.reviewedAt=createdAt;r.reviewedBy=actor;
  notify(s,r.employeeId,'rewards',id,'Event participation '+status,r.reviewRemarks);
 }else if(b.action==='idea-review'){
  require('ideas');const r=need('ideas');if(['Implemented','Rejected'].includes(r.status))throw Error('Idea already finalized.');
  const status=one(b.status,['Under Review','Accepted','Implemented','Rejected']);
  if(status==='Implemented')credit(s,r.employeeId,'idea',r.id,200,'Successful idea · '+r.title,false,actor);
  r.status=status;r.reviewRemarks=txt(b.remarks||'',1000);r.reviewedAt=createdAt;r.reviewedBy=actor;
  notify(s,r.employeeId,'rewards',id,'Idea '+status,r.reviewRemarks);
 }else if(b.action==='incident-update'||b.action==='incident-reply'){
  const r=need('incidents');if(!casePermission(res,r))throw Error('Permission required.');
  if(['Closed','Substantiated','Not Substantiated'].includes(r.status))throw Error('Case finalized.');
  if(b.action==='incident-reply'){
   if(r.replies.length>=100)throw Error('Case reply limit reached.');
   r.replies.push({id:randomUUID(),from:'Reviewer',text:txt(b.text,3000,true),evidence:files(b.evidence),createdAt});
  }else{
   const status=one(b.status,incidentStatuses.filter(x=>x!=='Submitted'));
   r.status=status;r.reviewRemarks=txt(b.remarks||'',3000);r.reviewedAt=createdAt;
   if(status==='Substantiated')credit(s,reporter(s,r),'incident',r.id,50,'Confidential case recognition',true,actor);
  }
  // Never create a normal notification containing a link to a confidential case.
  // The employee sees case updates in their private case view (including polling).
  if(!r.anonymous)notify(s,r.employeeId,'speak-up',id,'Confidential case updated','Open Speak Up to review.');
  else {const nid=randomUUID();set(s,'notifications',nid,{id:nid,owner:get(s,'report-identities',r.id)!.owner,route:'speak-up',targetId:r.id,title:'Confidential case updated',text:'Open Speak Up to review.',createdAt,read:false});}
 }else if(b.action==='manual-reward'){
  require('rewards');const e=employees(d).find(e=>e.id===b.employeeId);if(!e)throw Error('Employee unavailable.');
  const rid=idOf(id),points=int(b.points,1,1000000),reason=txt(b.reason,1000,true);
  credit(s,e.id,'manual',rid,points,reason,false,actor);
 }else if(b.action==='reward-adjust'){
  require('rewards');const base=get(s,'ledger',String(b.transactionId));if(!base||base.private||base.source==='redemption'||base.source==='redemption-refund')throw Error('Transaction unavailable.');
  const rid=idOf(id),points=int(b.points,-1000000,1000000);if(!points)throw Error('Enter a non-zero adjustment.');
  credit(s,base.employeeId,'adjustment',rid,points,txt(b.reason,1000,true),false,actor);
 }else if(b.action==='reward-item-save'){
  require('rewards');const rid=id?idOf(id):randomUUID(),old=get(s,'items',rid);
  const image=b.image?file(b.image):old?.image||null;
  if(image&&!image.mime.startsWith('image/'))throw Error('Choose an image.');
  set(s,'items',rid,{id:rid,title:txt(b.title,180,true),description:txt(b.description||'',2000),points:int(b.points,1,1000000),stock:int(b.stock,0,1000000),enabled:b.enabled!==false,image,createdAt:old?.createdAt||createdAt});
 }else if(b.action==='redemption-review'){
  require('rewards');const r=need('redemptions'),status=one(b.status,['Approved','Rejected','Fulfilled']);
  if(!(r.status==='Pending'&&['Approved','Rejected'].includes(status)||r.status==='Approved'&&status==='Fulfilled'))throw Error('Invalid redemption transition.');
  if(status==='Rejected'){const item=get(s,'items',r.itemId);if(item)item.stock++;credit(s,r.employeeId,'redemption-refund',r.id,r.points,'Reward redemption refunded',false,actor)}
  r.status=status;r.reviewRemarks=txt(b.remarks||'',1000);r.reviewedAt=createdAt;r.reviewedBy=actor;
  notify(s,r.employeeId,'rewards',id,'Reward redemption '+status,r.reviewRemarks);
 }else if(b.action==='job-save'){
  require('jobs');const rid=id?idOf(id):randomUUID(),old=get(s,'jobs',rid);
  if(old&&b.expectedVersion!==old.version)throw Error('Job changed. Refresh before editing.');
  const fields=jobFields(b.fields);
  set(s,'jobs',rid,{id:rid,title:txt(b.title,180,true),company:txt(b.company,180,true),department:txt(b.department||'',180),location:txt(b.location||'',180),description:txt(b.description,6000,true),experience:txt(b.experience||'',180),employmentType:txt(b.employmentType||'',120),deadline:b.deadline?date(b.deadline):'',fields,version:(old?.version||0)+1,enabled:b.enabled===true,createdAt:old?.createdAt||createdAt,updatedAt:createdAt,updatedBy:actor});
 }else if(b.action==='job-toggle'){
  require('jobs');const j=need('jobs');j.enabled=b.enabled===true;j.updatedAt=createdAt;
 }else if(b.action==='application-review'){
  require('jobs');const a=need('applications');if(a.status==='Joined')throw Error('Joined application is locked.');
  const status=one(b.status,applicationStatuses);
  if(status==='Joined'){
   const joined=active(d).find(e=>e.id===b.joinedEmployeeId);
   if(!joined||!validDate(joined.joiningDate)||joined.joiningDate>today()||joined.joiningDate<a.createdAt.slice(0,10)||joined.id===a.referrerId)throw Error('Select the active joined employee with verified joining date.');
   if(values(s,'applications').some(x=>x.id!==a.id&&x.joinedEmployeeId===joined.id))throw Error('Employee already linked to an application.');
   a.joinedEmployeeId=joined.id;a.joinedAt=joined.joiningDate;
   if(a.referrerId)credit(s,a.referrerId,'referral-join',joined.id,50,'Referred talent joined',false,actor);
  }
  a.status=status;a.reviewRemarks=txt(b.remarks||'',1000);a.reviewedAt=createdAt;a.reviewedBy=actor;
  if(a.referrerId)notify(s,a.referrerId,'careers',a.id,'Referral status updated',status);
 }else if(b.action==='policy-save'){
  require('dna');const rid=id?idOf(id):randomUUID(),old=get(s,'policies',rid);
  if(old&&b.expectedVersion!==old.version)throw Error('Policy changed. Refresh before editing.');
  const p={id:rid,title:txt(b.title,180,true),content:txt(b.content,25000,true),version:(old?.version||0)+1,enabled:b.enabled!==false,createdAt,updatedBy:actor};
  set(s,'policies',rid,p);set(s,'policy-versions',rid+'-'+p.version,p);if(p.enabled)for(const e of active(d))notify(s,e.id,'dna',p.id,'Shreyas DNA policy updated',p.title);
 }else if(b.action==='policy-toggle'){require('dna');const p=need('policies'),enable=b.enabled===true;if(enable&&!p.enabled)for(const e of active(d))notify(s,e.id,'dna',p.id,'Shreyas DNA policy available',p.title);p.enabled=enable;}
 else throw Error('Invalid action.');
}
export function publicApply(s:Records,d:R,b:R){
 const id=idOf(b.id),job=get(s,'jobs',String(b.jobId)),old=get(s,'applications',id);
 if(old){if(old.jobId!==b.jobId||old.submissionKey!==b.submissionKey)throw Error('Submission unavailable.');return {id,ok:true};}
 if(!job||!availableJob(job)||b.version!==job.version)throw Error('Job or form changed. Reload before submitting.');
 const submissionKey=txt(b.submissionKey,128,true);if(!/^[a-f0-9]{64}$/i.test(submissionKey))throw Error('Invalid submission key.');
 let referrer:R|undefined;
 if(b.ref||b.squadId){
  const token=txt(b.ref,64,true),squadId=txt(b.squadId,100,true);
  const ref=values(s,'referral-links').find(r=>r.token===token&&r.jobId===job.id&&r.squadId===squadId);
  referrer=ref&&active(d).find(e=>e.id===ref.employeeId&&e.squadId===squadId);
  if(!referrer)throw Error('Referral link unavailable. Ask for a new link.');
 }
 if(b.consent!==true)throw Error('Confirm consent to process your application.');
 const payload=answers(job,b.answers);
 set(s,'applications',id,{id,submissionKey,jobId:job.id,jobTitle:job.title,jobVersion:job.version,fields:job.fields,answers:payload,status:'Submitted',createdAt:now(),isReferral:!!referrer,referrerId:referrer?.id||'',referrerSquadId:referrer?.squadId||''});
 return {id,ok:true};
}
const error=(res:Response,e:unknown)=>{
 const msg=e instanceof Error?e.message:'';
 if(msg==='Permission required.')return res.status(403).json({error:msg});
 return res.status(/^(Invalid|Missing|Choose|Attach|Add|Enter|Complete|Confirm|Record |Case |Job |Referral |Policy |Employee |Event |POC |Participation |Reward |Insufficient|Anonymous |Submission |Transaction |Idea |Joined |Duplicate |Each |Storage )/.test(msg)?400:503).json({error:/^(Invalid|Missing|Choose|Attach|Add|Enter|Complete|Confirm|Record |Case |Job |Referral |Policy |Employee |Event |POC |Participation |Reward |Insufficient|Anonymous |Submission |Transaction |Idea |Joined |Duplicate |Each |Storage )/.test(msg)?msg:'Engagement service unavailable. Please retry.'});
};
export function installEmployeeEngagement(app:Express,store:EngagementStore|null,authenticate:Auth){
 app.get('/api/employee/engagement',async(req,res)=>{try{const s=await authenticate(req);if(!s)return res.status(401).json({error:'Sign in again.'});if(!store)return res.status(503).json({error:'Engagement unavailable.'});return res.json(employeeEngagementView(await store.read(),s.e));}catch(e){return error(res,e)}});
 app.post('/api/employee/engagement',express.json({limit:'9mb'}),async(req,res)=>{try{const s=await authenticate(req);if(!s)return res.status(401).json({error:'Sign in again.'});if(!store)return res.status(503).json({error:'Engagement unavailable.'});const v=await store.transact(records=>{const result=employeeAction(records,s.data,s.e,req.body||{});return {...employeeEngagementView(records,s.e),...(result||{})}});return res.json(v);}catch(e){return error(res,e)}});
}
export function installAdminEngagement(app:Express,store:EngagementStore|null,hrms:Store){
 const allowed=(res:Response)=>['rewards','events','ideas','jobs','dna','incidents','posh'].some(p=>permission(res,'engagement.'+p));
 const run=(mutate:boolean)=>async(req:Request,res:Response)=>{if(!allowed(res))return res.status(403).json({error:'Permission required.'});try{if(!store||!hrms)return res.status(503).json({error:'Engagement unavailable.'});const row=await hrms.read();if(!row)return res.status(503).json({error:'Workspace unavailable.'});const d=row.snapshot.data as R;return res.json(mutate?await store.transact(s=>{adminAction(s,d,res,req.body||{});return adminEngagementView(s,d,res)}):adminEngagementView(await store.read(),d,res));}catch(e){return error(res,e)}};
 app.get('/api/engagement-admin/pending',async(_req,res)=>{
  if(!allowed(res))return res.status(403).json({error:'Permission required.'});
  try{if(!store)return res.status(503).json({error:'Engagement unavailable.'});const s=await store.read();const items:any[]=[];
  const add=(r:R,title:string,route:string)=>items.push({id:r.id,title,route,createdAt:r.createdAt});
  if(permission(res,'engagement.events'))for(const r of values(s,'participations').filter(r=>r.status==='Pending'))add(r,'Event participation awaiting review','engagement');
  if(permission(res,'engagement.ideas'))for(const r of values(s,'ideas').filter(r=>r.status==='Submitted'))add(r,'New employee idea','engagement');
  if(permission(res,'engagement.jobs'))for(const r of values(s,'applications').filter(r=>r.status==='Submitted'))add(r,'New job application','jobs');
  if(permission(res,'engagement.rewards'))for(const r of values(s,'redemptions').filter(r=>r.status==='Pending'))add(r,'Reward redemption awaiting review','engagement');
  for(const r of values(s,'incidents').filter(r=>casePermission(res,r)&&r.status==='Submitted'))add(r,'Confidential case awaiting review','engagement');
  return res.json({items:items.sort((a,b)=>b.createdAt.localeCompare(a.createdAt)).slice(0,100)});}catch(e){return error(res,e)}
 });
 app.get('/api/engagement-admin',run(false));app.post('/api/engagement-admin',run(true));
}
export function installPublicJobs(app:Express,store:EngagementStore|null,hrms:Store){
 let until=0,count=0;
 // Public application submissions do not use admin or employee sessions.
 const budget=(_req:Request,res:Response,next:express.NextFunction)=>{if(Date.now()>until){until=Date.now()+60000;count=0;}if(++count>180)return res.status(429).json({error:'Too many requests. Try again later.'});next()};
 app.get('/api/jobs',budget,async(_req,res)=>{try{if(!store)return res.status(503).json({error:'Jobs unavailable.'});return res.json({jobs:values(await store.read(),'jobs').filter(availableJob).map(jobView)});}catch(e){return error(res,e)}});
 app.get('/api/jobs/:id',budget,async(req,res)=>{try{if(!store)return res.status(503).json({error:'Jobs unavailable.'});const j=get(await store.read(),'jobs',req.params.id);return j&&availableJob(j)?res.json({job:jobView(j)}):res.status(404).json({error:'Job unavailable.'});}catch(e){return error(res,e)}});
 app.post('/api/jobs/apply',budget,(req,res,next)=>{let origin='';try{origin=new URL(process.env.APP_URL||'').origin}catch{}if(!origin||req.get('Origin')!==origin||req.get('X-Requested-With')!=='ShreyasHRMS'||!req.is('application/json'))return res.status(403).json({error:'Request not allowed.'});next()},express.json({limit:'9mb'}),async(req,res)=>{try{if(!store||!hrms)return res.status(503).json({error:'Jobs unavailable.'});const row=await hrms.read();if(!row)return res.status(503).json({error:'Jobs unavailable.'});return res.status(201).json(await store.transact(s=>publicApply(s,row.snapshot.data as R,req.body||{})));}catch(e){return error(res,e)}});
}
export function startEngagementWorker(store:EngagementStore|null,hrms:Store,squad:Store){
 if(!store||!hrms||!squad)return;
 let running=false;
 async function tick(){if(running)return;running=true;try{const h=await hrms!.read(),q=await squad!.read();if(h)await store!.transact(s=>reconcile(s,h.snapshot.data as R,(q?.snapshot.data||{}) as R));}catch{/* Fail closed; retry next tick, do not log confidential records. */}finally{running=false}}
 void tick();setInterval(()=>void tick(),60000).unref();
}

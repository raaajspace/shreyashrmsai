import express,{type Express,type Request,type Response} from 'express';
import {randomUUID,createHash} from 'node:crypto';
import {installSquadMedia,type MediaStore} from './squadMedia.ts';
import {createFcmSender,privateConnectUrl,pushCredentials,discoverPlaces} from './squadIntegrations.ts';
import type {EmployeeAccounts} from './employeeAccounts.ts';
import type {createMysqlStore} from './mysqlStore.ts';
type Store=ReturnType<typeof createMysqlStore>;
type Person=Record<string,any>;
type Session={data:Record<string,any>;e:Person;a?:{revision:string};sessionKey?:string;expires?:number};
type State={announcements:any[];posts:any[];messages:any[];requests:any[];settings:{version:string;url:string;notes:string;mandatory:boolean;posting:boolean;chatEnabled:boolean};saved:Record<string,string[]>;blocked:Record<string,string[]>;devices:Record<string,any>;donors:Record<string,any>;favorites:Record<string,string[]>;recommendations:any[];notificationSeen:Record<string,string[]>;following:Record<string,string[]>;socialProfiles:Record<string,{bio:string;cover:string}>};
const empty=():State=>({announcements:[],posts:[],messages:[],requests:[],settings:{version:'',url:'',notes:'',mandatory:false,posting:true,chatEnabled:false},saved:{},blocked:{},devices:{},donors:{},favorites:{},recommendations:[],notificationSeen:{},following:{},socialProfiles:{}});
const arr=(v:any):any[]=>Array.isArray(v)?v:[];
const active=(d:Record<string,any>)=>arr(d.employees).filter(e=>e.status==='Active');
const stamp=()=>new Date().toISOString();
const name=(e:Person)=>[e.firstName,e.lastName].filter(Boolean).join(' ');
const clean=(v:any,max=3000)=>{if(typeof v!=='string'||v.length>max)throw Error('Invalid text.');return v.trim();};
const required=(v:any,max=3000)=>{const t=clean(v,max);if(!t)throw Error('Enter required information.');return t;};
const date=(v:any)=>{if(!v)return '';const t=Date.parse(v);if(!Number.isFinite(t))throw Error('Invalid date.');return new Date(t).toISOString();};
const url=(v:any)=>{if(!v)return '';const u=new URL(clean(v,1000));if(u.protocol!=='https:'||u.username||u.password)throw Error('Use a secure HTTPS link.');return u.href;};
const photo=(v:any)=>{if(!v)return '';if(typeof v!=='string'||v.length>1400000||!/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(v))throw Error('Use a JPG, PNG or WebP under 1 MB.');return v;};
const safePhoto=(v:any)=>{try{return photo(v)}catch{return ''}};
const monthDay=(v:any)=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}/.test(v)?v.slice(5,10):'';
export function directory(data:Record<string,any>,now=new Date()){
 const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',month:'2-digit',day:'2-digit'}).formatToParts(now);
 const md=today.find(p=>p.type==='month')?.value+'-'+today.find(p=>p.type==='day')?.value;
 return active(data).map(e=>({id:e.id,name:name(e),designation:e.designation||'',department:e.department||'',company:e.entity||'',photo:safePhoto(e.dpDataUrl),email:typeof e.companyEmail==='string'?e.companyEmail:'',whatsapp:typeof e.whatsapp==='string'?e.whatsapp:'',birthday:monthDay(e.dob)===md,anniversary:monthDay(e.joiningDate)===md&&String(e.joiningDate).slice(0,4)!==String(now.getFullYear()),joined:e.joiningDate||''}));
}
const visible=(a:any,e:Person,now=stamp())=>a.enabled!==false&&(!a.start||a.start<=now)&&(!a.end||a.end>now)&& (a.target==='all'||a.target==='company'&&a.value===e.entity||a.target==='department'&&a.value===e.department||a.target==='employee'&&a.value===e.id);
const postVisible=(p:any,ids:Set<string>,now=stamp())=>!p.hidden&&(!p.start||p.start<=now)&&(!p.expires||p.expires>now)&&(p.official||ids.has(p.authorId));
function readState(row:any):State{const d=row?.snapshot?.data;return {...empty(),...(d||{}),settings:{...empty().settings,...d?.settings}};}
async function transact(store:Store,workspace:string,fn:(s:State)=>void){
 if(!store)throw Error('App database unavailable.');
 for(let i=0;i<6;i++){
  const row=await store.read(),s=readState(row);fn(s);
  const payload=JSON.stringify({schemaVersion:1,workspaceKey:workspace,data:s,exportedAt:stamp()});
  if(Buffer.byteLength(payload)>12_000_000)throw Error('App storage limit reached. Contact an administrator.');
  if(await store.writeIfCurrent(payload,row?.updatedAt??null))return s;
 }
 throw Error('Please retry; another change is saving.');
}
function error(res:Response,e:unknown){res.status(400).json({error:e instanceof Error&&/^(Invalid|Enter|Use|Please|App |Posting|Not |Message|Only|No |This |Select|Storage)/.test(e.message)?e.message:'Action unavailable. Please try again.'});}
// Derive inbox entries from existing authorized data; only read receipts are added to Squad storage.
function inbox(s:State,session:Session,now=stamp(),people=directory(session.data)){
 const {e,data}=session,ids=new Set(people.map(p=>p.id)),blocked=arr(s.blocked[e.id]);
 const out:any[]=[];
 const add=(id:string,title:string,text:string,createdAt:string,route:string,targetId:string,extra:any={})=>out.push({id,title,text,createdAt,route,targetId,...extra,read:arr(s.notificationSeen[e.id]).includes(id)});
 for(const a of s.announcements.filter(a=>visible(a,e,now)))add(a.id,a.title,a.text,a.createdAt,a.route||'announcement',a.id,{image:a.image,link:a.link,kind:a.kind});
 for(const m of s.messages.filter(m=>m.to===e.id&&ids.has(m.from)&&!blocked.includes(m.from)&&!arr(s.blocked[m.from]).includes(e.id)))add('msg:'+m.id,'New message',people.find(p=>p.id===m.from)?.name||'Squad member',m.createdAt,'connect',m.from);
 for(const p of s.posts.filter(p=>postVisible(p,ids,now)&&!blocked.includes(p.authorId))){
  if(p.authorId===e.id)for(const c of arr(p.comments).filter(c=>c.authorId!==e.id&&ids.has(c.authorId)&&!blocked.includes(c.authorId)))add('comment:'+c.id,'New comment',c.text,c.createdAt,'feed',p.id);
  if(p.authorId!==e.id&&arr(p.tags).includes(e.id))add('tag:'+p.id,'You were tagged',p.text,p.createdAt,'feed',p.id);
 }
 for(const p of people.filter(p=>p.id!==e.id&&(p.birthday||p.anniversary)))add('celebrate:'+p.id+':'+now.slice(0,10),p.birthday?'Birthday today':'Work anniversary',p.name,now.slice(0,10)+'T00:00:00.000Z','directory',p.id);
 for(const p of arr(e.payslips).filter(p=>p.status!=='Draft'&&p.status!=='Reversed'))add('pay:'+p.id,'Payslip available',p.month||'',p.publishedAt||p.createdAt||p.month||'','payslips',p.id);
 for(const r of arr(data.employeeRequests).filter(r=>r.employeeId===e.id&&r.status!=='Pending'))add('req:'+r.id+':'+r.status,'Request · '+r.status,r.subject||r.leaveType||'Request update',r.reviewedAt||r.updatedAt||r.createdAt||'',r.requestType==='leave'?'leave':r.requestType==='bank-update'?'bank':'requests',r.id);
 for(const r of arr(data.reimbursements).filter(r=>r.employeeId===e.id&&r.status!=='Pending'))add('claim:'+r.id+':'+r.status,'Claim · '+r.status,r.eventName||'',r.updatedAt||r.createdAt||'','reimbursements',r.id);
 return out.sort((a,b)=>String(b.createdAt).localeCompare(String(a.createdAt))).slice(0,500);
}
function userView(s:State,session:Session){
 const {data,e}=session,people=directory(data),ids=new Set(people.map(p=>p.id)),now=stamp();
 const blocked=new Set(s.blocked[e.id]||[]),followerCounts=new Map<string,number>();for(const p of people)for(const followed of new Set(arr(s.following[p.id])))if(ids.has(followed))followerCounts.set(followed,(followerCounts.get(followed)||0)+1);
 return {people:people.map(p=>({...p,social:{bio:s.socialProfiles[p.id]?.bio||"",cover:s.socialProfiles[p.id]?.cover||"",following:arr(s.following[p.id]).filter(id=>ids.has(id)).length,followers:followerCounts.get(p.id)||0}})),notifications:inbox(s,session,now,people),following:arr(s.following[e.id]),followers:people.filter(p=>arr(s.following[p.id]).includes(e.id)).map(p=>p.id),announcements:s.announcements.filter(a=>visible(a,e,now)).map(({deliveries,...a})=>a).sort((a,b)=>Number(b.pinned)-Number(a.pinned)||b.createdAt.localeCompare(a.createdAt)),settings:{...s.settings,secureConnectUrl:privateConnectUrl(),pushConfigured:!!pushCredentials(),placesConfigured:!!process.env.SQUAD_PLACES_API_KEY},donor:s.donors[e.id]||null,recommendations:s.recommendations.filter(r=>r.enabled!==false),favorites:arr(s.favorites[e.id]),
 posts:s.posts.filter(p=>postVisible(p,ids,now)&&!blocked.has(p.authorId)).sort((a,b)=>Number(!!b.pinned)-Number(!!a.pinned)||b.createdAt.localeCompare(a.createdAt)).map(p=>({...p,reports:undefined,votes:undefined,poll:arr(p.options).map(option=>({option,count:Object.values(p.votes||{}).filter(v=>v===option).length})),myVote:p.votes?.[e.id],repost:p.repostOf?(()=>{const original=s.posts.find(o=>o.id===p.repostOf&&postVisible(o,ids,now)&&!blocked.has(o.authorId));return original?{id:original.id,authorId:original.authorId,text:original.text,image:original.image,media:original.media}:null})():undefined,likes:p.likes?.length||0,liked:arr(p.likes).includes(e.id),saved:arr(s.saved[e.id]).includes(p.id),reactions:Object.entries(p.reactions||{}).reduce((a,[_,v])=>({...a,[String(v)]:(a[String(v)]||0)+1}),{} as Record<string,number>),myReaction:p.reactions?.[e.id],comments:arr(p.comments).filter(c=>ids.has(c.authorId)&&!blocked.has(c.authorId))})),
 messages:s.messages.filter(m=>((m.from===e.id&&ids.has(m.to))||(m.to===e.id&&ids.has(m.from)))&&!blocked.has(m.from)&&!blocked.has(m.to)&&!arr(s.blocked[m.from]).includes(m.to)&&!arr(s.blocked[m.to]).includes(m.from)),
 requests:s.requests.filter(r=>!r.hidden&&ids.has(r.authorId)).map(r=>({...r,responses:arr(r.responses).filter(c=>ids.has(c.authorId)),votes:r.options?arr(r.options).map((option:string)=>({option,count:Object.values(r.votes||{}).filter(x=>x===option).length})):undefined,myVote:r.votes?.[e.id],matches:r.authorId===e.id&&r.kind==='Blood donation'?Object.entries(s.donors).filter(([id,d]:any)=>ids.has(id)&&id!==e.id&&d.group===r.bloodGroup&&d.available&&d.share).map(([id])=>id):undefined})),blocked:[...blocked]};
}
export function installSquadEmployee(app:Express,store:Store,workspace:string,authenticate:(req:Request)=>Promise<Session|null>,media:MediaStore=null){
 installSquadMedia(app,media,authenticate,async(session,id)=>{if(!store)return false;const s=readState(await store.read());const ids=new Set(active(session.data).map(x=>x.id)),own=session.e.id;return s.posts.some(p=>postVisible(p,ids)&&arr(p.media).some(m=>m.id===id)&&!arr(s.blocked[own]).includes(p.authorId))||s.messages.some(m=>(m.from===own||m.to===own)&&ids.has(m.from)&&ids.has(m.to)&&!arr(s.blocked[m.from]).includes(m.to)&&!arr(s.blocked[m.to]).includes(m.from)&&arr(m.media).some(x=>x.id===id));});
 const discoveryLimits=new Map<string,number>();let discoveryWindow=0,discoveryCount=0;
 app.get('/api/employee/squad-discover',async(req,res)=>{try{const s=await authenticate(req);if(!s){res.sendStatus(401);return;}const now=Date.now();if(now-discoveryWindow>60000){discoveryWindow=now;discoveryCount=0;discoveryLimits.clear();}if(discoveryCount>=30||(discoveryLimits.get(s.e.id)||0)>=3){res.status(429).json({error:'Please wait before another search.'});return;}discoveryCount++;discoveryLimits.set(s.e.id,(discoveryLimits.get(s.e.id)||0)+1);res.json({places:await discoverPlaces(String(req.query.category||''),String(req.query.area||''))});}catch{res.status(503).json({error:'Live search is unavailable. Try Maps or curated recommendations.'});}});
 app.get('/api/employee/squad',async(req,res)=>{try{const session=await authenticate(req);if(!session){res.status(401).json({error:'Sign in again.'});return;}if(!store){res.status(503).json({error:'App database unavailable.'});return;}res.json(userView(readState(await store.read()),session));}catch(e){error(res,e);}});
 app.post('/api/employee/squad',express.json({limit:'2mb'}),async(req,res)=>{
 try{
  const session=await authenticate(req);if(!session){res.status(401).json({error:'Sign in again.'});return;}
  const {e,data}=session,b=req.body||{},ids=new Set(active(data).map(x=>x.id)),id=typeof b.id==='string'?b.id:'',now=stamp();
  let attachments:any[]=[];
  if(['post','message'].includes(b.action)&&Array.isArray(b.media)){if(b.media.length>6)throw Error('Select up to six attachments.');if(b.media.length&&!media)throw Error('Media storage unavailable.');for(const mediaId of new Set(b.media)){const m=typeof mediaId==='string'?await media?.metadata(mediaId):null;if(!m||m.owner!==e.id)throw Error('Invalid media attachment.');attachments.push({id:m.id,mime:m.mime});}}
  const s=await transact(store,workspace,s=>{
   const p=s.posts.find(p=>p.id===id&&postVisible(p,ids,now)&&!arr(s.blocked[e.id]).includes(p.authorId)),r=s.requests.find(r=>r.id===id&&!r.hidden);
   switch(b.action){
    case 'notification-read':{if(!inbox(s,session,now).some(n=>n.id===id))throw Error('Not found.');s.notificationSeen[e.id]=[...new Set([...arr(s.notificationSeen[e.id]),id])].slice(-2000);break;}
    case 'social-profile':{const old=s.socialProfiles[e.id]||{bio:'',cover:''};s.socialProfiles[e.id]={bio:typeof b.bio==='string'?clean(b.bio,300):old.bio,cover:typeof b.cover==='string'?photo(b.cover):old.cover};break;}
    case 'follow':{if(!ids.has(id)||id===e.id)throw Error('Invalid recipient.');s.following[e.id]=arr(s.following[e.id]).includes(id)?arr(s.following[e.id]).filter(x=>x!==id):[...arr(s.following[e.id]),id];break;}

    case 'post':{if(!s.settings.posting)throw Error('Posting is disabled.');const text=clean(b.text||''),image=photo(b.image);const options=[...new Set(arr(b.options).map(x=>required(x,80)))].slice(0,6);if(options.length===1)throw Error('Enter at least two poll options.');if(!text&&!image&&!attachments.length&&!options.length)throw Error('Enter text or attach media.');const tags=arr(b.tags).filter(x=>typeof x==='string'&&ids.has(x)).slice(0,20);s.posts.unshift({id:randomUUID(),authorId:e.id,text,image,media:attachments,tags,options,votes:{},story:b.story===true,createdAt:now,expires:b.story===true?new Date(Date.now()+86400000).toISOString():'',likes:[],comments:[],reports:[]});break;}
    case 'feed-vote':{if(!p||!arr(p.options).includes(b.option))throw Error('Invalid poll option.');p.votes={...(p.votes||{}),[e.id]:b.option};break;}
    case 'repost':{if(!s.settings.posting||!p||p.story||p.expires||p.repostOf)throw Error('Invalid post.');s.posts.unshift({id:randomUUID(),authorId:e.id,text:clean(b.text||'',3000),repostOf:p.id,createdAt:now,likes:[],comments:[],reports:[]});break;}
    case 'reaction':if(!p||!['❤️','👍','🎉','🔥','👏'].includes(b.emoji))throw Error('Invalid reaction.');p.reactions={...(p.reactions||{}),[e.id]:b.emoji};break;
    case 'like':if(!p)throw Error('Not found.');p.likes=arr(p.likes).includes(e.id)?arr(p.likes).filter(x=>x!==e.id):[...arr(p.likes),e.id];break;
    case 'comment':if(!p)throw Error('Not found.');if(arr(p.comments).length>=200)throw Error('Storage limit reached.');p.comments=[...arr(p.comments),{id:randomUUID(),authorId:e.id,text:required(b.text,1000),replyTo:arr(p.comments).some(c=>c.id===b.replyTo)?b.replyTo:undefined,createdAt:now}];break;
    case 'edit':if(!p||p.authorId!==e.id)throw Error('Only your own post can be edited.');p.text=required(b.text);break;
    case 'delete':if(!p||p.authorId!==e.id)throw Error('Only your own post can be removed.');p.hidden=true;break;
    case 'report':if(!p)throw Error('Not found.');p.reports=[...new Set([...arr(p.reports),e.id])];break;
    case 'save':if(!p)throw Error('Not found.');s.saved[e.id]=arr(s.saved[e.id]).includes(id)?arr(s.saved[e.id]).filter(x=>x!==id):[...arr(s.saved[e.id]),id];break;
    case 'message':{if(!s.settings.chatEnabled)throw Error('Message preview is disabled.');const to=clean(b.to,120);if(to===e.id||!ids.has(to)||arr(s.blocked[to]).includes(e.id)||arr(s.blocked[e.id]).includes(to))throw Error('Message recipient unavailable.');const text=clean(b.text||'',4000);if(!text&&!attachments.length)throw Error('Enter text or attach media.');const replyTo=typeof b.replyTo==='string'?s.messages.find(m=>m.id===b.replyTo&&((m.from===e.id&&m.to===to)||(m.from===to&&m.to===e.id))):null;if(b.replyTo&&!replyTo)throw Error('Invalid message reply.');s.messages.push({id:randomUUID(),from:e.id,to,text,createdAt:now,...attachments.length?{media:attachments}:{},...replyTo?{replyTo:replyTo.id}:{}});break;}
    case 'message-edit':{const m=s.messages.find(m=>m.id===id&&m.from===e.id);if(!m||!ids.has(m.to)||arr(s.blocked[m.to]).includes(e.id)||arr(s.blocked[e.id]).includes(m.to))throw Error('Message unavailable.');m.text=required(b.text,4000);m.editedAt=now;break;}
    case 'message-read':{const from=clean(b.from,120);if(!ids.has(from)||from===e.id||arr(s.blocked[e.id]).includes(from)||arr(s.blocked[from]).includes(e.id))throw Error('Invalid recipient.');const allowed=new Set(arr(b.ids).filter(x=>typeof x==='string').slice(0,500));const readIds=s.messages.filter(m=>m.to===e.id&&m.from===from&&allowed.has(m.id)).map(m=>{m.readAt=m.readAt||now;return 'msg:'+m.id});s.notificationSeen[e.id]=[...new Set([...arr(s.notificationSeen[e.id]),...readIds])].slice(-2000);break;}
    case 'remove-message':{const m=s.messages.find(m=>m.id===id&&m.from===e.id);if(!m)throw Error('Only your own messages can be removed.');s.messages=s.messages.filter(x=>x.id!==id);break;}
    case 'block':{const to=clean(b.to,120);if(!ids.has(to)||to===e.id)throw Error('Invalid recipient.');s.blocked[e.id]=arr(s.blocked[e.id]).includes(to)?arr(s.blocked[e.id]).filter(x=>x!==to):[...arr(s.blocked[e.id]),to];break;}
    case 'push-register':{if(!pushCredentials()||!session.a||!session.sessionKey||!session.expires)throw Error('App push is not configured.');const token=required(b.token,4096);if(!/^[A-Za-z0-9_:.\-]+$/.test(token))throw Error('Invalid device token.');const k=createHash('sha256').update(token).digest('hex');for(const [key,d] of Object.entries(s.devices))if(d.expires<Date.now())delete s.devices[key];if(Object.keys(s.devices).length>=500&&!s.devices[k])throw Error('Storage limit reached.');s.devices[k]={token,employeeId:e.id,revision:session.a.revision,sessionKey:session.sessionKey,expires:session.expires};break;}
    case 'push-unregister':for(const [key,d] of Object.entries(s.devices))if(d.employeeId===e.id&&d.sessionKey===session.sessionKey)delete s.devices[key];break;
    case 'donor':{const group=required(b.group,5);if(b.optIn!==true){delete s.donors[e.id];break;}if(!['A+','A-','B+','B-','AB+','AB-','O+','O-'].includes(group))throw Error('Invalid blood group.');s.donors[e.id]={group,available:b.available===true,share:b.share===true,updatedAt:now};break;}
    case 'favorite':{const key=required(b.key,120);if(!s.recommendations.some(x=>x.id===key))throw Error('Not found.');s.favorites[e.id]=arr(s.favorites[e.id]).includes(key)?arr(s.favorites[e.id]).filter(x=>x!==key):[...arr(s.favorites[e.id]),key];break;}
    case 'vote':{if(!r||r.status!=='Open'||!arr(r.options).includes(b.option))throw Error('Invalid poll option.');r.votes={...(r.votes||{}),[e.id]:b.option};break;}
    case 'request':{const kind=required(b.kind,40);if(!['Blood donation','Food poll','Weekend plan','Ride','Squad help','Event'].includes(kind))throw Error('Invalid request category.');if(kind==='Blood donation'&&b.bloodGroup&&!['A+','A-','B+','B-','AB+','AB-','O+','O-','Unknown'].includes(b.bloodGroup))throw Error('Invalid blood group.');if(kind==='Food poll'&&b.options&&new Set(arr(b.options).map(x=>required(x,80))).size<2)throw Error('Enter at least two poll options.');s.requests.unshift({id:randomUUID(),authorId:e.id,kind,title:required(b.title,150),text:required(b.text,1600),createdAt:now,status:'Open',responses:[],...(kind==='Blood donation'?{bloodGroup:required(b.bloodGroup||'Unknown',10),hospital:clean(b.hospital||'',200),contact:clean(b.contact||'',150)}:{}),...(kind==='Food poll'?{options:[...new Set(arr(b.options).map(x=>required(x,80)))].slice(0,6),votes:{}}:{}),...(kind==='Ride'?{route:clean(b.route||'',200),rideType:b.rideType==='Offer'?'Offer':'Request',time:date(b.time)}:{})});break;}
    case 'respond':if(!r||r.status!=='Open')throw Error('No open request.');if(arr(r.responses).length>=100)throw Error('Storage limit reached.');r.responses=[...arr(r.responses),{id:randomUUID(),authorId:e.id,text:required(b.text,500),createdAt:now}];break;
    case 'close':if(!r||r.authorId!==e.id)throw Error('Only the request owner can close it.');r.status='Closed';break;
    default:throw Error('Invalid action.');
   }
  });res.json(userView(s,session));
 }catch(e){error(res,e);}
 });
}
export function installSquadAdmin(app:Express,store:Store,workspace:string,hrms:Store){
 const guard=(res:Response)=>res.locals.adminIdentity?.permissions===null||res.locals.adminIdentity?.permissions?.includes('app.manage')===true;
 app.get('/api/squad-admin',async(_req,res)=>{if(!guard(res)){res.status(403).json({error:'Permission required.'});return;}try{if(!store||!hrms)throw Error('App database unavailable.');const s=readState(await store.read()),row=await hrms.read();res.json({announcements:s.announcements.map(({deliveries,...a})=>({...a,deliverySummary:Object.values(deliveries||{}).reduce<Record<string,number>>((counts,status)=>({...counts,[String(status)]:(counts[String(status)]||0)+1}),{} as Record<string,number>)})),settings:{...s.settings,secureConnectUrl:privateConnectUrl(),pushConfigured:!!pushCredentials(),placesConfigured:!!process.env.SQUAD_PLACES_API_KEY},recommendations:s.recommendations,reports:s.posts.filter(p=>!p.hidden&&arr(p.reports).length).map(p=>({id:p.id,text:p.text,authorId:p.authorId,count:p.reports.length})),people:directory((row?.snapshot.data||{}) as any).map(({id,name,company,department})=>({id,name,company,department}))});}catch(e){error(res,e);}});
 app.post('/api/squad-admin',async(req,res)=>{if(!guard(res)){res.status(403).json({error:'Permission required.'});return;}try{
  const b=req.body||{},s=await transact(store,workspace,s=>{
   if(b.action==='announcement'){
    const kind=required(b.kind,30),target=required(b.target,20),start=date(b.start),end=date(b.end);
    if(!['notification','popup','banner'].includes(kind)||!['all','company','department','employee'].includes(target)||start&&end&&start>=end)throw Error('Invalid announcement.');
    const record={id:randomUUID(),kind,title:required(b.title,160),text:clean(b.text||''),image:photo(b.image),link:url(b.link),route:['home','directory','connect','feed','life','profile','documents','payslips','insurance','bank','reimbursements','leave','requests'].includes(b.route)?b.route:'announcement',target,value:target==='all'?'':required(b.value,150),start,end,frequency:['once','daily','launch'].includes(b.frequency)?b.frequency:'once',pinned:b.pinned===true,enabled:true,push:b.push===true,deliveries:{},createdAt:stamp()};
    s.announcements.unshift(record);
   }else if(b.action==='toggle'){const a=s.announcements.find(a=>a.id===b.id);if(!a)throw Error('Not found.');a.enabled=!a.enabled;}
   else if(b.action==='settings'){s.settings={version:clean(b.version||'',32),url:url(b.url),notes:clean(b.notes||'',1200),mandatory:b.mandatory===true,posting:b.posting!==false,chatEnabled:b.chatEnabled===true};}
   else if(b.action==='moderate'){const p=s.posts.find(p=>p.id===b.id);if(!p)throw Error('Not found.');if(b.hide)p.hidden=true;else p.reports=[];}
   else if(b.action==='recommendation'){const kind=required(b.kind,20);if(!['Food','Weekend','Event'].includes(kind))throw Error('Invalid recommendation.');s.recommendations.unshift({id:randomUUID(),kind,title:required(b.title,150),text:clean(b.text||'',1200),url:url(b.url),budget:clean(b.budget||'',40),location:clean(b.location||'',120),enabled:true});}
   else if(b.action==='toggle-recommendation'){const r=s.recommendations.find(r=>r.id===b.id);if(!r)throw Error('Not found.');r.enabled=!r.enabled;}
   else if(b.action==='official'){s.posts.unshift({id:randomUUID(),official:true,pinned:b.pinned===true,authorId:'official',text:required(b.text),image:photo(b.image),start:date(b.start),createdAt:stamp(),expires:date(b.end),likes:[],comments:[],reports:[]});}
   else throw Error('Invalid action.');
  });res.json({ok:true,settings:s.settings});
 }catch(e){error(res,e);}});
}

// No existing HRMS records are written by these routines. Push payloads deliberately omit sensitive content.
export async function revokeSquadPush(store:Store,workspace:string,sessionKey:string){
 if(!store||!sessionKey||!pushCredentials())return;
 await transact(store,workspace,s=>{for(const [k,d] of Object.entries(s.devices))if(d.sessionKey===sessionKey)delete s.devices[k];});
}
export function startSquadPushWorker(store:Store,workspace:string,hrms:Store,accounts:EmployeeAccounts|null){
 const send=createFcmSender();if(!send||!store||!hrms||!accounts)return;
 let running=false;
 const tick=async()=>{if(running)return;running=true;
  try{const row=await hrms.read();const employees=active((row?.snapshot.data||{}) as any);const state=readState(await store.read());let budget=25;
   for(const a of state.announcements.filter(x=>x.push&&x.enabled!==false)){
    for(const [key,d] of Object.entries(state.devices)){if(budget<=0)return;
     const e=employees.find(x=>x.id===d.employeeId);if(!e||d.expires<=Date.now()||!visible(a,e)||a.deliveries?.[key])continue;
     const account=await accounts.forEmployee(e.id);if(!account?.enabled||account.revision!==d.revision||e.portalBlockedRevision===account.revision)continue;
     let claimed=false;await transact(store,workspace,s=>{claimed=false;const current=s.announcements.find(x=>x.id===a.id);const device=s.devices[key];if(!current||!device||device.sessionKey!==d.sessionKey||device.expires<=Date.now()||!visible(current,e)||current.deliveries?.[key])return;current.deliveries={...(current.deliveries||{}),[key]:'pending'};claimed=true;});
     if(!claimed)continue;budget--;let result='failed';try{result=await send(d.token,a.id);}catch{}
     await transact(store,workspace,s=>{const current=s.announcements.find(x=>x.id===a.id);if(current?.deliveries?.[key]==='pending')current.deliveries[key]=result;if(result==='unregistered'&&s.devices[key]?.sessionKey===d.sessionKey)delete s.devices[key];});
    }
   }
  }catch{/* Do not leak secrets or payloads; next interval retries unclaimed work. */}finally{running=false;}
 };
 setInterval(()=>void tick(),30000).unref();void tick();
}

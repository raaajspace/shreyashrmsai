import {installEmployeeEngagement} from './engagement.ts';
import type {EngagementStore} from './engagementStore.ts';
import type {MediaStore} from './squadMedia.ts';
import {installSquadEmployee,revokeSquadPush} from './squadApp.ts';
import express,{type Express,type Request,type Response} from 'express';
import {createHash,randomBytes,scrypt,timingSafeEqual} from 'node:crypto';
import type {EmployeeAccounts,EmployeeAccount} from './employeeAccounts.ts';
import {canManageEmployeePortal} from '../src/utils/rolePermissions.ts';
import type {PermissionKey} from '../src/types/employee.ts';
import type {createMysqlStore} from './mysqlStore.ts';
type Store=ReturnType<typeof createMysqlStore>;
type Data=Record<string,any>;
const USER=/^[a-z0-9][a-z0-9_.-]{2,63}$/;
const HEX=/^[0-9a-f]{64}$/;
const TTL=8*60*60*1000;
const hash=(p:string,s:Buffer)=>new Promise<Buffer>((ok,fail)=>scrypt(p,s,64,(e,b)=>e?fail(e):ok(b)));
const arr=(x:any):any[]=>Array.isArray(x)?x:[];
const pick=(x:Data,keys:string[])=>Object.fromEntries(keys.filter(k=>Object.hasOwn(x,k)).map(k=>[k,x[k]]));
const str=(x:unknown,max=500)=>{if(typeof x!=='string'||x.length>max)throw Error('Invalid text field.');return x.trim();};
const token=()=>randomBytes(32).toString('hex');
const name=(e:Data)=>[e.firstName,e.lastName].filter(Boolean).join(' ');
const bankKeys=['accountHolderName','accountNumber','ifscCode','bankBranch','upiId'];
const profileKeys=['phone','currentAddress','emergencyContactName','emergencyPhone','dpDataUrl'];
const DATE=/^\d{4}-\d{2}-\d{2}$/;
const validDate=(v:string)=>DATE.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
const image=(x:unknown)=>typeof x==='string'&&x.length<=2800000&&/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(x);
const ownRecord=(r:Data)=>pick(r,['id','employeeId','squadId','employeeName','entity','department','requestType','targetTeam','subject','message','status','currentBankDetails','requestedBankDetails','leaveType','leaveFromDate','leaveToDate','leaveDays','type','amount','description','eventName','expenseDateTime','approvedBy','bills','createdAt','updatedAt','reviewRemarks','reviewedAt']);
export function employeeView(data:Data,emp:Data){
 const employee=pick(emp,['id','squadId','entity','department','designation','employmentType','status','dpColor','dpDataUrl','firstName','lastName','nickname','email','companyEmail','phone','currentAddress','emergencyContactName','emergencyPhone','bloodGroup','joiningDate',...bankKeys,'documents','assets']);
 // Only the authenticated employee's explicitly supported insurance fields are exposed.
 const insurance=emp.insurance;
 if(insurance&&typeof insurance==='object'&&!Array.isArray(insurance)){
   employee.insurance=pick(insurance,['provider','policyNumber','memberId','planType','sumInsured','validFrom','validTill','tpaContact','insuredName','age','gender','supportEmail','cardFileName','cardMimeType','cardUploadedAt']);
   if(typeof insurance.cardDataUrl==='string'&&/^data:(?:application\/pdf|image\/(?:jpeg|png|webp|gif));base64,[A-Za-z0-9+/]+={0,2}$/.test(insurance.cardDataUrl))employee.insurance.cardDataUrl=insurance.cardDataUrl;
 }
 employee.payslips=arr(emp.payslips).filter(p=>p.status!=='Reversed'&&p.status!=='Draft');
 const entities=arr(data.entities).filter(e=>e.name===emp.entity).map(e=>pick(e,['id','name','legalName','logoDataUrl','address']));
 return {employee,entities,employeeRequests:arr(data.employeeRequests).filter(r=>r.employeeId===emp.id).map(ownRecord),reimbursements:arr(data.reimbursements).filter(r=>r.employeeId===emp.id).map(ownRecord)};
}
export function installEmployeePortal(app:Express,production:boolean,store:Store,accounts:EmployeeAccounts|null,squadStore:Store=null,workspace="shreyas-main",squadMedia:MediaStore=null,engagementStore:EngagementStore|null=null){
 let origin='';
 try{const u=new URL(process.env.APP_URL||'');if(!u.username&&!u.password&&(u.protocol==='https:'||!production&&u.protocol==='http:'&&['localhost','127.0.0.1','[::1]'].includes(u.hostname)))origin=u.origin;}catch{}
 const cookie=production?'__Host-shreyas_employee_session':'shreyas_employee_dev';
 const opts={httpOnly:true,secure:production,sameSite:'strict' as const,path:'/'};
 const sessions=new Map<string,{account:EmployeeAccount;expires:number}>();
 const key=(v:string)=>createHash('sha256').update(v).digest('hex');
 const sessionKey=(req:Request)=>{const cs=(req.headers.cookie||'').split(';').map(s=>s.trim()).filter(s=>s.startsWith(cookie+'='));const v=cs.length===1?cs[0].slice(cookie.length+1):'';return HEX.test(v)?key(v):'';};
 const allowed=(req:Request)=>req.get('X-Requested-With')==='ShreyasHRMS'&&(!req.get('Origin')||req.get('Origin')===origin)&&(!req.get('Sec-Fetch-Site')||['same-origin','none'].includes(req.get('Sec-Fetch-Site')!));
 const fail=(res:Response,status:number,error:string)=>res.status(status).json({error});
 const active=(d:Data,id:string)=>arr(d.employees).find(e=>e.id===id&&e.status==='Active');
 const usable=(a:EmployeeAccount,e:Data)=>a.enabled&&a.revision!==e.portalBlockedRevision;
 const identity=(a:EmployeeAccount,e:Data)=>({kind:'employee',username:a.username,employeeId:a.employeeId,displayName:name(e)});
 const authenticate=async(req:Request)=>{
   const k=sessionKey(req),s=sessions.get(k);
   if(!s||s.expires<Date.now()){sessions.delete(k);return null;}
   const a=await accounts?.forEmployee(s.account.employeeId);
   if(!a?.enabled||a.revision!==s.account.revision||sessions.get(k)!==s){sessions.delete(k);return null;}
   const row=await store?.read(),data=(row?.snapshot.data||{}) as Data,e=active(data,a.employeeId);
   if(!row||!e||!usable(a,e)){sessions.delete(k);return null;}
   return {a,row,data,e,sessionKey:k,expires:s.expires};
 };
 const attempts=new Map<string,{count:number;until:number}>();
 let busy=false,global={count:0,until:0};
 app.use('/api/employee',(req,res,next)=>{
   if(!origin||!store||!accounts){fail(res,503,'Employee portal is unavailable. Contact HR.');return;}
   if(!['GET','HEAD'].includes(req.method)&&!allowed(req)){fail(res,403,'Invalid request origin.');return;}
   next();
 });
 installSquadEmployee(app,squadStore,workspace,authenticate,squadMedia);
 installEmployeeEngagement(app,engagementStore,authenticate);
 app.post('/api/employee/login',express.json({limit:'8kb'}),async(req,res)=>{
   const u=typeof req.body?.username==='string'?req.body.username.trim().toLowerCase():'',p=req.body?.password;
   const now=Date.now();for(const [k,v] of attempts)if(v.until<=now)attempts.delete(k);
   if(global.until<=now)global={count:0,until:now+15*60000};
   const counter=attempts.get(u)||{count:0,until:now+15*60000};
   if(busy||counter.count>=5||global.count>=100){fail(res,429,'Too many sign-in attempts. Try again later.');return;}
   if(!USER.test(u)||typeof p!=='string'||p.length<4||p.length>128){fail(res,401,'Invalid credentials.');return;}
   busy=true;
   try{
     const a=await accounts!.find(u);
     const good=Boolean(a?.enabled&&HEX.test(a.salt)&&/^[a-f0-9]{128}$/.test(a.hash));
     const h=await hash(p,good?Buffer.from(a!.salt,'hex'):Buffer.alloc(32));
     const row=good&&timingSafeEqual(h,Buffer.from(a!.hash,'hex'))?await store!.read():null;
     const e=row&&active(row.snapshot.data as Data,a!.employeeId);
     if(!e||!a||!usable(a,e)){counter.count++;global.count++;if(attempts.size<5000||attempts.has(u))attempts.set(u,counter);fail(res,401,'Invalid credentials.');return;}
     attempts.delete(u);sessions.delete(sessionKey(req));for(const [k,s] of sessions)if(s.expires<=now)sessions.delete(k);
     if(sessions.size>=512)sessions.delete(sessions.keys().next().value!);
     const t=token();sessions.set(key(t),{account:a,expires:now+TTL});res.cookie(cookie,t,{...opts,maxAge:TTL});res.json({session:identity(a,e)});
   }catch{fail(res,503,'Employee sign-in unavailable.');}finally{busy=false;}
 });
 app.post('/api/employee/logout',async(req,res)=>{const k=sessionKey(req);sessions.delete(k);try{await revokeSquadPush(squadStore,workspace,k);}catch{}res.clearCookie(cookie,opts);res.json({ok:true});});
 app.get('/api/employee/session',async(req,res)=>{try{const s=await authenticate(req);if(!s){fail(res,401,'Sign in to the employee portal.');return;}res.json({session:identity(s.a,s.e)});}catch{fail(res,503,'Employee session unavailable.');}});
 app.get('/api/employee/workspace',async(req,res)=>{try{const s=await authenticate(req);if(!s){fail(res,401,'Sign in to the employee portal.');return;}res.json({...employeeView(s.data,s.e),updatedAt:s.row.updatedAt});}catch{fail(res,503,'Employee workspace unavailable.');}});
 app.post('/api/employee/workspace',express.json({limit:'15mb'}),async(req,res)=>{
   try{
     for(let i=0;i<5;i++){
       const s=await authenticate(req);if(!s){fail(res,401,'Sign in to the employee portal.');return;}
       const {data,e,row}=s,b=req.body||{},now=new Date().toISOString(),rec=b.record||{};
       const base={employeeId:e.id,squadId:e.squadId,employeeName:name(e),entity:e.entity,department:e.department,createdAt:now,updatedAt:now,status:'Pending'};
       if(b.action==='profile'){
         const fields=b.fields;if(!fields||typeof fields!=='object'||Object.keys(fields).some(k=>!profileKeys.includes(k)))throw Error('Invalid profile changes.');
         const changes:Data={};for(const [k,v] of Object.entries(fields)){if(b.expectedFields&&Object.hasOwn(b.expectedFields,k)&&b.expectedFields[k]!==e[k]&&v!==e[k])throw Error('Contact details changed in another session. Refresh before saving.');if(k==='dpDataUrl'){if(!image(v))throw Error('Use a JPG, PNG or WebP up to 2 MB.');changes[k]=v;}else changes[k]=str(v,k==='currentAddress'?2000:200);}
         data.employees=arr(data.employees).map(x=>x.id===e.id?{...x,...changes}:x);
       }else if(b.action==='request'||b.action==='reimbursement'){
         const id=str(rec.id,120);if(!/^[a-zA-Z0-9_-]{8,120}$/.test(id))throw Error('Invalid submission ID.');
         const field=b.action==='request'?'employeeRequests':'reimbursements',items=arr(data[field]);
         const duplicate=items.find(x=>x.id===id);
         if(duplicate){if(duplicate.employeeId!==e.id)throw Error('Submission ID already used.');res.json({...employeeView(data,e),updatedAt:row.updatedAt});return;}
         let item:Data;
         if(b.action==='request'){
           const t=rec.requestType;
           item={...base,id,requestType:t,message:str(rec.message,5000)};
           if(t==='bank-update'){
             if(items.some(x=>x.employeeId===e.id&&x.requestType===t&&x.status==='Pending'))throw Error('A bank request is already pending.');
             const bank=Object.fromEntries(bankKeys.map(k=>[k,str(rec.requestedBankDetails?.[k]??'',200)]));
             if(!bank.accountNumber||!bank.ifscCode)throw Error('Account number and IFSC are required.');
             Object.assign(item,{targetTeam:'Accounts',subject:'Bank Account Details Update Request',currentBankDetails:pick(e,bankKeys),requestedBankDetails:bank});
           }else if(t==='leave'){
             const from=str(rec.leaveFromDate,10),to=str(rec.leaveToDate,10),type=str(rec.leaveType,40);
             const days=(Date.parse(to)-Date.parse(from))/86400000+1;
             if(!validDate(from)||!validDate(to)||days<1||days>366||!['Casual Leave','Sick Leave','Earned Leave','Comp-Off','Unpaid Leave','Other'].includes(type))throw Error('Invalid leave dates or type.');
             Object.assign(item,{targetTeam:'HR',subject:type+' ('+days+' days)',leaveType:type,leaveFromDate:from,leaveToDate:to,leaveDays:days});
           }else if(t==='general'){
             const subject=str(rec.subject,200),team=str(rec.targetTeam,20);
             if(!subject||!item.message||!['HR','Manager','Accounts','Admin'].includes(team))throw Error('Enter a subject, message and team.');
             Object.assign(item,{subject,targetTeam:team});
           }else throw Error('Invalid request type.');
         }else{
           const type=str(rec.type,40),amount=rec.amount,eventName=str(rec.eventName,200),description=str(rec.description,5000),expenseDateTime=str(rec.expenseDateTime,40);
           if(!['Travel','Stay / Hotel','Logistics','Food & Per Diem','Equipment Rental','Local Conveyance','Event Expense','Other'].includes(type)||typeof amount!=='number'||!Number.isFinite(amount)||amount<=0||amount>1e8||!eventName||!description||!Number.isFinite(Date.parse(expenseDateTime)))throw Error('Invalid reimbursement.');
           if(!Array.isArray(rec.bills)||rec.bills.length>4)throw Error('Attach at most four bills.');
           const bills=rec.bills.map((f:Data)=>{const mime=str(f.fileType,120),url=f.dataUrl;if(!/^(?:image\/(?:jpeg|png|webp|gif)|application\/(?:pdf|msword|vnd\.ms-excel|vnd\.openxmlformats-officedocument\.(?:wordprocessingml\.document|spreadsheetml\.sheet))|text\/(?:plain|csv))$/.test(mime)||typeof url!=='string'||url.length>4200000||!url.startsWith('data:'+mime+';base64,')||!/^[A-Za-z0-9+/]+={0,2}$/.test(url.slice(url.indexOf(',')+1)))throw Error('Invalid bill file.');return {id:token(),fileName:str(f.fileName,200),fileType:mime,dataUrl:url,uploadedAt:now};});
           item={...base,id,type,amount,eventName,description,expenseDateTime,approvedBy:str(rec.approvedBy??'',200),bills,submittedByRole:'Employee',submittedByName:name(e)};
         }
         data[field]=[item,...items];
       }else if(b.action==='delete-reimbursement'){
         const id=str(b.id,120),item=arr(data.reimbursements).find(x=>x.id===id&&x.employeeId===e.id);
         if(!item||item.status!=='Pending')throw Error('Only your own pending claim can be removed.');
         data.reimbursements=arr(data.reimbursements).filter(x=>x!==item);
       }else throw Error('Unknown portal action.');
       const current=await accounts!.forEmployee(e.id);
       if(!current?.enabled||current.revision!==s.a.revision){fail(res,401,'Portal access changed. Sign in again.');return;}
       const updatedAt=await store!.writeIfCurrent(JSON.stringify({...row.snapshot,data,exportedAt:now}),row.updatedAt);
       if(updatedAt){res.json({...employeeView(data,active(data,e.id)),updatedAt});return;}
     }
     fail(res,409,'Workspace is busy. Please retry.');
   }catch(e){fail(res,400,e instanceof Error&&/^(Invalid|Use a|A bank|Account number|Enter a|Attach at|Only your|Unknown|Submission ID|Contact details)/.test(e.message)?e.message:'Could not save. Please retry.');}
 });
}
export function installEmployeeProvisioning(app:Express,store:Store,accounts:EmployeeAccounts|null){
 // Explicitly delegated account permissions are sensitive; read status only, never credential hashes.
 const guard=(res:Response)=>canManageEmployeePortal(res.locals.adminIdentity?.permissions);
 const can=(res:Response,p:PermissionKey)=>res.locals.adminIdentity?.permissions===null||res.locals.adminIdentity?.permissions?.includes(p)===true;
 app.get('/api/employee-accounts',async(req,res)=>{
   if(!guard(res)){res.status(403).json({error:'Permission required.'});return;}
   try{
     if(!store||!accounts)throw Error();
     const row=await store.read(),employees=arr((row?.snapshot.data as Data)?.employees).filter(e=>e.status==='Active');
     const byId=new Map(employees.map(e=>[e.id,e]));
     const records=await accounts.list();
     res.json({accounts:records.filter(a=>byId.has(a.employeeId)).map(a=>({employeeId:a.employeeId,username:a.username,enabled:a.enabled&&a.revision!==byId.get(a.employeeId)?.portalBlockedRevision}))});
   }catch{res.status(503).json({error:'Unable to load portal access.'});}
 });
 app.get('/api/employee-accounts/:id',async(req,res)=>{
   if(!guard(res)){res.status(403).json({error:'Permission required.'});return;}
   try{if(!store||!accounts)throw Error();const row=await store.read(),e=arr((row?.snapshot.data as Data)?.employees).find(e=>e.id===req.params.id&&e.status==='Active');if(!e){res.status(404).json({error:'This employee must be active before enabling portal access.'});return;}const a=await accounts.forEmployee(e.id);res.json({account:a?{username:a.username,enabled:a.enabled&&a.revision!==e.portalBlockedRevision}:null});}catch{res.status(503).json({error:'Employee accounts unavailable.'});}
 });
 app.put('/api/employee-accounts/:id',async(req,res)=>{
   if(!guard(res)){res.status(403).json({error:'Permission required.'});return;}
   try{
     if(!store||!accounts)throw Error();
     const row=await store.read(),e=arr((row?.snapshot.data as Data)?.employees).find(e=>e.id===req.params.id&&e.status==='Active');
     if(!e){res.status(404).json({error:'This employee must be active before enabling portal access.'});return;}
     const old=await accounts.forEmployee(e.id),username=typeof req.body?.username==='string'?req.body.username.trim().toLowerCase():'',password=req.body?.password??'',enabled=req.body?.enabled;
     if(!USER.test(username)||typeof enabled!=='boolean'||typeof password!=='string'||(!old||password)&& (password.length<4||password.length>128)){res.status(400).json({error:'Use a unique username and a password of 4–128 characters for new accounts or resets.'});return;}
     const effectiveEnabled=!!old?.enabled&&old.revision!==e.portalBlockedRevision;
     // Explicit operations prevent a stale editor from turning a create/reset into another account change.
     const action=req.body?.action;
     if(action!==undefined){
       const matches=action==='create'?!old:
         action==='edit'?!!old&&!password&&enabled===effectiveEnabled:
         action==='reset'?!!old&&!!password&&username===old.username&&enabled===effectiveEnabled:
         action==='toggle'?!!old&&!password&&username===old.username:false;
       if(!matches){res.status(409).json({error:'Account state changed. Refresh and retry.'});return;}
     }
     const denied=!old ? !can(res,'employeePortal.configure') :
       (username!==old.username&&!can(res,'employeePortal.editUsername')) ||
       (!!password&&!can(res,'employeePortal.resetPassword')) ||
       (enabled!==effectiveEnabled&&!can(res,'employeePortal.toggleAccess'));
     if(denied){res.status(403).json({error:'Your role does not allow this account change.'});return;}
     if(old&&username===old.username&&!password&&enabled===effectiveEnabled){
       res.json({account:{username:old.username,enabled:effectiveEnabled}});return;
     }
     const salt=password?token():old!.salt,h=password?(await hash(password,Buffer.from(salt,'hex'))).toString('hex'):old!.hash;
     const account={employeeId:e.id,username,salt,hash:h,enabled,revision:token()};
     if(!await accounts.save(account,old?.revision??null)){res.status(409).json({error:'Username already in use or account changed. Reload and retry.'});return;}
     res.json({account:pick(account,['username','enabled'])});
   }catch{res.status(503).json({error:'Could not save employee account.'});}
 });
}

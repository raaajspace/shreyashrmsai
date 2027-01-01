import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import express from 'express';
import {once} from 'node:events';
import {employeeAction,adminAction,employeeEngagementView,adminEngagementView,reconcile,publicApply,installAdminEngagement,installEmployeeEngagement,installPublicJobs} from '../server/engagement.ts';
const emp={id:'employee-1',squadId:'SQ-01',firstName:'Demo',lastName:'Worker',status:'Active',joiningDate:'2024-01-31',poc:'Demo Manager',payslips:[]};
const poc={id:'employee-2',squadId:'SQ-02',firstName:'Demo',lastName:'Manager',status:'Active',joiningDate:'2026-07-01'};
const fixture=()=>({employees:[structuredClone(emp),structuredClone(poc)]});
const owner={locals:{adminIdentity:{username:'test-admin',permissions:null}}};
const role=(...permissions)=>({locals:{adminIdentity:{username:'reviewer',permissions}}});
const image={name:'proof.png',dataUrl:'data:image/png;base64,iVBORw0KGgoAAAAA'};
const pdf={name:'cv.pdf',dataUrl:'data:application/pdf;base64,JVBERi0xLjQ='};
test('first year splits 500 + 500, annual points, payroll verified attendance only and reversal adjustments; no workspace writes',()=>{
 const d=fixture(),original=structuredClone(d),s={};
 reconcile(s,d,{},'2024-07-30');assert.equal(employeeEngagementView(s,emp).points,0);
 reconcile(s,d,{},'2024-07-31');assert.equal(employeeEngagementView(s,emp).points,500);
 reconcile(s,d,{},'2025-01-31');assert.equal(employeeEngagementView(s,emp).points,1000);
 reconcile(s,d,{},'2026-01-31');assert.equal(employeeEngagementView(s,emp).points,2000);
 reconcile(s,d,{},'2026-01-31');assert.equal(employeeEngagementView(s,emp).points,2000);assert.deepEqual(d,original);
 d.employees[0].payslips=[{id:'p1',month:'Jan',status:'Paid',paidDays:30}, {id:'p2',month:'Feb',status:'Paid',paidDays:25,attendanceDays:20}];
 reconcile(s,d,{},'2026-01-31');assert.equal(employeeEngagementView(s,emp).points,2200);
 d.employees[0].payslips[1].status='Reversed';reconcile(s,d,{},'2026-01-31');assert.equal(employeeEngagementView(s,emp).points,2000);
 d.employees[0].payslips.push({id:'p3',month:'Feb',status:'Paid',paidDays:25,attendanceDays:22});reconcile(s,d,{},'2026-01-31');assert.equal(employeeEngagementView(s,emp).points,2220);
 assert.equal(employeeEngagementView(s,emp).ledger.filter(x=>x.source==='attendance').length,3);
});
test('event POC verification, duplicate event prevention, approved idea, manual rewards, redemption',()=>{
 const d=fixture(),s={},id=randomUUID();
 employeeAction(s,d,emp,{action:'event-submit',id,eventName:'Test event',eventDate:'2025-01-01',role:'Production',description:'Work',evidence:[image]});
 assert.equal(employeeEngagementView(s,poc).verification.length,1);assert.equal(employeeEngagementView(s,poc).notifications.length,1);
 assert.throws(()=>adminAction(s,d,owner,{action:'event-review',id,status:'Approved'}),/POC/);
 assert.throws(()=>employeeAction(s,d,emp,{action:'event-verify',id,decision:'Verified'}));
 employeeAction(s,d,poc,{action:'event-verify',id,decision:'Verified'});
 adminAction(s,d,owner,{action:'event-review',id,status:'Approved'});assert.equal(employeeEngagementView(s,emp).points,100);
 assert.throws(()=>employeeAction(s,d,emp,{action:'event-submit',id:randomUUID(),eventName:'TEST EVENT',eventDate:'2025-01-01',role:'Office',description:'Work',evidence:[image]}),/already/);
 const idea=randomUUID();employeeAction(s,d,emp,{action:'idea-submit',id:idea,title:'Test',category:'Event concept',description:'An idea'});
 adminAction(s,d,owner,{action:'idea-review',id:idea,status:'Accepted'});assert.equal(employeeEngagementView(s,emp).points,100);
 adminAction(s,d,owner,{action:'idea-review',id:idea,status:'Implemented'});assert.equal(employeeEngagementView(s,emp).points,300);
 const award={action:'manual-reward',id:randomUUID(),employeeId:emp.id,points:50,reason:'Contribution'};
 adminAction(s,d,owner,award);adminAction(s,d,owner,award);assert.equal(employeeEngagementView(s,emp).points,350);
 adminAction(s,d,owner,{action:'reward-item-save',title:'Test item',points:100,stock:1});
 const item=Object.values(s.items)[0],redemption=randomUUID();employeeAction(s,d,emp,{action:'redeem',id:redemption,itemId:item.id});
 assert.equal(employeeEngagementView(s,emp).points,250);assert.equal(item.stock,0);
 adminAction(s,d,owner,{action:'redemption-review',id:redemption,status:'Rejected'});assert.equal(employeeEngagementView(s,emp).points,350);assert.equal(item.stock,1);
});
test('anonymous report identity is never projected to admin, case replies and points are private; PoSH gate',()=>{
 const old=process.env.SQUAD_REPORT_IDENTITY_KEY;process.env.SQUAD_REPORT_IDENTITY_KEY='12'.repeat(32);
 try{
 const s={},d=fixture(),id=randomUUID();
 employeeAction(s,d,emp,{action:'incident-submit',id,anonymous:true,category:'Sexual harassment / PoSH',incidentDate:'2025-01-01',description:'Test confidential report',evidence:[image]});
 assert.equal(employeeEngagementView(s,poc).cases.length,0);
 const a=adminEngagementView(s,d,owner);assert.equal(a.cases.length,1);assert.equal(a.cases[0].employeeId,undefined);assert.equal(a.cases[0].squadId,undefined);assert.equal(a.cases[0].name,undefined);assert.equal(a.cases[0].evidence[0].name,'Evidence.png');assert.equal(a['report-identities'],undefined);
 assert.equal(adminEngagementView(s,d,role('engagement.incidents')).cases.length,0);
 assert.throws(()=>adminAction(s,d,role('engagement.incidents'),{action:'incident-update',id,status:'Substantiated'}),/Permission/);
 assert.throws(()=>employeeAction(s,d,poc,{action:'incident-reply',id,text:'intrusion'}));
 adminAction(s,d,role('engagement.posh'),{action:'incident-reply',id,text:'More details please'});
 employeeAction(s,d,emp,{action:'incident-reply',id,text:'Response'});
 adminAction(s,d,role('engagement.posh'),{action:'incident-update',id,status:'Substantiated',remarks:'Reviewed'});
 const e=employeeEngagementView(s,emp);assert.equal(e.points,50);assert.equal(e.cases[0].replies.length,2);assert.ok(e.notifications.some(n=>n.targetId===id));assert.equal(adminEngagementView(s,d,owner).ledger.length,0);assert.equal(employeeEngagementView(s,poc).notifications.length,0);
 assert.throws(()=>adminAction(s,d,owner,{action:'incident-update',id,status:'Substantiated'}));assert.equal(employeeEngagementView(s,emp).points,50);
 }finally{if(old===undefined)delete process.env.SQUAD_REPORT_IDENTITY_KEY;else process.env.SQUAD_REPORT_IDENTITY_KEY=old}
});
test('jobs versioned form, verified referral attribution, browser submission idempotency and joined reward',()=>{
 const s={},d=fixture(),id=randomUUID(),fieldId=randomUUID(),fields=[{id:fieldId,label:'Resume',type:'file',required:true}];
 const job={action:'job-save',id,title:'QA vacancy',company:'Example',description:'Testing',fields,enabled:true};
 adminAction(s,d,owner,job);
 const share=employeeAction(s,d,emp,{action:'job-share',id});const p=new URL(share.link,'https://qa.example.test').searchParams;
 assert.equal(p.get('squadId'),emp.squadId);
 const b={id:randomUUID(),submissionKey:'af'.repeat(32),jobId:id,version:1,answers:{[fieldId]:pdf},ref:p.get('ref'),squadId:p.get('squadId'),consent:true};
 assert.throws(()=>publicApply(s,d,{...b,squadId:poc.squadId}),/Referral/);
 assert.throws(()=>publicApply(s,d,{...b,answers:{}}),/required/);
 const response=publicApply(s,d,b);assert.equal(response.id,b.id);assert.deepEqual(publicApply(s,d,b),response);
 assert.throws(()=>publicApply(s,d,{...b,submissionKey:'ab'.repeat(32)}));
 adminAction(s,d,owner,{...job,expectedVersion:1,fields:[...fields,{id:randomUUID(),label:'Name',type:'text',required:true}]});
 assert.equal(s.applications[b.id].fields.length,1);assert.equal(s.jobs[id].version,2);assert.equal(employeeEngagementView(s,emp).referrals[0].answers,undefined);assert.equal(adminEngagementView(s,d,owner).applications[0].submissionKey,undefined);
 assert.throws(()=>publicApply(s,d,{...b,id:randomUUID()}),/changed/);
 d.employees.push({id:'new-hire',squadId:'NEW',firstName:'New',status:'Active',joiningDate:new Date().toISOString().slice(0,10)});
 adminAction(s,d,owner,{action:'application-review',id:b.id,status:'Joined',joinedEmployeeId:'new-hire'});
 assert.equal(employeeEngagementView(s,emp).points,50);assert.equal(s.applications[b.id].referrerSquadId,emp.squadId);
 reconcile(s,d,{},'2099-01-01');const e=employeeEngagementView(s,emp);assert.equal(e.ledger.filter(x=>x.source==='referral-year').length,1);assert.equal(e.referrals[0].yearCompleted,true);
});
test('employee and public route authorization, admin permissions; no real DB',async()=>{
 let records={};const d=fixture(),store={read:async()=>structuredClone(records),transact:async fn=>{const copy=structuredClone(records),r=fn(copy);records=copy;return r}};
 const app=express();installEmployeeEngagement(app,store,async req=>req.get('test-employee')===emp.id?{e:emp,data:d}:null);installPublicJobs(app,store,{read:async()=>({snapshot:{data:d}})});
 app.use(express.json(),(req,res,next)=>{res.locals.adminIdentity={permissions:[req.get('test-permission')||'squad.view']};next()});
 installAdminEngagement(app,store,{read:async()=>({snapshot:{data:d}})});
 const listener=app.listen(0,'127.0.0.1');await once(listener,'listening');const base='http://127.0.0.1:'+listener.address().port;
 try{
 assert.equal((await fetch(base+'/api/employee/engagement')).status,401);
 assert.equal((await fetch(base+'/api/jobs')).status,200);
 assert.equal((await fetch(base+'/api/engagement-admin')).status,403);
 assert.equal((await fetch(base+'/api/engagement-admin',{headers:{'test-permission':'engagement.jobs'}})).status,200);
 assert.equal((await fetch(base+'/api/engagement-admin',{method:'POST',headers:{'Content-Type':'application/json','test-permission':'engagement.jobs'},body:JSON.stringify({action:'manual-reward',employeeId:emp.id,id:randomUUID(),points:1,reason:'Test'})})).status,403);
 assert.equal((await fetch(base+'/api/jobs/apply',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'})).status,403);
 assert.equal((await fetch(base+'/api/employee/engagement',{headers:{'test-employee':emp.id}})).status,200);
 }finally{listener.close();await once(listener,'close')}
});

test('engagement notification archive, hide history and restore are scoped and non-destructive',()=>{
 const d=fixture(),s={},id=randomUUID();
 employeeAction(s,d,emp,{action:'event-submit',id,eventName:'Test event',eventDate:'2025-01-01',role:'Production',description:'Work',evidence:[image]});
 const notice=employeeEngagementView(s,poc).notifications[0];
 assert.throws(()=>employeeAction(s,d,emp,{action:'notification-archive',id:notice.id}));
 employeeAction(s,d,poc,{action:'notification-archive',id:notice.id});
 assert.ok(employeeEngagementView(s,poc).notifications[0].archivedAt);
 employeeAction(s,d,poc,{action:'notification-hide-history',id:notice.id});
 assert.equal(employeeEngagementView(s,poc).notifications[0].historyHidden,true);
 employeeAction(s,d,poc,{action:'notification-restore',id:notice.id});
 assert.equal(employeeEngagementView(s,poc).notifications[0].archivedAt,null);
 assert.equal(employeeEngagementView(s,poc).notifications[0].read,true);
});

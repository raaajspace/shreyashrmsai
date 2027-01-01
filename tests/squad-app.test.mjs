import {test} from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import {once} from 'node:events';
import {verifyMedia} from '../server/squadMedia.ts';
import {pushCredentials} from '../server/squadIntegrations.ts';
import {directory,installSquadEmployee,installSquadAdmin} from '../server/squadApp.ts';

const fixture={employees:[{id:'a',status:'Active',firstName:'Alpha',entity:'A',department:'Production',companyEmail:'',whatsapp:'',email:'PRIVATE_TEST_MARKER',accountNumber:'NOT_A_BANK_NUMBER',dob:'2000-12-31'},{id:'b',status:'Active',firstName:'Beta',entity:'B',department:'Creative'},{id:'c',status:'Active',firstName:'Gamma',entity:'B'},{id:'x',status:'Resigned',firstName:'Former'}]};
test('employee directory is a safe, active-only projection',()=>{
 const people=directory(fixture,new Date('2026-12-31T07:00:00Z'));
 assert.deepEqual(people.map(p=>p.id),['a','b','c']);
 assert.equal(people[0].birthday,true);assert.equal(people[0].email,'');
 for(const key of ['dob','accountNumber','salaryConfig','phone','password'])assert.ok(!(key in people[0]));
 assert.ok(!JSON.stringify(people).includes('PRIVATE_TEST_MARKER'));
});
test('separate app store enforces employee identity, admin permission, targeting and retired feature privacy',async()=>{
 const original=structuredClone(fixture);
 const retired={messages:[{id:'old-msg',from:'a',to:'b',text:'private legacy chat',createdAt:'2026-12-30'}],requests:[{id:'old-request',kind:'Blood donation',authorId:'a',text:'private legacy request'}],donors:{a:{group:'O+',available:true,share:true}},recommendations:[{id:'old-rec',title:'Legacy recommendation'}],favorites:{a:['old-rec']}};
 let row={updatedAt:'1',snapshot:{workspaceKey:'qa',data:{...structuredClone(retired),settings:{chatEnabled:true}}}};
 const store={read:async()=>row?structuredClone(row):null,writeIfCurrent:async(serialized,expected)=>{if(expected!==(row?.updatedAt??null))return null;row={snapshot:JSON.parse(serialized),updatedAt:String(Number(row?.updatedAt||0)+1)};return row.updatedAt;}};
 const app=express();
 installSquadEmployee(app,store,'qa',async(req)=>{const e=fixture.employees.find(e=>e.id===req.get('x-test-employee')&&e.status==='Active');return e?{e,data:fixture}:null;});
 app.use(express.json(),(req,res,next)=>{res.locals.adminIdentity={permissions:req.get('x-test-admin')==='yes'?['app.manage']:['squad.view']};next()});
 installSquadAdmin(app,store,'qa',{read:async()=>({snapshot:{data:fixture}})});
 const listener=app.listen(0,'127.0.0.1');await once(listener,'listening');
 const base='http://127.0.0.1:'+listener.address().port;
 const req=(path,body,employee,admin)=>fetch(base+path,{headers:{'Content-Type':'application/json',...(employee?{'x-test-employee':employee}:{}),...(admin?{'x-test-admin':'yes'}:{})},...(body?{method:'POST',body:JSON.stringify(body)}:{})});
 try{
  const emp='/api/employee/squad',adm='/api/squad-admin';
  assert.equal((await req(emp)).status,401);assert.equal((await req(emp,undefined,'x')).status,401);assert.equal((await req(adm)).status,403);
  assert.equal((await req(adm,{action:'announcement',kind:'popup',target:'company',value:'B',title:'Test banner'},null,true)).status,200);
  assert.equal((await (await req(emp,undefined,'a')).json()).announcements.length,0);
  assert.equal((await (await req(emp,undefined,'b')).json()).announcements.length,1);
  const notice=(await(await req(emp,undefined,'b')).json()).notifications[0];
  assert.equal(notice.read,false);assert.equal(notice.route,'announcement');
  assert.equal((await req(emp,{action:'notification-read',id:notice.id},'a')).status,400);
  assert.equal((await req(emp,{action:'notification-read',id:notice.id},'b')).status,200);
  assert.equal((await(await req(emp,undefined,'b')).json()).notifications[0].read,true);
  assert.equal((await(await req(emp,undefined,'c')).json()).notifications[0].read,false);
  assert.equal((await req(emp,{action:'follow',id:'b'},'a')).status,200);
  assert.deepEqual((await(await req(emp,undefined,'a')).json()).following,['b']);
  assert.equal((await req(emp,{action:'social-profile',bio:'Alpha bio',employeeId:'b'},'a')).status,200);
  const profiles=(await(await req(emp,undefined,'b')).json()).people;
  assert.equal(profiles.find(p=>p.id==='a').social.bio,'Alpha bio');assert.equal(profiles.find(p=>p.id==='b').social.bio,'');


  // New policy defaults to official-only Feed; all employees can share stories.
  assert.equal((await req(emp,{action:'post',text:'Hello'},'a')).status,400);
  const storyResponse=await(await req(emp,{action:'post',text:'Today',story:true},'a')).json();
  const story=storyResponse.posts.find(p=>p.story);
  assert.equal(Date.parse(story.expires)-Date.parse(story.createdAt),43200000);
  assert.ok((await(await req(emp,undefined,'b')).json()).posts.some(p=>p.id===story.id));
  assert.equal((await req(emp,{action:'delete',id:story.id},'b')).status,400);
  assert.equal((await req(emp,{action:'notification-archive',id:notice.id},'a')).status,400);
  assert.equal((await req(emp,{action:'notification-archive',id:notice.id},'b')).status,200);
  assert.ok((await(await req(emp,undefined,'b')).json()).notifications[0].archivedAt);
  assert.equal((await(await req(emp,undefined,'c')).json()).notifications[0].archivedAt,null);
  assert.equal((await req(emp,{action:'notification-hide-history',id:notice.id},'b')).status,200);
  assert.equal((await(await req(emp,undefined,'b')).json()).notifications[0].historyHidden,true);
  assert.equal((await req(emp,{action:'notification-restore',id:notice.id},'b')).status,200);
  assert.equal((await(await req(emp,undefined,'b')).json()).notifications[0].archivedAt,null);
  assert.equal((await req(adm,{action:'settings',posting:true,employeeFeedPosting:true},null,true)).status,200);
  assert.equal((await req(emp,{action:'post',text:'Hello',authorId:'b'},'a')).status,200);
  const feed=await (await req(emp,undefined,'b')).json(),post=feed.posts[0];assert.equal(post.authorId,'a');
  assert.equal((await req(emp,{action:'delete',id:post.id},'b')).status,400);
  assert.equal((await req(emp,{action:'like',id:post.id},'b')).status,200);
  const withPoll=await(await req(emp,{action:'post',text:'Lunch?',options:['Dosa','Rice']},'a')).json();
  const pollPost=withPoll.posts.find(p=>p.text==='Lunch?');
  assert.equal((await req(emp,{action:'feed-vote',id:pollPost.id,option:'Invalid'},'b')).status,400);
  const voted=await(await req(emp,{action:'feed-vote',id:pollPost.id,option:'Dosa'},'b')).json();
  assert.equal(voted.posts.find(p=>p.id===pollPost.id).poll[0].count,1);
  assert.equal(voted.posts.find(p=>p.id===pollPost.id).votes,undefined);
  const reposted=await(await req(emp,{action:'repost',id:post.id,text:'Sharing'},'b')).json();
  assert.equal(reposted.posts.find(p=>p.repostOf===post.id).repost.id,post.id);

  // All old chat and community actions fail before touching storage.
  const beforeRetired=structuredClone(row);
  for(const action of ['message','message-edit','message-read','remove-message','block','donor','favorite','vote','request','respond','close']){
   assert.equal((await req(emp,{action,id:'old-msg',to:'b',text:'test'},'a')).status,410,action);
  }
  for(const action of ['recommendation','toggle-recommendation'])assert.equal((await req(adm,{action,id:'old-rec'},null,true)).status,410);
  assert.equal((await req('/api/employee/squad-discover?category=restaurants&area=Hyderabad',undefined,'a')).status,410);
  assert.deepEqual(row,beforeRetired);
  const retiredView=await(await req(emp,undefined,'b')).json();
  for(const key of Object.keys(retired))assert.equal(retiredView[key],undefined,key);
  assert.ok(!retiredView.notifications.some(n=>n.id==='msg:old-msg'));
  assert.equal(retiredView.settings.chatEnabled,undefined);
  const adminView=await(await req(adm,undefined,null,true)).json();
  assert.equal(adminView.settings.chatEnabled,undefined);assert.equal(adminView.recommendations,undefined);
  await req(adm,{action:'settings',chatEnabled:false,posting:true},null,true);
  assert.equal(row.snapshot.data.settings.chatEnabled,true);
  assert.equal((await req(emp,{action:'reaction',id:post.id,emoji:'🎉'},'b')).status,200);
  for(const [key,value] of Object.entries(retired))assert.deepEqual(row.snapshot.data[key],value);
  assert.deepEqual((await(await req(emp,undefined,'a')).json()).posts.find(p=>p.id===post.id).reactions,{'🎉':1});
  assert.deepEqual(fixture,original);assert.equal(row.snapshot.workspaceKey,'qa');
 }finally{listener.close();await once(listener,'close');}
});

test('media and optional provider configuration fail closed',async()=>{
 assert.ok(verifyMedia(Buffer.from([137,80,78,71,13,10,26,10,0,0,0,0]),'image/png'));
 assert.ok(!verifyMedia(Buffer.from('<html>unsafe</html>'),'image/png'));
 assert.ok(!verifyMedia(Buffer.alloc(12),'text/html'));
 assert.equal(pushCredentials('{}'),null);
});

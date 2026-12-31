import {test} from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import {once} from 'node:events';
import {verifyMedia} from '../server/squadMedia.ts';
import {privateConnectUrl,pushCredentials,discoverPlaces} from '../server/squadIntegrations.ts';
import {directory,installSquadEmployee,installSquadAdmin} from '../server/squadApp.ts';

const fixture={employees:[{id:'a',status:'Active',firstName:'Alpha',entity:'A',department:'Production',companyEmail:'a@example.test',whatsapp:'919999999999',email:'private@example.test',accountNumber:'secret',dob:'1990-12-31'},{id:'b',status:'Active',firstName:'Beta',entity:'B',department:'Creative'},{id:'c',status:'Active',firstName:'Gamma',entity:'B'},{id:'x',status:'Resigned',firstName:'Former'}]};
test('employee directory is a safe, active-only projection',()=>{
 const people=directory(fixture,new Date('2026-12-31T07:00:00Z'));
 assert.deepEqual(people.map(p=>p.id),['a','b','c']);
 assert.equal(people[0].birthday,true);assert.equal(people[0].email,'a@example.test');
 for(const key of ['dob','accountNumber','salaryConfig','phone','password'])assert.ok(!(key in people[0]));
 assert.ok(!JSON.stringify(people).includes('private@example.test'));
});
test('separate app store enforces employee identity, admin permission, targeting and private message visibility',async()=>{
 const original=structuredClone(fixture);let row=null;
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

  assert.equal((await req(emp,{action:'message',to:'b',text:'hello'},'a')).status,400);
  assert.equal((await req(adm,{action:'settings',chatEnabled:true},null,true)).status,200);
  assert.equal((await req(emp,{action:'message',to:'b',text:'hello'},'a')).status,200);
  assert.equal((await(await req(emp,undefined,'c')).json()).messages.length,0);
  const initialChat=await(await req(emp,undefined,'b')).json();
  assert.equal(initialChat.messages.length,1);
  const messageId=initialChat.messages[0].id;
  assert.equal((await req(emp,{action:'message-edit',id:messageId,text:'forged'},'b')).status,400);
  assert.equal((await req(emp,{action:'message-edit',id:messageId,text:'edited'},'a')).status,200);
  const reply=await(await req(emp,{action:'message',to:'a',text:'reply',replyTo:messageId},'b')).json();
  assert.equal(reply.messages.at(-1).replyTo,messageId);
  assert.equal((await req(emp,{action:'message',to:'a',text:'forged reply',replyTo:messageId},'c')).status,400);
  assert.equal((await req(emp,{action:'message-read',from:'a',ids:[messageId]},'c')).status,200);
  assert.equal((await(await req(emp,undefined,'a')).json()).messages[0].readAt,undefined);
  const read=await(await req(emp,{action:'message-read',from:'a',ids:[messageId]},'b')).json();
  assert.ok(read.messages[0].readAt);
  assert.ok(read.notifications.find(n=>n.id==='msg:'+messageId).read);
  assert.equal((await(await req(emp,undefined,'c')).json()).messages.length,0);
  assert.equal((await req(emp,{action:'block',to:'a'},'b')).status,200);
  assert.equal((await req(emp,{action:'message',to:'b',text:'blocked'},'a')).status,400);
  assert.equal((await(await req(emp,undefined,'a')).json()).messages.length,0);
  assert.equal((await req(emp,{action:'request',kind:'Blood donation',title:'Donor request',text:'Please contact hospital'},'b')).status,200);
  assert.equal((await req(emp,{action:'request',kind:'Invalid',title:'x',text:'y'},'a')).status,400);
  assert.equal((await req(emp,{action:'donor',group:'O+',optIn:true,available:true,share:true},'a')).status,200);
  const donation=await(await req(emp,{action:'request',kind:'Blood donation',title:'Test donation',text:'Contact hospital',bloodGroup:'O+'},'b')).json();
  assert.deepEqual(donation.requests[0].matches,['a']);
  assert.equal((await(await req(emp,undefined,'c')).json()).requests[0].matches,undefined);
  const poll=await(await req(emp,{action:'request',kind:'Food poll',title:'Lunch',text:'Choose',options:['Dosa','Rice']},'a')).json();
  assert.equal((await req(emp,{action:'vote',id:poll.requests[0].id,option:'Invalid'},'b')).status,400);
  const vote=await(await req(emp,{action:'vote',id:poll.requests[0].id,option:'Dosa'},'b')).json();
  assert.deepEqual(vote.requests[0].votes,[{option:'Dosa',count:1},{option:'Rice',count:0}]);
  assert.equal((await req(emp,{action:'reaction',id:post.id,emoji:'🎉'},'b')).status,400);
  assert.equal((await req(emp,{action:'block',to:'a'},'b')).status,200);
  assert.equal((await req(emp,{action:'reaction',id:post.id,emoji:'🎉'},'b')).status,200);
  assert.deepEqual((await(await req(emp,undefined,'a')).json()).posts.find(p=>p.id===post.id).reactions,{'🎉':1});
  assert.deepEqual(fixture,original);assert.equal(row.snapshot.workspaceKey,'qa');
 }finally{listener.close();await once(listener,'close');}
});

test('media and optional provider configuration fail closed',async()=>{
 assert.ok(verifyMedia(Buffer.from([137,80,78,71,13,10,26,10,0,0,0,0]),'image/png'));
 assert.ok(!verifyMedia(Buffer.from('<html>unsafe</html>'),'image/png'));
 assert.ok(!verifyMedia(Buffer.alloc(12),'text/html'));
 assert.equal(privateConnectUrl('http://example.test'),'');
 assert.equal(privateConnectUrl('https://app.element.io/'),'');
 assert.equal(privateConnectUrl('https://connect.example.test/'),'https://connect.example.test/');
 assert.equal(pushCredentials('{}'),null);
 await assert.rejects(discoverPlaces('restaurants','Hyderabad',fetch,''));
});

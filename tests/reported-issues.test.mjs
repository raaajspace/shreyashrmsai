import {test} from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import {once} from 'node:events';
import {installPublicHola,installAdminHola} from '../server/hola.ts';
import {applyScopedPatch,ScopeViolation} from '../src/utils/roleScope.ts';
import {completedYearsAt,anniversaryHashtag} from '../src/utils/anniversary.ts';
import {isGoogleDocLink} from '../src/utils/googleDocLink.ts';

test('anniversary counts only completed years and formats original brand hashtag',()=>{
 assert.equal(completedYearsAt('2022-12-31',new Date(2026,11,30)),3);
 assert.equal(completedYearsAt('2022-12-31',new Date(2026,11,31)),4);
 assert.equal(completedYearsAt('invalid'),0);
 assert.equal(anniversaryHashtag(1),'#OneYearWithShreyasSquad');
 assert.equal(anniversaryHashtag(4),'#FourYearsWithShreyasSquad');
});
test('letter directory accepts only HTTPS Google Docs document links',()=>{
 assert.ok(isGoogleDocLink('https://docs.google.com/document/d/ABC123/edit'));
 for(const u of ['javascript:alert(1)','https://docs.google.com.evil.test/document/d/ABC/edit','http://docs.google.com/document/d/A/edit','https://docs.google.com/spreadsheets/d/A/edit'])assert.equal(isGoogleDocLink(u),false);
});
test('public onboarding tokens are created by admin, scoped, expire and are consumed atomically',async()=>{
 let sequence=1;
 let row={updatedAt:'v1',snapshot:{data:{entities:[{name:'Wassap Media'}],employees:[],invites:[]}}};
 const store={read:async()=>structuredClone(row),writeIfCurrent:async(raw,expected)=>{
  if(row.updatedAt!==expected)return null;
  row={updatedAt:'v'+(++sequence),snapshot:JSON.parse(raw)};return row.updatedAt;
 }};
 const app=express();
 installPublicHola(app,store);
 app.use(express.json(),(_req,res,next)=>{res.locals.adminIdentity={permissions:null};next();});
 installAdminHola(app,store);
 const listener=app.listen(0,'127.0.0.1');await once(listener,'listening');
 const actual='http://127.0.0.1:'+listener.address().port;
 const headers={'Content-Type':'application/json','X-Requested-With':'ShreyasHRMS',Origin:process.env.APP_URL?new URL(process.env.APP_URL).origin:actual};
 const post=(route,body,h=headers)=>fetch(actual+'/api/hola/'+route,{method:'POST',headers:h,body:JSON.stringify(body)});
 try{
  const created=await post('invites',{name:'Dummy Candidate',mobile:'9999999999',email:'candidate@example.test',entity:'Wassap Media'});assert.equal(created.status,201);const {invite}=await created.json();assert.match(invite.token,/^[a-f0-9]{64}$/);
  assert.equal((await post('lookup',{token:invite.token},{...headers,'X-Requested-With':''})).status,403);
  assert.equal((await post('lookup',{token:'0'.repeat(64)})).status,404);
  const lookup=await post('lookup',{token:invite.token});assert.equal(lookup.status,200);assert.equal((await lookup.json()).invite.name,'Dummy Candidate');
  assert.equal((await post('submit',{inviteToken:invite.token})).status,400);
  const fixture={inviteToken:invite.token,acknowledged:true,entity:'Other company',status:'Active',salaryConfig:{grossSalary:500000},firstName:'Dummy',lastName:'Candidate',nickname:'Dummy',fatherName:'Dummy',motherName:'Dummy',dob:'2000-01-01',email:'candidate@example.test',phone:'9999999999',altPhone:'9999999998',whatsapp:'9999999999',emergencyContactName:'Dummy',emergencyPhone:'9999999998',permanentAddress:'Test',currentAddress:'Test',qualification:'Test',joiningDate:'2026-12-30',accountHolderName:'Dummy',accountNumber:'0000000000',ifscCode:'TEST0000000',bankBranch:'Test',upiId:'dummy@example',aadharNumber:'000000000000',panNumber:'AAAAA0000A',gender:'Other',maritalStatus:'Single',bloodGroup:'O+',shirtSize:'M'};
  const photo={fileName:'dummy.png',fileType:'image/png',fileDataUrl:'data:image/png;base64,iVBORw0KGgo='};
  Object.assign(fixture,{qualificationProof:photo,passportPhoto:photo,regularPhoto:photo});
  const results=await Promise.all([post('submit',fixture),post('submit',fixture)]);
  assert.deepEqual(results.map(r=>r.status).sort(),[201,410]);
  assert.equal(row.snapshot.data.employees.length,1);const draft=row.snapshot.data.employees[0];assert.equal(draft.status,'Draft');assert.equal(draft.entity,'Wassap Media');assert.equal(draft.salaryConfig.grossSalary,0);
  const recycled={...row.snapshot.data.invites[0],status:'Sent'};
  assert.throws(()=>applyScopedPatch(row.snapshot.data,{modules:{invites:[recycled]},employees:[],deletedDraftIds:[]},['squad.invite']),ScopeViolation);
  assert.equal((await post('lookup',{token:invite.token})).status,410);
  const another=await (await post('invites',{name:'Expired',mobile:'9999999999',email:'expired@example.test',entity:'Wassap Media'})).json();
  row.snapshot.data.invites[0].expiresAt='2000-01-01T00:00:00.000Z';
  assert.equal((await post('lookup',{token:another.invite.token})).status,404);
 } finally {listener.close();await once(listener,'close');}
});

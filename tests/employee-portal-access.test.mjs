import {test} from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import {once} from 'node:events';
import {employeeView,installEmployeeProvisioning,installEmployeePortal} from '../server/employeePortal.ts';
import {parsePermissions,EMPLOYEE_PORTAL_PERMISSIONS} from '../src/utils/rolePermissions.ts';
import {projectWorkspace} from '../src/utils/roleScope.ts';

const card='data:application/pdf;base64,JVBERi0xLjQ=';
const data={employees:[
 {id:'one',squadId:'QA-001',status:'Active',firstName:'One',entity:'A',salaryConfig:{grossSalary:50000},insurance:{provider:'Test Provider',policyNumber:'own-policy',cardFileName:'card.pdf',cardDataUrl:card,internalNote:'private'},notes:['private']},
 {id:'two',squadId:'QA-002',status:'Active',firstName:'Two',entity:'B',insurance:{provider:'Other Provider',policyNumber:'other-policy'}},
 {id:'draft',status:'Draft',firstName:'Draft'}
],entities:[{name:'A'},{name:'B'}],futureModule:{value:'unchanged'}};

test('portal role permissions are selectable and expose only directory metadata',()=>{
 for(const permission of EMPLOYEE_PORTAL_PERMISSIONS){
   assert.deepEqual(parsePermissions([permission]),[permission]);
   const projected=projectWorkspace(data,[permission]);
   assert.equal(projected.employees.length,2);
   assert.equal(projected.employees[0].salaryConfig,undefined);
   assert.equal(projected.employees[0].insurance,undefined);
   assert.equal(projected.employees[0].notes,undefined);
 }
});

test('employee insurance view includes own card only, preserves data and rejects unsafe files',()=>{
 const before=structuredClone(data);
 const view=employeeView(data,data.employees[0]);
 assert.equal(view.employee.insurance.policyNumber,'own-policy');
 assert.equal(view.employee.insurance.cardDataUrl,card);
 assert.equal(view.employee.insurance.internalNote,undefined);
 assert.equal(view.entities.length,1);
 assert.ok(!JSON.stringify(view).includes('other-policy'));
 assert.deepEqual(data,before);
 assert.equal(employeeView(data,{...data.employees[0],insurance:{cardDataUrl:'data:text/html;base64,PHNjcmlwdD4='}}).employee.insurance.cardDataUrl,undefined);
 assert.equal(employeeView(data,{id:'legacy'}).employee.insurance,undefined);
});

test('delegated login actions are independent, account changes revoke sessions, and workspace remains intact',async()=>{
 const previous=process.env.APP_URL;process.env.APP_URL='https://qa.example.test';
 const original=structuredClone(data),records=new Map();
 const store={read:async()=>({snapshot:{data:structuredClone(original)},updatedAt:'v1'})};
 const accounts={list:async()=>[...records.values()],find:async(u)=>[...records.values()].find(x=>x.username===u)||null,forEmployee:async(id)=>records.get(id)||null,save:async(a,rev)=>{if((records.get(a.employeeId)?.revision??null)!==rev)return false;records.set(a.employeeId,a);return true;}};
 const app=express();
 installEmployeePortal(app,true,store,accounts);
 app.use('/api',express.json(),(req,res,next)=>{const role=req.get('X-QA-Permission');if(!role){res.sendStatus(401);return;}res.locals.adminIdentity={permissions:role==='owner'?null:[role]};next();});
 installEmployeeProvisioning(app,store,accounts);
 const listener=app.listen(0,'127.0.0.1');await once(listener,'listening');
 const request=(path,role,method='GET',body,cookie)=>fetch('http://127.0.0.1:'+listener.address().port+path,{method,headers:{'Content-Type':'application/json','X-Requested-With':'ShreyasHRMS',Origin:process.env.APP_URL,...(role?{'X-QA-Permission':role}:{}),...(cookie?{Cookie:cookie}:{})},...(body!==undefined?{body:JSON.stringify(body)}:{})});
 const create='employeePortal.configure',edit='employeePortal.editUsername',reset='employeePortal.resetPassword',toggle='employeePortal.toggleAccess';
 const path='/api/employee-accounts/one';
 const input={username:'qa.one',password:'a7!2',enabled:true};
 const change=(role,fields)=>request(path,role,'PUT',{...input,password:'',...fields});
 try{
  assert.equal((await request(path,'squad.view')).status,403);
  assert.equal((await request(path,'squad.view','PUT',input)).status,403);
  assert.equal((await request(path,reset,'PUT',input)).status,403);
  assert.equal((await request('/api/employee-accounts/draft',create,'PUT',input)).status,404);
  assert.equal((await request(path,create,'PUT',{...input,action:'create'})).status,200);
  const before=structuredClone(records.get('one'));
  const list=await (await request('/api/employee-accounts',edit)).json();
  assert.deepEqual(list.accounts,[{employeeId:'one',username:'qa.one',enabled:true}]);
  assert.equal((await change(create,{username:'renamed'})).status,403);
  assert.equal((await change(edit,{username:'renamed',password:'abcd'})).status,403);
  assert.equal((await change(reset,{enabled:false,password:'abcd'})).status,403);
  assert.equal((await change(toggle,{username:'renamed',enabled:false})).status,403);
  assert.deepEqual(records.get('one'),before);
  assert.equal((await change(edit,{username:'renamed',action:'edit'})).status,200);
  assert.equal(records.get('one').hash,before.hash);
  assert.equal((await change('owner',{username:'renamed',password:'newpass',action:'create'})).status,409);
  const login=await request('/api/employee/login',null,'POST',{username:'renamed',password:input.password});
  assert.equal(login.status,200);const cookie=login.headers.get('set-cookie').split(';')[0];
  const view=await (await request('/api/employee/workspace',null,'GET',undefined,cookie)).json();
  assert.equal(view.employee.insurance.cardDataUrl,card);assert.ok(!JSON.stringify(view).includes('other-policy'));
  assert.equal((await request(path,null,'GET',undefined,cookie)).status,401);
  assert.equal((await change(reset,{username:'renamed',password:'abcd',action:'reset'})).status,200);
  assert.equal((await request('/api/employee/workspace',null,'GET',undefined,cookie)).status,401);
  assert.equal((await change(toggle,{username:'renamed',enabled:false,action:'toggle'})).status,200);
  assert.equal(records.get('one').enabled,false);
  assert.equal((await change(reset,{username:'renamed',enabled:false,password:'5678',action:'reset'})).status,200);
  assert.equal(records.get('one').enabled,false);
  assert.equal((await request('/api/employee-accounts/two',create,'PUT',{username:'qa.two',password:'abcd',enabled:true,action:'create'})).status,200);
  assert.deepEqual(original,data); // Account actions never write the workspace or migrate records.
 }finally{listener.close();await once(listener,'close');if(previous===undefined)delete process.env.APP_URL;else process.env.APP_URL=previous;}
});

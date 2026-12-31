import {test} from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import {once} from 'node:events';
import {installScopedWorkspace} from '../server/scopedWorkspace.ts';
test('delegated app and employee-account routes pass scope gate without widening permissions',async()=>{
 const app=express();app.use(express.json(),(req,res,next)=>{res.locals.adminIdentity={permissions:[req.get('x-role')||'squad.view']};next();});
 installScopedWorkspace(app,null,'qa');
 app.get('/api/squad-admin',(_req,res)=>res.json({ok:true}));
 app.post('/api/squad-admin',(_req,res)=>res.json({ok:true}));
 app.get('/api/employee-accounts',(_req,res)=>res.json({ok:true}));
 app.put('/api/employee-accounts/:id',(_req,res)=>res.json({ok:true}));
 app.get('/api/other',(_req,res)=>res.json({ok:true}));
 const server=app.listen(0,'127.0.0.1');await once(server,'listening');const base='http://127.0.0.1:'+server.address().port;
 const request=(path,role,method='GET')=>fetch(base+path,{method,headers:{'x-role':role}});
 try{
  assert.equal((await request('/api/squad-admin','app.manage')).status,200);
  assert.equal((await request('/api/squad-admin','app.manage','POST')).status,200);
  assert.equal((await request('/api/squad-admin','squad.view')).status,403);
  assert.equal((await request('/api/employee-accounts','employeePortal.configure')).status,200);
  assert.equal((await request('/api/employee-accounts/abc','employeePortal.resetPassword','PUT')).status,200);
  assert.equal((await request('/api/employee-accounts/abc','squad.view','PUT')).status,403);
  assert.equal((await request('/api/other','app.manage')).status,403);
  assert.equal((await request('/api/other','employeePortal.configure')).status,403);
 }finally{server.close();await once(server,'close');}
});

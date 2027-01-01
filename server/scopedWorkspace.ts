import {validateRecoveryChanges} from '../src/utils/advanceRecovery.ts';
import {gzip} from 'node:zlib';
import {promisify} from 'node:util';
const compress=promisify(gzip);
import type { Express } from 'express';
import { randomBytes } from 'node:crypto';
import { applyScopedPatch, projectWorkspace, ScopeViolation } from '../src/utils/roleScope.ts';
import { parsePermissions,canManageEmployeePortal } from '../src/utils/rolePermissions.ts';
import { applyOwnerPatch, stripLegacyCredentials, type WorkspaceData } from '../src/utils/workspaceMerge.ts';
import { resolveDepartments, validateDepartmentUpdate, isAssignableDepartment } from '../src/utils/departments.ts';
import type { createMysqlStore } from './mysqlStore.ts';
import type {EmployeeAccounts} from './employeeAccounts.ts';

export function installScopedWorkspace(app: Express, mysqlStore: ReturnType<typeof createMysqlStore>, configuredWorkspace: string, employeeAccounts:EmployeeAccounts|null=null){
  app.use('/api', (req, res, next) => {
    const identity = res.locals.adminIdentity;
    if (identity.permissions === null) return next();
    const permissions = parsePermissions(identity.permissions);
    if (!permissions) { res.status(403).json({error:'Invalid role permissions.'}); return; }
    if (req.path === '/scoped/workspace' && ['GET','PUT'].includes(req.method)) return next();
    // The downstream handlers enforce each individual mutation permission.
    if(['/engagement-admin','/engagement-admin/pending'].includes(req.path)&&['GET','POST'].includes(req.method)&&permissions.some(p=>p.startsWith('engagement.')))return next();
    if(req.path==='/squad-admin'&&['GET','POST'].includes(req.method)&&permissions.includes('app.manage'))return next();
    if(canManageEmployeePortal(permissions)&&((req.path==='/employee-accounts'&&req.method==='GET')||(/^\/employee-accounts\/[^/]+$/.test(req.path)&&['GET','PUT'].includes(req.method))))return next();
    if(req.path==='/hola/invites'&&req.method==='GET'&&permissions.some(k=>k==='squad.invite'||k==='squad.publishDrafts'))return next();
    if(['/hola/invites','/hola/cancel'].includes(req.path)&&req.method==='POST'&&permissions.includes('squad.invite'))return next();
    const ai: Record<string, string[]> = {
      '/scan-resume':['squad.invite'],
      '/scan-insurance':['insurances.manage'],
      '/ai-generate':['contentWriter.use','squad.invite','letters.manage','specialDays.view'],
      '/ai-generate-image':['contentWriter.use'],
    };
    if (req.method === 'POST' && Object.hasOwn(ai,req.path) && permissions.some(k=>ai[req.path].includes(k))) return next();
    res.status(403).json({error:'This API requires permissions not assigned to your role.'});
  });
  const visible=(data:WorkspaceData,identity:any)=>{
    const clean=stripLegacyCredentials(data);
    const result=identity.permissions===null?{...clean}:projectWorkspace(clean,identity.permissions);
    delete result.notificationReads;
    result.readNotifIds=Array.isArray(data.notificationReads?.[identity.username])?data.notificationReads[identity.username]:[];
    return result;
  };
  app.get('/api/scoped/workspace', async (req,res) => {
    const identity=res.locals.adminIdentity;
    if(!mysqlStore){res.status(503).json({error:'Workspace is unavailable. Ask your administrator to check Database settings.'});return;}
    try {
      // Cheap version check avoids downloading photos and payslips every poll.
      if(typeof req.query.version==='string'&&await mysqlStore.test()===req.query.version){res.json({unchanged:true,updatedAt:req.query.version});return;}
      const record=await mysqlStore.read();
      const payload={data:visible((record?.snapshot.data||{}) as WorkspaceData,identity),workspaceKey:configuredWorkspace,updatedAt:record?.updatedAt??null};
      // Large legacy inline files remain intact; gzip the transport without migrating stored data.
      res.vary('Accept-Encoding');
      if(req.acceptsEncodings('gzip')==='gzip'){
        const serialized=JSON.stringify(payload);
        if(serialized.length>16384){const compressed=await compress(serialized,{level:1});res.type('application/json').set('Content-Encoding','gzip').send(compressed);return;}
      }
      res.json(payload);
    } catch { res.status(503).json({error:'Workspace unavailable. Changes have not been saved.'}); }
  });
  app.put('/api/scoped/workspace', async (req,res) => {
    const identity=res.locals.adminIdentity;
    const p=identity.permissions===null?null:parsePermissions(identity.permissions);
    if (identity.permissions!==null&&!p || !mysqlStore) {res.status(403).json({error:'Workspace is unavailable.'});return;}
    try {
      const record=await mysqlStore.read(),version=record?.updatedAt??null;
      if (req.body?.expectedUpdatedAt!==version) {res.status(409).json({error:'Workspace version changed. Retrying against latest records.'});return;}
      const previous=stripLegacyCredentials((record?.snapshot.data||{}) as WorkspaceData);
      let data:WorkspaceData;
      const departments=resolveDepartments(previous.departments,Array.isArray(previous.employees)?previous.employees:[]);
      if(p===null){
        data=applyOwnerPatch({...previous,departments},req.body?.patch);
        if(req.body.patch.replace?.departments!==undefined||req.body.patch.collections?.departments!==undefined)
          validateDepartmentUpdate(departments,data.departments,Array.isArray(previous.employees)?previous.employees:[],Array.isArray(data.entities)?data.entities:[],Array.isArray(previous.stagedImports)?previous.stagedImports:[]);
      }else{
        const patch=structuredClone(req.body?.patch);
        if(!patch||!patch.modules)throw new ScopeViolation('Invalid workspace change.');
        delete patch.modules.readNotifIds;
        data=applyScopedPatch({...previous,departments},patch,p);
      }
      const oldEmployees=Array.isArray(previous.employees)?previous.employees:[],employees=Array.isArray(data.employees)?data.employees:[];
      const squadKey=(e:any)=>e?.status==='Active'&&e.squadId&&e.squadId!=='PENDING'?String(e.squadId).toLowerCase():null;
      const inviteKey=(e:any)=>e?.sourceInviteToken||null;
      // Existing historical duplicates remain intact, but a change may not introduce new duplicates.
      for(const getKey of [squadKey,inviteKey]){
        const counts=(rows:any[])=>{const m=new Map<string,number>();for(const e of rows){const k=getKey(e);if(k)m.set(k,(m.get(k)||0)+1);}return m;};
        const before=counts(oldEmployees);
        for(const [k,count] of counts(employees))if(count>1&&count>(before.get(k)||0))throw new ScopeViolation('Duplicate Squad ID or invitation. No changes were saved.');
      }
      for(const e of employees){
        if(!e||typeof e!=='object')throw Error('Invalid employee.');
        const old=oldEmployees.find((x:any)=>x.id===e.id);
        if(old){
          try{validateRecoveryChanges({salaryAdvances:Array.isArray(old.salaryAdvances)?old.salaryAdvances:[],payslips:Array.isArray(old.payslips)?old.payslips:[]},{salaryAdvances:Array.isArray(e.salaryAdvances)?e.salaryAdvances:[],payslips:Array.isArray(e.payslips)?e.payslips:[]});}
          catch(err){throw new ScopeViolation(err instanceof Error?err.message:'Unable to verify recovery records.');}
        }
        // Server-authoritative exit archive, no destructive schema change.
        if(old){
          if(old.exitHistory!==undefined)e.exitHistory=old.exitHistory;else delete e.exitHistory;
          if(old.portalBlockedRevision!==undefined)e.portalBlockedRevision=old.portalBlockedRevision;else delete e.portalBlockedRevision;
          if(e.status==='Active'&&['Exit In Progress','Resigned','Terminated'].includes(old.status)){
            if(p!==null&&!p.includes('squad.exitInitiate'))throw new ScopeViolation('Permission required to restore an employee.');
            const timestamp=new Date().toISOString(),actor=identity.displayName||identity.username;
            const exitFields=['exitTargetStatus','exitDecisionDate','exitDate','exitReason','exitNotes','exitLetterFileName','exitLetterDataUrl','exitChecklist'];
            e.exitHistory=[...(Array.isArray(old.exitHistory)?old.exitHistory:[]),{id:randomBytes(12).toString('hex'),restoredAt:timestamp,restoredBy:actor,previousStatus:old.status,...Object.fromEntries(exitFields.filter(k=>Object.hasOwn(old,k)).map(k=>[k,old[k]]))}];
            // Retain docs and historical checklist in the archive, but remove live exit dates from payroll calculations.
            for(const k of exitFields.filter(k=>k!=='exitChecklist'))delete e[k];
            const audit={id:randomBytes(12).toString('hex'),timestamp,actor,action:'Restored to Active Squad',section:'Status',details:'Previous exit: '+old.status+'; decision: '+(old.exitDecisionDate||'—')+'; last day: '+(old.exitDate||'—')+'; reason: '+(old.exitReason||'—')+'. Previous records retained.'};
            e.activityLogs=[audit,...(Array.isArray(old.activityLogs)?old.activityLogs:[])];
            // Existing account remains intact but its prior revision cannot log in until the owner explicitly re-enables it.
            const account=await employeeAccounts?.forEmployee(e.id);
            if(account)e.portalBlockedRevision=account.revision;
          }
        }
        if(e.status==='Active'&&(!old||old.status==='Draft'||old.entity!==e.entity||old.department!==e.department)&&!isAssignableDepartment(data.departments||[],data.entities||[],e.entity,e.department))throw new ScopeViolation('Choose an active configured department for this entity.');
      }
      const reads=p===null?req.body.patch.replace?.readNotifIds:req.body.patch.modules?.readNotifIds;
      if(Object.hasOwn(previous,"readNotifIds"))data.readNotifIds=previous.readNotifIds;else delete data.readNotifIds;
      if(reads!==undefined){
        if(!Array.isArray(reads)||reads.length>10000||reads.some((r:unknown)=>typeof r!=='string'||r.length>500))throw Error('Invalid notification IDs.');
        data.notificationReads={...(previous.notificationReads||{}),[identity.username]:reads};
      }
      if(p!==null){
        const logs=Array.isArray(data.workspaceLogs)?data.workspaceLogs:[];
        data.workspaceLogs=[{id:randomBytes(12).toString('hex'),timestamp:new Date().toISOString(),actor:identity.displayName,section:'Workspace',action:'Saved authorized changes',details:'Changes applied through the authorized workspace API.'},...logs];
      }
      data=stripLegacyCredentials(data);
      const snapshot={...(record?.snapshot||{}),schemaVersion:1,workspaceKey:configuredWorkspace,data,exportedAt:new Date().toISOString()};
      const updatedAt=await mysqlStore.writeIfCurrent(JSON.stringify(snapshot),version);
      if(!updatedAt){res.status(409).json({error:'Workspace changed. Retrying against latest records.'});return;}
      res.json({data:visible(data,identity),workspaceKey:configuredWorkspace,updatedAt});
    }catch(err){res.status(err instanceof ScopeViolation?403:400).json({error:err instanceof ScopeViolation?err.message:'Workspace changes rejected. Check data and permissions; no changes were saved.'});}
  });
}

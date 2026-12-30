import type { Express } from 'express';
import { randomBytes } from 'node:crypto';
import { applyScopedPatch, projectWorkspace, ScopeViolation } from '../src/utils/roleScope.ts';
import { parsePermissions } from '../src/utils/rolePermissions.ts';
import type { createMysqlStore } from './mysqlStore.ts';

export function installScopedWorkspace(app: Express, mysqlStore: ReturnType<typeof createMysqlStore>, configuredWorkspace: string){
  // Restricted accounts can never access generic full-workspace backup APIs.
  // Everything is denied by default except scoped workspace and authorized AI.
  app.use('/api', (req, res, next) => {
    const identity = res.locals.adminIdentity;
    if (identity.permissions === null) return next();
    const permissions = parsePermissions(identity.permissions);
    if (!permissions) { res.status(403).json({error:'Invalid role permissions.'}); return; }
    if (req.path === '/scoped/workspace' && ['GET','PUT'].includes(req.method)) return next();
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
  app.get('/api/scoped/workspace', async (_req,res) => {
    const p = parsePermissions(res.locals.adminIdentity.permissions);
    if (!p || !mysqlStore) { res.status(403).json({error:'Scoped workspace is unavailable.'}); return; }
    try {
      const record = await mysqlStore.read();
      if (!record) { res.status(409).json({error:'The Super Admin must push the initial workspace to MySQL first.'}); return; }
      res.json({data:projectWorkspace(record.snapshot.data as Record<string, unknown>,p),workspaceKey:configuredWorkspace,updatedAt:record.updatedAt});
    } catch { res.status(503).json({error:'Unable to load your assigned workspace.'}); }
  });
  app.put('/api/scoped/workspace', async (req,res) => {
    const p=parsePermissions(res.locals.adminIdentity.permissions);
    if (!p || !mysqlStore) {res.status(403).json({error:'Scoped workspace is unavailable.'});return;}
    try {
      const record=await mysqlStore.read();
      if (!record || req.body?.expectedUpdatedAt!==record.updatedAt) {res.status(409).json({error:'Workspace changed. Refresh before editing again.'});return;}
      const data=applyScopedPatch(record.snapshot.data as Record<string, unknown>,req.body?.patch,p);
      const logs=Array.isArray(data.workspaceLogs)?data.workspaceLogs:[];
      data.workspaceLogs=[{id:randomBytes(12).toString('hex'),timestamp:new Date().toISOString(),actor:res.locals.adminIdentity.displayName,section:'Scoped Workspace',action:'Saved authorized changes',details:'Changes applied through role-scoped API.'},...logs].slice(0,2000);
      const stored=await mysqlStore.writeIfCurrent(JSON.stringify({...record.snapshot,data,exportedAt:new Date().toISOString()}),record.updatedAt);
      if(!stored){res.status(409).json({error:'Workspace changed. Refresh before editing again.'});return;}
      res.json({data:projectWorkspace(data,p),workspaceKey:configuredWorkspace,updatedAt:stored});
    }catch(err){res.status(err instanceof ScopeViolation?403:500).json({error:err instanceof ScopeViolation?err.message:'Unable to save assigned workspace.'});}
  });


}

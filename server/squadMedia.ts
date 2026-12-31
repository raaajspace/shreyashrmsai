import express,{type Express,type Request} from 'express';
import {createPool,type RowDataPacket} from 'mysql2/promise';
import {randomUUID} from 'node:crypto';
import {parseHostingerMysqlUrl} from './mysqlStore.ts';
export const MEDIA_TABLE='hrms_squad_media_v2';
export const MAX_MEDIA_BYTES=15_000_000;
const validId=(v:any)=>typeof v==='string'&&/^[0-9a-f-]{36}$/.test(v);
export function verifyMedia(bytes:Buffer,mime:string){
 if(bytes.length<12||bytes.length>MAX_MEDIA_BYTES)return false;
 if(mime==='image/jpeg')return bytes[0]===255&&bytes[1]===216&&bytes[2]===255;
 if(mime==='image/png')return bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
 if(mime==='image/webp')return bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WEBP';
 if(mime==='video/mp4')return bytes.toString('ascii',4,8)==='ftyp';
 if(mime==='video/webm')return bytes.subarray(0,4).equals(Buffer.from([26,69,223,163]));
 return false;
}
type MediaRow=RowDataPacket&{id:string;owner:string;mime:string;bytes:Buffer};
export function createSquadMedia(url:string|undefined,workspace:string){
 const config=parseHostingerMysqlUrl(url);if(!config||!/^[a-zA-Z0-9_-]{1,64}$/.test(workspace))return null;
 const db=createPool(config);let ready:Promise<void>|undefined;
 const ensure=()=>ready??=db.query('CREATE TABLE IF NOT EXISTS '+MEDIA_TABLE+' (workspace_key VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL, id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL, owner VARCHAR(191) COLLATE utf8mb4_bin NOT NULL, mime VARCHAR(32) NOT NULL, bytes LONGBLOB NOT NULL, created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY(workspace_key,id), KEY media_owner(workspace_key,owner)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4').then(()=>undefined).catch(e=>{ready=undefined;throw e});
 return {
  async upload(owner:string,mime:string,bytes:Buffer){
   if(!verifyMedia(bytes,mime))throw Error('Invalid or unsupported media file.');
   await ensure();const conn=await db.getConnection();const lock='squad-media:'+workspace.slice(0,50);let acquired=false;
   try{const [l]=await conn.query<RowDataPacket[]>('SELECT GET_LOCK(?,5) AS ok',[lock]);acquired=Number(l[0]?.ok)===1;if(!acquired)throw Error('Media is busy; retry.');
    const [q]=await conn.execute<RowDataPacket[]>('SELECT COALESCE(SUM(OCTET_LENGTH(bytes)),0) AS total, COUNT(*) AS files FROM '+MEDIA_TABLE+' WHERE workspace_key=?',[workspace]);if(Number(q[0]?.total)+bytes.length>500_000_000||Number(q[0]?.files)>=2000)throw Error('Workspace media quota reached.');
    const id=randomUUID();await conn.execute('INSERT INTO '+MEDIA_TABLE+' (workspace_key,id,owner,mime,bytes) VALUES (?,?,?,?,?)',[workspace,id,owner,mime,bytes]);return {id,mime};
   }finally{try{if(acquired)await conn.query('SELECT RELEASE_LOCK(?)',[lock]);}finally{conn.release();}}
  },
  async metadata(id:string){if(!validId(id))return null;await ensure();const [r]=await db.execute<MediaRow[]>('SELECT id,owner,mime FROM '+MEDIA_TABLE+' WHERE workspace_key=? AND id=?',[workspace,id]);return r[0]||null;},
  async get(id:string){if(!validId(id))return null;await ensure();const [r]=await db.execute<MediaRow[]>('SELECT id,owner,mime,bytes FROM '+MEDIA_TABLE+' WHERE workspace_key=? AND id=?',[workspace,id]);return r[0]||null;}
 };
}
export type MediaStore=ReturnType<typeof createSquadMedia>;
export function installSquadMedia(app:Express,media:MediaStore,authenticate:(req:Request)=>Promise<any>,mayRead:(session:any,id:string)=>Promise<boolean>){
 app.post('/api/employee/squad-media',express.raw({type:['image/jpeg','image/png','image/webp','video/mp4','video/webm'],limit:MAX_MEDIA_BYTES}),async(req,res)=>{
  try{const s=await authenticate(req);if(!s){res.sendStatus(401);return;}if(!media){res.status(503).json({error:'Media storage not configured.'});return;}
   const mime=req.get('Content-Type')?.split(';')[0]||'';if(!Buffer.isBuffer(req.body)||!verifyMedia(req.body,mime)){res.status(400).json({error:'Choose a supported image or video under 15 MB.'});return;}
   res.json(await media.upload(s.e.id,mime,req.body));
  }catch{res.status(503).json({error:'Media upload unavailable or quota reached.'});}
 });
 app.get('/api/employee/squad-media/:id',async(req,res)=>{
  try{const s=await authenticate(req);if(!s){res.sendStatus(401);return;}if(!media){res.sendStatus(503);return;}const id=req.params.id;
   const meta=await media.metadata(id);if(!meta||(meta.owner!==s.e.id&&!await mayRead(s,id))){res.sendStatus(404);return;}
   const row=await media.get(id);if(!row){res.sendStatus(404);return;}
   res.set({'Content-Type':row.mime,'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Accept-Ranges':'bytes'});
   const range=req.get('Range');if(range){const m=/^bytes=(\d*)-(\d*)$/.exec(range);const len=row.bytes.length;if(!m||(!m[1]&&!m[2])){res.status(416).set('Content-Range','bytes */'+len).end();return;}
    let start=m[1]?Number(m[1]):Math.max(0,len-Number(m[2])),end=m[1]&&m[2]?Math.min(len-1,Number(m[2])):len-1;
    if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start>end||start<0||start>=len){res.status(416).set('Content-Range','bytes */'+len).end();return;}
    res.status(206).set('Content-Range','bytes '+start+'-'+end+'/'+len).send(row.bytes.subarray(start,end+1));return;}
   res.send(row.bytes);
  }catch{res.sendStatus(503);}
 });
}

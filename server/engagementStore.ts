import {createPool,type RowDataPacket} from 'mysql2/promise';
import {parseHostingerMysqlUrl} from './mysqlStore.ts';

export const ENGAGEMENT_TABLES=['hrms_engagement_records_v1','hrms_engagement_locks_v1'];
export type RecordData=Record<string,any>;
export type Records=Record<string,Record<string,RecordData>>;
export interface EngagementStore {
 read():Promise<Records>;
 transact<T>(fn:(records:Records)=>T):Promise<T>;
}
export function collection(s:Records,k:string){return s[k]??(s[k]=Object.create(null));}
export function createEngagementStore(url:string|undefined,workspace:string):EngagementStore|null{
 const config=parseHostingerMysqlUrl(url);
 if(!config||!/^[a-zA-Z0-9_-]{1,64}$/.test(workspace))return null;
 const db=createPool(config);let ready:Promise<void>|undefined;
 const ensure=()=>ready??=(async()=>{
  await db.query('CREATE TABLE IF NOT EXISTS hrms_engagement_locks_v1 (workspace_key VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY) ENGINE=InnoDB');
  await db.query('CREATE TABLE IF NOT EXISTS hrms_engagement_records_v1 (workspace_key VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL, collection VARCHAR(40) CHARACTER SET ascii COLLATE ascii_bin NOT NULL, record_id VARCHAR(191) CHARACTER SET ascii COLLATE ascii_bin NOT NULL, payload JSON NOT NULL, PRIMARY KEY(workspace_key,collection,record_id)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4');
 })().catch(e=>{ready=undefined;throw e;});
 const parse=(rows:RowDataPacket[]):Records=>{
  const data:Records=Object.create(null);
  for(const r of rows)collection(data,r.collection)[r.record_id]=typeof r.payload==='string'?JSON.parse(r.payload):r.payload;
  return data;
 };
 const sql='SELECT collection,record_id,payload FROM hrms_engagement_records_v1 WHERE workspace_key=?';
 return {
  async read(){await ensure();const [rows]=await db.execute<RowDataPacket[]>(sql,[workspace]);return parse(rows);},
  async transact(fn){
   await ensure();const conn=await db.getConnection();
   try{
    await conn.beginTransaction();
    await conn.execute('INSERT IGNORE INTO hrms_engagement_locks_v1(workspace_key) VALUES (?)',[workspace]);
    await conn.execute('SELECT workspace_key FROM hrms_engagement_locks_v1 WHERE workspace_key=? FOR UPDATE',[workspace]);
    const [rows]=await conn.execute<RowDataPacket[]>(sql,[workspace]);
    const before=parse(rows),state=structuredClone(before);
    const result=fn(state);
    // Write only changed/new records. No DELETE, no existing HRMS table writes.
    for(const [group,records] of Object.entries(state))for(const [id,record] of Object.entries(records)){
     const payload=JSON.stringify(record);
     if(payload===JSON.stringify(before[group]?.[id]))continue;
     if(Buffer.byteLength(payload)>8_000_000)throw Error('Record storage limit reached.');
     await conn.execute('INSERT INTO hrms_engagement_records_v1(workspace_key,collection,record_id,payload) VALUES (?,?,?,?) ON DUPLICATE KEY UPDATE payload=VALUES(payload)',[workspace,group,id,payload]);
    }
    await conn.commit();return result;
   }catch(e){await conn.rollback();throw e;}finally{conn.release();}
  }
 };
}

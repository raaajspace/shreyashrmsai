import { createPool, type PoolOptions, type RowDataPacket, type ResultSetHeader } from 'mysql2/promise';
import { parseHostingerMysqlUrl } from './mysqlStore.ts';
export const EMPLOYEE_TABLE = 'hrms_employee_accounts';
export type EmployeeAccount = {employeeId:string;username:string;salt:string;hash:string;enabled:boolean;revision:string};
export interface EmployeeAccounts {
  find(username:string):Promise<EmployeeAccount|null>;
  forEmployee(id:string):Promise<EmployeeAccount|null>;
  list():Promise<Pick<EmployeeAccount,'employeeId'|'username'|'enabled'|'revision'>[]>;
  save(account:EmployeeAccount,expectedRevision:string|null):Promise<boolean>;
}
export function createEmployeeAccounts(url:string|undefined,workspace:string):EmployeeAccounts|null{
  const config:PoolOptions|null=parseHostingerMysqlUrl(url);
  if(!config||! /^[a-zA-Z0-9_-]{1,64}$/.test(workspace))return null;
  const db=createPool(config);
  let ready:Promise<void>|undefined;
  const ensure=()=>ready??=(db.query({sql:'CREATE TABLE IF NOT EXISTS '+EMPLOYEE_TABLE+' (workspace_key VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL, employee_id VARCHAR(191) COLLATE utf8mb4_bin NOT NULL, username VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL, salt CHAR(64) NOT NULL, hash CHAR(128) NOT NULL, enabled TINYINT NOT NULL, revision CHAR(64) NOT NULL, PRIMARY KEY (workspace_key,employee_id), UNIQUE KEY employee_login (workspace_key,username)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4',timeout:10000}).then(()=>undefined).catch(e=>{ready=undefined;throw e;}));
  const get=async(column:'username'|'employee_id',value:string)=>{
    await ensure();
    const [rows]=await db.execute<RowDataPacket[]>({sql:'SELECT employee_id AS employeeId,username,salt,hash,enabled,revision FROM '+EMPLOYEE_TABLE+' WHERE workspace_key=? AND '+column+'=? LIMIT 1',timeout:10000},[workspace,value]);
    return rows[0]?{...rows[0],enabled:Boolean(rows[0].enabled)} as EmployeeAccount:null;
  };
  return {find:u=>get('username',u),forEmployee:id=>get('employee_id',id),async list(){
    await ensure();
    const [rows]=await db.execute<RowDataPacket[]>({sql:'SELECT employee_id AS employeeId,username,enabled,revision FROM '+EMPLOYEE_TABLE+' WHERE workspace_key=?',timeout:10000},[workspace]);
    return rows.map(r=>({employeeId:String(r.employeeId),username:String(r.username),enabled:Boolean(r.enabled),revision:String(r.revision)}));
  },async save(a,expected){
    await ensure();
    try{
      if(expected===null){await db.execute({sql:'INSERT INTO '+EMPLOYEE_TABLE+' (workspace_key,employee_id,username,salt,hash,enabled,revision) VALUES (?,?,?,?,?,?,?)',timeout:10000},[workspace,a.employeeId,a.username,a.salt,a.hash,Number(a.enabled),a.revision]);return true;}
      const [r]=await db.execute<ResultSetHeader>({sql:'UPDATE '+EMPLOYEE_TABLE+' SET username=?,salt=?,hash=?,enabled=?,revision=? WHERE workspace_key=? AND employee_id=? AND revision=?',timeout:10000},[a.username,a.salt,a.hash,Number(a.enabled),a.revision,workspace,a.employeeId,expected]);
      return r.affectedRows===1;
    }catch(e){if((e as any).code==='ER_DUP_ENTRY')return false;throw e;}
  }};
}

import 'server-only';
import {queryParams,transaction} from './db';
import {cloudToken,dispatchCloud} from './note-cloud-github';
import {bindCloud,cloudAvailable,cloudNotes,reserveCloud,runnerEvent,type Sql} from './note-cloud-store';
import {HttpError} from './validation';
import type {PoolClient} from 'pg';

function session(client?:PoolClient):Sql{
 return (sql,values)=>queryParams(sql,values,client);
}
export async function listNotes(isAdmin:boolean){
 const sql=session();
 if(isAdmin && cloudToken() && await cloudAvailable(sql))return cloudNotes(sql);
 return sql('SELECT * FROM bmt.development_note ORDER BY id DESC');
}
export async function startCloud(actor:number,body:Record<string,unknown>){
 const token=cloudToken();
 if(!token||!await cloudAvailable(session()))
  throw new HttpError(503,'Chưa cấu hình GitHub Actions hoặc migration 088 cho Codex.');
 const job=await transaction(tx=>reserveCloud(session(tx),actor,body));
 let run:string;
 try{
  run=await dispatchCloud(job,token);
 }catch(error){
  await bindCloud(session(),job,null);
  if(error instanceof HttpError)throw error;
  throw new HttpError(502,'Chưa xác nhận được lần chạy GitHub Actions. Vui lòng tải lại.');
 }
 await bindCloud(session(),job,run);
 return {queued:true};
}
export function handleRunner(identity:{run:string},body:Record<string,unknown>){
 return transaction(tx=>runnerEvent(session(tx),identity,body));
}

import {randomUUID} from 'node:crypto';
import {HttpError} from './validation.ts';
import {runsUrl} from './note-cloud-github.ts';

export type Sql=(sql:string,values?:Array<string|number|null>)=>Promise<Record<string,any>[]>;
type Input=Record<string,unknown>;
const active="state IN ('queued','running','testing')";
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
function conflict():never{throw new HttpError(409,'Yêu cầu hoặc tiến độ đã thay đổi. Hãy tải lại trước khi tiếp tục.');}

export async function cloudAvailable(sql:Sql){
 const [row]=await sql(`SELECT to_regclass('bmt.note_cloud_run') IS NOT NULL
   AND coalesce(has_function_privilege(to_regprocedure('bmt.advance_note(integer,integer,text)'),'EXECUTE'),false) AS ok`);
 return !!row.ok;
}

// Admin projection only. Old results never apply to a manually edited request.
export async function cloudNotes(sql:Sql){
 const rows=await sql(`SELECT n.*,j.id AS job,j.kind,j.state,j.run_id,j.result,j.source_sha,
   j.expires_at<=now() AS expired
   FROM bmt.development_note n LEFT JOIN LATERAL (
    SELECT * FROM bmt.note_cloud_run WHERE note_id=n.id AND revision=n.revision
    ORDER BY created_at DESC LIMIT 1
   ) j ON true ORDER BY n.id DESC`);
 return rows.map(({job,kind,state,run_id,result,source_sha,expired,...note})=>{
  const timedOut=expired&&['queued','running','testing'].includes(state);
  return {...note,cloud:job?{
   id:job,kind,state:timedOut?'failed':state,sha:source_sha,
   result:timedOut?'Đã quá thời gian chờ. Hãy kiểm tra lần chạy trước khi thử lại.':result,
   url:run_id?runsUrl+run_id:null
  }:null};
 });
}

async function admin(sql:Sql,actor:number){
 if(!(await sql('SELECT 1 FROM bmt.userinfo2 WHERE id=$1 AND admin=1 AND user_yn=1',[actor])).length)
  throw new HttpError(403,'Chỉ quản trị viên đang hoạt động được chạy Codex.');
}
async function lockNote(sql:Sql,id:number,revision:number){
 const [note]=await sql('SELECT * FROM bmt.development_note WHERE id=$1 FOR UPDATE',[id]);
 if(!note||note.revision!==revision||!['Tạo mới','Đang xử lý'].includes(note.status))conflict();
 const last=note.progress.at(-1);
 return {id,revision,content:String(note.content),stage:last?.revision===revision?last.stage:''};
}

// The caller holds one transaction for each reservation or runner event.
// Lock the note before its run everywhere, including when a member edits it.
export async function reserveCloud(sql:Sql,actor:number,b:Input){
 await admin(sql,actor);
 if(![b.id,b.revision].every(v=>typeof v==='number'&&Number.isInteger(v)&&v>0&&v<=2147483647) ||
    (b.kind!=='analysis'&&b.kind!=='coding'))throw new HttpError(400,'Yêu cầu chạy Codex không hợp lệ.');
 const note=await lockNote(sql,b.id as number,b.revision as number);
 await sql(`UPDATE bmt.note_cloud_run SET state='failed',result='Yêu cầu đã thay đổi hoặc quá hạn.'
   WHERE note_id=$1 AND `+active+' AND (revision<>$2 OR expires_at<=now())',[note.id,note.revision]);
 const [last]=await sql(`SELECT * FROM bmt.note_cloud_run WHERE note_id=$1 AND revision=$2
   ORDER BY created_at DESC LIMIT 1`,[note.id,note.revision]);
 if(last&&['queued','running','testing'].includes(last.state))
  throw new HttpError(409,'Codex đang xử lý yêu cầu này.');
 if(b.kind==='coding'){
  if(note.stage!=='review'||last?.state!=='review'||last.kind!=='analysis'||
     !last.result||b.approvedProposal!==last.id)conflict();
 }else if(!['','review','blocked'].includes(note.stage) &&
    !(last?.state==='failed'&&['analysis','coding','testing'].includes(note.stage)))conflict();

 // Serialize only this short cost check, never the GitHub request.
 await sql("SELECT pg_advisory_xact_lock(hashtext('bmt_note_cloud_quota'))");
 const [quota]=await sql("SELECT count(*) AS total FROM bmt.note_cloud_run WHERE created_at>now()-interval '1 hour'");
 if(Number(quota.total)>=12)throw new HttpError(429,'Đã đạt giới hạn 12 lượt Codex trong một giờ. Vui lòng thử lại sau.');
 const job=randomUUID();
 await sql(`INSERT INTO bmt.note_cloud_run(id,note_id,revision,actor_id,kind,proposal)
   VALUES($1,$2,$3,$4,$5,$6)`,[job,note.id,note.revision,actor,b.kind,b.kind==='coding'?last.id:null]);
 return job;
}

export async function bindCloud(sql:Sql,job:string,run:string|null){
 const rows=await sql(`UPDATE bmt.note_cloud_run SET run_id=$2,
   state=CASE WHEN $2::text IS NULL THEN 'failed' ELSE 'queued' END,
   result=CASE WHEN $2::text IS NULL THEN 'Không khởi chạy được GitHub Actions. Kiểm tra cấu hình và thử lại.' END
   WHERE id=$1 AND state='queued' AND run_id IS NULL RETURNING id`,[job,run]);
 if(rows.length!==1)conflict();
}

export async function runnerEvent(sql:Sql,identity:{run:string},body:Input){
 // OIDC identifies the private workflow. Its trusted callback reports the checked-out public source.
 const {job,event,source}=body;
 if(typeof source!=='string'||!/^[0-9a-f]{40}$/.test(source))throw new HttpError(400,'Mã nguồn không hợp lệ.');
 if(typeof job!=='string'||!uuid.test(job))throw new HttpError(400,'Mã lần chạy không hợp lệ.');
 const [ref]=await sql('SELECT note_id,revision FROM bmt.note_cloud_run WHERE id=$1 AND run_id=$2',[job,identity.run]);
 if(!ref)conflict();
 const note=await lockNote(sql,ref.note_id,ref.revision);
 const [item]=await sql(`SELECT * FROM bmt.note_cloud_run WHERE id=$1 AND revision=$2 AND expires_at>now()
   AND `+active+' FOR UPDATE',[job,note.revision]);
 if(!item||item.source_sha&&item.source_sha!==source)conflict();
 await admin(sql,item.actor_id);
 let revision=note.revision;
 async function advance(stage:string){
  const [row]=await sql('SELECT revision FROM bmt.advance_note($1,$2,$3)',[ref.note_id,revision,stage]);
  revision=row.revision;
 }
 async function save(state:string,result:string|null){
  await sql(`UPDATE bmt.note_cloud_run SET revision=$2,state=$3,result=$4,source_sha=$5 WHERE id=$1`,
   [job as string,revision,state,result,source as string]);
 }
 if(event==='start'&&item.state==='queued'){
  let proposal:string|undefined;
  if(item.kind==='coding'){
   const [plan]=await sql(`SELECT result,source_sha FROM bmt.note_cloud_run
     WHERE id=$1 AND note_id=$2 AND revision=$3 AND state='review'`,[item.proposal,note.id,revision]);
   if(!plan||note.stage!=='review')conflict();
   if(plan.source_sha!==source){
    await save('failed','Mã nguồn đã thay đổi sau khi phân tích. Hãy phân tích lại trước khi chốt.');
    return {stopped:true};
   }
   proposal=plan.result;
   await advance('coding');
  }else{
   if(!note.stage)await advance('received');
   if(['coding','testing'].includes(note.stage))await advance('blocked');
   if(note.stage!=='analysis')await advance('analysis');
  }
  await save('running',null);
  return {kind:item.kind,id:note.id,content:note.content,proposal};
 }
 if(event==='failed'){
  if(item.state!=='queued'&&item.kind==='coding')await advance('blocked');
  await save('failed','Lần chạy chưa thành công. Xem nhật ký GitHub Actions để biết chi tiết.');
 }else if(event==='generated'&&item.state==='running'){
  if(typeof body.result!=='string'||!body.result.trim()||body.result.length>12000||body.result.includes('\0'))
   throw new HttpError(400,'Kết quả không hợp lệ.');
  const stage=item.kind==='analysis'?'review':'testing';
  await advance(stage);
  await save(stage,body.result.trim());
 }else if(event==='passed'&&item.state==='testing'&&item.kind==='coding'){
  await advance('ready');
  await save('ready',item.result);
 }else conflict();
 return {ok:true};
}

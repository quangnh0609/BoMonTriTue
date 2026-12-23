// Run from the cloud checkout. No deployment or code execution from note content.
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import {parseEnv} from 'node:util';

const gates=new Map([
 ['received',''],['analysis',''],['review',''],['coding','--approved'],
 ['testing',''],['blocked',''],['ready','--tests-passed'],
 ['deploying','--deploy-requested'],['deploy_failed',''],['done','--live-confirmed']
]);
class UsageError extends Error {}
function requireInput(ok,message){
 if(!ok)throw new UsageError(message);
}

export function parseArgs(argv){
 const [action,...args]=argv;
 if(action==='check'&&!args.length)return {action};
 if(action==='list'){
  requireInput(args.every(id=>/^[1-9]\d{0,9}$/.test(id)&&Number(id)<=2147483647),'Dùng list hoặc list 12 15.');
  return {action,ids:args.map(Number)};
 }
 requireInput(action==='advance','Dùng check, list [ID...] hoặc advance STEP ID@REV ...');
 const stage=args.shift();
 requireInput(gates.has(stage),'Bước xử lý không hợp lệ.');
 const gate=gates.get(stage);
 if(gate)requireInput(args.pop()===gate,'Thiếu xác nhận '+gate);
 requireInput(args.length>0,'Cần chỉ rõ ID@REV cho từng ghi chú.');
 const refs=args.map(ref=>{
  requireInput(/^[1-9]\d{0,9}@[1-9]\d{0,9}$/.test(ref),'Mỗi ghi chú cần đúng ID@REV.');
  const [id,revision]=ref.split('@').map(Number);
  requireInput(id<=2147483647&&revision<=2147483647,'ID hoặc phiên bản không hợp lệ.');
  return {id,revision};
 }).sort((a,b)=>a.id-b.id);
 requireInput(new Set(refs.map(r=>r.id)).size===refs.length,'ID bị lặp.');
 return {action,stage,refs};
}

export async function execute(db,request){
 const {action,ids,refs,stage}=request;
 const query=async(sql,params=[])=> (await db.query(sql,params)).rows;
 await db.query(action==='advance'?'BEGIN':'BEGIN READ ONLY');
 try{
  await db.query("SET LOCAL lock_timeout='3s'");
  const [state]=await query(`SELECT
    to_regclass('bmt_production.development_note') IS NOT NULL AS notes,
    to_regprocedure('bmt_production.advance_note(integer,integer,text)') IS NOT NULL AS progress,
    coalesce(has_function_privilege(to_regprocedure('bmt_production.advance_note(integer,integer,text)'),'EXECUTE'),false) AS allowed`);
  requireInput(state.notes,'Chưa tìm thấy bảng ghi chú của ứng dụng.');
  const result={schema:'bmt_production',progressAvailable:state.progress&&state.allowed,
    reason:!state.progress?'migration-086':!state.allowed?'missing-execute':null};
  if(action==='list'){
   result.notes=await query(`SELECT id,revision,status,author_name,created_at,content,
      CASE WHEN (to_jsonb(n)->'progress'->-1->>'revision')::integer=revision
        THEN to_jsonb(n)->'progress'->-1 END AS milestone
     FROM bmt_production.development_note n
     WHERE ${ids.length?'id=ANY($1::integer[])':"status IN ('Tạo mới','Đang xử lý')"}
     ORDER BY id`,ids.length?[ids]:[]);
  }else if(action==='advance'){
   requireInput(state.progress,'Cần migration 086 để ghi tiến độ. Chưa cập nhật ghi chú nào.');
   requireInput(state.allowed,'Kết nối hiện tại không có quyền cập nhật tiến độ.');
   result.updated=[];
   for(const {id,revision} of refs){
    const [saved]=await query(`SELECT id,revision,status,progress->-1 AS milestone
      FROM bmt_production.advance_note($1::integer,$2::integer,$3::text)`,[id,revision,stage]);
    requireInput(saved?.revision===revision+1&&saved.milestone?.stage===stage,'Cần kiểm tra lại ghi chú #'+id);
    result.updated.push(saved);
   }
  }
  await db.query('COMMIT');
  return result;
 }catch(e){await db.query('ROLLBACK').catch(()=>{});throw e;}
}

async function main(){
 const request=parseArgs(process.argv.slice(2));
 const manifest=resolve('package.json');
 requireInput(JSON.parse(await readFile(manifest,'utf8')).name==='bomontritue-cloud','Chạy trong thư mục BoMonTriTue/Program/cloud.');
 const env=parseEnv(await readFile('.env.local','utf8'));
 requireInput(env.BMT_SCHEMA==='bmt_production','Cần kiểm tra BMT_SCHEMA trong .env.local.');
 const url=new URL(env.DATABASE_URL);
 requireInput(url.protocol==='postgresql:'&&url.hostname.endsWith('.neon.tech')&&url.pathname==='/neondb','Đích Neon không khớp cấu hình dự án.');
 url.searchParams.set('sslmode','verify-full');
 const pg=createRequire(manifest)('pg');
 pg.types.setTypeParser(1114,s=>s);
 const client=new pg.Client({connectionString:url.toString(),connectionTimeoutMillis:12000,statement_timeout:15000});
 try{
  await client.connect();
  console.log(JSON.stringify(await execute(client,request),null,2));
 }finally{await client.end();}
}
if(import.meta.main)main().catch(e=>{
 const message=e instanceof UsageError||e.code==='P0001'?e.message:
  'Không xác nhận được thao tác ('+(e.code||e.name)+'). Kiểm tra kết nối, quyền và đọc lại trước khi thử tiếp.';
 console.error(message);
 process.exitCode=1;
});

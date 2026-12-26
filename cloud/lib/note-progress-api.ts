import {createHash} from 'node:crypto';
import {parseArgs} from '../skills/bmt-notes/scripts/args.mjs';

type Sql=(sql:string,values?:unknown[])=>Promise<Record<string,any>[]>;
const reply=(status:number,value?:unknown)=>new Response(value===undefined?null:JSON.stringify(value),{
 status,headers:{'Cache-Control':'private, no-store','Content-Type':'application/json'}
});

// No session cookies, arbitrary queries, note editing, or deployment execution.
export async function progressResponse(req:Request,sql:Sql){
 const auth=/^Bearer (bmt_[A-Za-z0-9_-]{43})$/.exec(req.headers.get('authorization')||'');
 if(!auth)return reply(401);
 if(req.headers.get('content-type')?.split(';')[0]!=='application/json')return reply(415);
 const length=Number(req.headers.get('content-length'));
 if(!Number.isSafeInteger(length)||length<1||length>512)return reply(413);
 try{
  const digest=createHash('sha256').update(auth[1]).digest('hex');
  const [access]=await sql('SELECT 1 FROM bmt.note_progress_access WHERE enabled AND token_sha256=$1',[digest]);
  if(!access)return reply(401);
  const args=await req.json().catch(()=>null);
  if(!Array.isArray(args)||args.length>4||args.some(a=>typeof a!=='string'))return reply(400);
  let command;
  try{command=parseArgs(args);}catch{return reply(400);}
  const meta={schema:'bmt_production',progressAvailable:true,reason:null};
  if(command.action==='check'){
   const [state]=await sql(`SELECT has_table_privilege('bmt.development_note','SELECT')
    AND has_function_privilege('bmt.advance_note(integer,integer,text)','EXECUTE') AS allowed`);
   return state?.allowed?reply(200,meta):reply(503);
  }
  if(command.action==='list'&&command.ids?.length===1){
   const notes=await sql(`SELECT id,revision,status,content,
     CASE WHEN (progress->-1->>'revision')::integer=revision THEN progress->-1 END AS milestone
     FROM bmt.development_note WHERE id=$1`,[command.ids[0]]);
   return reply(200,{...meta,notes});
  }
  if(command.action!=='advance'||command.refs?.length!==1||
    !['received','analysis','review','coding','testing','blocked','ready','deploying','deploy_failed','done'].includes(command.stage))return reply(403);
  const {id,revision}=command.refs[0];
  // The existing function locks the note, checks the revision and enforces the state machine.
  const updated=await sql(`SELECT id,revision,status,progress->-1 AS milestone
   FROM bmt.advance_note($1::integer,$2::integer,$3::text)`,[id,revision,command.stage]);
  return reply(200,{...meta,updated});
 }catch(error){
  return reply((error as {code?:string})?.code==='P0001'?409:503);
 }
}

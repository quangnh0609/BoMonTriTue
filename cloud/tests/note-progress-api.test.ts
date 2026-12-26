import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash,randomBytes} from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
import {progressResponse} from '../lib/note-progress-api.ts';
import {remoteNotes} from '../skills/bmt-notes/scripts/notes.mjs';

test('Codex HTTP helper authenticates one note and enforces production transition boundaries',async()=>{
 const db=new PGlite();
 const token='bmt_'+randomBytes(32).toString('base64url');
 const sql=async(q:string,v:unknown[]=[])=> (await db.query<Record<string,any>>(q,v)).rows;
 const call=async(args:unknown,key=token)=>{
  const body=JSON.stringify(args);
  return progressResponse(new Request('https://bo-mon-tri-tue.vercel.app/api/note-progress',{
   method:'POST',headers:{'content-type':'application/json','content-length':String(Buffer.byteLength(body)),authorization:'Bearer '+key},body
  }),sql);
 };
 try{
  for(const name of ['001-schema','085-development-notes','086-note-progress','087-lock-completed-notes','089-note-progress-access'])
   await db.exec(await readFile('migration/neon/'+name+'.sql','utf8'));
  await db.exec(`INSERT INTO bmt.development_note(author_id,author_name,content,status)
    VALUES (1,'Hidden','Question','Tạo mới'),(1,'Test','Closed','Hoàn thành')`);
  assert.equal((await call(['check'])).status,401);
  await sql('INSERT INTO bmt.note_progress_access(token_sha256) VALUES ($1)',[createHash('sha256').update(token).digest('hex')]);
  assert.equal((await call(['check'],'bmt_'+'x'.repeat(43))).status,401);
  assert.equal((await call(['check'])).status,200);
  for(const args of ['list','list 1 2','advance received 1@1 2@1','advance deploy_failed 1@8 2@1'])
   assert.equal((await call(args.split(' '))).status,403,args);
  for(const args of ['list -1','advance done 1@8 2@1 --live-confirmed','advance coding 1@4','advance ready 1@6','bad','advance received 1@0'])
   assert.equal((await call(args.split(' '))).status,400,args);
  const read=async()=>remoteNotes(['list','1'],token,async(url:string|URL|Request,opts?:RequestInit)=>{
   assert.equal(url,'https://bo-mon-tri-tue.vercel.app/api/note-progress');
   assert.equal(opts?.redirect,'error');
   assert.equal(new Headers(opts?.headers).get('authorization'),'Bearer '+token);
   return call(JSON.parse(String(opts?.body)));
  });
  assert.deepEqual((await read()).notes,[{id:1,revision:1,status:'Tạo mới',content:'Question',milestone:null}]);
  for(const args of ['advance received 2@1','advance received 1@2','advance ready 1@1 --tests-passed','advance deploying 1@1 --deploy-requested','advance done 1@1 --live-confirmed','advance deploy_failed 1@1'])
   assert.equal((await call(args.split(' '))).status,409);
  for(const [i,stage] of ['received','analysis','review','coding','testing','ready','deploying','deploy_failed','deploying','done'].entries()){
   const args=['advance',stage,'1@'+(i+1)];
   if(stage==='coding')args.push('--approved');
   if(stage==='ready')args.push('--tests-passed');
   if(stage==='deploying'||stage==='done'){
    assert.equal((await call(args)).status,400);
    args.push(stage==='deploying'?'--deploy-requested':'--live-confirmed');
   }
   const response=await call(args);
   assert.equal(response.status,200);
   assert.equal((await response.json()).updated[0].revision,i+2);
   assert.equal((await read()).notes[0].milestone.stage,stage);
   assert.equal((await call(args)).status,409);
  }
  assert.equal((await read()).notes[0].status,'Hoàn thành');
  assert.equal((await call(['advance','deploy_failed','1@11'])).status,409);
  await sql('UPDATE bmt.note_progress_access SET enabled=false');
  await assert.rejects(read(),/401/);
 }finally{await db.close();}
});

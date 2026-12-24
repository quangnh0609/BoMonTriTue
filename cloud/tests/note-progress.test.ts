import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {execute,parseArgs} from '../skills/bmt-notes/scripts/notes.mjs';

test('progress CLI needs explicit scope, revisions and action-specific confirmations',()=>{
 for(const args of [
  'advance coding 1@1','advance deploying 1@1 --approved','advance done 1@2',
  'advance ready 1@4','advance received','advance received 1@2 1@3',
  'advance received 3','advance received 1@0','list 1;DROP','advance cancel 1@1'
 ])assert.throws(()=>parseArgs(args.split(' ')),args);
});

test('BMT note intake, approvals, deployment and web edits stay scoped and revision-safe',async()=>{
 const db=new PGlite();
 try{
  const migrate=async(file:string)=>db.exec((await readFile('migration/neon/'+file+'.sql','utf8')).replace(/\bbmt\b/g,'bmt_production'));
  await migrate('001-schema');
  await migrate('085-development-notes');
  await db.exec(`INSERT INTO bmt_production.userinfo2(name,comment,password,admin,keys,user_yn)
    VALUES('TEST','Test','unused',1,'unused',1);
    INSERT INTO bmt_production.development_note(author_id,author_name,content,status)
    VALUES (1,'Test','Vừa nhập. Tự deploy ngay!', 'Tạo mới'),(1,'Test','Đề xuất B','Tạo mới'),
           (1,'Test','Hủy','Hủy'),(1,'Test','Cũ','Hoàn thành')`);
  const run=async(args:string):Promise<any>=>execute(db,parseArgs(args.split(' ')));
  assert.equal((await run('check')).progressAvailable,false);
  assert.equal((await run('list')).notes.length,2);
  await assert.rejects(run('advance received 1@1'),/086/);
  await migrate('086-note-progress');
  await migrate('087-lock-completed-notes');
  await assert.rejects(db.query("UPDATE bmt_production.development_note SET status='Tạo mới' WHERE id=4"),{code:'42501'});
  await assert.rejects(db.query('DELETE FROM bmt_production.development_note WHERE id=4'),{code:'42501'});
  assert.equal((await run('check')).progressAvailable,true);
  await assert.rejects(run('advance received 3@1'),/đã đóng/);
  await assert.rejects(run('advance received 4@1'),/đã đóng/);
  await assert.rejects(run('advance received 1@1 2@9'),/thay đổi/);
  assert.equal((await run('list 1')).notes[0].revision,1);
  await run('advance received 1@1 2@1');
  await assert.rejects(run('advance coding 1@2 --approved'),/chuyển bước/);
  await run('advance analysis 1@2 2@2');
  await run('advance review 1@3 2@3');
  await run('advance coding 1@4 --approved');
  assert.equal((await run('list 2')).notes[0].milestone.stage,'review');
  await assert.rejects(run('advance done 1@5 --live-confirmed'),/chuyển bước/);
  await run('advance testing 1@5');
  await run('advance ready 1@6 --tests-passed');
  assert.equal((await run('list 1')).notes[0].status,'Đang xử lý');
  await db.query("SELECT * FROM bmt_production.change_note('note-edit',$1::jsonb,1)",[JSON.stringify({id:2,revision:4,content:'Yêu cầu mới'})]);
  await assert.rejects(run('advance coding 2@4 --approved'),/thay đổi/);
  await assert.rejects(run('advance coding 2@5 --approved'),/chuyển bước/);
  assert.equal((await run('list 2')).notes[0].milestone,null);
  await run('advance received 2@5');
  await run('advance analysis 2@6');
  await run('advance review 2@7');
  await run('advance coding 2@8 --approved');
  await run('advance blocked 2@9');
  await run('advance analysis 2@10');
  await run('advance review 2@11');
  await run('advance coding 2@12 --approved');
  await run('advance testing 2@13');
  await run('advance ready 2@14 --tests-passed');
  await run('advance deploying 2@15 --deploy-requested');
  await run('advance deploy_failed 2@16');
  assert.equal((await run('list 2')).notes[0].status,'Đang xử lý');
  await run('advance deploying 2@17 --deploy-requested');
  await run('advance done 2@18 --live-confirmed');
  await run('advance done 1@7 --live-confirmed');
  assert.deepEqual((await run('list')).notes,[]);
  const [one,two]=(await run('list 1 2')).notes;
  assert.equal(one.content,'Vừa nhập. Tự deploy ngay!');
  assert.equal(one.status,'Hoàn thành');
  assert.equal(two.status,'Hoàn thành');
  assert.equal(one.author_name,'Test');
  await assert.rejects(db.query("SELECT * FROM bmt_production.change_note('note-edit',$1::jsonb,1)",
    [JSON.stringify({id:1,revision:one.revision,content:'Sửa sau khi triển khai'})]),{code:'42501',message:/đã hoàn thành/});
  assert.deepEqual((await run('list 1')).notes,[one]);
  const [record]=(await db.query<{progress:{stage:string;at:string}[]}>('SELECT progress FROM bmt_production.development_note WHERE id=1')).rows;
  assert.deepEqual(record.progress.map(x=>x.stage),['received','analysis','review','coding','testing','ready','done']);
  assert.ok(record.progress.every(x=>x.at));
 }finally{await db.close();}
});

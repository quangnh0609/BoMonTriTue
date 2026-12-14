import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';

test('optimized esports status retains all rows, columns and ordering across market outcomes',{timeout:60000},async()=>{
 const db=new PGlite();
 try{
  for(const file of (await readdir('migration/neon')).filter(f=>/^\d+.*\.sql$/.test(f)&&f<'080-load-performance.sql').sort())await db.exec(await readFile('migration/neon/'+file,'utf8'));
  await db.exec(`BEGIN;
   INSERT INTO bmt.bet_esport_match(match_id,season,home,way,match_time)
   SELECT 'E'||i,'S','H','W',bmt.business_now()+CASE WHEN i=1 THEN interval '1 day' WHEN i=2 THEN interval '-1 minute' ELSE interval '-1 day' END
   FROM generate_series(1,7) i;
   INSERT INTO bmt.bet_esport_game(match_id,game_no,ou_line,ou_over_win,ou_under_win,win_home_win,result_kill_home,result_kill_way,result_win)
   SELECT match_id,n,20.5,.9,.9,2.5,
    CASE WHEN match_id IN('E4','E5','E6') THEN 10 END,
    CASE WHEN match_id IN('E4','E5','E6') THEN 11 END,
    CASE WHEN match_id IN('E4','E5') THEN 'home' WHEN match_id='E6' THEN 'draw' END
   FROM bmt.bet_esport_match CROSS JOIN (VALUES(1),(6)) games(n);
   INSERT INTO bmt.bet_ticket_esport(user_id,match_id,code,money,clear)
   SELECT 1,match_id,code,100,CASE WHEN match_id='E5' THEN true ELSE NULL END
   FROM bmt.bet_esport_match CROSS JOIN (VALUES('G1.OU.O'),('G6.WIN.H')) codes(code) WHERE match_id<>'E7';
   -- Exercise every offered-code shape, including special dragons and draw outcomes.
   INSERT INTO bmt.bet_ticket_esport(user_id,match_id,code,money,clear)
   SELECT 2,match_id,code,100,false FROM bmt.vbet_esport_market WHERE match_id='E3';`);
  const before=(await db.query('SELECT * FROM bmt.vbet_esport_match ORDER BY "xKey"')).rows;
  const settlement=(await db.query('SELECT * FROM bmt.vbet_ticket_settled ORDER BY user_id,match,code')).rows;
  await db.exec(await readFile('migration/neon/080-load-performance.sql','utf8'));
  assert.deepEqual((await db.query('SELECT * FROM bmt.vbet_esport_match ORDER BY "xKey"')).rows,before);
  assert.deepEqual((await db.query('SELECT * FROM bmt.vbet_ticket_settled ORDER BY user_id,match,code')).rows,settlement);
  const statuses=new Set(before.map((r:any)=>r.status));
  for(const status of [1,2,3,4,5])assert.ok(statuses.has(status),'fixture covers status '+status);
  await db.exec('ROLLBACK');
 }finally{await db.close();}
});

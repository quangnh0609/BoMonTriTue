import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {copyBettingSql} from '../lib/copy-betting.ts';
import {ticketXml} from '../lib/validation.ts';

test('copy list shows the football market and line instead of its internal code',{timeout:60000},async()=>{
 const db=new PGlite();
 try{
  for(const file of (await readdir('migration/neon')).filter(f=>/^\d+.*\.sql$/.test(f)).sort())await db.exec(await readFile('migration/neon/'+file,'utf8'));
  await db.exec(`INSERT INTO bmt.bet_code(code,name,part) VALUES ('23','bàn','FT'),('33','chấp bàn','FT');
   INSERT INTO bmt.bet_team(team,team_name,is_active) VALUES ('HOME','Home',true),('AWAY','Away',true);
   INSERT INTO bmt.bet_season(season,season_name,is_active) VALUES ('SEASON','Season',true);
   INSERT INTO bmt.userinfo2(id,name,comment,password,admin,user_yn) VALUES (1,'TEST','Test','test',1,1);`);
  const saved=(await db.query<{data:{match:string}}>(`SELECT bmt.save_match($1::jsonb,1) data`,[JSON.stringify({season:'SEASON',home:'HOME',way:'AWAY',time:'2099-01-01T12:00:00',ft_goal_over_under:'2.75',ft_goal_over_win:'.9',ft_goal_under_win:'.9',ft_goal_handicap:'-.5',ft_goal_home_win:'.9',ft_goal_way_win:'.9'})])).rows[0].data;
  await db.query(`SELECT bmt.save_ticket($1::jsonb,1)`,[JSON.stringify({kind:'football',match:saved.match,details:[{code:'23.O',money:'50000'},{code:'33.W',money:'100000'}]})]);
  const options=(await db.query<{source_code:string|null;code:string;code_name:string;match_name:string;money:string}>(copyBettingSql.replace('@target','$1'),[1])).rows;
  const rows=options.filter(r=>!r.source_code);
  assert.deepEqual(options.filter(r=>r.source_code).map(r=>[r.code,r.source_code,r.money]),[['23.U','23.O','0'],['33.H','33.W','0']]);
  assert.equal(options[1].code_name,'FT. Xỉu 2.75 bàn');
  assert.match(options[2].code_name,/Home -0.50/);
  assert.equal(rows.length,2);
  assert.equal(rows.find(r=>r.code==='23.O')?.code_name,'FT. Tài 2.75 bàn');
  assert.match(rows.find(r=>r.code==='33.W')!.code_name,/^FT\. Away \+0.50\s+bàn$/);
  assert.equal(rows[0].match_name,'Home vs Away');
  assert.equal(rows[0].money,'50000');
  // PostgreSQL NUMERIC(19,4) returns strings; unchanged amounts must pass
  // the same validation used by copy-save before reaching save_ticket.
  assert.doesNotThrow(()=>ticketXml(rows));
  await db.exec(`INSERT INTO bmt.userinfo2(id,name,comment,password,admin,user_yn) VALUES (2,'COPY','Copy','test',0,1)`);
  await db.query(`SELECT bmt.save_ticket($1::jsonb,1)`,[JSON.stringify({kind:'football',match:saved.match,user_id:2,details:rows})]);
  const copied=(await db.query<{code:string;money:string}>(`SELECT code,money FROM bmt.bet_ticket WHERE user_id=2 ORDER BY code`)).rows;
  assert.deepEqual(copied.map(r=>[r.code,Number(r.money)]),[['23',50000],['33',100000]]);
  const esport=(await db.query<{data:{match_id:string}}>(`SELECT bmt.save_esport($1::jsonb,1) data`,[JSON.stringify({season:'SEASON',home:'HOME',way:'AWAY',match_time:'2099-01-02T12:00:00',games:[{ou_line:'20.5',win_home_win:'2.5',win_way_win:'2.5'}]})])).rows[0].data;
  await db.query(`SELECT bmt.save_ticket($1::jsonb,1)`,[JSON.stringify({kind:'esport',match:esport.match_id,details:[{code:'G1.WIN.H',money:'1000'},{code:'G1.OU.U',money:'2000'}]})]);
  const expanded=(await db.query<{code:string;source_code:string}>(copyBettingSql.replace('@target','$1'),[1])).rows;
  assert.deepEqual(expanded.filter(r=>r.code.startsWith('G')&&r.source_code).map(r=>r.code),['G1.OU.O','G1.WIN.W']);
 }finally{await db.close();}
});

import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {clearResultsSql} from '../lib/clear-results.ts';
import {pendingResultsSql} from '../lib/pending-results.ts';
import {ticketReportSql,ticketPermissions} from '../lib/ticket-permissions.ts';
import {championResultSql} from '../lib/champion-result.ts';
import {pendingPlayersSql,settlePlayerSql} from '../lib/settle-player.ts';
import {marketFields} from '../lib/web-market-adapter.ts';
test('PostgreSQL migration and business mutations preserve settlement rules',{timeout:60000},async()=>{
 const db=new PGlite();
 try{
  for(const file of (await readdir('migration/neon')).filter(f=>/^\d+.*\.sql$/.test(f)).sort())await db.exec(await readFile('migration/neon/'+file,'utf8'));
  await db.exec(`INSERT INTO bmt.bet_code(code,name,part) VALUES ('23','Tổng bàn','FT'),('33','Chấp bàn','FT'),('43','Châu Âu','FT'),('71','Giao bóng','');
   INSERT INTO bmt.bet_team(team,team_name,is_active) VALUES ('HOME','Home',true),('AWAY','Away',true);
   INSERT INTO bmt.bet_season(season,season_name,is_active) VALUES ('SEASON','Season',true);
   INSERT INTO bmt.userinfo2(name,comment,password,admin,keys,user_yn) SELECT name,name,h,admin,'x'||right(h,1)||left(h,1)||'xxx',1 FROM (VALUES('ADMIN',1),('MEMBER',0)) v(name,admin) CROSS JOIN (SELECT md5('Fixture!2026') h) pass;`);
  const ids=(await db.query<{id:number;name:string}>('SELECT id,name FROM bmt.userinfo2')).rows;
  const admin=ids.find(r=>r.name==='ADMIN')!.id,member=ids.find(r=>r.name==='MEMBER')!.id;
  const command=async(fn:string,p:unknown,actor=admin)=>(await db.query<Record<string,any>>(`SELECT bmt.${fn}($1::jsonb,$2::integer) data`,[JSON.stringify(p),actor])).rows[0].data;
  const logged=await db.query<Record<string,any>>('SELECT * FROM bmt.bet_login($1,md5($2))',['MEMBER','Fixture!2026']);assert.equal(logged.rows.length,1);
  const base={season:'SEASON',home:'HOME',way:'AWAY',time:'2099-01-01T12:00:00'};
  await db.exec('BEGIN');
  const imported=await command('save_match',{...base,...marketFields([
   {code:'11',name:'H1 corners',bookmaker:'test',line:0,home:.82,away:.92},
   {code:'13',name:'FT corners',bookmaker:'test',line:1,home:.83,away:.93},
   {code:'61',name:'H1 cards',bookmaker:'test',line:-.5,home:.84,away:.94},
   {code:'63',name:'FT cards',bookmaker:'test',line:.5,home:.85,away:.95},
   {code:'22',name:'H2 goals',bookmaker:'test',line:1,home:1,away:1}
  ])});
  const detail=(await db.query<Record<string,any>>('SELECT * FROM bmt.bet_match_total WHERE match=$1',[imported.match])).rows[0];
  assert.ok(Object.keys(detail).filter(k=>k.startsWith('h2_')).every(k=>detail[k]===null));
  assert.equal(Number(detail.ft_conner_home_win),.83);
  assert.equal(Number(detail.ft_card_way_win),.95);
  await command('save_match',{...detail,time:base.time,edit:true});
  assert.deepEqual((await db.query<{code:string}>('SELECT code FROM bmt.bet_match ORDER BY code')).rows.map(r=>r.code),['11','13','61','63','71']);
  const manual=await command('save_match',{...base,time:'2099-02-02',h1_goal_over_under:0,ft_goal_handicap:0,
   h1_card_home_win:.9,h1_card_way_win:.9,ft_conner_home_win:.9,ft_conner_way_win:.9});
  const manualRows=(await db.query<Record<string,any>>('SELECT * FROM bmt.bet_match WHERE match=$1 ORDER BY code',[manual.match])).rows;
  assert.deepEqual(manualRows.map(r=>r.code),['21','33','71']);
  assert.deepEqual([manualRows[0].over_win,manualRows[0].under_win,manualRows[1].home_win,manualRows[1].way_win].map(Number),[.9,.9,.9,.9]);
  await db.exec('ROLLBACK');
  const created=await command('save_match',{...base,ft_goal_over_under:'2.75',ft_goal_over_win:'.9',ft_goal_under_win:'.9',ft_euro_home:'2.5',ft_euro_way:'3',ft_euro_draw:'3'});
  const match=created.match;assert.equal(match,'1');
  assert.equal((await db.query<Record<string,any>>('SELECT user_host FROM bmt.bet_match_total WHERE match=$1',[match])).rows[0].user_host,admin);
  await command('save_ticket',{kind:'football',match,details:[{code:'23.O',money:'1000'},{code:'43.H',money:'1000'}]},member);
  await db.exec('BEGIN');
  await db.query('INSERT INTO bmt.bet_api_football_fixture(match,fixture_id) VALUES($1,12345)',[match]);
  assert.equal((await db.query(pendingResultsSql)).rows.length,0);
  await db.query("UPDATE bmt.bet_match_total SET time=bmt.business_now()-interval '4 hours' WHERE match=$1",[match]);
  await db.exec('SAVEPOINT closed_ticket');
  await assert.rejects(()=>command('save_ticket',{kind:'football',match,details:[{code:'23.O',money:'2000'}]},member),/đã diễn ra/);
  await db.exec('ROLLBACK TO closed_ticket');
  const pending=await db.query<{match:string;fixture_id:number}>(pendingResultsSql);
  assert.equal(pending.rows[0].match,match);
  assert.equal(Number(pending.rows[0].fixture_id),12345);
  await db.query('SELECT bmt.save_result($1,$2::jsonb,$3)',['football',JSON.stringify({match,ft_goal_home:2,ft_goal_way:1}),member]);
  assert.equal((await db.query(pendingResultsSql)).rows.length,0);
  await db.exec('ROLLBACK');
  await db.query<Record<string,any>>('SELECT bmt.save_result($1,$2::jsonb,$3)',['football',JSON.stringify({match,ft_goal_home:'2',ft_goal_way:'1'}),member]);
  const settled=(await db.query<Record<string,any>>('SELECT code,rate_win,money_win,fee FROM bmt.vbet_ticket_settled WHERE user_id=$1',[member])).rows;
  assert.equal(Number(settled.find(r=>r.code==='23')!.money_win),450);
  assert.equal(Number(settled.find(r=>r.code==='23')!.fee),50);
  assert.equal(Number(settled.find(r=>r.code==='43')!.money_win),1500);
  await command('save_match',{...base,match,edit:true,ft_goal_over_under:'2.75',ft_goal_over_win:'.9',ft_goal_under_win:'.9'});
  assert.equal(Number((await db.query<Record<string,any>>('SELECT result_home FROM bmt.bet_match WHERE match=$1 AND code=$2',[match,'23'])).rows[0].result_home),2);
  await assert.rejects(()=>command('save_ticket',{kind:'football',match,details:[{code:'BAD',money:'1000'}]},member));
  const e=await command('save_esport',{...base,match_time:base.time,games:[{ou_line:'20.5',win_home_win:'2.5',win_way_win:'2.5'}]});
  await command('save_ticket',{kind:'esport',match:e.match_id,details:[{code:'G1.WIN.H',money:'1000'}]},member);
  await db.query<Record<string,any>>('SELECT bmt.save_result($1,$2::jsonb,$3)',['esport',JSON.stringify({match:e.match_id,games:[{game_no:1,result_win:'H'}]}),member]);
  assert.equal((await db.query<Record<string,any>>('SELECT result_win FROM bmt.bet_esport_game WHERE match_id=$1',[e.match_id])).rows[0].result_win,'home');
  const profit=(await db.query<Record<string,any>>('SELECT money_win FROM bmt.vbet_ticket_settled WHERE kind=$1 AND user_id=$2',['esport',member])).rows[0];assert.equal(Number(profit.money_win),1500);
  await command('save_esport',{...base,match:e.match_id,edit:true,match_time:base.time,games:[{ou_line:'21.5',win_home_win:'2.5'}]});
  assert.equal((await db.query<Record<string,any>>('SELECT result_win FROM bmt.bet_esport_game WHERE match_id=$1',[e.match_id])).rows[0].result_win,'home');
  const bo=await command('save_esport',{...base,match_time:'2099-01-02T12:00:00',games:[{game_no:6,ou_line:'3.5'}]});
  assert.deepEqual((await db.query<{game_no:number}>('SELECT game_no FROM bmt.bet_esport_game WHERE match_id=$1',[bo.match_id])).rows.map(g=>g.game_no),[6]);
  await command('save_esport',{...base,match:bo.match_id,edit:true,match_time:'2099-01-02T12:00:00',games:[{game_no:3,ou_line:'21.5'},{game_no:6,ou_line:'4.5'}]});
  assert.deepEqual((await db.query<{game_no:number}>('SELECT game_no FROM bmt.bet_esport_game WHERE match_id=$1 ORDER BY game_no',[bo.match_id])).rows.map(g=>g.game_no),[3,6]);
  const cp={season:'SEASON',time:base.time,time_lock:base.time,name:'Cup',details:[{team:'HOME',rate:'3'},{team:'AWAY',rate:'4'}]};
  await command('save_champion',cp);
  const champions=(await db.query<{id:number}>('SELECT id FROM bmt.bet_champion ORDER BY id')).rows;
  const scoreSql=championResultSql.replace('@details','$1').replace('@season','$2').replace('@time','$3').replace('@actor','$4');
  const scoreParams=[JSON.stringify([{id:champions[0].id,result_win:false}]),cp.season,cp.time,member];
  assert.equal((await db.query(scoreSql,scoreParams)).rows.length,1);
  assert.equal((await db.query(scoreSql,[scoreParams[0],'OTHER',cp.time,member])).rows.length,0);
  await assert.rejects(()=>command('save_champion',{...cp,edit:true},member),{code:'42501'});
  await db.exec('BEGIN');
  await command('save_champion',{...cp,time:'2099-02-01T00:00:00',edit:false,user_host:admin},member);
  assert.deepEqual((await db.query("SELECT DISTINCT user_host FROM bmt.bet_champion WHERE time='2099-02-01'")).rows,[{user_host:member}]);
  await db.exec('ROLLBACK');
  await command('save_ticket',{kind:'champion',season:'SEASON',time:base.time,details:[{code:String(champions[0].id),money:'1000'}]},member);
  await db.query<Record<string,any>>('SELECT bmt.save_result($1,$2::jsonb,$3)',['champion',JSON.stringify({...cp,details:[{id:champions[0].id,result_win:true}]}),admin]);
  const champion=(await db.query<Record<string,any>>('SELECT money_win,fee FROM bmt.vbet_ticket_settled WHERE kind=$1',['champion'])).rows[0];assert.equal(Number(champion.money_win),2000);assert.equal(Number(champion.fee),-1000);
  // The old clear button toggles settled football, esport and champion tickets both ways.
  for(const fixture of [
   {match,code:'23',ticket:'O',table:'bet_ticket',where:'match=$1 AND code=\'23\' AND ticket=\'O\''},
   {match:e.match_id,code:'G1.WIN.H',table:'bet_ticket_esport',where:'match_id=$1 AND code=\'G1.WIN.H\''},
   {match:String(champions[0].id).padStart(6,'0'),code:'46',table:'bet_ticket_champion',where:'id=$1::integer'},
  ]){
   const payload={match:fixture.match,code:fixture.code,ticket:fixture.ticket,user_id:member};
   const toggle=(actor=admin)=>db.query('SELECT bmt.ticket_command($1,$2::jsonb,$3)',['clear',JSON.stringify(payload),actor]);
   await assert.rejects(()=>toggle(member));
   for(const expected of [true,false]){
    await toggle();
    const saved=(await db.query<Record<string,any>>(`SELECT clear FROM bmt.${fixture.table} WHERE ${fixture.where} AND user_id=$2`,[fixture.match,member])).rows[0];
    assert.ok(saved);
    assert.equal(saved.clear===true||String(saved.clear)==='1',expected);
   }
  }
  await assert.rejects(()=>db.query('SELECT * FROM bmt.bet_ticket_result($1::jsonb)',[JSON.stringify({user_id:member,type:'0'})]),/not initialized/);
  await assert.rejects(()=>db.query('SELECT bmt.bet_ticket_tracking_cutoff_append($1,$2,$3)',['2026-08-01',member,'not allowed']));
  await db.query('SELECT bmt.bet_ticket_tracking_cutoff_append($1,$2,$3)',['2026-08-01',admin,'first']);
  await db.query('SELECT bmt.bet_ticket_tracking_cutoff_append($1,$2,$3)',['2026-07-20 12:00:00',admin,'latest may move backward']);
  assert.equal(String((await db.query<Record<string,any>>("SELECT to_char(bmt.tracking_cutoff(),'YYYY-MM-DD HH24:MI:SS') value")).rows[0].value),'2026-07-20 12:00:00');
  assert.equal(String((await db.query<Record<string,any>>("SELECT to_char(bmt.parse_report_datetime('202611061630'),'YYYY-MM-DD HH24:MI:SS') value")).rows[0].value),'2026-11-06 16:30:00');
  const reports=await db.query<Record<string,any>>('SELECT * FROM bmt.bet_ticket_result($1::jsonb)',[JSON.stringify({user_id:member,type:'0'})]);assert.ok(reports.rows.length>0);
  const ledger=await db.query<Record<string,any>>(ticketReportSql.replace('@p','$1'),[JSON.stringify({user_id:member,type:'0'})]);
  assert.equal(ledger.rows.length,reports.rows.length);
  for(const code of ['23','G1.WIN.H','46']){
   const entry=ledger.rows.find(r=>r.report.code===code&&r.report.rowBold==='0');
   assert.ok(entry,code);
   const row={...entry.report,ticket_host:entry.ticket_host,own_delete:entry.own_delete};
   assert.equal(row.ticket_host,admin);
   assert.deepEqual(ticketPermissions(row,{id:admin,admin:false}),{remove:true,settle:true,bulk:false});
   assert.equal(ticketPermissions(row,{id:member,admin:false}).settle,false);
  }
  // Payment clearing follows the same owner/admin rule as the ticket list.
  const payment=(await db.query<{id:number}>('INSERT INTO bmt.bet_payment(user_id,user_host,money,datetime) VALUES($1,$2,100,bmt.business_now()) RETURNING id',[member,admin])).rows[0].id;
  const clearPayment=(actor:number)=>db.query('SELECT bmt.ticket_command($1,$2::jsonb,$3)',['clear',JSON.stringify({match:String(payment),code:'00',user_id:member}),actor]);
  await db.exec('BEGIN');
  await db.query("UPDATE bmt.bet_champion SET time_lock=time-interval '1 day' WHERE season=$1",[cp.season]);
  const scope={season:cp.season,isChampion:true,exactChampionTime:base.time};
  const exact=async(time:string)=>(await db.query<Record<string,any>>(ticketReportSql.replace('@p','$1'),[JSON.stringify({...scope,exactChampionTime:time})])).rows;
  assert.equal((await exact(base.time)).filter(x=>x.report.code==='46').length,1);
  assert.equal((await exact('2099-02-01')).filter(x=>x.report.code==='46').length,0);
  const settle=async(kind:string,key:string|null,actor=admin,time=base.time)=>{
   const sql=settlePlayerSql.replaceAll('@actor','$1').replaceAll('@target','$2').replaceAll('@kind','$3').replaceAll('@match','$4').replaceAll('@season','$5').replaceAll('@time','$6');
   return (await db.query<{changed:number}>(sql,[actor,member,kind,key,cp.season,time])).rows[0].changed;
  };
  const candidates=async(actor:number)=>(await db.query(pendingPlayersSql.replaceAll('@actor','$1'),[actor])).rows;
  assert.deepEqual(await candidates(admin),[{user_id:member}]);
  assert.deepEqual(await candidates(member),[]);
  assert.equal(await settle('all',null,member),0);
  assert.equal(await settle('football','other'),0);
  assert.equal(await settle('champion',null,admin,'2099-02-01'),0);
  await db.exec('SAVEPOINT before_bulk');
  assert.equal(await settle('football',match),1);
  assert.equal(await settle('esport',e.match_id),1);
  assert.equal(await settle('champion',null),1);
  assert.equal(await settle('all',null),0);
  await db.exec('ROLLBACK TO before_bulk');
  // Keep a second player's winning ticket and the target's unresolved serve untouched.
  await db.query(`INSERT INTO bmt.bet_ticket(user_id,match,code,ticket,money)
   VALUES ($1,$3,'23','O',1000), ($2,$3,'71','H',1000)`,[admin,member,match]);
  await db.query('UPDATE bmt.bet_match_total SET user_host=$1 WHERE match=$2',[member,match]);
  assert.equal(await settle('all',null,member),1);
  assert.equal(await settle('all',null),2);
  assert.deepEqual(await candidates(admin),[{user_id:admin}]);
  assert.equal((await db.query("SELECT 1 FROM bmt.bet_ticket WHERE (user_id=$1 OR code='71') AND clear='1'",[admin])).rows.length,0);
  assert.equal((await db.query("SELECT 1 FROM bmt.bet_payment WHERE clear='1'")).rows.length,0);
  await db.exec('ROLLBACK');
  await assert.rejects(()=>clearPayment(member),/nhà cái|quản trị viên/);
  await clearPayment(admin);
  assert.equal(String((await db.query<{clear:string}>('SELECT clear FROM bmt.bet_payment WHERE id=$1',[payment])).rows[0].clear),'1');
  await db.query('UPDATE bmt.bet_payment SET user_host=$1,clear=NULL WHERE id=$2',[member,payment]);
  await clearPayment(member);
  const note=async(op:string,p:object,actor=member)=>(await db.query<Record<string,any>>('SELECT * FROM bmt.change_note($1,$2::jsonb,$3)',[op,JSON.stringify(p),actor])).rows[0];
  await assert.rejects(()=>note('note-create',{content:'Kiểm tra',author_id:admin}),{code:'42501'});
  // Existing notes remain editable when their author loses admin privileges.
  await db.query('UPDATE bmt.userinfo2 SET admin=1 WHERE id=$1',[member]);
  let item=await note('note-create',{content:'  Kiểm tra  ',author_id:admin,status:'Hoàn thành'});
  await db.query('UPDATE bmt.userinfo2 SET admin=0 WHERE id=$1',[member]);
  assert.equal(item.author_id,member);
  assert.equal(item.author_name,'MEMBER');
  assert.ok(item.created_at);
  assert.equal(item.status,'Tạo mới');
  assert.equal(item.content,'Kiểm tra');
  const other=await note('note-create',{content:'Nội dung khác'},admin);
  await assert.rejects(()=>note('note-edit',{...other,content:'Không được sửa'}),{code:'42501'});
  await assert.rejects(()=>note('note-delete',other),{code:'42501'});
  await note('note-delete',other,admin);
  await assert.rejects(()=>note('note-status',{...item,status:'Hủy'}),{code:'42501'});
  await assert.rejects(()=>note('note-status',{...item,status:'Sai'},admin),{code:'23514'});
  item=await note('note-edit',{...item,content:'Đã sửa'});
  await assert.rejects(()=>note('note-delete',{...item,revision:1}),/đã thay đổi/);
  for(const status of ['Đang xử lý','Hủy','Hoàn thành']){
   item=await note('note-status',{...item,status},admin);
   assert.equal(item.status,status);
   assert.equal(item.content,'Đã sửa');
   await assert.rejects(()=>note('note-delete',item),{code:'42501'});
  }
  for(const actor of [admin,member]){
   await assert.rejects(()=>note('note-edit',{...item,content:'Thay đổi'},actor),{code:'42501'});
   await assert.rejects(()=>note('note-delete',item,actor),{code:'42501'});
   for(const status of ['Tạo mới','Đang xử lý','Hủy','Hoàn thành']){
    await assert.rejects(()=>note('note-status',{...item,status},actor),{code:'42501'});
   }
  }
  await assert.rejects(()=>note('note-edit',{...item,revision:item.revision-1,content:'Bản cũ'},admin),/đã thay đổi/);
  assert.deepEqual((await db.query('SELECT * FROM bmt.development_note WHERE id=$1',[item.id])).rows,[item]);
  assert.equal(String((await db.query<{clear:string}>('SELECT clear FROM bmt.bet_payment WHERE id=$1',[payment])).rows[0].clear),'1');
  for(const [kind,key] of [['football',match],['esport',e.match_id]]){
   await db.query('SELECT bmt.save_result($1,$2::jsonb,$3)',[kind,JSON.stringify({match:key,clear:true}),member]);
   await assert.rejects(()=>db.query('SELECT bmt.delete_match($1,$2::jsonb,$3)',[kind,JSON.stringify({match:key}),member]),{code:'42501'});
  }
  assert.deepEqual((await db.query("SELECT result_home,result_way FROM bmt.bet_match WHERE match=$1 AND code='23'",[match])).rows,[{result_home:null,result_way:null}]);
  assert.deepEqual((await db.query('SELECT result_win FROM bmt.bet_esport_game WHERE match_id=$1',[e.match_id])).rows,[{result_win:null}]);
  for(const file of ['081-shared-results.sql','082-clear-results.sql']){
   await db.exec(await readFile('migration/neon/'+file,'utf8'));
   for(const kind of ['football','esport'] as const){
    const football=kind==='football';
    const key:string=football?match:e.match_id;
    const payload=football?{match:key,ft_goal_home:2,ft_goal_way:1}:{match:key,games:[{game_no:1,result_win:'H'}]};
    await db.query('SELECT bmt.save_result($1,$2::jsonb,$3)',[kind,JSON.stringify(payload),member]);
    const sql=clearResultsSql(kind).replaceAll('@actor','$1').replaceAll('@match','$2');
    const check=football?"SELECT result_home AS score FROM bmt.bet_match WHERE match=$1 AND code='23'":"SELECT result_win AS score FROM bmt.bet_esport_game WHERE match_id=$1 AND game_no=1";
    assert.deepEqual((await db.query(sql,[-1,key])).rows,[{allowed:false,found:false}]);
    assert.ok((await db.query<{score:string}>(check,[key])).rows[0].score);
    assert.deepEqual((await db.query(sql,[member,key])).rows,[{allowed:true,found:true}]);
    assert.deepEqual((await db.query(check,[key])).rows,[{score:null}]);
   }
  }
  await command('change_password',{currentPass:'Fixture!2026',newPass:'Fixture!2026New'},member);
  assert.equal((await db.query<Record<string,any>>('SELECT * FROM bmt.bet_login($1,md5($2))',['MEMBER','Fixture!2026New'])).rows.length,1);
 }finally{await db.close();}
});

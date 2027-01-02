import 'server-only';
import {ticketTeamNames} from './ticket-team-names';
import {copyBettingSql} from './copy-betting';
import {standingsSql} from './standings';
import {ticketReportSql} from './ticket-permissions';
import {pendingPlayersSql,settlePlayerSql} from './settle-player';
import {championResultSql} from './champion-result';
import {orderCopyTickets,orderTicketReport} from './ticket-report-order';
import {validDecimal} from './decimal';
import {odds,gameOdds,scoreFields} from './domain';
import {completeEsportResults} from './esport-end-game';
import {legacyOperation} from './legacy-operations';
import {query,command,transaction,type Params} from './db';
import {requireAdmin,type User} from './auth';
import {HttpError,id,text,ticketXml} from './validation';
type Body=Record<string,unknown>;
const str=(b:Body,key:string)=>b[key]==null?'':text(b[key],4000);
function required(b:Body,key:string){const value=text(b[key],128);if(!value)throw new HttpError(400,'Thiếu thông tin bắt buộc.');return value;}
function date(b:Body,key:string){const value=str(b,key);if(!value)return null;if(!/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?Z?$/.test(value)||Number.isNaN(Date.parse(value)))throw new HttpError(400,'Thời gian không hợp lệ.');return value.replace('T',' ').replace(/Z$/,'');}
function array(b:Body,key:string,max=200){if(!Array.isArray(b[key])||!b[key].length||b[key].length>max)throw new HttpError(400,'Danh sách dữ liệu không hợp lệ.');return b[key] as Body[];}
function checkedDate(b:Body,key:string){const value=date(b,key);if(!value)throw new HttpError(400,'Nhập thời gian.');return value;}
async function ownerPayment(user:User,paymentId:number){if(user.admin)return;if(!(await query('SELECT 1 ok FROM bmt.bet_payment WHERE id=@id AND user_host=@actor',{id:paymentId,actor:user.id})).length)throw new HttpError(403,'Bạn không có quyền sửa dòng này.');}
async function namedTicketReport(params:Params){
 const data=await query(ticketReportSql,{p:JSON.stringify(params)});
 const rows=orderTicketReport(data.map(({report,ticket_host,own_delete,ticket_kind})=>({...report,ticket_host,own_delete,ticket_kind})));
 const teams=await query('SELECT team,team_name FROM bmt.bet_team');
 return ticketTeamNames(rows,teams);
}
export async function operate(action:string,b:Body,user:User):Promise<unknown>{
 function decimals(row:Body,keys:readonly string[],digits:number){for(const key of keys){if(!validDecimal(row[key],digits))throw new HttpError(400,digits===0?'Kết quả bóng đá phải là số nguyên.':`Chỉ được nhập tối đa ${digits} chữ số thập phân.`);if(typeof row[key]==='string')row[key]=(row[key] as string).replace(',','.');}}
 if(action==='match-save')decimals(b,['h1','h2','ft'].flatMap(part=>odds.map(key=>`${part}_${key}`)),2);
 if(action==='esport-save')for(const game of array(b,'games',10))decimals(game,gameOdds,2);
 if(action==='champion-save')for(const detail of array(b,'details',100))decimals(detail,['rate'],2);
 if(action==='match-result')decimals(b,scoreFields.filter(key=>key!=='serve_result'),0);
 if(action==='esport-result')for(const game of array(b,'games',10))decimals(game,['result_kill_home','result_kill_way','result_dragon_home','result_dragon_way','result_minute'],3);
 const filters={season:str(b,'season'),team:str(b,'team'),df:date(b,'datefrom'),dt:date(b,'dateto')};
 switch(action){
  case 'notes':return query('SELECT * FROM bmt.development_note ORDER BY id DESC');
  case 'note-create':case 'note-edit':case 'note-delete':case 'note-status':{
   if(action==='note-create')requireAdmin(user);
   const payload:Body=action==='note-create'?{}:{id:id(b.id),revision:id(b.revision)};
   if(action==='note-status'){
    requireAdmin(user);
    payload.status=required(b,'status');
   }else if(action!=='note-delete'){
    payload.content=text(b.content,4000);
    if(!payload.content)throw new HttpError(400,'Nhập nội dung ghi chú.');
   }
   const [note]=await query('SELECT * FROM bmt.change_note(@action,@p::jsonb,@actor::integer)',{action,p:JSON.stringify(payload),actor:user.id});
   return note;
  }
  case 'catalog':{
   const canChoose=user.admin||(await query('SELECT 1 ok FROM bmt.bet_match_total WHERE user_host=@id UNION ALL SELECT 1 FROM bmt.bet_esport_match WHERE created_by=@id LIMIT 1',{id:user.id})).length>0;
   return {teams:await query('SELECT t.team,t.team_name,t.api_football_name,t.the_odds_api_name,t.is_active,(EXISTS(SELECT 1 FROM bmt.bet_match m WHERE m.home=t.team OR m.way=t.team) OR EXISTS(SELECT 1 FROM bmt.bet_esport_match m WHERE m.home=t.team OR m.way=t.team) OR EXISTS(SELECT 1 FROM bmt.bet_champion c WHERE c.team=t.team)) is_used FROM bmt.bet_team t ORDER BY t.team_name'),seasons:await query('SELECT s.season,s.season_name,s.api_football_name,s.the_odds_api_name,s.is_active,(EXISTS(SELECT 1 FROM bmt.bet_match m WHERE m.season=s.season) OR EXISTS(SELECT 1 FROM bmt.bet_esport_match m WHERE m.season=s.season) OR EXISTS(SELECT 1 FROM bmt.bet_champion c WHERE c.season=s.season)) is_used FROM bmt.bet_season s ORDER BY s.season_name'),users:await query(`SELECT id,name,comment AS "fullName" FROM bmt.userinfo2 WHERE ${canChoose?'user_yn=1':'id=@id'} ORDER BY name`,{id:user.id}),allUsers:await query('SELECT id,name,comment AS "fullName" FROM bmt.userinfo2 WHERE user_yn=1 ORDER BY name')};
  }
  case 'home':{
   const [football,esports,champions]=await Promise.all([
    query("SELECT v.*,(EXISTS(SELECT 1 FROM bmt.bet_match m WHERE m.match=v.match AND m.code='71')) has_serve,s.season_name,coalesce(h.team_name,v.home) AS home,coalesce(w.team_name,v.way) AS way FROM bmt.vbet_match_total v LEFT JOIN bmt.bet_season s ON s.season=v.season LEFT JOIN bmt.bet_team h ON h.team=v.home LEFT JOIN bmt.bet_team w ON w.team=v.way WHERE v.status=2 ORDER BY v.\"xKey\""),
   query("SELECT v.*,coalesce(h.team_name,v.home) home_name,coalesce(w.team_name,v.way) way_name FROM bmt.vbet_esport_match v LEFT JOIN bmt.bet_team h ON h.team=v.home LEFT JOIN bmt.bet_team w ON w.team=v.way WHERE v.status=2"),
   query("SELECT c.*,s.season_name,t.team_name,coalesce(u.comment,'') host_name FROM bmt.bet_champion c LEFT JOIN bmt.bet_season s ON s.season=c.season LEFT JOIN bmt.bet_team t ON t.team=c.team LEFT JOIN bmt.userinfo2 u ON u.id=c.user_host WHERE c.time_lock>=bmt.business_now() ORDER BY c.time,c.id")
   ]);
   const grouped=new Map<string,Record<string,any>>();
   for(const c of champions){const key=String(c.season)+'|'+String(c.time);if(!grouped.has(key))grouped.set(key,{...c,bet_print_type:'champion',home:c.name,way:'',details:[]});grouped.get(key)!.details.push(c);}
   return [...football.map(r=>({...r,bet_print_type:'match'})),...esports.map(r=>({...r,match:r.match_id,time:r.match_time,home:r.home_name,way:r.way_name,bet_print_type:'esport'})),...grouped.values()].sort((a:Record<string,any>,b:Record<string,any>)=>String(a.time).localeCompare(String(b.time)));
  }
  case 'matches':return query(`SELECT v.*,s.season_name,coalesce(h.team_name,v.home) AS home,coalesce(w.team_name,v.way) AS way FROM bmt.vbet_match_total v LEFT JOIN bmt.bet_season s ON s.season=v.season LEFT JOIN bmt.bet_team h ON h.team=v.home LEFT JOIN bmt.bet_team w ON w.team=v.way WHERE (@season='' OR v.season=@season) AND (@team='' OR v.home=@team OR v.way=@team) AND (@df::timestamp IS NULL OR v.time>=@df::timestamp) AND (@dt::timestamp IS NULL OR v.time<=@dt::timestamp) ORDER BY v."xKey",v.time DESC`,filters);
  case 'esports':return query(`SELECT v.*,coalesce(h.team_name,v.home) home_name,coalesce(w.team_name,v.way) way_name FROM bmt.vbet_esport_match v LEFT JOIN bmt.bet_team h ON h.team=v.home LEFT JOIN bmt.bet_team w ON w.team=v.way WHERE (@season='' OR v.season=@season) AND (@team='' OR v.home=@team OR v.way=@team) AND (@df::timestamp IS NULL OR match_time>=@df::timestamp) AND (@dt::timestamp IS NULL OR match_time<=@dt::timestamp) ORDER BY "xKey",match_time DESC`,filters);
  case 'champions':return query(`SELECT c.*,s.season_name,t.team_name,coalesce(u.comment,'') host_name,CASE WHEN c.time_lock>=bmt.business_now() THEN 1 ELSE 2 END status FROM bmt.bet_champion c LEFT JOIN bmt.bet_season s ON s.season=c.season LEFT JOIN bmt.bet_team t ON t.team=c.team LEFT JOIN bmt.userinfo2 u ON u.id=c.user_host WHERE (@season='' OR c.season=@season) AND (@team='' OR c.team=@team) AND (@df::timestamp IS NULL OR c.time>=@df::timestamp) AND (@dt::timestamp IS NULL OR c.time<=@dt::timestamp) AND (c.time_lock>=bmt.business_now() OR EXISTS(SELECT 1 FROM bmt.bet_champion c2 JOIN bmt.bet_ticket_champion v ON v.id=c2.id WHERE c2.season=c.season AND c2.time=c.time AND coalesce(v.clear,'0')='0')) ORDER BY status,c.time DESC,c.id`,filters);
  case 'match-tickets':{
   const kind=str(b,'kind'),match=str(b,'match'),season=str(b,'season');
   if(!['football','esport','champion'].includes(kind)||!(kind==='champion'?season:match))throw new HttpError(400,'Thiếu thông tin trận đấu.');
   return namedTicketReport({user_id:0,match:kind==='champion'?'':match,season:kind==='champion'?season:'',type:'0',clear:'2',result:'2',...(kind==='football'?{exactFootballMatch:true}:kind==='esport'?{exactEsportMatch:true}:{isChampion:true,exactChampionTime:checkedDate(b,'time')})});
  }
  case 'ticket-bulk-clear':{
   const kind=required(b,'kind'),target=id(b.user_id);
   if(!['all','football','esport','champion'].includes(kind))throw new HttpError(400,'Phạm vi thanh toán không hợp lệ.');
   const [result]=await query(settlePlayerSql,{
    kind,target,actor:user.id,match:kind==='football'||kind==='esport'?required(b,'match'):null,
    season:kind==='champion'?required(b,'season'):null,time:kind==='champion'?checkedDate(b,'time'):null
   });
   if(!result.changed)throw new HttpError(409,'Không còn vé có kết quả thuộc quyền thanh toán của bạn. Vui lòng tải lại.');
   return [{msg:`Đã thanh toán ${result.changed} vé.`}];
  }
  case 'tickets':{
   const target=b.user_id==null?-1:['-1','0'].includes(String(b.user_id))?Number(b.user_id):id(b.user_id);
   const rows=await namedTicketReport({user_id:target,match:str(b,'match'),season:str(b,'season'),type: str(b,'type')==='1'?'1':'0',clear:/^[012]$/.test(str(b,'clear'))?str(b,'clear'):'2',result:/^[012]$/.test(str(b,'result'))?str(b,'result'):'2',df:date(b,'datefrom'),dt:date(b,'dateto')});
   if(b.player_actions!==true||!rows.length)return rows;
   const pending=new Set((await query(pendingPlayersSql,{actor:user.id})).map(r=>r.user_id));
   return rows.map(r=>r.rowBold==='1'&&!r.match?{...r,can_settle_player:pending.has(r.user_id)}:r);
  }
  case 'standings':return query(standingsSql);
  case 'report-matches':return query("SELECT match,name,time,season FROM bmt.vbet_match_total UNION ALL SELECT match_id AS match,coalesce(h.team_name,e.home)||' vs '||coalesce(w.team_name,e.way) AS name,match_time AS time,season FROM bmt.bet_esport_match e LEFT JOIN bmt.bet_team h ON h.team=e.home LEFT JOIN bmt.bet_team w ON w.team=e.way ORDER BY time DESC");
  case 'match-status':return query('SELECT match,status,statusname FROM bmt.vbet_match_total WHERE match=@match',{match:required(b,'match')});
  case 'match-detail':return query('SELECT * FROM bmt.bet_match_total WHERE match=@match',{match:required(b,'match')});
  case 'match-result-fields':return query("SELECT DISTINCT CASE left(code,1) WHEN '0' THEN CASE right(code,1) WHEN '1' THEN 'h1_conner' ELSE 'ft_conner' END WHEN '1' THEN CASE right(code,1) WHEN '1' THEN 'h1_conner' ELSE 'ft_conner' END WHEN '2' THEN CASE right(code,1) WHEN '1' THEN 'h1_goal' ELSE 'ft_goal' END WHEN '3' THEN CASE right(code,1) WHEN '1' THEN 'h1_goal' ELSE 'ft_goal' END WHEN '4' THEN CASE right(code,1) WHEN '1' THEN 'h1_goal' ELSE 'ft_goal' END WHEN '5' THEN CASE right(code,1) WHEN '1' THEN 'h1_card' ELSE 'ft_card' END WHEN '6' THEN CASE right(code,1) WHEN '1' THEN 'h1_card' ELSE 'ft_card' END WHEN '7' THEN 'serve' END field FROM bmt.bet_ticket WHERE match=@match",{match:required(b,'match')});
  case 'match-scores':{
   const fields:string[]=[];
   for(const [family,h1,ft]of [['conner',['01','11'],['02','03','12','13']],['goal',['21','31','41'],['22','23','32','33','42','43']],['card',['51','61'],['52','53','62','63']]] as [string,string[],string[]][])
    for(const [part,codes]of [['h1',h1],['ft',ft]] as [string,string[]][])for(const side of ['home','way'])fields.push(`max(result_${side}) FILTER(WHERE code IN(${codes.map(c=>`'${c}'`).join(',')})) AS ${part}_${family}_${side}`);
   return query(`SELECT ${fields.join(',')},CASE max(result_home) FILTER(WHERE code='71') WHEN 1 THEN 'H' WHEN 0 THEN 'W' ELSE '' END serve_result FROM bmt.bet_match WHERE match=@match`,{match:required(b,'match')});
  }
  case 'esport-info':return query('SELECT match_id,season,home,way,match_time,created_by FROM bmt.bet_esport_match WHERE match_id=@match',{match:required(b,'match')});
  case 'esport-detail':return query('SELECT * FROM bmt.bet_esport_game WHERE match_id=@match ORDER BY game_no',{match:required(b,'match')});
  case 'ticket-codes':
  case 'ticket-save':{
   const bettor=b.user_id==null?user.id:id(b.user_id);
   if(!['football','esport','champion'].includes(str(b,'kind')))throw new HttpError(400,'Loại vé không hợp lệ.');
   // save_ticket checks the business clock again on submission, including stale forms.
   if(action==='ticket-codes'&&b.kind==='football'&&!user.admin){
    const open=await query('SELECT 1 FROM bmt.bet_match_total WHERE match=@match AND (user_host=@actor OR time>bmt.business_now())',{match:required(b,'match'),actor:user.id});
    if(!open.length)throw new HttpError(403,'Trận đã diễn ra hoặc không còn nhận cược.');
   }
   if(bettor!==user.id&&!user.admin){
    const actor=user.id;
    const owned=b.kind==='champion'
     ?await query('SELECT 1 FROM bmt.bet_champion WHERE season=@season AND time=@time::timestamp AND user_host=@actor LIMIT 1',{season:required(b,'season'),time:checkedDate(b,'time'),actor})
     :b.kind==='esport'
     ?await query('SELECT 1 FROM bmt.bet_esport_match WHERE match_id=@match AND created_by=@actor',{match:required(b,'match'),actor})
     :b.kind==='football'
     ?await query('SELECT 1 FROM bmt.bet_match_total WHERE match=@match AND user_host=@actor',{match:required(b,'match'),actor})
     :[];
    if(!owned.length)throw new HttpError(403,'Bạn không có quyền đặt cược hộ ở trận này.');
   }
   const ticket:Body={...b,user_id:bettor};
   if(action==='ticket-save'){
    ticketXml(ticket.details);
    return [await command('save_ticket',ticket,user.id)];
   }
   return(await query('SELECT * FROM bmt.ticket_codes(@p::jsonb,@actor::integer)',{p:JSON.stringify(ticket),actor:user.id})).map(r=>r.ticket_codes);
  }
  case 'match-save':required(b,'season');required(b,'home');required(b,'way');checkedDate(b,'time');return [await command('save_match',b,user.id)];
  case 'esport-save':{required(b,'season');required(b,'home');required(b,'way');checkedDate(b,'match_time');const games=array(b,'games',10);if(games.some((g,i)=>g.game_no!=null&&Number(g.game_no)!==i+1)&&!(await query("SELECT 1 FROM bmt.schema_migration WHERE version='070-explicit-game-numbers.sql'")).length)throw new HttpError(503,'Lưu BO x/Game riêng đang chờ quản trị viên kích hoạt. Các dữ liệu hiện có được giữ nguyên.');return [await command('save_esport',b,user.id)];}
  case 'champion-save':required(b,'season');checkedDate(b,'time');checkedDate(b,'time_lock');array(b,'details',100);return [await command('save_champion',b,user.id)];
  case 'champion-result':{
   const details=array(b,'details',100).map(item=>{
    if(!item||(item.result_win!==null&&typeof item.result_win!=='boolean'))throw new HttpError(400,'Kết quả không hợp lệ.');
    return {id:id(item.id),result_win:item.result_win};
   });
   const season=required(b,'season'),time=checkedDate(b,'time');
   return transaction(async tx=>{
    const saved=await query(championResultSql,{season,time,actor:user.id,details:JSON.stringify(details)},tx);
    if(saved.length!==details.length)throw new HttpError(400,'Không thể cập nhật nhóm chung cuộc. Vui lòng tải lại.');
    return [{isSuccess:1,msg:'Đã lưu kết quả.'}];
   });
  }
  case 'match-result':case 'esport-result':{
   const kind=action==='match-result'?'football':'esport';
   if(kind==='esport')array(b,'games',10);
   required(b,'match');
   if(kind==='esport'&&b.end_game===true)return transaction(async tx=>{
    const games=await query('SELECT * FROM bmt.bet_esport_game WHERE match_id=@match ORDER BY game_no FOR UPDATE',{match:required(b,'match')},tx),tickets=await query('SELECT DISTINCT code FROM bmt.bet_ticket_esport WHERE match_id=@match',{match:required(b,'match')},tx);
    let completed;try{completed=completeEsportResults(games,b.games as Record<string,any>[],tickets.map(t=>t.code));}catch(e){throw new HttpError(400,(e as Error).message);}
    return (await query('SELECT bmt.save_result(@kind,@p::jsonb,@actor::integer) data',{kind,p:JSON.stringify({...b,clear:false,games:completed}),actor:user.id},tx)).map(r=>r.data);
   });
   // The list row can contain settlement flags. Only explicit clear actions request a reset.
   const payload={...b,clear:false};
   return(await query('SELECT bmt.save_result(@kind,@p::jsonb,@actor::integer) data',{kind,p:JSON.stringify(payload),actor:user.id})).map(r=>r.data);
  }
  case 'match-delete':case 'esport-delete':case 'champion-delete':{
   const kind=action==='match-delete'?'football':action==='esport-delete'?'esport':'champion';
   if(kind==='champion'){required(b,'season');checkedDate(b,'time');}else required(b,'match');
   return(await query('SELECT bmt.delete_match(@kind,@p::jsonb,@actor::integer) data',{kind,p:JSON.stringify(b),actor:user.id})).map(r=>r.data);
  }
  case 'ticket-delete-many':{
   const tickets=array(b,'tickets').map(row=>{
    if(!row||typeof row!=='object')throw new HttpError(400,'Vé không hợp lệ.');
    const code=required(row,'code');
    if(code==='00')throw new HttpError(400,'Không thể xóa khoản thanh toán cùng vé cược.');
    return {match:required(row,'match'),code,user_id:id(row.user_id),ticket:str(row,'ticket')};
   });
   // One statement rolls back all deletions if any permission check fails.
   return (await query("SELECT bmt.ticket_command('delete',item,@actor::integer) data FROM jsonb_array_elements(@tickets::jsonb) AS t(item)",{tickets:JSON.stringify(tickets),actor:user.id})).map(r=>r.data);
  }
  case 'ticket-delete':case 'ticket-clear':required(b,'match');required(b,'code');return(await query('SELECT bmt.ticket_command(@action,@p::jsonb,@actor::integer) data',{action:action==='ticket-delete'?'delete':'clear',p:JSON.stringify(b),actor:user.id})).map(r=>r.data);
  case 'password':text(b.currentPass,256);text(b.newPass,256);return [await command('change_password',b,user.id)];
  case 'catalog-save':{
   if(b.original_code&&String(b.original_code)!==String(b.code))return legacyOperation('catalog-rename',b,user);
   requireAdmin(user);const kind=str(b,'kind');if(!['team','season'].includes(kind))throw new HttpError(400,'Danh mục không hợp lệ.');
   const code=required(b,'code').toUpperCase(),name=required(b,'name');if(!/^[A-Z0-9_-]{1,16}$/.test(code))throw new HttpError(400,'Mã danh mục không hợp lệ.');
   await query(`INSERT INTO bmt.bet_${kind}(${kind},${kind}_name,is_active) VALUES(@code,@name,@active) ON CONFLICT(lower(${kind})) DO UPDATE SET ${kind}_name=EXCLUDED.${kind}_name,is_active=EXCLUDED.is_active`,{code,name,active:b.is_active!==false});return {ok:true};
  }
  case 'payments':return query('SELECT * FROM bmt.vbet_payment ORDER BY datetime DESC,id DESC');
  case 'payment-users':return query('SELECT id,name,comment AS "fullName" FROM bmt.userinfo2 WHERE user_yn=1 ORDER BY name');
  case 'payment-save':{
   const target=id(b.user_id),host=user.admin?id(b.host_id):user.id;
   const money=str(b,'money');if(!/^-?\d{1,12}$/.test(money)||Number(money)===0)throw new HttpError(400,'Tiền phải là số nguyên khác 0.');
   const users=await query('SELECT id FROM bmt.userinfo2 WHERE id IN(@target,@host) AND user_yn=1',{target,host});if(!users.some(r=>r.id===target)||!users.some(r=>r.id===host))throw new HttpError(400,'Người dùng không hợp lệ.');
   let paymentId:number;
   if(b.id!=null){paymentId=id(b.id);await ownerPayment(user,paymentId);await query('UPDATE bmt.bet_payment SET user_id=@target,user_host=@host,money=@money::numeric WHERE id=@id',{target,host,money,id:paymentId});}
   else paymentId=Number((await query('INSERT INTO bmt.bet_payment(user_id,user_host,money,datetime) VALUES(@target,@host,@money::numeric,bmt.business_now()) RETURNING id',{target,host,money}))[0].id);
   return {ok:true,payment:(await query('SELECT * FROM bmt.vbet_payment WHERE id=@id',{id:paymentId}))[0]};
  }
  case 'payment-delete':await ownerPayment(user,id(b.id));await query('DELETE FROM bmt.bet_payment WHERE id=@id',{id:id(b.id)});return {ok:true};
  case 'copy':{
   const target=b.user_id==null?user.id:id(b.user_id);
   return orderCopyTickets(await query(copyBettingSql,{target}));
  }
  case 'copy-save':{
   const target=b.user_id==null?user.id:id(b.user_id);if(target!==user.id)requireAdmin(user);
   const details=array(b,'details');const groups=new Map<string,Body[]>();for(const row of details){const match=required(row,'match');groups.set(match,[...(groups.get(match)||[]),row]);}
   return transaction(async tx=>{for(const [match,items]of groups){ticketXml(items);const isEsport=(await query('SELECT 1 ok FROM bmt.bet_esport_match WHERE match_id=@match',{match},tx)).length>0;await command('save_ticket',{kind:isEsport?'esport':'football',match,user_id:target,details:items},user.id,tx);}return {ok:true};});
  }
  default:return legacyOperation(action,b,user);
 }
}

import 'server-only';
import {editPreviewMarkets} from './web-preview-edits';
import {SignJWT,jwtVerify} from 'jose';
import {createHash} from 'node:crypto';
import {query,transaction,command} from './db';
import {type User} from './auth';
import {HttpError,text} from './validation';
import {footballBooks,selectMarkets,marketFields,type Fixture,type Market,type Provider} from './web-market-adapter';
type Row=Record<string,any>;
const competitions=[['soccer_uefa_champs_league','Cúp C1 châu Âu (Champions League)','World|UEFA Champions League'],['soccer_uefa_europa_league','Cúp C2 châu Âu (Europa League)','World|UEFA Europa League'],['soccer_uefa_europa_conference_league','Cúp C3 châu Âu (Conference League)','World|UEFA Europa Conference League'],['soccer_epl','Ngoại hạng Anh','England|Premier League'],['soccer_spain_la_liga','La Liga (Tây Ban Nha)','Spain|La Liga'],['soccer_italy_serie_a','Serie A (Ý)','Italy|Serie A'],['soccer_germany_bundesliga','Bundesliga (Đức)','Germany|Bundesliga'],['soccer_efl_champ','Championship (Anh)','England|Championship'],['soccer_england_efl_cup','Cúp EFL (Anh)','England|League Cup'],['soccer_spain_copa_del_rey','Cúp Nhà vua Tây Ban Nha','Spain|Copa del Rey'],['soccer_italy_coppa_italia','Cúp Quốc gia Ý','Italy|Coppa Italia'],['soccer_uefa_nations_league','UEFA Nations League','World|UEFA Nations League'],['soccer_uefa_european_championship','Euro','World|Euro Championship'],['soccer_fifa_world_cup','World Cup','World|World Cup'],['soccer_africa_cup_of_nations','AFCON','World|Africa Cup of Nations']];
const nextCall=new Map<string,number>();
const cache=new Map<string,{expires:number;data:any;quota:Row}>();
const secret=()=>new TextEncoder().encode(process.env.SESSION_SECRET);
async function token(data:Row,user:User){return new SignJWT({data}).setProtectedHeader({alg:'HS256'}).setSubject(String(user.id)).setAudience('bmt-web-import').setIssuedAt().setExpirationTime('15m').sign(secret());}
async function receipt(raw:unknown,user:User){try{const {payload}=await jwtVerify(text(raw,100000),secret(),{algorithms:['HS256'],audience:'bmt-web-import'});if(payload.sub!==String(user.id))throw Error();return payload.data as Row;}catch{throw new HttpError(400,'Lượt xem trước đã hết hạn hoặc không hợp lệ. Vui lòng lọc lại.');}}
function source(b:Row):Provider{return b.source==='the-odds-api'?'the-odds-api':'api-football';}
async function provider(src:Provider,path:string){const key=(src==='api-football'?process.env.API_FOOTBALL_KEY:process.env.THE_ODDS_API_KEY)?.trim();if(!key)throw new HttpError(503,`Chưa cấu hình ${src==='api-football'?'API_FOOTBALL_KEY':'THE_ODDS_API_KEY'} trên máy chủ.`);const cacheKey=src+':'+createHash('sha256').update(key).digest('hex').slice(0,8)+':'+path;const saved=cache.get(cacheKey);if(saved&&saved.expires>Date.now())return saved;
 const url=new URL(path,src==='api-football'?'https://v3.football.api-sports.io/':'https://api.the-odds-api.com/v4/');if(src==='the-odds-api')url.searchParams.set('apiKey',key);
 if(src==='api-football'){
  const scope=createHash('sha256').update(key).digest('hex').slice(0,16),now=Date.now(),start=Math.max(now,nextCall.get(scope)||0);
  if(start-now>30000)throw new HttpError(429,'API-Football đang có nhiều yêu cầu. Vui lòng chờ ít nhất 60 giây rồi thử lại.');
  nextCall.set(scope,start+6100);if(start>now)await new Promise(resolve=>setTimeout(resolve,start-now));
  const fresh=cache.get(cacheKey);if(fresh&&fresh.expires>Date.now())return fresh;
 }
 let response:Response;try{response=await fetch(url,{headers:src==='api-football'?{'x-apisports-key':key}:{},signal:AbortSignal.timeout(20000),cache:'no-store'});}catch{throw new HttpError(503,'Nguồn dữ liệu chưa phản hồi. Vui lòng thử lại.');}
 let data:Row;try{data=await response.json();}catch{throw new HttpError(503,'Nguồn dữ liệu trả phản hồi không hợp lệ. Vui lòng thử lại.');}
 if(src==='api-football'&&(!response.ok||Object.keys(data.errors??{}).length)){
  const detail=JSON.stringify(data.errors??{}).split(key).join('[redacted]').slice(0,1000),lower=detail.toLowerCase();
  const daily=response.headers.get('x-ratelimit-requests-remaining')==='0'||/daily|for the day/.test(lower);
  const minute=/per minute|rate.?limit|too many/.test(lower)||response.status===429&&!daily;
  if(daily||minute)nextCall.set(createHash('sha256').update(key).digest('hex').slice(0,16),Date.now()+61000);
  const message=daily?'API-Football đã hết lượt gọi trong ngày. Hạn mức reset lúc 07:00 giờ Việt Nam.':minute?'API-Football đã vượt giới hạn lượt gọi mỗi phút. Chờ ít nhất 60 giây rồi thử lại.':/plan|subscription|season/.test(lower)?'Gói API-Football hiện tại không cho phép lấy kèo/dữ liệu này.':response.status===401||/token|api.?key/.test(lower)?'API-Football từ chối API key. Kiểm tra khóa và tài khoản trên máy chủ.':'API-Football từ chối yêu cầu lấy dữ liệu.';
  throw new HttpError(daily||minute?429:503,message+' Chi tiết API: '+detail);
 }
 if(!response.ok)throw new HttpError(response.status===429?429:503,'Nguồn dữ liệu từ chối yêu cầu. Kiểm tra hạn mức API.');
 const quota={remaining:response.headers.get(src==='api-football'?'x-ratelimit-requests-remaining':'x-requests-remaining'),used:response.headers.get('x-requests-used'),limit:response.headers.get('x-ratelimit-requests-limit')};const result={data,quota,expires:Date.now()+120000};if(cache.size>200)cache.delete(cache.keys().next().value!);cache.set(cacheKey,result);return result;
}
async function leagues(src:Provider){if(src==='the-odds-api')return competitions.map(([id,name])=>({id,name}));const {data}=await provider(src,'leagues');return competitions.flatMap(([,name,target])=>{const found=(data.response??[]).filter((r:Row)=>r.country?.name+'|'+r.league?.name===target);return found.length===1?[{id:String(found[0].league.id),name}]:[];});}
function fixture(src:Provider,r:Row,leagueId?:string,league?:string):Fixture{return src==='api-football'?{source:src,id:String(r.fixture.id),leagueId:String(r.league.id),league:r.league.name,home:r.teams.home.name,away:r.teams.away.name,homeId:String(r.teams.home.id),awayId:String(r.teams.away.id),kickoff:r.fixture.date}:{source:src,id:String(r.id),leagueId:leagueId!,league:league!,home:r.home_team,away:r.away_team,kickoff:r.commence_time};}
const localTime=(iso:string)=>new Date(Date.parse(iso)+7*3600000).toISOString().slice(0,19);
async function getMarkets(f:Fixture){let books:any[]=[];let quota:Row={};if(f.source==='api-football'){for(let page=1;page<=10;page++){const r=await provider(f.source,`odds?fixture=${encodeURIComponent(f.id)}&page=${page}`);quota=r.quota;for(const row of r.data.response??[])books.push(...footballBooks(row.bookmakers??[],f.home,f.away));if(page>=Number(r.data.paging?.total??1))break;}}else{const r=await provider(f.source,`sports/${encodeURIComponent(f.leagueId)}/events/${encodeURIComponent(f.id)}/odds?regions=eu&markets=h2h,spreads,totals,h2h_h1,spreads_h1,totals_h1,alternate_spreads_corners,alternate_totals_corners,alternate_spreads_cards,alternate_totals_cards&oddsFormat=decimal&dateFormat=iso`);quota=r.quota;if(r.data.home_team!==f.home||r.data.away_team!==f.away)throw new HttpError(400,'Thông tin trận đã đổi. Vui lòng lọc lại.');books=r.data.bookmakers??[];}const markets=selectMarkets(books,f.home,f.away);if(!markets.length)throw new HttpError(400,`Trận ${f.home} – ${f.away} chưa có kèo phù hợp.`);return {markets,quota};}
export async function webImportOperation(action:string,b:Row,user:User):Promise<any>{
 const src=source(b);if(!(await query('SELECT bmt.bet_check_right(@actor::integer,@right) allowed',{actor:user.id,right:action.includes('result')?'bet_match_result':'bet_match_insert'}))[0]?.allowed)throw new HttpError(403,'Không có quyền thực hiện thao tác này.');
 if(action==='web-leagues'){const list=await leagues(src);return {leagues:list,quota:src==='api-football'?(await provider(src,'leagues')).quota:{}};}
 if(action==='web-search'){
  if(!Array.isArray(b.days)||!b.days.length||b.days.length>7||!b.days.every((d:unknown)=>/^\d{4}-\d\d-\d\d$/.test(String(d))))throw new HttpError(400,'Chọn từ 1 đến 7 ngày thi đấu.');const available=await leagues(src),selected=available.filter(l=>Array.isArray(b.leagues)&&b.leagues.includes(l.id));if(!selected.length)throw new HttpError(400,'Chọn giải đấu.');const fixtures:Fixture[]=[];let quota={};
  if(src==='api-football'){for(const day of b.days){const r=await provider(src,`fixtures?date=${day}&timezone=Asia%2FHo_Chi_Minh`);quota=r.quota;fixtures.push(...(r.data.response??[]).filter((row:Row)=>row.fixture.status.short==='NS'&&selected.some(l=>l.id===String(row.league.id))).map((row:Row)=>fixture(src,row)));}}
  else{for(const league of selected){const first=[...b.days].sort()[0],last=[...b.days].sort().at(-1);const from=new Date(first+'T00:00:00+07:00').toISOString().replace('.000Z','Z'),to=new Date(last+'T23:59:59+07:00').toISOString().replace('.000Z','Z');const r=await provider(src,`sports/${encodeURIComponent(league.id)}/events?dateFormat=iso&commenceTimeFrom=${encodeURIComponent(from)}&commenceTimeTo=${encodeURIComponent(to)}`);quota=r.quota;fixtures.push(...r.data.filter((r:Row)=>b.days.includes(localTime(r.commence_time).slice(0,10))).map((r:Row)=>fixture(src,r,league.id,league.name)));}}
  return {matches:await Promise.all(fixtures.filter(f=>Date.parse(f.kickoff)>Date.now()).sort((a,b)=>a.kickoff.localeCompare(b.kickoff)).map(async f=>({...f,token:await token({fixture:f},user)}))),quota};
 }
 if(action==='web-preview'){const signed=await receipt(b.token,user),f=signed.fixture as Fixture;if(!f||Date.parse(f.kickoff)<=Date.now())throw new HttpError(400,'Trận đã bắt đầu. Vui lòng lọc lại.');const {markets,quota}=await getMarkets(f);return {...f,markets,previewToken:await token({fixture:f,markets},user),quota};}
 if(action==='web-create'){
  if(!(await query("SELECT to_regclass(@table) IS NOT NULL ready",{table:(process.env.BMT_SCHEMA||'bmt')+'.bet_web_import_receipt'}))[0]?.ready)throw new HttpError(503,'Tạo trận từ web đang chờ quản trị viên kích hoạt. Bạn vẫn có thể xem trước kèo.');
  if(!Array.isArray(b.previews)||!b.previews.length||b.previews.length>20)throw new HttpError(400,'Chọn từ 1 đến 20 trận.');const signed=await Promise.all(b.previews.map((t:unknown)=>receipt(t,user)));
  return transaction(async tx=>{const outcomes=[];for(const data of signed){const f=data.fixture as Fixture;let markets:Market[];try{markets=editPreviewMarkets(data.markets as Market[],b.edits??{},`${f.source}:${f.id}`);}catch(e){throw new HttpError(400,(e as Error).message);}if(!f||!markets?.length||Date.parse(f.kickoff)<=Date.now())throw new HttpError(400,'Xem trước không còn hợp lệ.');await query('SELECT pg_advisory_xact_lock(hashtext(@key))',{key:`web-import:${f.source}:${f.id}`},tx);const old=await query('SELECT match FROM bmt.bet_web_import_receipt WHERE source=@source AND external_id=@id',{source:f.source,id:f.id},tx);const linked=f.source==='api-football'?await query('SELECT match FROM bmt.bet_api_football_fixture WHERE fixture_id=@id::bigint',{id:f.id},tx):[];if(old.length||linked.length){outcomes.push({name:f.home+' – '+f.away,msg:'Trận đã tồn tại, không tạo lại.'});continue;}
    async function catalog(kind:'team'|'season',name:string,side:string){
     const alias=f.source==='api-football'?'api_football_name':'the_odds_api_name',id=`${f.source}:${f.id}:${side}`;
     // The dialog omits entries that already match one active catalog item.
     const choice=text(b.mapping?.[id]??'',16);
     const same=await query(`SELECT ${kind} code FROM bmt.bet_${kind} WHERE (lower(trim(${kind}_name))=lower(trim(@name)) OR lower(trim(${alias}))=lower(trim(@name))) AND is_active`,{name},tx);
     let chosen=choice==='__new__'?'':choice|| (same.length===1?String(same[0].code):'');
     if(choice==='__new__'){
      const code=text(b.newCodes?.[id]??'',16);
      if(!/^[A-Za-z0-9_-]{1,16}$/.test(code))throw new HttpError(400,`Nhập mã cho ${name}: 1–16 ký tự, gồm chữ không dấu, số, dấu - hoặc _.`);
      await query('SELECT pg_advisory_xact_lock(hashtext(@key))',{key:'web-catalog:'+kind+':'+code.toLowerCase()},tx);
      const exists=await query(`SELECT ${kind}_name name FROM bmt.bet_${kind} WHERE lower(${kind})=lower(@code)`,{code},tx);
      if(exists.length&&String(exists[0].name).toLowerCase()!==name.toLowerCase())throw new HttpError(400,`Mã ${code} đã được sử dụng.`);
      if(!exists.length)await query(`INSERT INTO bmt.bet_${kind}(${kind},${kind}_name,is_active,${alias}) VALUES(@code,@name,true,@name)`,{code,name},tx);
      chosen=code;
     }
     if(!chosen)throw new HttpError(400,`Chọn cách xử lý cho ${name} trước khi tiếp tục.`);
     const valid=await query(`UPDATE bmt.bet_${kind} SET ${alias}=@name WHERE lower(${kind})=lower(@code) AND is_active RETURNING ${kind} code`,{code:chosen,name},tx);
     if(!valid.length)throw new HttpError(400,'Đội hoặc giải đấu không còn sử dụng.');
     return String(valid[0].code);
    }
    const season=await catalog('season',f.league,'season'),home=await catalog('team',f.home,'home'),way=await catalog('team',f.away,'way');const result=await command('save_match',{season,home,way,time:localTime(f.kickoff),...marketFields(markets)},user.id,tx);
    // Legacy save_match can emit H2 corner/card handicaps from H1 prices alone.
    await query("DELETE FROM bmt.bet_match WHERE match=@match AND code IN ('02','12','22','32','42','52','62')",{match:result.match},tx);
    const serve=markets.find(m=>m.code==='71');if(serve)await query("UPDATE bmt.bet_match SET handicap=@line,home_win=@home,way_win=@away WHERE match=@match AND code='71'",{line:serve.line??0,home:serve.home,away:serve.away,match:result.match},tx);await query('INSERT INTO bmt.bet_web_import_receipt(source,external_id,match,imported_by) VALUES(@source,@external,@match,@actor)',{source:f.source,external:f.id,match:result.match,actor:user.id},tx);if(f.source==='api-football')await query('INSERT INTO bmt.bet_api_football_fixture(match,fixture_id) VALUES(@match,@id::bigint)',{match:result.match,id:f.id},tx);outcomes.push({name:f.home+' – '+f.away,msg:'Đã tạo trận.',match:result.match});}return {outcomes};});
 }
 if(action==='web-result-list')return {matches:await query(`SELECT f.match,f.fixture_id,v.name,v.time,v.statusname FROM bmt.bet_api_football_fixture f JOIN bmt.vbet_match_total v ON v.match=f.match WHERE (@admin OR v.user_host=@actor) AND v.status=3 ORDER BY v.time DESC`,{admin:user.admin,actor:user.id})};
 if(action==='web-result-import'){
  if(!Array.isArray(b.matches)||!b.matches.length||b.matches.length>10)throw new HttpError(400,'Chọn từ 1 đến 10 trận.');const outcomes=[];
  for(const match of b.matches){const allowed=await query('SELECT f.fixture_id FROM bmt.bet_api_football_fixture f JOIN bmt.vbet_match_total m ON m.match=f.match WHERE f.match=@match AND m.status=3 AND (@admin OR m.user_host=@actor)',{match:text(match,32),admin:user.admin,actor:user.id});if(!allowed.length){outcomes.push({match,msg:'Bỏ qua vì trận không còn chờ kết quả hoặc bạn không có quyền.'});continue;}const fetched=await provider('api-football',`fixtures?id=${allowed[0].fixture_id}`),f=fetched.data.response?.[0];if(!f||!['HT','FT','AET','PEN'].includes(f.fixture?.status?.short)){outcomes.push({match,msg:'Chưa có kết quả hiệp/trận chính thức.'});continue;}
   const patch:Row={};for(const [part,source]of [['h1','halftime'],['ft','fulltime']])if((part==='h1'||['FT','AET','PEN'].includes(f.fixture.status.short))&&f.score?.[source]?.home!=null&&f.score?.[source]?.away!=null){patch[part+'_goal_home']=String(f.score[source].home);patch[part+'_goal_way']=String(f.score[source].away);}
   let statsMessage='';try{
    const stats=await provider('api-football',`fixtures/statistics?fixture=${allowed[0].fixture_id}&half=true`),statValues:Row={};
    for(const [side,teamId]of [['home',f.teams.home.id],['way',f.teams.away.id]] as const){const team=stats.data.response?.find((r:Row)=>r.team?.id===teamId);const read=(period:string,key:string)=>{const value=team?.[period]?.find((r:Row)=>r.type===key)?.value;return value==null?null:Number(value);};const cards=(period:string)=>read(period,'Red Cards')===0?read(period,'Yellow Cards'):null;const add=(a:number|null,b:number|null)=>a==null||b==null?null:a+b;
     statValues['h1_conner_'+side]=read('statistics_1h','Corner Kicks');statValues['h1_card_'+side]=cards('statistics_1h');
     statValues['ft_conner_'+side]=f.fixture.status.short==='FT'?read('statistics','Corner Kicks'):add(read('statistics_1h','Corner Kicks'),read('statistics_2h','Corner Kicks'));
     statValues['ft_card_'+side]=f.fixture.status.short==='FT'?cards('statistics'):add(cards('statistics_1h'),cards('statistics_2h'));
    }
    for(const prefix of ['h1_conner','h1_card','ft_conner','ft_card'])if(statValues[prefix+'_home']!=null&&statValues[prefix+'_way']!=null){patch[prefix+'_home']=String(statValues[prefix+'_home']);patch[prefix+'_way']=String(statValues[prefix+'_way']);}
   }catch{statsMessage=' Chưa lấy được thống kê góc/thẻ; giữ kết quả đã nhập.';}
   await transaction(async tx=>{await query("SELECT bmt.require_owner('football',@p::jsonb,@actor::integer)",{p:JSON.stringify({match}),actor:user.id},tx);const old=await query('SELECT code,result_home,result_way FROM bmt.bet_match WHERE match=@match FOR UPDATE',{match:text(match,32)},tx);const values:Row={match};for(const [prefix,codes]of [['h1_conner',['01','11']],['ft_conner',['03','13']],['h1_goal',['21','31','41']],['ft_goal',['23','33','43']],['h1_card',['51','61']],['ft_card',['53','63']]] as [string,string[]][]){const row=old.find(r=>codes.includes(r.code));for(const side of ['home','way'])values[prefix+'_'+side]=row?.['result_'+side]??'';}const serve=old.find(r=>r.code==='71');values.serve_result=serve?.result_home!=null&&Number(serve.result_home)===1?'H':serve?.result_home!=null&&Number(serve.result_home)===0?'W':'';await query("SELECT bmt.save_result('football',@p::jsonb,@actor::integer)",{p:JSON.stringify({...values,...patch}),actor:user.id},tx);});outcomes.push({match,msg:'Đã cập nhật kết quả.'+statsMessage});
  }return {outcomes};
 }
 throw new HttpError(404,'Thao tác lấy từ web không tồn tại.');
}

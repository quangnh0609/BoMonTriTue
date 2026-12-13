// Mirrors the legacy end-game operation. Only ticketed markets receive synthetic draws.
type Row=Record<string,any>;
const present=(v:unknown)=>v!=null&&String(v).trim()!=='';
export function completeEsportResults(existing:Row[],pending:Row[],codes:string[]):Row[]{
 const changes=new Map(pending.map(g=>[Number(g.game_no),{...g}]));
 const effective=(g:Row)=>({...g,...Object.fromEntries(Object.entries(changes.get(Number(g.game_no))??{}).filter(([k,v])=>k==='game_no'||present(v)))});
 const scores=existing.filter(g=>Number(g.game_no)<6).map(effective).reduce((s,g)=>{if(['home','H'].includes(g.result_win))s.home++;if(['way','W'].includes(g.result_win))s.way++;return s;},{home:0,way:0});
 const groups=new Map<number,Set<string>>();for(const code of codes){const m=code.match(/^G(\d+)\.([A-Z]+)\./);if(m){const no=Number(m[1]);if(!groups.has(no))groups.set(no,new Set());groups.get(no)!.add(m[2]);}}
 for(const old of existing){const no=Number(old.game_no),markets=groups.get(no);if(!markets)continue;const row=changes.get(no)??{game_no:no},g=effective(old);const unentered=!present(g.result_win)||g.result_win==='draw';const force=unentered&&!Object.entries(row).some(([key,value])=>key.startsWith('result_')&&present(value));
  const put=(key:string,value:any)=>{if(!present(row[key])&&(force||!present(g[key])))row[key]=value;};
  const pair=(totalKey:string,hcKey:string,prefix:string,ou:string,hc:string)=>{if(!markets.has(ou)&&!markets.has(hc))return;if(!(unentered||!present(g[prefix+'_home'])&&!present(g[prefix+'_way'])))return;const total=Number(g[totalKey]||0),handicap=Number(g[hcKey]||0);const both=markets.has(ou)&&markets.has(hc);const home=both?(total-handicap)/2:markets.has(ou)?total:Math.max(-handicap,0),way=both?(total+handicap)/2:markets.has(ou)?0:Math.max(handicap,0);if(!Number.isFinite(home)||!Number.isFinite(way)||home<0||way<0)throw new Error(`Không thể tự tính hòa cho Game ${no} vì line không hợp lệ.`);put(prefix+'_home',String(home));put(prefix+'_way',String(way));};
  if(no===6&&(markets.has('OU')||markets.has('HC'))){row.result_kill_home=String(scores.home);row.result_kill_way=String(scores.way);}else pair('ou_line','hc_line','result_kill','OU','HC');
  pair('dragon_ou_line','dragon_hc_line','result_dragon','DOU','DHC');
  if(markets.has('MIN')&&(!present(g.result_minute)||unentered))put('result_minute',String(g.minute_line||0));
  for(const [market,key]of [['FD','first_dragon'],['FDT','first_dragon_type'],['FDCHEM','first_dragon_type'],['FDWIND','first_dragon_type'],['FDWATER','first_dragon_type'],['FDFIRE','first_dragon_type'],['FDEARTH','first_dragon_type'],['FIRST','first'],['THIRD','third'],['FIVE','five'],['TEN','ten']])if(markets.has(market)&&(!present(g['result_'+key])||unentered))put('result_'+key,'draw');
  if(no!==6&&(!present(g.result_win)||unentered))put('result_win','draw');changes.set(no,row);
 }
 return [...changes.values()];
}

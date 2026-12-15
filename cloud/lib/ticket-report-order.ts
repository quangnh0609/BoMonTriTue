type TicketRow=Record<string,any>;
const compare=(a:string,b:string)=>a<b?-1:a>b?1:0;
const nullableNumber=(a:number|null,b:number|null)=>a==null?(b==null?0:-1):b==null?1:a-b;
function game(code:string){const m=/^G(\d+)\..+/.exec(code);if(!m)return null;const n=Number(m[1]);return n<=2147483647?n:null;}
function marketOrder(code:string){
 if(!/^G.*\./.test(code))return null;
 const parts=code.split('.'),market=parts.at(-2),side=parts.at(-1);
 const pair=(start:number,home:string,away:string)=>side===home?start:side===away?start+1:start+9;
 switch(market){
  case 'OU':return pair(10,'O','U');case 'HC':return pair(20,'H','W');case 'MIN':return pair(30,'O','U');
  case 'DOU':return pair(40,'O','U');case 'DHC':return pair(50,'H','W');case 'FD':return pair(60,'H','W');
  case 'FDT':return 62;case 'FDCHEM':return 63;case 'FDWIND':return 64;case 'FDWATER':return 65;case 'FDFIRE':return 66;case 'FDEARTH':return 67;
  case 'FIRST':return pair(70,'H','W');case 'THIRD':return pair(80,'H','W');case 'FIVE':return pair(90,'H','W');case 'TEN':return pair(100,'H','W');case 'WIN':return pair(110,'H','W');default:return 999;
 }
}
// Mirror the final ORDER BY in the IIS bet_ticket_result procedure. Apply before
// any screen filters/pagination; UNION ALL in the PostgreSQL report has no order.
export function orderTicketReport<T extends TicketRow>(rows:T[]):T[]{
 return [...rows].sort((a,b)=>{
  const ac=String(a.code??'').trimEnd(),bc=String(b.code??'').trimEnd();
  const at=a.time==null?'':String(a.time),bt=b.time==null?'':String(b.time);
  const am=String(a.match??'').trim().padStart(128,' ').slice(-128),bm=String(b.match??'').trim().padStart(128,' ').slice(-128);
  const ae=/^G.*\./.test(ac),be=/^G.*\./.test(bc);
  return Number(a.user_id??0)-Number(b.user_id??0)||compare(at,bt)||compare(am,bm)||Number(b.systotal??0)-Number(a.systotal??0)
   ||nullableNumber(game(ac),game(bc))||nullableNumber(marketOrder(ac),marketOrder(bc))
   ||Number(!ac.startsWith('71'))-Number(!bc.startsWith('71'))
   ||compare(ae?'':ac.slice(-1),be?'':bc.slice(-1))||compare(ae?'':ac.slice(0,1),be?'':bc.slice(0,1));
 });
}

export function orderCopyTickets<T extends TicketRow>(rows:T[]):T[]{
 return orderTicketReport(rows.map(row=>({
  source:row,time:row.time,match:row.match,
  // Copy codes include the selected side; reports store it separately.
  code:/^\d{2}\.[HWDOU]$/.test(String(row.code))?String(row.code).split('.')[0]:row.code,
 }))).map(row=>row.source);
}

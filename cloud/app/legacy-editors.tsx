'use client';
import {useState,useRef} from 'react';
import {betRowStyle,betLabel} from '@/lib/bet-presentation';
import {ticketOptionOrder,ticketEntryLabel,updateTicketAmounts} from '@/lib/ticket-entry';
import {gameOdds} from '@/lib/domain';
import {SearchSelect,LinePicker,NumericInput} from './input-controls';
import {cleanText,moneyText} from './legacy-panels';
type Row=Record<string,any>;
export function FootballResultFields({values:v}:{values:Row}){return <table className="result-grid"><thead><tr><th>Kết quả</th><th>{cleanText(v.home_name||v.home)||'Chủ'}</th><th>{cleanText(v.way_name||v.way)||'Khách'}</th></tr></thead><tbody>{[['h1_conner','Góc hiệp 1'],['h1_goal','Bàn hiệp 1'],['h1_card','Thẻ hiệp 1'],['ft_conner','Góc trận'],['ft_goal','Bàn trận'],['ft_card','Thẻ trận']].filter(([key])=>!v.result_fields||v.result_fields.includes(key)).map(([key,title])=><tr key={key}><td>{title}</td>{['home','way'].map(side=><td key={side}><NumericInput aria-label={`${title} ${side==='home'?'Chủ':'Khách'}`} name={`${key}_${side}`} min="0" step="1" defaultValue={v[`${key}_${side}`]??''}/></td>)}</tr>)}{(!v.result_fields||v.result_fields.includes('serve'))&&<tr><td>Giao bóng</td>{[['H','Chủ'],['W','Khách']].map(([value,text])=><td key={value}><label><input type="radio" name="serve_result" value={value} defaultChecked={v.serve_result===value}/>{text}</label></td>)}</tr>}{v.result_fields?.length===0&&<tr><td colSpan={3}>Chưa có vé cược cần cập nhật kết quả cho trận này.</td></tr>}</tbody></table>;}
const rateGroups=[['ou','Tài Kill','ou_line','ou_over_win','ou_under_win'],['hc','Kill đội 1','hc_line','hc_home_win','hc_way_win'],['minute','Tài phút','minute_line','minute_over_win','minute_under_win'],['dragon_ou','Tài rồng','dragon_ou_line','dragon_ou_over_win','dragon_ou_under_win'],['dragon_hc','Rồng đội 1','dragon_hc_line','dragon_hc_home_win','dragon_hc_way_win']];
const pairs=[['first_dragon','Rồng đầu'],['first','Mạng đầu'],['third','3 mạng đầu'],['five','5 mạng đầu'],['ten','10 mạng đầu'],['win','Win']];
const dragons=[['tech','Công nghệ'],['chemtech','Hóa kỹ'],['wind','Gió'],['water','Nước'],['fire','Lửa'],['earth','Đất']];
export function EsportOddsFields({values:v}:{values:Row}){
 const [active,setActive]=useState(6),[rates,setRates]=useState(false),[games,setGames]=useState<Row[]>(()=>Array.from({length:6},(_,i)=>{
  const existing=v.games?.find((g:Row)=>Number(g.game_no)===i+1);
  if(v.edit||v.games?.length||(i!==0&&i!==5))return {...existing};
  const defaults:Row={};
  for(const [,,,over,under] of rateGroups.filter((_,group)=>i!==5||group<2)){
   defaults[over]=0.9;defaults[under]=0.9;
  }
  if(i===0)for(const [key] of dragons)defaults[`first_dragon_${key}_win`]=5.5;
  return defaults;
 }));
 function field(index:number,key:string,title:string,line=false){const name=`game:${index}:${key}`;return <label className="field"><span>{title}</span>{line?<LinePicker name={name} aria-label={`${index===5?'BO x':`Game ${index+1}`} ${title}`} value={games[index][key]??''} onValueChange={value=>setGames(current=>current.map((g,i)=>i===index?{...g,[key]:value}:g))}/>:<NumericInput name={name} aria-label={`${index===5?'BO x':`Game ${index+1}`} ${title}`} step="any" value={games[index][key]??''} onChange={e=>setGames(current=>current.map((g,i)=>i===index?{...g,[key]:e.target.value}:g))}/>}</label>;}
 return <div className="esport-odds-editor"><div className="game-tabs" role="tablist" aria-label="Game">{[6,1,2,3,4,5].map(no=><button type="button" role="tab" aria-selected={active===no} key={no} onClick={()=>setActive(no)}>{no===6?'BO x':`Game ${no}`}</button>)}</div><div className="game-tools"><button type="button" className="rate-toggle" onClick={()=>setRates(!rates)}>Rate</button>{active>1&&active<6&&<button type="button" className="small" onClick={()=>setGames(current=>current.map((g,i)=>i===active-1?{...current[0]}:g))}><i aria-hidden="true" className="fa-solid fa-copy"/> Copy Game 1</button>}</div>{games.map((game,index)=>{const bo=index===5;return <div key={index} role="tabpanel" hidden={active!==index+1} className="game-panel">{rateGroups.filter((_,i)=>!bo||i<2).map(([group,title,line,over,under],i)=><div className="market-editor-row" key={group}>{field(index,line,bo?(i===0?'Tài game':'Game đội 1'):title,i<3)}<div hidden={!rates}>{field(index,over,i===0||i===2||i===3?'Rate Tài':'Rate Đội 1')}</div><div hidden={!rates}>{field(index,under,i===0||i===2||i===3?'Rate Xỉu':'Rate Đội 2')}</div></div>)}{!bo&&<>{pairs.map(([key,title])=><div className="pair-editor-row" key={key}>{field(index,`${key}_home_win`,`${title} - Đội 1`)}{field(index,`${key}_way_win`,`${title} - Đội 2`)}</div>)}<div className="pair-editor-row">{dragons.map(([key,title])=><div key={key}>{field(index,`first_dragon_${key}_win`,`Rồng đầu ${title.toLowerCase()}`)}</div>)}</div></>}</div>;})}</div>;
}
export function EsportResultFields({values:v}:{values:Row}){
 const [active,setActive]=useState<number>(Number(v.games?.[0]?.game_no)||1);
 const selector=(name:string,title:string,value:unknown,options:string[][])=> <label className="field"><span>{title}</span><select name={name} defaultValue={String(value??'')}><option value="">Chưa có</option>{options.map(([key,text])=><option key={key} value={key}>{text}</option>)}</select></label>;
 return <div className="esport-result-editor"><div className="game-tabs" role="tablist">{[...(v.games??[])].sort((a,b)=>Number(a.game_no===6?-1:a.game_no)-Number(b.game_no===6?-1:b.game_no)).map((g:Row)=><button type="button" role="tab" aria-selected={active===Number(g.game_no)} key={g.game_no} onClick={()=>setActive(Number(g.game_no))}>{g.game_no===6?'BO x':`Game ${g.game_no}`}</button>)}</div>{(v.games??[]).map((g:Row)=>{const index=Number(g.game_no)-1;return <div className="game-panel" hidden={active!==Number(g.game_no)} key={g.game_no}><table className="result-grid"><thead><tr><th>Kết quả</th><th>Đội 1</th><th>Đội 2</th></tr></thead><tbody>{[['result_kill','Kill / Game'],...Number(g.game_no)!==6?[['result_dragon','Rồng']]:[]].map(([key,title])=><tr key={key}><td>{title}</td>{['home','way'].map(side=><td key={side}><NumericInput name={`game:${index}:${key}_${side}`} aria-label={`${title} ${side==='home'?'Đội 1':'Đội 2'}`} min="0" step="any" decimalPlaces={3} defaultValue={g[`${key}_${side}`]??''}/></td>)}</tr>)}</tbody></table>{Number(g.game_no)!==6&&<><label className="field"><span>Phút</span><NumericInput name={`game:${index}:result_minute`} min="0" step="any" decimalPlaces={3} defaultValue={g.result_minute??''}/></label><div className="pair-editor-row">{['first_dragon','first','third','five','ten','win'].map((key,i)=><div key={key}>{selector(`game:${index}:result_${key}`,['Rồng đầu','Mạng đầu','3 mạng đầu','5 mạng đầu','10 mạng đầu','Đội thắng'][i],g[`result_${key}`],[['home','Đội 1'],['way','Đội 2'],['draw','Hòa']])}</div>)}{selector(`game:${index}:result_first_dragon_type`,'Loại rồng đầu',g.result_first_dragon_type,[...dragons,['draw','Hòa']])}</div></>}</div>;})}<label className="end-game"><input type="checkbox" name="end_game"/> Kết thúc game (tự tính hòa các kèo còn trống và kết quả BO x)</label></div>;
}
export function ChampionFields({values:v,teams}:{values:Row;teams:Row[]}){
 const nextId=useRef(0);const [rows,setRows]=useState<Row[]>(()=>v.details?.map((r:Row,i:number)=>({...r,key:++nextId.current}))||[{key:++nextId.current}]);
 return <div className="champion-editor"><button type="button" className="small" onClick={()=>setRows([...rows,{key:++nextId.current}])}><i aria-hidden="true" className="fa-solid fa-plus"/> Thêm dòng</button><table><thead><tr><th>Đội</th><th>Tỷ lệ</th><th></th></tr></thead><tbody>{rows.map((r,i)=><tr key={r.key}><td><input type="hidden" name={`champion-id:${i}`} value={r.id??''}/><SearchSelect title={`Đội ${i+1}`} name={`team:${i}`} required defaultValue={String(r.team??'').trim()} placeholder="Chọn đội…" options={teams.filter(t=>t.is_active||t.team===r.team).map(t=>({value:String(t.team).trim(),label:t.team_name}))}/></td><td><NumericInput name={`rate:${i}`} aria-label={`Tỷ lệ đội ${i+1}`} required step="any" defaultValue={r.rate??r.rate_win??''}/></td><td><button type="button" className="ghost danger" aria-label={`Xóa dòng ${i+1}`} disabled={rows.length===1} onClick={()=>setRows(rows.filter(row=>row.key!==r.key))}><i aria-hidden="true" className="fa-solid fa-trash"/></button></td></tr>)}</tbody></table></div>;
}
export function ChampionResultFields({values:v}:{values:Row}){return <table className="champion-results"><thead><tr><th>Đội</th><th>Thắng</th><th>Thua</th></tr></thead><tbody>{(v.details??[]).map((r:Row,i:number)=><tr key={r.id}><td>{cleanText(r.team_name||r.team)}</td><td><input type="radio" name={`result:${i}`} value="win" defaultChecked={r.result_win===true}/></td><td><input type="radio" name={`result:${i}`} value="lost" defaultChecked={r.result_win===false}/></td></tr>)}</tbody></table>;}
export function TicketEntryFields({values:v,codes,users,busy,onUser}:{values:Row;codes:Row[];users:Row[];busy:boolean;onUser:(id:number)=>Promise<void>}){
 const [amounts,setAmounts]=useState<Record<string,string>>(()=>Object.fromEntries(codes.map(c=>[c.code,String(c.money??0)])));
 function ticketName(c:Row){
  return betLabel(ticketEntryLabel(v.kind,c.code,cleanText(c.code_name||c.name||c.code)));
 }
 function set(code:string,value:string){
  setAmounts(current=>updateTicketAmounts(current,v.kind,code,value));
 }
 const groups=new Map<string,Map<string,Row[]>>();
 for(const c of codes){
  const code=String(c.code);
  const part=v.kind==='champion'?'Chung cuộc':code.startsWith('71.')?'Giao bóng':
   /^(H1|H2|FT|Game\s*\d+|G\d+)\./i.exec(ticketName(c))?.[1]||
   (v.kind==='esport'?code.split('.')[0]:({1:'H1',2:'H2',3:'FT'} as Record<string,string>)[code[1]]||'Kèo trận đấu');
  const key=v.kind==='champion'?'teams':code.split('.').slice(0,v.kind==='esport'?2:1).join('.');
  if(!groups.has(part))groups.set(part,new Map());
  const markets=groups.get(part)!;
  if(!markets.has(key))markets.set(key,[]);
  markets.get(key)!.push(c);
 }
 const selected=Object.values(amounts).map(Number).filter(n=>n>0);
 function option(c:Row,part:string){
  const label=ticketName(c);
  const title=label.startsWith(part+'.')?label.slice(part.length+1).trim():label;
  return <div key={c.code} className="wager-cell" data-active={Number(amounts[c.code])>0}>
   <strong>{title}</strong>
   <div className="money-stepper"><button type="button" className="danger" aria-label={`Giảm tiền ${c.code}`} disabled={busy} onClick={()=>set(c.code,String(Math.max(0,Number(amounts[c.code]||0)-50000)))}>−</button><input name={`money:${c.code}`} aria-label={`Số tiền ${ticketName(c)}`} inputMode="numeric" autoComplete="off" value={moneyText(amounts[c.code])} onFocus={e=>e.currentTarget.select()} onClick={e=>e.currentTarget.select()} onChange={e=>{const raw=e.target.value.replace(/\s/g,'');if(/^\d{0,12}$/.test(raw))set(c.code,raw);}}/><button type="button" className="bet" aria-label={`Tăng tiền ${c.code}`} disabled={busy} onClick={()=>set(c.code,String(Math.min(999999999999,Number(amounts[c.code]||0)+50000)))}>+</button></div>
  </div>;
 }
 return <div className="ticket-entry">
  {v.canChooseBettor&&<div className="form-grid"><label className="field"><span>Người cược *</span>{users.length===1?<input readOnly value={users[0].fullName||users[0].name}/>:<SearchSelect title="Người cược" value={String(v.user_id)} onChange={id=>{if(id)void onUser(Number(id));}} required options={users.map(u=>({value:String(u.id),label:u.fullName||u.name}))}/>}</label></div>}
  {v.late&&<small className="late-wager">Đã qua giờ nhận cược</small>}
  <div className="ticket-options">
   {Array.from(groups,([part,markets])=>{
    const first=markets.values().next().value![0];
    return <section key={part}>
     <h3 style={{background:betRowStyle(first.code).background||'Lavender'}}>{part}</h3>
     {Array.from(markets,([key,items])=>
      <div className="wager-pair" key={key}>
       {items.slice().sort((a,b)=>ticketOptionOrder(String(a.code))-ticketOptionOrder(String(b.code))).map(c=>option(c,part))}
      </div>)}
    </section>;
   })}
  </div>
  {!codes.length?<div className="empty">Không có kèo để nhập.</div>:
   <output className="wager-total">{selected.length} vé <b>{moneyText(selected.reduce((a,b)=>a+b,0))} đ</b></output>}
 </div>;
}

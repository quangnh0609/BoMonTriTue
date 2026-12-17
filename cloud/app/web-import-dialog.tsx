'use client';
import {PopupBody} from './popup-body';
import {useEffect,useRef,useState} from 'react';
import {NumericInput,LinePicker} from './input-controls';
import {legacyApi} from './legacy-panels';
import {editPreviewMarkets} from '../lib/web-preview-edits';
type Row=Record<string,any>;
function webTime(value:unknown,fromApi=false){const d=new Date(String(value??''));if(Number.isNaN(d.valueOf()))return String(value??'');const opts={timeZone:fromApi?'Asia/Ho_Chi_Minh':'UTC'};return d.toLocaleTimeString('en-GB',{...opts,hour:'2-digit',minute:'2-digit'})+' '+d.toLocaleDateString('en-GB',opts);}
export default function WebImportDialog({mode='matches',catalog,onClose,onDone}:{mode?:'matches'|'results';catalog:{teams:Row[];seasons:Row[]};onClose:()=>void;onDone:()=>void}){
 const [step,setStep]=useState(mode==='results'?'scores':'mode'),[source,setSource]=useState('api-football'),[leagues,setLeagues]=useState<Row[]>([]),[days,setDays]=useState<string[]>([new Date(Date.now()+7*3600000).toISOString().slice(0,10)]),[chosenLeagues,setChosenLeagues]=useState<string[]>([]),[matches,setMatches]=useState<Row[]>([]),[selected,setSelected]=useState<string[]>([]),[previews,setPreviews]=useState<Row[]>([]),[mapping,setMapping]=useState<Record<string,string>>({}),[edits,setEdits]=useState<Record<string,Row>>({}),[newCodes,setNewCodes]=useState<Record<string,string>>({}),[busy,setBusy]=useState(false),[error,setError]=useState(''),[quota,setQuota]=useState<Row>({}),[outcomes,setOutcomes]=useState<Row[]>([]);
 async function run(task:()=>Promise<void>){setBusy(true);setError('');try{await task();}catch(e){setError((e as Error).message);}finally{setBusy(false);}}
 const dates=Array.from({length:7},(_,i)=>new Date(Date.now()+7*3600000+i*86400000).toISOString().slice(0,10));
 const key=(r:Row)=>`${r.source}:${r.id}`;
 const toggle=(v:string,list:string[],setter:(v:string[])=>void)=>setter(list.includes(v)?list.filter(k=>k!==v):[...list,v]);
 async function chooseSource(src:string){setSource(src);setStep('filter');setLeagues([]);setChosenLeagues([]);await run(async()=>{const r=await legacyApi('web-leagues',{source:src});setLeagues(r.leagues);setQuota(r.quota||{});});}
 async function search(){await run(async()=>{const r=await legacyApi('web-search',{source,days,leagues:chosenLeagues});setMatches(r.matches);setQuota(r.quota||{});setSelected([]);setStep('results');});}
 async function preview(){await run(async()=>{const items=[],failures=[];for(const match of matches.filter(r=>selected.includes(key(r)))){try{const r=await legacyApi('web-preview',{source,token:match.token});items.push(r);setQuota(r.quota||{});}catch(e){failures.push(`${match.home} – ${match.away}: ${(e as Error).message}`);}}setPreviews(items);setMapping({});setEdits({});setNewCodes({});if(items.length)setStep('preview');if(failures.length)setError(`Lấy được kèo ${items.length}/${selected.length} trận. Chỉ các trận hiển thị bên dưới sẽ được tạo. `+failures.join(' · '));});}

 function confirmPreview(){try{for(const r of previews)editPreviewMarkets(r.markets,edits,key(r));setError('');if(mappingNeeds(previews,catalog).length)setStep('mapping');else void create();}catch(e){setError((e as Error).message);}}
 async function create(){const missing=mappingNeeds(previews,catalog).find(n=>!mapping[n.id]||mapping[n.id]==='__new__'&&!/^[A-Za-z0-9_-]{1,16}$/.test(newCodes[n.id]||''));if(missing){setError(`Chọn cách xử lý hoặc nhập mã hợp lệ cho ${missing.name} trước khi tiếp tục.`);return;}await run(async()=>{const r=await legacyApi('web-create',{previews:previews.map(p=>p.previewToken),mapping,edits,newCodes});setOutcomes(r.outcomes);setStep('done');onDone();});}
 async function loadScores(){await run(async()=>{const r=await legacyApi('web-result-list');setMatches(r.matches);setSelected([]);setOutcomes([]);});}
 const linkedMatches=step==='scores'?matches.filter(m=>m.fixture_id).map(m=>m.match):[];
 const dialogRef=useRef<HTMLElement>(null);
 useEffect(()=>{if(mode==='results')void loadScores();},[]);
 useEffect(()=>{const old=document.body.style.overflow,opener=document.activeElement as HTMLElement|null;document.body.style.overflow='hidden';return()=>{document.body.style.overflow=old;opener?.focus();};},[]);
 useEffect(()=>{if(!busy)Array.from(dialogRef.current?.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled)')??[]).find(n=>n.getClientRects().length)?.focus();},[step,busy]);
 function onKeys(e:React.KeyboardEvent){if(e.defaultPrevented)return;if(e.key==='Escape'){e.preventDefault();return;}if(e.key==='Tab'){const nodes=Array.from(dialogRef.current?.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled),select:not(:disabled),[tabindex="0"]')??[]).filter(n=>n.getClientRects().length);const first=nodes[0],last=nodes.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}}}

 const sourceName=source==='api-football'?'API-Football':'The Odds API';
 const quotaText=`${source==='api-football'?'Lượt gọi hôm nay':'Credits còn lại'}: ${quota.remaining??'—'} / ${quota.limit??'—'} · Reset: ${source==='api-football'?'Theo hạn mức ngày của tài khoản':'—'}`;
 const title=step==='mode'?'Lấy từ web':step==='source'?'Chọn nguồn lấy trận và kèo':step==='filter'?`Lấy trận đấu từ ${sourceName}`:step==='results'?`Chọn trận đấu từ ${sourceName}`:step==='mapping'?'Đối chiếu đội bóng và giải đấu':step==='preview'?'Xem trước kèo API-Football sẽ tạo':step==='scores'?'Lấy kết quả từ API-Football':'Kết quả thực hiện';
 return <div className="overlay web-import-overlay"><section ref={dialogRef} onKeyDown={onKeys} className={`dialog web-import stage-${step}`} role="dialog" aria-modal="true" aria-label={title}><div className="dialog-head"><h2>{title}</h2><button className="ghost" aria-label="Đóng" disabled={busy} onClick={onClose}>×</button></div><PopupBody busy={busy}>{error&&<p className="error" role="alert">{error}</p>}
 {step==='mode'&&<><div className="source-buttons"><button onClick={()=>chooseSource('api-football')}>Kèo đấu</button><button onClick={()=>{setSource('api-football');setStep('scores');void loadScores();}}>Kết quả</button></div><footer className="dialog-footer"><button className="cancel" onClick={onClose}>Đóng</button></footer></>}
 {step==='source'&&<><div className="source-buttons"><button disabled={busy} onClick={()=>chooseSource('the-odds-api')}>The Odds API</button><button disabled={busy} onClick={()=>chooseSource('api-football')}>API-Football</button></div><footer className="dialog-footer"><button className="cancel" disabled={busy} onClick={onClose}>Đóng</button></footer></>}
 {step==='filter'&&<><p className="source-note">Lấy danh sách trận cũng tính lượt gọi API. Quyền truy cập mùa giải và kèo phụ thuộc gói tài khoản.</p><p className="quota">{quotaText}</p><p>Ngày thi đấu (chọn một hoặc nhiều ngày)</p><div className="import-days" role="group" aria-label="Ngày thi đấu">{dates.map(day=><button type="button" key={day} aria-pressed={days.includes(day)} onClick={()=>toggle(day,days,setDays)}>{day.slice(8)}/{day.slice(5,7)}</button>)}</div><p>Giải đấu (chọn một hoặc nhiều giải)</p><fieldset className="import-leagues" disabled={busy}><label className="all-leagues"><input type="checkbox" aria-label="Chọn tất cả giải đấu" checked={!!leagues.length&&chosenLeagues.length===leagues.length} ref={el=>{if(el)el.indeterminate=chosenLeagues.length>0&&chosenLeagues.length<leagues.length;}} onChange={e=>setChosenLeagues(e.target.checked?leagues.map(l=>l.id):[])}/>Chọn tất cả giải đấu</label>{leagues.map(league=><label key={league.id}><input type="checkbox" checked={chosenLeagues.includes(league.id)} onChange={()=>toggle(league.id,chosenLeagues,setChosenLeagues)}/>{league.name}</label>)}{!busy&&!leagues.length&&<p>Chưa tải được danh sách giải.</p>}</fieldset><footer className="dialog-footer"><button className="cancel" onClick={onClose}>Đóng</button><button disabled={busy||!days.length||!chosenLeagues.length} onClick={search}>Lọc</button></footer></>}
 {step==='results'&&<><p className="quota">{quotaText}</p><label><input type="checkbox" checked={matches.length>0&&selected.length===matches.length} onChange={e=>setSelected(e.target.checked?matches.map(key):[])}/> Chọn tất cả</label><div className="import-matches">{matches.map(r=><label key={key(r)}><input type="checkbox" checked={selected.includes(key(r))} onChange={()=>toggle(key(r),selected,setSelected)}/><span><b>{webTime(r.kickoff,true)} | {r.league} | {r.home} – {r.away}</b></span></label>)}</div><p className="import-message">{matches.length?`Tìm thấy ${matches.length} trận. Chọn trận để xem trước kèo.${selected.length>20?' Chọn tối đa 20 trận mỗi lần.':''}`:'Không có trận phù hợp trong các ngày đã chọn.'}</p><footer className="dialog-footer"><button className="cancel" onClick={()=>setStep('filter')}>Lọc lại</button><button className="cancel" onClick={onClose}>Đóng</button><button disabled={busy||!selected.length||selected.length>20} onClick={preview}>{`Xem trước kèo (${selected.length})`}</button></footer></>}
 {step==='mapping'&&<><WebCatalogMapping previews={previews} catalog={catalog} mapping={mapping} newCodes={newCodes} setMapping={setMapping} setNewCodes={setNewCodes}/><footer className="dialog-footer"><button className="cancel" disabled={busy} onClick={()=>setStep('preview')}>Quay lại</button><button disabled={busy} onClick={create}>Tiếp tục tạo trận</button></footer></>}
 {step==='preview'&&<><p className="quota">{quotaText}</p>{previews.map(r=><WebOddsPreview key={key(r)} fixture={r} edits={edits} onEdit={(id,field,value)=>setEdits(old=>({...old,[id]:{...old[id],[field]:value}}))}/>)}<footer className="dialog-footer"><button className="cancel" disabled={busy} onClick={()=>setStep('results')}>Chọn lại trận</button><button disabled={busy} onClick={confirmPreview}>Xác nhận tạo các kèo này</button></footer></>}
 {step==='scores'&&<>
  <p className="source-note">Các trận Chờ kết quả có mã API-Football có thể lấy kết quả tự động.</p>
  <p className="quota">{quotaText}</p>
  {!!linkedMatches.length&&<button type="button" className="small" disabled={busy}
    onClick={()=>setSelected(selected.length===linkedMatches.length?[]:linkedMatches)}>
    {selected.length===linkedMatches.length?'Bỏ chọn tất cả':'Chọn tất cả'} ({selected.length}/{linkedMatches.length})
  </button>}
  <div className="import-matches">
   {!busy&&!error&&!matches.length&&<p className="empty">Không có trận nào đang chờ kết quả.</p>}
   {matches.map(r=><label key={r.match}><input type="checkbox" disabled={busy||!r.fixture_id} checked={selected.includes(r.match)} onChange={()=>toggle(r.match,selected,setSelected)}/><span><b>{r.name}</b><small>{webTime(r.time)} · {r.statusname}{!r.fixture_id&&' · Thiếu mã API-Football, vui lòng nhập kết quả thủ công.'}</small></span></label>)}
  </div>
  {!!outcomes.length&&<div role="status">Đã xử lý {outcomes.length} trận.
    {outcomes.map(o=><div className="score-outcome" key={o.match}>{o.name} · {o.msg}</div>)}
  </div>}
  <footer className="dialog-footer"><button className="cancel" disabled={busy} onClick={()=>setStep('mode')}>Quay lại</button>
   <button disabled={busy||!selected.length} onClick={()=>run(async()=>{
    setOutcomes([]);
    try{
     for(const match of selected){
      const r=await legacyApi('web-result-import',{matches:[match]});
      const name=matches.find(m=>m.match===match)?.name;
      setOutcomes(previous=>[...previous,...r.outcomes.map((o:Row)=>({...o,name}))]);
      setSelected(previous=>previous.filter(id=>id!==match));
     }
    }finally{
     onDone();
     const refreshed=await legacyApi('web-result-list');
     setMatches(refreshed.matches);
     setSelected(previous=>previous.filter(id=>refreshed.matches.some((m:Row)=>m.match===id&&m.fixture_id)));
    }
   })}>Lấy và lưu kết quả</button>
  </footer>
 </>}
 {step==='done'&&<><div className="import-outcomes">{outcomes.map((r,i)=><p key={i}><b>{r.name||r.match}</b>: {r.msg}</p>)}</div><footer className="dialog-footer"><button onClick={onClose}>Đóng</button></footer></>}
 </PopupBody></section>{busy&&<div className="web-import-loading" role="status"><div><span className="import-spinner"/>Đang tải dữ liệu… Vui lòng chờ.</div></div>}</div>;
}

function WebOddsPreview({fixture:r,edits,onEdit}:{fixture:Row;edits:Record<string,Row>;onEdit:(id:string,field:string,value:string)=>void}){
 const [rates,setRates]=useState(false);
 const rows:[string,string,string,boolean?][]=[];
 const pair=(type:string,label:string,home:string,away:string)=>{rows.push([type,'line',label],[type,'home',home,true],[type,'away',away,true]);};
 pair('2','Tài bàn','Rate tài','Rate xỉu');pair('3','Bàn (chủ nhà)','Rate chủ','Rate khách');
 rows.push(['4','home','Chủ (1X2)'],['4','draw','Hòa (1X2)'],['4','away','Khách (1X2)']);
 pair('0','Tài góc','Rate tài','Rate xỉu');pair('1','Góc (chủ nhà)','Rate chủ','Rate khách');pair('5','Tài thẻ','Rate tài','Rate xỉu');pair('6','Thẻ (chủ nhà)','Rate chủ','Rate khách');pair('7','Giao bóng H1','Rate chủ','Rate khách');
 return <article className="web-odds-preview"><h3>{webTime(r.kickoff,true)} | {r.league} | {r.home} – {r.away}</h3><table><thead><tr><th>Loại kèo <button className="rate-toggle" aria-expanded={rates} onClick={()=>setRates(!rates)}>Rate</button></th><th>Hiệp 1</th><th>Cả trận</th></tr></thead><tbody>{rows.filter(row=>!row[3]||rates).map(([type,field,label,isRate])=><tr key={type+field} className={isRate?'rate-row':''}><th>{label}</th>{['1','3'].map(period=>{if(type==='7'&&period==='3')return <td key={period}>—</td>;const code=type+period,m=r.markets.find((m:Row)=>m.code===code),id=`${r.source}:${r.id}:${code}`,value=edits[id]?.[field]??m?.[field]??(type==='7'?(field==='line'?'0':'1'):field!=='line'&&type!=='4'?'.9':'');const aria=`${r.home} – ${r.away}: ${label} ${period==='1'?'H1':'FT'}`;return <td key={period}>{field==='line'&&type!=='7'?<LinePicker aria-label={aria} value={value} onValueChange={v=>onEdit(id,field,v)}/>:<NumericInput aria-label={aria} value={value} min={field==='line'?'-100':'0'} max={field==='line'?'100':'1000'} onChange={e=>onEdit(id,field,e.target.value)}/ >}{field==='line'&&<small>{edits[id]?.[field]!=null?'Đã chỉnh sửa':m?(m.estimated?'Suy từ FT':m.bookmaker):'Có thể nhập thêm'}</small>}</td>;})}</tr>)}</tbody></table></article>;
}

function mappingNeeds(previews:Row[],catalog:{teams:Row[];seasons:Row[]}){
 const needs:Row[]=[];
 for(const r of previews)for(const [side,name,kind,list] of [['season',r.league,'season',catalog.seasons],['home',r.home,'team',catalog.teams],['way',r.away,'team',catalog.teams]] as const){
  const norm=(v:unknown)=>String(v??'').trim().toLowerCase();
  const alias=r.source==='api-football'?'api_football_name':'the_odds_api_name';
  if(list.filter(t=>t.is_active&&(norm(t[kind+'_name'])===norm(name)||norm(t[alias])===norm(name))).length===1)continue;
  const shared=needs.find(n=>n.kind===kind&&norm(n.name)===norm(name));const id=`${r.source}:${r.id}:${side}`;
  if(shared)shared.ids.push(id);else needs.push({id,ids:[id],name,kind,list});
 }
 return needs;
}
function WebCatalogMapping({previews,catalog,mapping,newCodes,setMapping,setNewCodes}:{previews:Row[];catalog:{teams:Row[];seasons:Row[]};mapping:Record<string,string>;newCodes:Record<string,string>;setMapping:(v:Record<string,string>)=>void;setNewCodes:(v:Record<string,string>)=>void}){
 const [search,setSearch]=useState<Record<string,string>>({});
 const norm=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/gi,'d').toLowerCase();
 return <>{mappingNeeds(previews,catalog).map(n=>{const kind=n.kind==='season'?'giải':'đội',creating=mapping[n.id]==='__new__';const update=(value:string)=>setMapping({...mapping,...Object.fromEntries(n.ids.map((id:string)=>[id,value]))});return <article className="import-mapping" key={n.id}><h3>{n.kind==='season'?'Giải đấu':'Đội'}: {n.name}</h3><div className="mapping-modes" role="group" aria-label={'Chế độ đối chiếu '+n.name}><button aria-pressed={creating} onClick={()=>update('__new__')}>Tạo mới</button><button aria-pressed={!creating} onClick={()=>update('')}>Chọn {kind} đang có</button></div>{creating?<input aria-label={`Mã ${kind} mới cho ${n.name}`} placeholder={`Mã ${kind} mới (tối đa 16 ký tự)`} maxLength={16} value={newCodes[n.id]||''} onChange={e=>setNewCodes({...newCodes,...Object.fromEntries(n.ids.map((id:string)=>[id,e.target.value]))})}/>:<><input type="search" aria-label={`Tìm ${kind} cho ${n.name}`} placeholder={`Tìm ${kind} theo mã hoặc tên`} value={search[n.id]||''} onChange={e=>setSearch({...search,[n.id]:e.target.value})}/><p className="mapping-selection">{mapping[n.id]?`Đã chọn: ${n.list.find((t:Row)=>t[n.kind]===mapping[n.id])?.[n.kind+'_name']} (${mapping[n.id]})`:`Bấm vào kết quả để chọn ${kind}.`}</p><div className="mapping-options">{n.list.filter((t:Row)=>t.is_active&&norm([t[n.kind],t[n.kind+'_name'],t.api_football_name,t.the_odds_api_name].join(' ')).includes(norm(search[n.id]||''))).map((t:Row)=><button key={t[n.kind]} aria-pressed={mapping[n.id]===t[n.kind]} onClick={()=>update(t[n.kind])}>{t[n.kind+'_name']} ({t[n.kind]})</button>)}</div><small>Lựa chọn được lưu khi tạo trận thành công để tự nhận diện ở lần lấy tiếp theo.</small></>}</article>;})}</>;
}

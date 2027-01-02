'use client';
import PullToRefresh from './pull-to-refresh';
import ActionIcon from './action-icon';
import {ticketPermissions} from '@/lib/ticket-permissions';
import {betLabel,betRowStyle} from '@/lib/bet-presentation';
import {useEffect,useState,type FormEvent} from 'react';
import {SearchSelect,NumericInput} from './input-controls';
type Row=Record<string,any>;
export const cleanText=(v:unknown)=>String(v??'').replace(/<br\s*\/?\s*>/gi,'\n').replace(/<[^>]*>/g,'').trim();
export const moneyText=(v:unknown)=>Math.round(Number(v)||0).toString().replace(/\B(?=(\d{3})+(?!\d))/g,' ');
export function dateText(v:unknown){const value=String(v??'');if(!value)return '';const d=new Date(value);return Number.isNaN(d.valueOf())?value:d.toLocaleDateString('en-GB',{timeZone:'UTC'})+' '+d.toLocaleTimeString('en-GB',{timeZone:'UTC',hour:'2-digit',minute:'2-digit',second:'2-digit'});}
export async function legacyApi(action:string,values:Row={}){const r=await fetch('/api/data',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...values,action})});const b=await r.json();if(!r.ok)throw new Error(b.error||'Không thực hiện được.');return b.data;}
function I({name}:{name:string}){return <i className={`fa-solid fa-${name}`} aria-hidden="true"/>;}
export function SettingsPanel({user}:{user:{id:number;name:string;admin:boolean}}){
 const [showCutoffs,setShowCutoffs]=useState(false);
 function selectPanel(cutoffs:boolean){
  if(showCutoffs===cutoffs)return;
  setShowCutoffs(cutoffs);
  setNotice('');
 }
 const [data,setData]=useState<{accounts:Row[];cutoffs:Row[]}>({accounts:[],cutoffs:[]}),[error,setError]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false),[account,setAccount]=useState<Row|null>(null),[historyPage,setHistoryPage]=useState(0);
 const [loading,setLoading]=useState(true);
 async function load(){
   setLoading(true);setError('');
   try{setData(await legacyApi('settings'));return true;}
   catch(e){setError((e as Error).message);return false;}
   finally{setLoading(false);}
 }
 useEffect(()=>{void load();},[]);
 async function submit(e:FormEvent<HTMLFormElement>,action:string){e.preventDefault();setBusy(true);setError('');const values=Object.fromEntries(new FormData(e.currentTarget));try{await legacyApi(action,{...values,...(account?{user_id:account.id}:{})});setNotice(action==='cutoff-save'?'Đã khai báo mốc mới. Lịch sử trước đó được giữ nguyên.':'Cập nhật mật khẩu thành công.');setAccount(null);await load();}catch(e){setError((e as Error).message);}finally{setBusy(false);}}
 return <section className="panel settings-panel">
  <PullToRefresh disabled={loading||busy||!!account} refresh={load}/>
  {user.admin&&<div className="settings-tabs" role="group" aria-label="Cài đặt">
   <button type="button" disabled={busy} aria-pressed={!showCutoffs} onClick={()=>selectPanel(false)}>Danh sách user</button>
   <button type="button" disabled={busy} aria-pressed={showCutoffs} onClick={()=>selectPanel(true)}>Cấu hình mốc</button>
  </div>}
  {error&&<p className="error" role="alert">{error}</p>}{notice&&<p className="notice" role="status">{notice}</p>}
  {user.admin&&<div hidden={!showCutoffs}><div className="cutoff-settings"><h2>Mốc bắt đầu theo dõi dữ liệu vé cược</h2><p>Đang áp dụng: <b>{dateText(data.cutoffs[0]?.cutoff_at)}</b> (UTC+7).</p><form onSubmit={e=>submit(e,'cutoff-save')} className="cutoff-form"><label className="field"><span>Mốc mới (UTC+7)</span><input name="cutoff_at" type="datetime-local" step="1" required defaultValue={String(data.cutoffs[0]?.cutoff_at??'').replace(/Z$/,'').slice(0,19)} key={data.cutoffs[0]?.id}/></label><label className="field"><span>Ghi chú</span><input name="note" maxLength={500}/></label><button disabled={busy}>Khai báo mốc mới</button></form><h3>Lịch sử khai báo (mới nhất trước)</h3><div className="table-scroll"><table><thead><tr>{['ID','Mốc theo dõi','Khai báo lúc (UTC+7)','Người khai báo','Ghi chú','Trạng thái'].map(t=><th key={t}>{t}</th>)}</tr></thead><tbody>{data.cutoffs.slice(historyPage*20,(historyPage+1)*20).map(r=><tr key={r.id}><td>{r.id}</td><td>{dateText(r.cutoff_at)}</td><td>{dateText(r.declared_at_local)}</td><td>{r.declared_by_name}</td><td>{r.note}</td><td>{r.state}</td></tr>)}</tbody></table></div>{data.cutoffs.length>20&&<div className="pagination"><button disabled={!historyPage} onClick={()=>setHistoryPage(historyPage-1)}>Trước</button><span>{historyPage+1}</span><button disabled={(historyPage+1)*20>=data.cutoffs.length} onClick={()=>setHistoryPage(historyPage+1)}>Sau</button></div>}</div></div>}
 {(!user.admin||!showCutoffs)&&<div className="table-scroll"><table><thead><tr><th>STT</th><th>Tên đăng nhập</th><th>Tên hiển thị</th><th>Sửa</th></tr></thead><tbody>{data.accounts.map((u,i)=><tr key={u.id}><td>{i+1}</td><td className="blue">{u.name}</td><td>{u.fullName}</td><td><button className="password-key ghost" aria-label={`Đổi mật khẩu ${u.name}`} onClick={()=>{setError('');setAccount(u);}}><ActionIcon name="key"/></button></td></tr>)}</tbody></table></div>}
 {account&&<div className="overlay"><section className="dialog password" role="dialog" aria-modal="true" aria-label={`Đổi mật khẩu ${account.name}`}><div className="dialog-head"><h2>Đổi mật khẩu: <u>{account.name}</u></h2><button className="ghost" aria-label="Đóng" onClick={()=>setAccount(null)}>×</button></div><form className="dialog-body password-form" onSubmit={e=>submit(e,'account-password')}><div className="popup-fields">{error&&<p className="error" role="alert">{error}</p>}<label className="field"><span>Mật khẩu hiện tại</span><input name="currentPass" type="password" required autoComplete="current-password"/></label><label className="field"><span>Mật khẩu mới</span><input name="newPass" type="password" required minLength={8} autoComplete="new-password" onInput={e=>{const confirmation=e.currentTarget.form?.elements.namedItem('confirmPass') as HTMLInputElement;confirmation?.setCustomValidity(confirmation.value&&confirmation.value!==e.currentTarget.value?'Mật khẩu xác nhận không khớp.':'');}}/></label><label className="field"><span>Xác nhận lại mật khẩu</span><input name="confirmPass" type="password" required autoComplete="new-password" onInput={e=>e.currentTarget.setCustomValidity(e.currentTarget.value===(e.currentTarget.form?.elements.namedItem('newPass') as HTMLInputElement).value?'':'Mật khẩu xác nhận không khớp.')}/></label></div><footer className="dialog-footer"><button type="button" className="cancel" onClick={()=>setAccount(null)}>Hủy</button><button disabled={busy}>CẬP NHẬT</button></footer></form></section></div>}
 </section>;
}

export function TicketLedger({rows,user,event,onAction,compact=false,showFee=false,busy=false}:{rows:Row[];event?:Row;user:{id:number;admin:boolean};onAction?:(action:string,row:Row)=>void;compact?:boolean;showFee?:boolean;busy?:boolean}){
 const [selection,setSelection]=useState<Set<Row>|null>(null);
 const eligible=onAction&&!compact?rows.filter(r=>r.code!=='00'&&ticketPermissions(r,user).remove):[];
 const selected=eligible.filter(r=>selection?.has(r));
 function deleteSelected(){
  if(!selected.length||!window.confirm(`Xóa ${selected.length} vé cược đã chọn? Không thể hoàn tác.`))return;
  onAction?.('ticket-delete-many',{tickets:selected.map(({match,code,user_id,ticket})=>({match,code,user_id,ticket}))});
  setSelection(null);
 }
 const report=!event&&!compact;
 const footballMatch=event?.kind==='football';
 const canSettle=event&&(user.admin||Number(event.user_host??event.created_by)===user.id);
 const pending=new Set<number>();
 let stake=0,profit=0;
 if(event)for(const r of rows){
  if(String(r.rowBold)==='1'||!r.code)continue;
  stake+=Number(r.money)||0;
  profit-=Number(r.money_win)||0;
  if(r.result_name&&Number(r.clear)!==1)pending.add(Number(r.user_id));
 }
 profit=Math.round(profit*10000)/10000;
 return <div className="table-scroll ticket-ledger">
 {eligible.length>0&&<div className="ticket-selection">
  {selection?<>
   {eligible.length<=200&&<button type="button" disabled={busy} onClick={()=>setSelection(new Set(selected.length===eligible.length?[]:eligible))}>{selected.length===eligible.length?'Bỏ chọn tất cả':'Chọn tất cả'}</button>}
   <button type="button" disabled={busy||!selected.length} onClick={deleteSelected}>Xóa ({selected.length})</button>
   <button type="button" disabled={busy} onClick={()=>setSelection(null)}>Hủy</button>
  </>:<button type="button" disabled={busy} onClick={()=>setSelection(new Set())}>Chọn vé để xóa</button>}
 </div>}
 <table><colgroup>{!compact&&<col className="ticket-action-col"/>}<col/><col className="ticket-money-col"/><col className="ticket-money-col"/>{showFee&&<col className="ticket-money-col ticket-fee-col"/>}</colgroup><thead><tr>{!compact&&<th></th>}<th>{compact?'Cược':'Vé cược'}</th><th>Tiền</th><th>Lãi/Lỗ{showFee&&<small className="ticket-mobile-fee">Phế</small>}</th>{showFee&&<th className="ticket-fee">Phế</th>}</tr>
 {footballMatch&&<tr className="host-total" style={{color:profit>0?'green':profit<0?'red':'fuchsia'}}>
  <td/><td>Cái</td><td className="number">{moneyText(stake)}</td><td className="number">{moneyText(profit)}</td>
 </tr>}</thead><tbody>{rows.map((r,i)=>{const total=String(r.rowBold)==='1',permissions=ticketPermissions(r,user);const bg=/^#[a-f0-9]{6}$/i.test(r.rowColor)?r.rowColor:undefined;const color=/^#[a-f0-9]{6}$/i.test(r.textColor)?r.textColor:undefined;const waiting=report&&!total&&r.code&&r.code!=='00'&&r.result_name===''&&!Number(r.money_win);
 const outcome=waiting?'pending':Number(r.money_win)>0?'profit':Number(r.money_win)<0?'loss':'even';
 return <tr data-total={report&&total?(r.match?'match':'player'):undefined} data-market={report&&!total?betRowStyle(r.code).background:undefined} data-outcome={report?outcome:undefined} data-cleared={report&&Number(r.clear)===1?'yes':undefined} key={JSON.stringify([r.user_id,r.match,r.code,r.ticket,r.rowBold,r.ticket_name||r.name])} style={{background:bg,color:total?'white':color}} className={total?'ledger-total':''}>{!compact&&<td className="ledger-actions">{selection?(
  permissions.remove&&r.code!=='00'&&<input type="checkbox" aria-label={`Chọn vé ${i+1}`} checked={selection.has(r)}
   disabled={busy||(!selection.has(r)&&selected.length>=200)}
   onChange={e=>{const next=new Set(selected);if(e.target.checked)next.add(r);else next.delete(r);setSelection(next);}}/>
 ):total&&!r.match ? (
  (event?canSettle:r.can_settle_player)&&onAction&&Number(r.user_id)>0&&<button type="button" className="ghost settle-player" disabled={busy||Boolean(event&&!pending.has(Number(r.user_id)))}
   title={event?'Thanh toán tất cả vé đã có kết quả trong kèo này':'Thanh toán tất cả vé đã có kết quả trên mọi trận'} aria-label={`Thanh toán tất cả vé của ${cleanText(r.ticket_name||r.name)||'#'+r.user_id}`}
   onClick={()=>onAction('confirm-bulk-clear',{
     kind:event?event.kind:'all',match:event?.match||event?.match_id,season:event?.season,time:event?.time,
     user_id:r.user_id,ticket_name:r.ticket_name||r.name||'#'+r.user_id
   })}>
   <I name="check-double"/> Tất cả
  </button>
 ):onAction&&<>{permissions.remove&&<button type="button" disabled={busy} className="ghost danger" title="Xóa vé" aria-label={`Xóa vé ${i+1}`} onClick={()=>onAction('confirm-ticket-delete',r)}><I name="trash"/></button>}{permissions.settle&&<button type="button" disabled={busy} className="ghost bet" title={Number(r.clear)===1?'Bỏ thanh toán':'Thanh toán'} aria-label={`${Number(r.clear)===1?'Bỏ thanh toán':'Thanh toán'} vé ${i+1}`} onClick={()=>onAction('confirm-clear',r)}><I name={Number(r.clear)===1?'rotate-left':'check'}/></button>}{permissions.bulk&&<button type="button" disabled={busy} className="ghost bet" title="Thanh toán cả trận" onClick={()=>onAction('confirm-bulk-clear',{...r,kind:r.ticket_kind})}><I name="check-double"/></button>}</>}</td>}<td className="ticket-description">{betLabel(cleanText(r.ticket_name||r.name))}</td><td className="number" data-label="Tiền">{moneyText(r.money)}</td><td className="number" data-label="Lãi/Lỗ">{waiting?'Chờ':moneyText(r.money_win)}{showFee&&<small className="ticket-mobile-fee">Phế: {moneyText(r.fee)}</small>}</td>{showFee&&<td className="number ticket-fee" data-label="Phế">{moneyText(r.fee)}</td>}</tr>;})}</tbody></table>{!rows.length&&<div className="empty">Không có dữ liệu</div>}</div>;
}
export function PaymentHistory({rows,user,onEdit,onDelete,onClear}:{rows:Row[];user:{id:number;admin:boolean};onEdit:(r:Row)=>void;onDelete:(r:Row)=>void;onClear:(r:Row)=>void}){
 let previous='';return <div className="table-scroll payment-history"><table><thead><tr><th></th><th>Cái</th><th>Pháp sư</th><th>Tiền</th></tr></thead><tbody>{rows.map((r,i)=>{const group=dateText(r.datetime).slice(0,10),header=previous!==group;previous=group;const can=user.admin||Number(r.host_id??r.user_host)===user.id;return <PaymentRows key={r.id??i} row={r} header={header?group:''} can={can} onEdit={onEdit} onDelete={onDelete} onClear={onClear}/>;})}</tbody></table>{!rows.length&&<div className="empty">Chưa có phép thuật.</div>}</div>;
}
function PaymentRows({row:r,header,can,onEdit,onDelete,onClear}:{row:Row;header:string;can:boolean;onEdit:(r:Row)=>void;onDelete:(r:Row)=>void;onClear:(r:Row)=>void}){return <>{header&&<tr className="payment-date"><td colSpan={4}>{header}</td></tr>}<tr className={Number(r.clear)===1?'payment-row is-cleared':'payment-row'} onClick={()=>onEdit({...r,view:true})}><td><div className="actions">{can&&<><button type="button" className="ghost" aria-label="Sửa phép thuật" onClick={e=>{e.stopPropagation();onEdit({...r,view:false});}}><ActionIcon name="edit"/></button><button type="button" className="ghost danger" aria-label="Xóa phép thuật" onClick={e=>{e.stopPropagation();onDelete(r);}}><ActionIcon name="remove"/></button>{Number(r.clear)!==1&&<button type="button" className="ghost bet" title="Thanh toán" aria-label="Thanh toán phép thuật" onClick={e=>{e.stopPropagation();onClear(r);}}><ActionIcon name="check"/></button>}</>}</div></td><td>{r.host_name}<small className="settlement">{Number(r.clear)===1?'Đã TT':'Chưa TT'}</small></td><td>{r.user_name}</td><td className={`number ${Number(r.money)<0?'negative':'positive'}`}>{moneyText(Number(r.money)/1000)}</td></tr></>;}

export function PaymentFields({values:v,users}:{values:Row;users:Row[]}){return <div className="payment-fields"><label className="field"><span>Thời gian</span><input value={dateText(v.datetime)} disabled readOnly/></label><label className="field"><span>Cái</span>{v.view?<input value={v.host_name||users.find(u=>u.id===Number(v.host_id??v.user_host))?.name||''} readOnly/>:<SearchSelect name="host_id" title="Cái" required defaultValue={String(v.host_id??v.user_host??'')} options={users.map(u=>({value:String(u.id),label:u.fullName||u.name}))}/>}</label><label className="field"><span>Pháp sư</span>{v.view?<input value={v.user_name||users.find(u=>u.id===Number(v.user_id))?.name||''} readOnly/>:<SearchSelect name="user_id" title="Pháp sư" required defaultValue={String(v.user_id??'')} options={users.map(u=>({value:String(u.id),label:u.fullName||u.name}))}/>}</label><label className="field"><span>Tiền</span><NumericInput name="money" step="1" required readOnly={v.view} defaultValue={v.money??''}/></label></div>;}

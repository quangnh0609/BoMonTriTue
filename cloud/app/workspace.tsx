'use client';
import { useEffect, useState, type FormEvent } from 'react';
import { odds, gameOdds, gameResults, scoreFields, label } from '@/lib/domain';
type Row = Record<string, any>;
type User = {id:number;name:string;fullName:string;admin:boolean};
type Catalog = {teams:Row[];seasons:Row[];users:Row[];allUsers:Row[]};
type Modal = {type:string; values:Row};
const sections=[['home','Tổng quan'],['matches','Bóng đá'],['esports','Esports'],['champions','Chung cuộc'],['tickets','Vé của tôi'],['standings','Bảng tổng hợp'],['copy','Chép bài'],['payments','Phép thuật'],['teams','Đội'],['seasons','Mùa giải'],['settings','Tài khoản']];
const clean=(v:unknown)=>String(v??'').replace(/<br\s*\/?\s*>/gi,' · ').replace(/<[^>]*>/g,'').trim();
function display(v:unknown) {
  if(typeof v==='boolean') return v?'Có':'Không';
  if(typeof v==='number') return new Intl.NumberFormat('vi-VN',{maximumFractionDigits:4}).format(v);
  if(typeof v==='string'&&/^\d{4}-\d\d-\d\dT/.test(v)) return new Date(v).toLocaleString('vi-VN',{timeZone:'UTC'});
  return clean(v);
}
function timeInput(v:unknown){return typeof v==='string'?v.replace(' ','T').replace(/Z$/,'').slice(0,16):'';}
async function api(action:string,values:Row={}) {
  const response=await fetch('/api/data',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...values,action})});
  const body=await response.json();
  if(!response.ok) throw new Error(body.error||'Không thực hiện được thao tác.');
  return body.data;
}
export default function Workspace(){
  const [user,setUser]=useState<User|null>(null),[checking,setChecking]=useState(true);
  const [section,setSection]=useState('home'),[rows,setRows]=useState<Row[]>([]),[catalog,setCatalog]=useState<Catalog>({teams:[],seasons:[],users:[],allUsers:[]});
  const [copySource,setCopySource]=useState('');
  const [loading,setLoading]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
  const [search,setSearch]=useState(''),[season,setSeason]=useState(''),[modal,setModal]=useState<Modal|null>(null);
  const [codes,setCodes]=useState<Row[]>([]),[busy,setBusy]=useState(false),[page,setPage]=useState(0);
  useEffect(()=>{fetch('/api/auth',{cache:'no-store'}).then(async r=>{if(r.ok)setUser(await r.json());else if(r.status!==401)setError('Chưa kết nối được database. Kiểm tra cấu hình kết nối.');}).catch(()=>setError('Không kết nối được ứng dụng.')).finally(()=>setChecking(false));},[]);
  async function load(next=section){
    setLoading(true);setError('');
    try {
      const cat=await api('catalog');setCatalog(cat);
      const result=next==='teams'?cat.teams:next==='seasons'?cat.seasons:next==='settings'?[]:await api(next,{season,...(next==='copy'?{user_id:copySource||user!.id}:{})});
      setRows(Array.isArray(result)?result:[]);setPage(0);
    }catch(e){setError((e as Error).message);}finally{setLoading(false);}
  }
  useEffect(()=>{if(user)void load();},[user,section,season,copySource]); // Refresh only on navigation or explicit filter changes.
  async function login(e:FormEvent<HTMLFormElement>){
    e.preventDefault();setBusy(true);setError('');
    const fields=Object.fromEntries(new FormData(e.currentTarget));
    try{
      const r=await fetch('/api/auth',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(fields)});const b=await r.json();
      if(!r.ok)throw new Error(b.error);
      const me=await fetch('/api/auth',{cache:'no-store'});if(!me.ok)throw new Error('Không lấy được thông tin đăng nhập.');setUser(await me.json());
    }catch(e){setError((e as Error).message);}finally{setBusy(false);}
  }
  async function logout(){await fetch('/api/auth',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'logout'})});setUser(null);setRows([]);setModal(null);setNotice('');}
  async function save(action:string,values:Row){
    setBusy(true);setError('');
    try{const result=await api(action,values);setNotice(result?.[0]?.msg||'Đã lưu thành công.');setModal(null);await load();}
    catch(e){setError((e as Error).message);}finally{setBusy(false);}
  }
  async function openTicket(row:Row,kind:string){
    setBusy(true);setError('');
    const values={kind,match:clean(row.match||row.match_id),season:clean(row.season),time:row.time,user_id:user!.id};
    try{setCodes(await api('ticket-codes',values));setModal({type:'ticket',values});}catch(e){setError((e as Error).message);}finally{setBusy(false);}
  }
  async function edit(row:Row,kind:string,result=false){
    setBusy(true);setError('');
    try{
      const key=clean(row.match||row.match_id);
      if(kind==='football'){
        const details=await api('match-detail',{match:key});
        const values={...row,...details[0],match:key,edit:true};
        if(result){const scores=await api('match-scores',{match:key});Object.assign(values,scores[0]||{});}
        setModal({type:result?'match-result':'match-save',values});
      }else if(kind==='esport'){
        const details=await api('esport-detail',{match:key});
        const info=await api('esport-info',{match:key});
        setModal({type:result?'esport-result':'esport-save',values:{...row,...info[0],match:key,edit:true,games:details}});
      }else{
        const group=rows.filter(r=>r.season===row.season&&r.time===row.time);
        setModal({type:result?'champion-result':'champion-save',values:{...row,edit:true,details:group.map(r=>({...r,rate:r.rate_win,id:String(r.id)}))}});
      }
    }catch(e){setError((e as Error).message);}finally{setBusy(false);}
  }
  if(checking)return <main className="loading">Đang mở ứng dụng…</main>;
  if(!user)return <main className="login"><div className="login-brand"><span className="brand-icon">B</span><h1>Bộ Môn Trí Tuệ</h1><p>Không gian quản lý trận đấu của bạn.</p></div><form onSubmit={login} className="login-card"><span className="eyebrow">CHÀO MỪNG TRỞ LẠI</span><h2>Đăng nhập</h2><p>Sử dụng tài khoản hiện tại của bạn.</p><Field name="username" title="Tên đăng nhập" required autoComplete="username"/><Field name="password" title="Mật khẩu" type="password" required autoComplete="current-password"/>{error&&<p role="alert" className="error">{error}</p>}<button disabled={busy}>{busy?'Đang đăng nhập…':'Đăng nhập →'}</button></form></main>;
  const filtered=rows.filter(r=>Object.values(r).some(v=>clean(v).toLocaleLowerCase('vi').includes(search.toLocaleLowerCase('vi'))));
  const hidden=new Set(['textColor','rowColor','rowBold','xKey','col_label','col_h1','col_h2','col_ft']);
  const preferred=section==='payments'?['host_name','user_name','money','datetime','clear']:section==='tickets'?['match','ticket_name','money','money_win','fee','result_name']:section==='copy'?['match','code_name','money']:section==='teams'?['team','team_name','is_active']:section==='seasons'?['season','season_name','is_active']:['name','season_name','home','way','home_name','way_name','time','match_time','host_name','team_name','rate_win','result_win','status_name','statusname'];
  const keys=Array.from(new Set(rows.flatMap(Object.keys)));
  const columns=preferred.filter(k=>keys.includes(k));
  if(!columns.length)columns.push(...keys.filter(k=>!hidden.has(k)).slice(0,9));
  function newItem(){
    if(section==='payments'){setModal({type:'payment-save',values:{user_id:user!.id,host_id:user!.id}});return;}
    if(section==='copy'){setModal({type:'copy-save',values:{user_id:user!.id,details:rows.filter(r=>clean(r.code)&&Number(r.money)>0)}});return;}
    const now=new Date(Date.now()+7*3600000).toISOString().slice(0,16);
    const type=section==='matches'?'match-save':section==='esports'?'esport-save':section==='champions'?'champion-save':'catalog-save';
    setModal({type,values:{kind:section==='teams'?'team':'season',time:now,match_time:now,time_lock:now,games:[{game_no:1}],details:[{team:'',rate:''}],is_active:true}});
  }
  return <div className="shell"><aside><a className="brand" href="/" aria-label="Trang chủ"><span className="brand-icon">B</span><span>Bộ Môn<br/>Trí Tuệ</span></a><span className="nav-caption">KHÔNG GIAN LÀM VIỆC</span><nav>{sections.filter(([id])=>user.admin||!['teams','seasons'].includes(id)).map(([id,title])=><button key={id} className={section===id?'active':''} onClick={()=>{setSection(id);setSearch('');setNotice('');}}><span className="nav-dot"/>{title}</button>)}</nav><div className="profile"><strong>{user.fullName||user.name}</strong><small>{user.admin?'Quản trị viên':'Thành viên'}</small><button className="ghost" onClick={logout}>Đăng xuất</button></div></aside><main className="content"><header><div><span className="eyebrow">BỘ MÔN TRÍ TUỆ</span><h1>{sections.find(s=>s[0]===section)?.[1]}</h1><p>{section==='home'?'Các trận đấu và kèo đang mở.':'Quản lý và theo dõi dữ liệu của bạn.'}</p></div>{(['matches','esports','champions','payments','copy'].includes(section)||(user.admin&&['teams','seasons'].includes(section)))&&<button onClick={newItem}>{section==='copy'?'Chép các vé này':'+ Thêm mới'}</button>}</header>{error&&<div role="alert" className="error">{error}</div>}{notice&&<div role="status" className="notice">{notice}</div>}
    {section==='settings'?<section className="panel narrow"><h2>Đổi mật khẩu</h2><p>Tài khoản: <strong>{user.name}</strong></p><form onSubmit={e=>{e.preventDefault();void save('password',Object.fromEntries(new FormData(e.currentTarget)));}}><Field name="currentPass" title="Mật khẩu hiện tại" type="password" required autoComplete="current-password"/><Field name="newPass" title="Mật khẩu mới" type="password" minLength={8} required autoComplete="new-password"/><button disabled={busy}>Lưu mật khẩu</button></form></section>:<>
      <section className="summary"><div><span>{section==='tickets'?'Vé hiển thị':'Mục hiển thị'}</span><strong>{rows.length}</strong></div><div><span>Mùa giải đang dùng</span><strong>{catalog.seasons.filter(s=>s.is_active).length}</strong></div><div><span>Đội đang dùng</span><strong>{catalog.teams.filter(s=>s.is_active).length}</strong></div></section>
      <section className="panel"><div className="toolbar"><input aria-label="Tìm kiếm" placeholder="Tìm kiếm trong danh sách…" value={search} onChange={e=>{setSearch(e.target.value);setPage(0);}}/>{['matches','esports','champions','tickets'].includes(section)&&<select aria-label="Mùa giải" value={season} onChange={e=>setSeason(e.target.value)}><option value="">Tất cả mùa giải</option>{catalog.seasons.map(s=><option key={s.season} value={s.season}>{s.season_name}</option>)}</select>}{section==='copy'&&<select aria-label="Người cần chép" value={copySource||user.id} onChange={e=>setCopySource(e.target.value)}>{catalog.allUsers.map(u=><option key={u.id} value={u.id}>{u.fullName||u.name}</option>)}</select>}<button className="secondary" disabled={loading} onClick={()=>load()}>↻ Làm mới</button></div>
      {loading?<div className="empty">Đang tải dữ liệu…</div>:!filtered.length?<div className="empty"><span className="empty-icon">◌</span><h3>Chưa có dữ liệu</h3><p>Thử thay đổi bộ lọc hoặc thêm mục mới.</p></div>:<div className="table-scroll"><table><thead><tr>{columns.map(c=><th key={c}>{label(c)}{['tickets','standings'].includes(section)&&['money','money_win','balance','fee'].includes(c)?' (nghìn ₫)':''}</th>)}<th>Thao tác</th></tr></thead><tbody>{filtered.slice(page*30,(page+1)*30).map((row,i)=>{
        const kind=section==='esports'?'esport':section==='champions'?'champion':'football';
        const canManage=user.admin||Number(row.user_host??row.created_by)===user.id;
        return <tr key={i}>{columns.map(c=><td key={c}>{display(['money','money_win','balance','fee','rate_win','rate_of_win'].includes(c)&&row[c]!=null?Number(row[c]):row[c])||'—'}</td>)}<td className="actions">
          {['home','matches','esports','champions'].includes(section)&&<button className="small" disabled={busy} onClick={()=>openTicket(row,kind)}>Nhập vé</button>}
          {['matches','esports','champions'].includes(section)&&canManage&&<><button className="small secondary" disabled={busy} onClick={()=>edit(row,kind)}>Sửa</button><button className="small secondary" disabled={busy} onClick={()=>edit(row,kind,true)}>Kết quả</button><button className="small danger" onClick={()=>setModal({type:'confirm-delete',values:{...row,kind,match:clean(row.match||row.match_id)}})}>Xóa</button></>}
          {['teams','seasons'].includes(section)&&user.admin&&<button className="small secondary" onClick={()=>setModal({type:'catalog-save',values:{kind:section==='teams'?'team':'season',code:row.team||row.season,name:row.team_name||row.season_name,is_active:row.is_active}})}>Sửa</button>}
          {section==='payments'&&(user.admin||Number(row.host_id)===user.id)&&<><button className="small secondary" onClick={()=>setModal({type:'payment-save',values:row})}>Sửa</button><button className="small danger" onClick={()=>setModal({type:'confirm-payment-delete',values:row})}>Xóa</button></>}{section==='tickets'&&row.code&&row.ticket&&Number(row.user_id)===user.id&&<><button className="small secondary" onClick={()=>setModal({type:'confirm-clear',values:row})}>Thanh toán</button><button className="small danger" onClick={()=>setModal({type:'confirm-ticket-delete',values:row})}>Xóa</button></>}
        </td></tr>;
      })}</tbody></table></div>}
      {filtered.length>30&&<div className="pagination"><button className="secondary small" disabled={page===0} onClick={()=>setPage(page-1)}>← Trước</button><span>Trang {page+1} / {Math.ceil(filtered.length/30)}</span><button className="secondary small" disabled={(page+1)*30>=filtered.length} onClick={()=>setPage(page+1)}>Sau →</button></div>}</section>
    </>}
  </main>{modal&&<div className="overlay"><section className="dialog" role="dialog" aria-modal="true" aria-labelledby="dialog-title"><div className="dialog-head"><h2 id="dialog-title">{modal.type==='ticket'?'Nhập vé':modal.type.includes('result')?'Cập nhật kết quả':modal.type.startsWith('confirm')?'Xác nhận thao tác':modal.values.edit?'Chỉnh sửa':'Thêm mới'}</h2><button className="ghost" aria-label="Đóng" disabled={busy} onClick={()=>{setModal(null);setError('');}}>✕</button></div>{error&&<p className="error" role="alert">{error}</p>}<Editor modal={modal} catalog={catalog} codes={codes} busy={busy} onSubmit={save} onUser={async target=>{const values={...modal.values,user_id:target};setBusy(true);try{setCodes(await api('ticket-codes',values));setModal({...modal,values});}catch(e){setError((e as Error).message);}finally{setBusy(false);}}}/></section></div>}</div>;
}
function Field({name,title,type='text',...props}:{name:string;title?:string;type?:string}&React.InputHTMLAttributes<HTMLInputElement>){return <label className="field"><span>{title||label(name)}</span><input name={name} type={type} {...props}/></label>;}
function Editor({modal,catalog,codes,busy,onSubmit,onUser}:{modal:Modal;catalog:Catalog;codes:Row[];busy:boolean;onSubmit:(action:string,values:Row)=>Promise<void>;onUser:(id:number)=>Promise<void>}){
  const [gameCount,setGameCount]=useState(modal.values.games?.length||1),[teamCount,setTeamCount]=useState(modal.values.details?.length||1);
  const {type,values:v}=modal;
  function pick(name:string,list:Row[],key:string,title:string){return <label className="field" key={name}><span>{label(name)}</span><select name={name} defaultValue={clean(v[name])} required><option value="">Chọn…</option>{list.filter(r=>r.is_active||clean(r[key])===clean(v[name])).map(r=><option key={r[key]} value={r[key]}>{r[title]}</option>)}</select></label>;}
  function field(name:string,type='text',value?:any){return <Field key={name} name={name} type={type} defaultValue={value??(type==='datetime-local'?timeInput(v[name]):v[name]??'')}/>;}
  function submit(e:FormEvent<HTMLFormElement>){
    e.preventDefault();const data:Row={...v,...Object.fromEntries(new FormData(e.currentTarget))};
    if(type==='catalog-save')data.is_active=data.active==='1';
    if(type==='copy-save')data.details=v.details.filter((r:Row,i:number)=>data[`choose:${i}`]).map((r:Row,i:number)=>({...r,code:clean(r.code),match:clean(r.match),money:data[`amount:${v.details.indexOf(r)}`]}));
    if(type==='ticket'){data.details=codes.filter(c=>Number(data[`money:${c.code}`])>0).map(c=>({code:clean(c.code),money:data[`money:${c.code}`]}));void onSubmit('ticket-save',data);return;}
    if(type.startsWith('esport'))data.games=Array.from({length:gameCount},(_,i)=>{const row:Row={game_no:i+1};for(const c of type==='esport-result'?gameResults:gameOdds)row[c]=data[`game:${i}:${c}`]??'';return row;});
    if(type==='champion-save')data.details=Array.from({length:teamCount},(_,i)=>({id:v.details?.[i]?.id||'',team:data[`team:${i}`],rate:data[`rate:${i}`]}));
    if(type==='champion-result')data.details=(v.details||[]).map((r:Row,i:number)=>({id:r.id,result_win:data[`result:${i}`]==='win'?true:data[`result:${i}`]==='lost'?false:null}));
    if(type==='confirm-delete'){void onSubmit(v.kind==='esport'?'esport-delete':v.kind==='champion'?'champion-delete':'match-delete',data);return;}
    if(type==='confirm-clear'){void onSubmit('ticket-clear',data);return;}
    if(type==='confirm-ticket-delete'){void onSubmit('ticket-delete',data);return;}
    if(type==='confirm-payment-delete'){void onSubmit('payment-delete',data);return;}
    void onSubmit(type,data);
  }
  return <form onSubmit={submit}>
    {type==='copy-save'&&<><p>Chọn các vé cần chép. Các vé được chọn sẽ thay thế vé hiện có của bạn trong cùng trận, theo quy tắc của hệ thống hiện tại.</p>{v.details.map((r:Row,i:number)=><label className="ticket-line" key={i}><input type="checkbox" name={`choose:${i}`} defaultChecked style={{width:18}}/><span>{clean(r.code_name||r.code)}</span><input type="number" name={`amount:${i}`} min="1" step="1" defaultValue={r.money} aria-label={`Tiền vé ${i+1}`}/></label>)}</>}
    {type==='payment-save'&&<div className="form-grid">{['host_id','user_id'].map(name=><label className="field" key={name}><span>{name==='host_id'?'Nhà cái':'Pháp sư'}</span><select name={name} defaultValue={v[name]}>{catalog.allUsers.map(u=><option key={u.id} value={u.id}>{u.fullName||u.name}</option>)}</select></label>)}<Field name="money" title="Số tiền" type="number" step="1" required defaultValue={v.money}/></div>}
    {type==='ticket'&&<><p>Nhập số tiền bằng VND cho các kèo bạn chọn. Ví dụ: 100000 = một trăm nghìn đồng.</p><label className="field"><span>Người nhập vé</span><select value={v.user_id} disabled={busy} onChange={e=>onUser(Number(e.target.value))}>{catalog.users.map(u=><option key={u.id} value={u.id}>{u.fullName||u.name}</option>)}</select></label><div className="ticket-list">{codes.map(c=><label key={c.code} className="ticket-line"><span>{clean(c.code_name||c.name||c.code)}</span><input aria-label={`Số tiền ${clean(c.code_name||c.code)}`} name={`money:${c.code}`} type="number" min="0" max="999999999999" step="0.01" placeholder="0" defaultValue={Number(c.money)>0?c.money:undefined}/></label>)}</div>{!codes.length&&<p className="empty">Không có kèo để nhập.</p>}</>}
    {type==='catalog-save'&&<><Field name="code" title="Mã" defaultValue={v.code} maxLength={16} required readOnly={!!v.code}/><Field name="name" title="Tên" defaultValue={v.name} maxLength={128} required/><label className="field"><span>Trạng thái</span><select name="active" defaultValue={v.is_active?'1':'0'}><option value="1">Đang sử dụng</option><option value="0">Ngừng sử dụng</option></select></label></>}
    {['match-save','esport-save','champion-save'].includes(type)&&<><div className="form-grid">{pick('season',catalog.seasons,'season','season_name')}{type==='champion-save'?field('name'):<>{pick('home',catalog.teams,'team','team_name')}{pick('way',catalog.teams,'team','team_name')}</>}{field(type==='esport-save'?'match_time':'time','datetime-local')}{type==='champion-save'&&field('time_lock','datetime-local')}</div></>}
    {type==='match-save'&&<>{['h1','ft'].map(part=><details key={part} open={part==='ft'}><summary>{part==='h1'?'Hiệp 1':'Cả trận'} — kèo và tỷ lệ</summary><div className="form-grid">{odds.map(col=>field(`${part}_${col}`))}</div></details>)}</>}
    {type==='match-result'&&<><p>Nhập số liệu kết quả. Để trống phần chưa có kết quả.</p><div className="form-grid">{scoreFields.map(c=>field(c))}</div></>}
    {type.startsWith('esport')&&<>{Array.from({length:gameCount},(_,i)=><details key={i} open={i===0}><summary>Game {i+1}</summary><div className="form-grid">{(type==='esport-result'?gameResults:gameOdds).map(col=><Field key={col} name={`game:${i}:${col}`} title={label(col)} defaultValue={v.games?.[i]?.[col]??''}/>)}</div></details>)}{type==='esport-save'&&gameCount<10&&<button type="button" className="secondary" onClick={()=>setGameCount(gameCount+1)}>+ Thêm game</button>}</>}
    {type==='champion-save'&&<>{Array.from({length:teamCount},(_,i)=><div className="form-grid" key={i}><label className="field"><span>Đội {i+1}</span><select required name={`team:${i}`} defaultValue={clean(v.details?.[i]?.team)}><option value="">Chọn đội…</option>{catalog.teams.filter(r=>r.is_active||clean(r.team)===clean(v.details?.[i]?.team)).map(r=><option key={r.team} value={r.team}>{r.team_name}</option>)}</select></label><Field name={`rate:${i}`} title="Tỷ lệ" required defaultValue={v.details?.[i]?.rate??''}/></div>)}{teamCount<100&&<button className="secondary" type="button" onClick={()=>setTeamCount(teamCount+1)}>+ Thêm đội</button>}</>}
    {type==='champion-result'&&v.details?.map((r:Row,i:number)=><label className="field" key={r.id}><span>{clean(r.team_name||r.team)}</span><select name={`result:${i}`} defaultValue={r.result_win===true?'win':r.result_win===false?'lost':''}><option value="">Chưa có kết quả</option><option value="win">Thắng</option><option value="lost">Thua</option></select></label>)}
    {type.startsWith('confirm')&&<p>{type==='confirm-clear'?'Đánh dấu vé này đã thanh toán?':'Xác nhận xóa mục đã chọn?'} <strong>{clean(v.name||v.ticket_name||v.match)}</strong></p>}
    <footer className="dialog-footer"><button disabled={busy||(type==='ticket'&&!codes.length)}>{busy?'Đang lưu…':type.startsWith('confirm')?'Xác nhận':'Lưu thay đổi'}</button></footer>
  </form>;
}

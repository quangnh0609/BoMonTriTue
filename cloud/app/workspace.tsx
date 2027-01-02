'use client';
import {ticketOptionOrder} from '../lib/ticket-entry';
import PullToRefresh from './pull-to-refresh';
import ActionIcon from './action-icon';
import { Fragment, useEffect, useState, useRef, useMemo, type FormEvent } from 'react';
import {reconcileRows,listRowKey} from '../lib/list-updates';
import {decimalText} from '../lib/decimal';
import {betRowStyle,betLabel} from '@/lib/bet-presentation';
import WebImportDialog from './web-import-dialog';
import RankingPanel from './ranking-panel';
import NotesPanel from './notes-panel';
import {SettingsPanel,TicketLedger,PaymentHistory,PaymentFields} from './legacy-panels';
import {FootballResultFields,EsportOddsFields,EsportResultFields,ChampionFields,ChampionResultFields,TicketEntryFields} from './legacy-editors';
import {SearchSelect,NumericInput,LegacyDateInput} from './input-controls';
import FootballOdds from './football-odds';
import { gameOdds, gameResults, scoreFields, label } from '@/lib/domain';
type Row = Record<string, any>;
type User = {id:number;name:string;fullName:string;admin:boolean;showFee?:boolean};
type Catalog = {teams:Row[];seasons:Row[];users:Row[];allUsers:Row[]};
type Modal = {type:string; values:Row};
const sections=[['home','Trang chủ'],['matches','Trận đấu'],['champions','Kèo chung cuộc'],['esports','Esport'],['tickets','Vé cược'],['copy','Chép bài'],['payments','Phép thuật'],['teams','Đội'],['seasons','Mùa giải'],['notes','Yêu cầu'],['settings','Cài đặt']];
const pagePaths:Record<string,string>={home:'home',matches:'matches',champions:'champions',esports:'esports',tickets:'tickets',copy:'copybetting',payments:'magic',teams:'teams',seasons:'seasons',notes:'notes',settings:'settings'};
function isStandalone(){
  return (navigator as Navigator & { standalone?: boolean }).standalone === true
    || window.matchMedia('(display-mode: standalone)').matches;
}
const sectionFromPath=(path:string)=>Object.keys(pagePaths).find(key=>path.toLowerCase()===`/${pagePaths[key]}.aspx`)||'home';
const dockItems=['home','matches','esports','tickets'];
const dockPaths:Record<string,string>={
  home:'M3 10 12 3l9 7v11h-6v-7H9v7H3Z',
  matches:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 7l5 4-2 5H9l-2-5ZM12 7V2M7 11 2 9m15 2 5-2M9 16l-3 4m9-4 3 4',
  esports:'M8 6h8q4 0 5 6l1 5q0 4-4 2l-3-3H9l-3 3q-4 2-4-2l1-5q1-6 5-6M6 11h4m-2-2v4m7-2h.2m2-2h.2',
  tickets:'M2 5h20v5a2 2 0 0 0 0 4v5H2v-5a2 2 0 0 0 0-4ZM15 5v3m0 3v2m0 3v3',
  more:'M5 12h.5m6.25 0h.5m6.25 0h.5'
};
const icons:Record<string,string>={home:'house',matches:'futbol',champions:'trophy',esports:'dragon',tickets:'ticket',copy:'copy',payments:'wand-magic-sparkles',teams:'users',seasons:'calendar-days',notes:'note-sticky',settings:'gear'};
const matchStatuses=['Trực tiếp','Sắp tới','Chờ kết quả','Chưa tất toán','Kết thúc'];
function Icon({name}:{name:string}){return <i aria-hidden="true" className={`fa-solid fa-${name}`}/>;}
const money=(v:unknown)=>Math.round(Number(v)||0).toString().replace(/\B(?=(\d{3})+(?!\d))/g,' ');
const clean=(v:unknown)=>String(v??'').replace(/<br\s*\/?\s*>/gi,' · ').replace(/<[^>]*>/g,'').trim();
function display(v:unknown) {
  if(typeof v==='boolean') return v?'Có':'Không';
  if(typeof v==='number') return new Intl.NumberFormat('vi-VN',{maximumFractionDigits:3}).format(v);
  if(typeof v==='string'&&/^\d{4}-\d\d-\d\dT/.test(v)){const d=new Date(v);return d.toLocaleTimeString('en-GB',{timeZone:'UTC',hour:'2-digit',minute:'2-digit'})+' '+d.toLocaleDateString('en-GB',{timeZone:'UTC'});}
  return clean(v);
}
function timeInput(v:unknown){return typeof v==='string'?v.replace(' ','T').replace(/Z$/,'').slice(0,16):'';}
async function api(action:string,values:Row={}) {
  const response=await fetch('/api/data',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...values,action})});
  const body=await response.json();
  if(!response.ok) throw new Error(body.error||'Không thực hiện được thao tác.');
  return body.data;
}
type TicketRefresh=React.RefObject<null|(()=>Promise<boolean>)>;
function HomeTickets({user,users,refreshRef}:{user:User;users:Row[];refreshRef:TicketRefresh}){
  const panel=useRef<HTMLElement>(null);
  const [visible,setVisible]=useState(false);
  const [target,setTarget]=useState(String(user.id));
  const [clear,setClear]=useState('0'),[result,setResult]=useState('0');
  const [tickets,setTickets]=useState<Row[]|null>(null);
  const [page,setPage]=useState(0);
  const pageSize=30;
  const pageCount=Math.ceil((tickets?.length??0)/pageSize);
  function changePage(next:number){
    setPage(next);
    panel.current?.scrollIntoView({block:'start'});
  }
  const [error,setError]=useState('');
  const options=useMemo(()=>[...users].sort((a,b)=>
    (a.fullName||a.name).localeCompare(b.fullName||b.name,'vi')), [users]);
  useEffect(()=>{
    if(!window.IntersectionObserver){setVisible(true);return;}
    const observer=new IntersectionObserver(entries=>{
      if(entries.some(entry=>entry.isIntersecting)){
        setVisible(true);
        observer.disconnect();
      }
    },{rootMargin:'120px'});
    observer.observe(panel.current!);
    return ()=>observer.disconnect();
  },[]);
  useEffect(()=>{
    if(!visible)return;
    let active=true;
    setTickets(null);
    setPage(0);
    setError('');
    let pending:Promise<boolean>|undefined;
    function reload(){
      setError('');
      return pending??=api('tickets',{user_id:target,type:'0',clear,result})
        .then(rows=>{if(active){setTickets(rows);setPage(p=>Math.min(p,Math.max(0,Math.ceil(rows.length/pageSize)-1)));}return true;})
        .catch(e=>{if(active)setError(e.message);return false;})
        .finally(()=>{pending=undefined;});
    }
    refreshRef.current=reload;
    void reload();
    return ()=>{active=false;refreshRef.current=null;};
  },[visible,target,clear,result,refreshRef]);
  return <section ref={panel} className="panel home-tickets">
    <h2>Danh sách vé cược</h2>
    <div className="ticket-filters">
      <select aria-label="Người dùng" value={target} onChange={e=>setTarget(e.target.value)}>
        <option value="-1">Tất cả</option>
        {options.map(u=><option key={u.id} value={u.id}>{u.fullName||u.name}</option>)}
      </select>
      <select aria-label="Thanh toán" value={clear} onChange={e=>setClear(e.target.value)}>
        <option value="0">Chưa TT</option><option value="1">Đã TT</option><option value="2">Cả hai</option>
      </select>
      <select aria-label="Kết quả" value={result} onChange={e=>setResult(e.target.value)}>
        <option value="0">Chưa có</option><option value="1">Đã có</option><option value="2">Cả hai</option>
      </select>
    </div>
    {error?<p className="error" role="alert">{error}</p>:tickets?
      <>
        <TicketLedger key={page} rows={tickets.slice(page*pageSize,(page+1)*pageSize)} user={user} compact showFee={user.showFee}/>
        {pageCount>1&&<nav className="pagination" aria-label="Phân trang danh sách vé cược">
          <button disabled={page===0} onClick={()=>changePage(page-1)}>← Trước</button>
          <span aria-live="polite">Trang {page+1} / {pageCount}</span>
          <button disabled={page+1>=pageCount} onClick={()=>changePage(page+1)}>Sau →</button>
        </nav>}
      </>:
      <div className="empty">Đang tải...</div>}
  </section>;
}

export default function Workspace(){
  const [darkMode,setDarkMode]=useState(false);
  const [showPassword,setShowPassword]=useState(false);
  const loginForm=useRef<HTMLFormElement>(null);
  const loadId=useRef(0);
  useEffect(()=>{const update=()=>{++loadId.current;setRows([]);const saved=isStandalone() && window.history.state?.bmtSection;
    setSection(saved && Object.hasOwn(pagePaths,saved) ? saved : sectionFromPath(window.location.pathname));setMenuOpen(false);};update();window.addEventListener('popstate',update);return()=>window.removeEventListener('popstate',update);},[]);
  const [user,setUser]=useState<User|null>(null),[checking,setChecking]=useState(true);
  useEffect(()=>{
    // Keep the pre-paint theme while the session request is pending.
    if(checking)return;
    let dark=false;
    try{
      if(user){
        localStorage.setItem('theme:active-user',String(user.id));
        dark=localStorage.getItem(`theme:user:${user.id}`)!=='light';
      }else localStorage.removeItem('theme:active-user');
    }catch{/* Use light mode when storage is unavailable. */}
    setDarkMode(dark);
    document.documentElement.dataset.theme=dark?'dark':'light';
  },[user?.id,checking]);
  function toggleTheme(){
    if(!user)return;
    const dark=!darkMode;
    setDarkMode(dark);
    document.documentElement.dataset.theme=dark?'dark':'light';
    try{localStorage.setItem(`theme:user:${user.id}`,dark?'dark':'light');}catch{/* The toggle still works when storage is unavailable. */}
  }
  const [section,setSection]=useState('home'),[rows,setRows]=useState<Row[]>([]),[catalog,setCatalog]=useState<Catalog>({teams:[],seasons:[],users:[],allUsers:[]});
  const [copySource,setCopySource]=useState('');
  const swipeStart=useRef<number|null>(null);
  const [menuOpen,setMenuOpen]=useState(false),[filterOpen,setFilterOpen]=useState(false);
  useEffect(()=>{
    if(!menuOpen)return;
    const desktop=window.matchMedia('(min-width:1024px)');
    const close=()=>setMenuOpen(false);
    const escape=(e:KeyboardEvent)=>{if(e.key==='Escape')close();};
    desktop.addEventListener('change',close);
    window.addEventListener('keydown',escape);
    return ()=>{desktop.removeEventListener('change',close);window.removeEventListener('keydown',escape);};
  },[menuOpen]);
  const [team,setTeam]=useState(''),[dateFrom,setDateFrom]=useState(''),[dateTo,setDateTo]=useState('');
  const [closedCups,setClosedCups]=useState<string[]>([]);
  const [footballCollapsed,setFootballCollapsed]=useState<number[]>([4,5]);
  const [esportCollapsed,setEsportCollapsed]=useState<number[]>([]);
  const collapsed=section==='esports'?esportCollapsed:footballCollapsed;
  const setCollapsed=section==='esports'?setEsportCollapsed:setFootballCollapsed;
  const [statuses,setStatuses]=useState([1,2,3,4]);
  const homeRefresh=useRef<TicketRefresh["current"]>(null);
  const [ranking,setRanking]=useState<Row[]>([]);
  const [reportMatches,setReportMatches]=useState<Row[]>([]),[reportMatch,setReportMatch]=useState('');
  const [reportType,setReportType]=useState('0'),[reportClear,setReportClear]=useState('0'),[reportResult,setReportResult]=useState('2'),[reportUser,setReportUser]=useState('-1');
  const [webImport,setWebImport]=useState<'matches'|'results'|null>(null);
  const [savePassword,setSavePassword]=useState(true);
  const [loading,setLoading]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
  const [search,setSearch]=useState(''),[season,setSeason]=useState(''),[modal,setModal]=useState<Modal|null>(null);
  const [codes,setCodes]=useState<Row[]>([]),[busy,setBusy]=useState(false),[page,setPage]=useState(0);
  useEffect(()=>{
    if(checking||user||!loginForm.current)return;
    const username=loginForm.current.elements.namedItem('username') as HTMLInputElement;
    const password=loginForm.current.elements.namedItem('password') as HTMLInputElement;
    try{
      const savedUser=localStorage.getItem('login_saved_user'),savedPass=localStorage.getItem('login_saved_pass');
      const enabled=localStorage.getItem('login_save_password')!=='false';
      setSavePassword(enabled);
      if(enabled&&savedUser&&savedPass){username.value=savedUser;password.value=savedPass;password.focus();return;}
    }catch{/* Storage restrictions must not prevent signing in. */}
    (username.value?password:username).focus();
  },[checking,user]);
  useEffect(()=>{if(!notice)return;const timer=setTimeout(()=>setNotice(''),4000);return()=>clearTimeout(timer);},[notice]);
  useEffect(()=>{fetch('/api/auth',{cache:'no-store'}).then(async r=>{if(r.ok){setUser(await r.json());if(window.location.pathname==='/login.aspx')window.history.replaceState({},'','/home.aspx');}else if(r.status!==401)setError('Chưa kết nối được database. Kiểm tra cấu hình kết nối.');}).catch(()=>setError('Không kết nối được ứng dụng.')).finally(()=>setChecking(false));},[]);
  async function load(next=section,background=false,pull=false){
    const requestId=++loadId.current;if(!background)setLoading(true);setError('');
    try {
      const [cat,data,home,matches]=await Promise.all([
        api('catalog'),
        ['teams','seasons','settings'].includes(next)||next==='copy'&&!copySource?Promise.resolve([]):api(next,{season,team,...(next==='tickets'?{player_actions:true,user_id:reportUser,match:reportMatch,type:reportType,clear:reportClear,result:reportResult}:{}),datefrom:dateFrom?dateFrom+'T00:00:00':'',dateto:dateTo?dateTo+'T23:59:59':'',...(next==='copy'?{user_id:copySource||user!.id}:{})}),
        next==='home'?api('standings'):Promise.resolve(null),
        pull&&next==='tickets'?api('report-matches'):null,
      ]);
      if(requestId!==loadId.current)return false;setCatalog(cat);
      const result=next==='teams'?cat.teams:next==='seasons'?cat.seasons:data;
      setRows(current=>background&&!pull?reconcileRows(current,Array.isArray(result)?result:[],row=>listRowKey(next,row)):Array.isArray(result)?result:[]);if(!background)setPage(0);
      if(home){
        setRanking(home);
        if(homeRefresh.current)return await homeRefresh.current();
      }
      if(matches)setReportMatches(matches);
      return true;
    }catch(e){if(requestId===loadId.current)setError((e as Error).message);return false;}finally{if(requestId===loadId.current)setLoading(false);}
  }
  useEffect(()=>{if(user&&section==='tickets')api('report-matches').then(setReportMatches).catch(e=>setError(e.message));},[user,section]);
  useEffect(()=>{
    if(!user)return;
    if(section==='notes'||(section==='copy'&&!copySource&&catalog.allUsers.length)){
      ++loadId.current;setRows([]);setLoading(false);
      return;
    }
    void load();
  },[user,section,season,copySource]); // Refresh only on navigation or explicit filter changes.
  function persistLogin(form:HTMLFormElement,enabled:boolean){
    const fields=new FormData(form);
    try{
      localStorage.setItem('login_save_password',String(enabled));
      if(enabled){localStorage.setItem('login_saved_user',String(fields.get('username')??'').trim());localStorage.setItem('login_saved_pass',String(fields.get('password')??''));}
      else{localStorage.removeItem('login_saved_user');localStorage.removeItem('login_saved_pass');}
    }catch{setError('Trình duyệt không cho phép lưu mật khẩu trên thiết bị này. Bạn vẫn có thể đăng nhập.');}
  }
  async function login(e:FormEvent<HTMLFormElement>){
    e.preventDefault();setBusy(true);setError('');
    const fields=Object.fromEntries(new FormData(e.currentTarget));
    persistLogin(e.currentTarget,savePassword);
    try{
      const r=await fetch('/api/auth',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(fields)});const b=await r.json();
      if(!r.ok)throw new Error(b.error);
      const me=await fetch('/api/auth',{cache:'no-store'});if(!me.ok)throw new Error('Không lấy được thông tin đăng nhập.');setUser(await me.json());if(window.location.pathname==='/login.aspx'){const next=new URL(window.location.href).searchParams.get('ReturnUrl');navigate(sectionFromPath(next||'/home.aspx'));}
    }catch(e){setError((e as Error).message);}finally{setBusy(false);}
  }
  async function logout(){setMenuOpen(false);setShowPassword(false);await fetch('/api/auth',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'logout'})});setUser(null);setRows([]);setModal(null);setNotice('');window.history.replaceState({},'','/login.aspx');}
  async function save(action:string,values:Row){
    setBusy(true);setError('');
    try{
      const result=await api(action,values),message=result?.[0]?.msg||'Đã lưu thành công.';
      setModal(null);
      if((action==='ticket-bulk-clear'||action==='ticket-delete-many')&&section==='tickets')setPage(0);
      if(action==='ticket-save'){
        setNotice('');
        window.alert(message);
        if(section==='home')return;
      }else setNotice(message);
      if(section==='payments'){
        if(action==='payment-save'){
          const payment=result.payment;
          setRows(current=>values.id!=null?current.map(row=>String(row.id)===String(payment.id)?payment:row):[payment,...current]);
          return;
        }
        if(action==='payment-delete'){
          setRows(current=>current.filter(row=>String(row.id)!==String(values.id)));
          return;
        }
        if(action==='ticket-clear'&&values.code==='00'){
          setRows(current=>current.map(row=>String(row.id)===String(values.match)?{...row,clear:'1'}:row));
          return;
        }
      }
      if(section==='matches'&&(action==='match-result'||action==='match-result-clear')){
        const requestId=loadId.current;
        try{
          const [updated]=await api('match-status',{match:values.match});
          if(updated&&requestId===loadId.current)setRows(current=>current.map(row=>String(row.match)===String(updated.match)?{...row,status:updated.status,statusname:updated.statusname}:row));
        }catch{
          setError('Đã lưu kết quả nhưng chưa cập nhật được trạng thái trận đấu.');
        }
        return;
      }
      if(action==='copy-save'){
        ++loadId.current;setCopySource('');setRows([]);setLoading(false);
        return;
      }
      await load(section,true);
    }
    catch(e){if(action==='ticket-save')window.alert((e as Error).message);else setError((e as Error).message);}finally{setBusy(false);}
  }
  async function openTicket(row:Row,kind:string,late=false){
    setBusy(true);setError('');
    if(!user)return;
    const canChooseBettor=user.admin||(kind==='champion'
      ? Number(row.user_host)===user.id||row.details?.some((entry:Row)=>Number(entry.user_host)===user.id)
      : Number(kind==='esport'?row.created_by:row.user_host)===user.id);
    const values={canChooseBettor,late,kind,match:clean(row.match||row.match_id),season:clean(row.season),time:row.time,title:clean(row.name||`${row.home||''} vs ${row.way||''}`),user_id:user!.id};
    try{setCodes(await api('ticket-codes',values));setModal({type:'ticket',values});}catch(e){setError((e as Error).message);}finally{setBusy(false);}
  }
  async function ticketPopupAction(type:string,row:Row){
    if(busy||modal?.type!=='ticket-list')return;
    const actions:Record<string,string>={'ticket-delete-many':'ticket-delete-many','confirm-ticket-delete':'ticket-delete','confirm-clear':'ticket-clear','confirm-bulk-clear':'ticket-bulk-clear'};
    const action=actions[type];if(!action)return;
    if(type!=='ticket-delete-many'&&!window.confirm(type==='confirm-ticket-delete'?'Xóa vé cược này?':type==='confirm-bulk-clear'?`Thanh toán tất cả vé đã có kết quả của ${clean(row.ticket_name||row.name)||"người chơi này"} ${row.kind==='champion'?'trong kèo chung cuộc này':'trong trận này'}?`:Number(row.clear)===1?'Bỏ đánh dấu đã thanh toán cho vé này?':'Đánh dấu vé này đã thanh toán?'))return;
    const opened=modal;
    setBusy(true);setError('');
    try{
      await api(action,row);
      const list=await api('match-tickets',{kind:opened.values.kind,match:clean(opened.values.match||opened.values.match_id),season:clean(opened.values.season),time:opened.values.time});
      // Reuse unchanged rows so only the affected ticket and totals update.
      const existing=new Map(opened.values.list.map((item:Row)=>[JSON.stringify(item),item]));
      const updated=list.map((item:Row)=>existing.get(JSON.stringify(item))??item);
      if(action!=='ticket-delete')void load(section,true);
      setModal(current=>current?.type==='ticket-list'&&current.values===opened.values?{...current,values:{...current.values,list:updated}}:current);
    }catch(e){setError((e as Error).message);}finally{setBusy(false);}
  }
  async function showTickets(row:Row,kind:string){setBusy(true);setError('');try{const list=await api('match-tickets',{kind,match:clean(row.match||row.match_id),season:clean(row.season),time:row.time});setModal({type:'ticket-list',values:{...row,kind,list,title:clean(row.name||`${row.home||''} vs ${row.way||''}`)}});}catch(e){setError((e as Error).message);}finally{setBusy(false);}}
  async function edit(row:Row,kind:string,result=false,copy=false){
    setBusy(true);setError('');
    try{
      const key=clean(row.match||row.match_id);
      if(kind==='football'){
        const details=await api('match-detail',{match:key});
        const values={...(copy?{}:row),...details[0],match:copy?'':key,edit:!copy};
        if(copy)delete values.user_host;
        if(result){const scores=await api('match-scores',{match:key});Object.assign(values,scores[0]||{}, {result_fields:(await api('match-result-fields',{match:key})).map((r:Row)=>r.field)});}
        setModal({type:result?'match-result':'match-save',values});
      }else if(kind==='esport'){
        const details=await api('esport-detail',{match:key});
        const info=await api('esport-info',{match:key});
        setModal({type:result?'esport-result':'esport-save',values:{...(copy?{}:row),...info[0],...(copy?{created_by:undefined,match_id:undefined}:{}),match:copy?'':key,edit:!copy,games:details}});
      }else{
        const group=rows.filter(r=>r.season===row.season&&r.time===row.time);
        setModal({type:result?'champion-result':'champion-save',values:{...(copy?{season:row.season,time:row.time,time_lock:row.time_lock,name:row.name}:row),edit:!copy,details:group.map(r=>copy?{team:r.team,rate:r.rate_win,id:''}:{...r,rate:r.rate_win,id:String(r.id)})}});
      }
    }catch(e){setError((e as Error).message);}finally{setBusy(false);}
  }
  if(checking)return <main className="loading">Đang tải...</main>;
  if(!user)return <main className="login"><form ref={loginForm} onInput={e=>{if(savePassword)persistLogin(e.currentTarget,true);}} onSubmit={login} className="login-card">
    <svg className="login-mark" viewBox="0 0 80 72" aria-hidden="true">
      <defs>
        <linearGradient id="ice" x2="1" y2="1"><stop stopColor="#b3ffff"/><stop offset=".48" stopColor="#389aff"/><stop offset="1" stopColor="#3431d7"/></linearGradient>
        <linearGradient id="iris" x2="1" y2="1"><stop stopColor="#442ae5"/><stop offset="1" stopColor="#d991ff"/></linearGradient>
      </defs>
      <path fill="url(#iris)" d="M9 42 52 11 72 26Q81 36 68 45L35 69Q28 74 21 64Z"/>
      <path fill="url(#ice)" d="M21 64Q12 53 28 43L54 25Q68 16 73 28L54 5Q48 -2 39 4L9 25Q-1 32 6 44Z"/>
    </svg>
    <div className="login-brand">Bộ Môn Trí Tuệ</div>
    <h1>Đăng nhập</h1>
    <div className="login-entry">
      <Field name="username" title="Tên đăng nhập" placeholder="Nhập tên đăng nhập" required autoComplete="username" onInput={e=>{e.currentTarget.value=e.currentTarget.value.toUpperCase();}}/>
      <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="7" r="4"/><path d="M4 21v-2a8 6 0 0 1 16 0v2"/></svg>
    </div>
    <div className="login-entry">
      <Field name="password" title="Mật khẩu" placeholder="••••••••" type={showPassword?'text':'password'} required autoComplete={savePassword?"current-password":"off"}/>
      <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="10" width="16" height="11" rx="3"/><path d="M7 10V7a5 5 0 0 1 10 0v3M12 14v3"/></svg>
      <button type="button" className="login-eye" aria-label={showPassword?'Ẩn mật khẩu':'Hiện mật khẩu'} onClick={()=>setShowPassword(v=>!v)}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12Q12 -3 22 12Q12 27 2 12Z"/><circle cx="12" cy="12" r="3"/>{showPassword&&<path d="M3 3L21 21"/>}</svg>
      </button>
    </div>
    <div className="login-options"><label><input type="checkbox" name="remember" defaultChecked/>Ghi nhớ đăng nhập</label><label><input type="checkbox" checked={savePassword} onChange={e=>{const enabled=e.target.checked;setSavePassword(enabled);if(loginForm.current)persistLogin(loginForm.current,enabled);}}/>Lưu mật khẩu</label></div>{error&&<p role="alert" className="error">{error}</p>}
    <button type="submit" disabled={busy}>{busy?'Đang đăng nhập…':'Đăng nhập'}</button></form></main>;
  const filtered=rows.filter(r=>Object.values(r).some(v=>clean(v).toLocaleLowerCase('vi').includes(search.toLocaleLowerCase('vi')))&&(!['matches','esports'].includes(section)||statuses.includes(Number(r.status))));
  const columns=section==='payments'?['host_name','user_name','money','datetime','clear']:section==='tickets'?['ticket_name','money','money_win',...(user.showFee?['fee']:[])]:section==='copy'?['match','code_name','money']:section==='teams'?['team','team_name','is_active']:section==='seasons'?['season','season_name','is_active']:['name','money_win','balance','fee'];
  const title=sections.find(s=>s[0]===section)?.[1];
  const isMatch=['matches','esports','champions'].includes(section);
  function navigate(id:string){
    // Keep the launch URL stable in Home Screen apps while preserving Back navigation.
    const path=`/${pagePaths[id]}.aspx`;
    if(isStandalone()){
      window.history.pushState({bmtSection:id},'');
    }else if(window.location.pathname!==path){
      window.history.pushState({},'',path);
    }
    ++loadId.current;setRows([]);setSection(id);setSearch('');setSeason('');setTeam('');setDateFrom('');setDateTo('');setNotice('');setMenuOpen(false);setPage(0);}
  function rowActions(row:Row){
    const kind=section==='esports'?'esport':section==='champions'?'champion':'football';
    const canManage=user!.admin||Number(row.user_host??row.created_by)===user!.id;
    const upcoming=Number(row.status)===(kind==='champion'?1:2);
    const canBet=upcoming?kind==='football'||kind==='esport':canManage;
    return <div className="actions">
      {isMatch&&<button className="small ticket-view" disabled={busy} onClick={()=>showTickets(row,kind)}><Icon name="ticket"/> Vé cược</button>}
      {isMatch&&(canBet||section!=='champions')&&<button className="small bet" disabled={busy||!canBet} onClick={()=>openTicket(row,kind,!upcoming)}><Icon name="ticket"/> Cược</button>}
      {isMatch&&<><button className="small result" disabled={busy} onClick={()=>edit(row,kind,true)}><Icon name="flag-checkered"/> Kết quả</button><button className="small copy-action" disabled={busy} onClick={()=>edit(row,kind,false,true)}><Icon name="copy"/> Sao chép</button></>}
      {isMatch&&canManage&&<><button className="small" disabled={busy} onClick={()=>edit(row,kind)}><Icon name="pen-to-square"/> Sửa</button><button className="small danger" disabled={busy} onClick={()=>setModal({type:'confirm-delete',values:{...row,kind,match:clean(row.match||row.match_id)}})}><Icon name="trash"/> Xóa</button></>}
      {['teams','seasons'].includes(section)&&user!.admin&&<button className="small" onClick={()=>setModal({type:'catalog-save',values:{kind:section==='teams'?'team':'season',code:row.team||row.season,name:row.team_name||row.season_name,is_active:row.is_active,is_used:row.is_used,original_code:row.team||row.season}})}>Sửa</button>}
      {section==='payments'&&(user!.admin||Number(row.host_id??row.user_host)===user!.id)&&<><button className="small" onClick={()=>setModal({type:'payment-save',values:row})}>Sửa</button><button className="small danger" onClick={()=>setModal({type:'confirm-payment-delete',values:row})}>Xóa</button></>}
    </div>;
  }
  function renderTable(data:Row[],cols:string[],actions=false){
    const tickets=section==='tickets'||section==='home'&&cols.includes('ticket_name');
    const visible=data.filter(r=>r.ticket_name!==''||r.match||!cols.includes('ticket_name'));
    return <div className="table-scroll"><table><thead><tr>{actions&&section==='tickets'&&<th></th>}{cols.map(c=><th key={c}>{c==='money_win'?'Lãi/Lỗ':c==='fee'?'Phế':c==='balance'?'Số dư':c==='ticket_name'?'Vé cược':c==='money'?'Tiền':label(c)}</th>)}{actions&&section!=='tickets'&&<th>Thao tác</th>}</tr></thead><tbody>{visible.map((row,i)=><tr key={i} style={tickets?{backgroundColor:/^#[a-f0-9]{6}$/i.test(row.rowColor)?row.rowColor:undefined,color:/^#[a-f0-9]{6}$/i.test(row.textColor)?row.textColor:undefined}:undefined}>{actions&&section==='tickets'&&<td>{rowActions(row)}</td>}{cols.map(c=><td key={c} className={section==='home'&&c==='name'&&cols.includes('money_win')?(Number(row.money_win)<0?'negative':'positive'):['money','money_win','balance','fee'].includes(c)?`number ${Number(row[c])<0?'negative':'positive'}`:''}>{['money','money_win','balance','fee'].includes(c)?money(row[c]):/^(?:rate|rate_win|(?:h1|h2|ft)_(?:euro|goal|card|conner))/.test(c)?decimalText(row[c]):display(row[c])||'—'}</td>)}{actions&&section!=='tickets'&&<td>{rowActions(row)}</td>}</tr>)}</tbody></table>{!visible.length&&<div className="empty">Không có dữ liệu</div>}</div>;
  }
  function newItem(){
    if(section==='payments'){setModal({type:'payment-save',values:{user_id:user!.id,host_id:user!.id}});return;}
    if(section==='copy'){setModal({type:'copy-save',values:{user_id:user!.id,details:rows.filter(r=>clean(r.code)&&Number(r.money)>0)}});return;}
    const now=new Date(Date.now()+7*3600000).toISOString().slice(0,16);
    const type=section==='matches'?'match-save':section==='esports'?'esport-save':section==='champions'?'champion-save':'catalog-save';
    setModal({type,values:{kind:section==='teams'?'team':'season',time:'',match_time:'',time_lock:now,games:[],details:[{team:'',rate:''}],is_active:true}});
  }
  const groups=section==='champions'?Array.from(new Map(filtered.map(r=>[`${r.season}|${r.time}`,r])).values()):filtered;
  const statusGroups=new Map<number,Row[]>();
  const statusCounts=new Map<number,number>();
  const groupedMatches=section==='matches'||section==='esports';
  if(groupedMatches){
    const ordered=[...groups].sort((a,b)=>Number(a.status)-Number(b.status));
    for(const row of ordered){
      const status=Number(row.status);
      statusCounts.set(status,(statusCounts.get(status)??0)+1);
    }
    for(const row of ordered.slice(page*30,(page+1)*30)){
      const status=Number(row.status);
      if(!statusGroups.has(status))statusGroups.set(status,[]);
      statusGroups.get(status)!.push(row);
    }
  }
  const accountName=user.fullName?.trim() || user.name;
  const cupKey=(r:Row)=>JSON.stringify([r.season,r.time]);
  const cupKeys=section==='champions'?groups.slice(page*30,(page+1)*30).map(cupKey):[];
  const allCollapsed=section==='champions'?cupKeys.every(key=>closedCups.includes(key)):[...statusGroups.keys()].every(status=>collapsed.includes(status));

  const allowedSections=sections.filter(([id])=>user.admin||!['teams','seasons','notes'].includes(id));
  const dockActive=menuOpen||!dockItems.includes(section)?'more':section;
  return <div className="shell"><div className="shell-body">{menuOpen&&<button className="sidebar-shade" aria-label="Đóng menu" onClick={()=>setMenuOpen(false)}/>}
    <aside id="section-menu" className={menuOpen?'open':''}>
      <div className="side-brand"><i aria-hidden="true"/>Bộ Môn Trí Tuệ</div>
      <button type="button" className="sheet-handle" aria-label="Thu gọn menu" onClick={()=>setMenuOpen(false)}
        onTouchStart={e=>{swipeStart.current=e.touches[0].clientY;}}
        onTouchCancel={()=>{swipeStart.current=null;}}
        onTouchEnd={e=>{
          if(swipeStart.current!==null&&e.changedTouches[0].clientY-swipeStart.current>36)setMenuOpen(false);
          swipeStart.current=null;
        }}/>
      <nav aria-label="Danh mục">
        {allowedSections.map(([id,title])=><button key={id} aria-current={section===id?'page':undefined}
          className={`${section===id?'active ':''}${dockItems.includes(id)?'primary ':''}${id===(user.admin?'teams':'settings')?'nav-bottom':''}`}
          onClick={()=>id===section?setMenuOpen(false):navigate(id)}><Icon name={icons[id]}/>{title}</button>)}
      </nav>
      <div className="account">
        <b aria-hidden="true">{accountName.slice(0,1).toUpperCase()}</b>
        <div><strong title={accountName}>{accountName}</strong><small>{user.admin?'Quản trị viên':'Thành viên'}</small></div>
        <button type="button" className="theme-toggle" onClick={toggleTheme} aria-pressed={darkMode} aria-label={darkMode?'Chuyển sang giao diện sáng':'Chuyển sang giao diện tối'} title={darkMode?'Chuyển sang giao diện sáng':'Chuyển sang giao diện tối'}><svg width="19" height="19" viewBox="0 0 24 24" stroke="currentColor" fill="none" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          {darkMode?<><circle cx="12" cy="12" r="5"/><path d="M12 1v2m0 18v2M1 12h2m18 0h2M4 4l1.5 1.5m13 13L20 20M4 20l1.5-1.5m13-13L20 4"/></>:<path d="M20 15A9 9 0 0 1 9 4a9 9 0 1 0 11 11Z"/>}
        </svg><span>{darkMode?'Sáng':'Tối'}</span></button>
      </div>
      <button className="logout" onClick={logout}>
        <svg width="18" height="18" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M10 3H4v18h6m0-9h11m-5-5 5 5-5 5"/>
        </svg>Đăng xuất
      </button>
    </aside>
    <main aria-label={title} className={`content section-${section}`} aria-busy={loading}>
    {section!=='settings'&&section!=='notes'&&<PullToRefresh key={section} disabled={loading||busy||!!modal||!!webImport||menuOpen||filterOpen} refresh={()=>load(section,true,true)}/>}
    {error&&<div role="alert" className="error">{error}</div>}{notice&&<div role="status" className="notice">{notice}</div>}
    {section==='home'?<><div className="home-grid"><section className="panel upcoming"><h2><svg aria-hidden="true" viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 2v6M17 2v6M3 11h18"/></svg> Trận đấu sắp tới</h2><div className="home-scroll">{loading?<div className="empty">Đang tải...</div>:!rows.length?<div className="empty"><Icon name="calendar-xmark"/><p>Chưa có trận đấu nào</p></div>:rows.map((row,i)=><article className="bet-item" key={row.bet_print_type+":"+(row.match_id||row.match||i)}><MatchInfo row={row} showMarkets={row.bet_print_type==='match'} action={<button className="small bet" disabled={busy} onClick={()=>openTicket(row,row.bet_print_type==='esport'?'esport':row.bet_print_type==='champion'?'champion':'football')}><Icon name="ticket"/> Cược</button>}/>{row.bet_print_type==='esport'&&<EsportDetails row={row}/>}</article>)}</div></section><div className="home-right"><RankingPanel key={user.id} userId={user.id} rows={ranking}>{renderTable(ranking,['name','money_win','balance',...(user.showFee?['fee']:[])])}</RankingPanel></div></div><HomeTickets key={user.id} user={user} users={catalog.allUsers} refreshRef={homeRefresh}/></>:
    section==='notes'?<NotesPanel user={user}/>:
    section==='copy'?<CopySheet rows={rows} catalog={catalog} user={user} source={copySource} onSource={value=>{setLoading(true);setCopySource(value);}} loading={loading} busy={busy||loading} onSave={save}/>:section==='settings'?<SettingsPanel user={user}/>:<>
    {(isMatch||section==='tickets')&&<section className="filter"><div className={isMatch?'fixture-tools':undefined}>
      {isMatch&&<button className="fixture-add" onClick={newItem}>{section==='matches'?'Thêm trận':section==='esports'?'Thêm trận Esport':'Thêm mới'}</button>}
      {section==='matches'&&<button className="import-button" onClick={()=>setWebImport('matches')}>Lấy từ web</button>}
      <button className="filter-toggle" aria-expanded={filterOpen} onClick={()=>setFilterOpen(!filterOpen)}><span><Icon name="filter"/> Bộ lọc</span><Icon name={filterOpen?'chevron-up':'chevron-down'}/></button>
      {isMatch&&<button className="toggle-groups" disabled={loading||!(section==='champions'?cupKeys.length:statusGroups.size)}
        title={allCollapsed?'Mở rộng tất cả':'Thu gọn tất cả'}
        aria-label={allCollapsed?'Mở rộng tất cả':'Thu gọn tất cả'}
        onClick={()=>section==='champions'
          ?setClosedCups(prev=>[...prev.filter(key=>!cupKeys.includes(key)),...(allCollapsed?[]:cupKeys)])
          :setCollapsed(allCollapsed?[]:matchStatuses.map((_,i)=>i+1))}>
        <svg width="18" height="18" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" fill="none" aria-hidden="true">
          <path d={allCollapsed?'M5 5l7 7 7-7M5 12l7 7 7-7':'M5 12l7-7 7 7M5 19l7-7 7 7'}/>
        </svg>
      </button>}
    </div>{filterOpen&&<form className="filter-body" onSubmit={e=>{e.preventDefault();setFilterOpen(false);void load();}}>
      <div className="filter-grid">
        {section==='tickets'?<label className="field filter-match"><span>Trận đấu</span><SearchSelect title="Trận đấu" value={reportMatch} onChange={setReportMatch} placeholder="Tìm trận đấu…" options={reportMatches.map(r=>({value:clean(r.match),label:`${clean(r.name)} ${display(r.time)}`}))}/></label>:<label className="field"><span>Đội</span><SearchSelect title="Đội" value={team} onChange={setTeam} placeholder="-- Chọn đội --" options={catalog.teams.map(t=>({value:clean(t.team),label:clean(t.team_name)}))}/></label>}
        <label className="field"><span>Giải đấu</span><SearchSelect title="Giải đấu" value={season} onChange={setSeason} placeholder="-- Chọn giải đấu --" options={catalog.seasons.map(t=>({value:clean(t.season),label:clean(t.season_name)}))}/></label>
        {section==='tickets'&&<label className="field"><span>Người cược</span><select aria-label="Người cược" value={reportUser} onChange={e=>setReportUser(e.target.value)}><option value="-1">Tất cả</option>{catalog.allUsers.map(u=><option key={u.id} value={u.id}>{u.fullName||u.name}</option>)}</select></label>}
        <div className="filter-dates">
          <label className="field"><span>Từ ngày</span><LegacyDateInput name="dateFrom" title="Từ ngày" dateOnly value={dateFrom} onValueChange={setDateFrom}/></label>
          <label className="field"><span>Đến ngày</span><LegacyDateInput name="dateTo" title="Đến ngày" dateOnly value={dateTo} onValueChange={setDateTo}/></label>
        </div>
        {isMatch&&section!=='champions'&&<fieldset className="filter-status"><legend>Trạng thái</legend>{matchStatuses.map((s,i)=><label key={s}><input type="checkbox" checked={statuses.includes(i+1)} onChange={e=>{setStatuses(e.target.checked?[...statuses,i+1]:statuses.filter(v=>v!==i+1));setPage(0);}}/>{s}</label>)}</fieldset>}
      </div>
      {section==='tickets'&&<div className="filter-options">
        {([
          ['type','Hiển thị',reportType,setReportType,['Chi tiết','Tổng cộng']],
          ['clear','Thanh toán',reportClear,setReportClear,['Chưa TT','Đã TT','Cả hai']],
          ['result','Kết quả',reportResult,setReportResult,['Chưa có','Đã có','Cả hai']]
        ] as const).map(([name,title,value,setValue,options])=>(
          <fieldset key={name}>
            <legend>{title}</legend>
            {options.map((option,i)=>(
              <label key={option}>
                <input type="radio" name={`ticket-${name}`} value={i} checked={value===String(i)} onChange={e=>setValue(e.target.value)}/>
                {option}
              </label>
            ))}
          </fieldset>
        ))}
      </div>}
      <div className="filter-footer"><button><Icon name="search"/> Tìm kiếm</button></div>
    </form>}</section>}

    <div className="list-content">
    {!isMatch&&section!=='tickets'&&<div className="resource-tools">
      {(section==='payments'||user.admin)&&<button onClick={newItem}>
        {section==='teams'?'Thêm đội':section==='seasons'?'Thêm mùa giải':'Làm phép'}
      </button>}
      <input type="search" aria-label="Tìm kiếm" placeholder={section==='payments'?'Tìm kiếm…':'Tìm mã hoặc tên…'} value={search} onChange={e=>{setSearch(e.target.value);setPage(0);}}/>
      <button className="refresh" aria-label="Làm mới" title="Làm mới" disabled={loading} onClick={()=>load()}><ActionIcon name="refresh"/></button>
    </div>}
    {loading?<div className="empty">Đang tải dữ liệu...</div>:isMatch?<div key={page} className="match-grid">{!groups.length?<div className="empty"><Icon name="inbox"/><p>Không tìm thấy trận đấu nào</p></div>:groupedMatches?
      Array.from(statusGroups,([status,rows])=>{
        const open=!collapsed.includes(status);
        return <Fragment key={status}>
          <button className="match-group-heading" aria-expanded={open}
            onClick={()=>setCollapsed(current=>open?[...current,status]:current.filter(id=>id!==status))}>
            <Icon name={open?'chevron-down':'chevron-right'}/>
            <span>{matchStatuses[status-1]||'Khác'}&nbsp;({statusCounts.get(status)})</span>
          </button>
          {open&&rows.map(row=><article key={String(row.match||row.match_id)} className={`match-card status-${status}`}>
            {rowActions(row)}
            {section==='matches'?<MatchInfo row={row}/>:<>
              <div className="card-line"><span className="host">{row.host_name?`Cái: ${clean(row.host_name)}`:''}</span><span>{clean(row.statusname||row.status_name)||({1:'Trực tiếp',2:'Sắp tới',3:'Chờ kết quả',4:'Chưa tất toán',5:'Kết thúc'} as Record<string,string>)[row.status]}</span></div><div className="card-line"><span className="host">{clean(row.season)}</span><span>{display(row.time||row.match_time)}</span></div>
              <div className="match-title"><span>{clean(row.home_name||row.home)}</span><span>VS</span><span>{clean(row.way_name||row.way)}</span></div><EsportDetails row={row}/>
            </>}
          </article>)}
        </Fragment>;
      }):groups.slice(page*30,(page+1)*30).map(row=>{
        const key=cupKey(row),open=!closedCups.includes(key);
        const teams=filtered.filter(r=>r.season===row.season&&r.time===row.time);
        return <article className={`match-card status-${row.status}`} key={key}>
          {rowActions(row)}
          <button className="cup-toggle" aria-expanded={open} onClick={()=>setClosedCups(prev=>open?[...prev,key]:prev.filter(id=>id!==key))}>
            <strong>{clean(row.name||row.season_name||row.season)}</strong>
            <span>{Number(row.status)===1?'Đang mở':'Đã khóa'}</span>
          </button>
          <div className="cup-meta">
            <span>{clean(row.season_name||row.season)} · {display(row.time)}</span>
            {row.host_name&&<span>Cái: {clean(row.host_name)}</span>}
            <span>Khóa: {display(row.time_lock)}</span>
          </div>
          {open&&<table><thead><tr><th>Đội</th><th>Tỷ lệ</th><th>Thắng</th><th>Thua</th></tr></thead>
            <tbody>{teams.map(r=><tr key={r.id}><td>{clean(r.team_name||r.team)}</td><td>{display(r.rate_win)}</td>
              <td><input aria-label={`${r.team_name||r.team} thắng`} type="checkbox" checked={r.result_win===true} readOnly/></td>
              <td><input aria-label={`${r.team_name||r.team} thua`} type="checkbox" checked={r.result_win===false} readOnly/></td></tr>)}</tbody>
          </table>}
        </article>;
      })}</div>:<section key={page} className="panel">{['teams','seasons'].includes(section)?<div className="table-scroll"><table className="catalog-table"><tbody>{filtered.slice(page*30,(page+1)*30).map((row,i)=><tr key={i}><td><div className="actions"><button className="small" aria-label="Sửa" onClick={()=>setModal({type:'catalog-save',values:{kind:section==='teams'?'team':'season',code:row.team||row.season,name:row.team_name||row.season_name,is_active:row.is_active,is_used:row.is_used,original_code:row.team||row.season}})}><ActionIcon name="edit"/></button><button className="small catalog-toggle" disabled={busy} onClick={()=>save('catalog-save',{kind:section==='teams'?'team':'season',code:row.team||row.season,name:row.team_name||row.season_name,is_active:!row.is_active})}>{row.is_active?'Ẩn':'Kích hoạt'}</button>{!row.is_used&&<button className="small danger" aria-label="Xóa danh mục" onClick={()=>setModal({type:'confirm-catalog-delete',values:{kind:section==='teams'?'team':'season',code:row.team||row.season}})}><ActionIcon name="remove"/></button>}</div></td><td><div className="catalog-code">{clean(row.team||row.season)}</div><div className="catalog-name">{clean(row.team_name||row.season_name)}</div><span className="catalog-state" data-active={!!row.is_active}>{row.is_active?'Đang hoạt động':'Đã ẩn'}</span><span className={`catalog-state ${row.is_used?'used':'unused'}`}>{row.is_used?'Đã phát sinh':'Chưa dùng'}</span></td></tr>)}</tbody></table>{!filtered.length&&<div className="empty">Không có dữ liệu</div>}</div>:section==='tickets'?<TicketLedger busy={busy} rows={filtered.slice(page*30,(page+1)*30)} user={user} onAction={(type,row)=>type==='ticket-delete-many'?void save(type,row):setModal({type,values:row})}/>:section==='payments'?<PaymentHistory rows={filtered.slice(page*30,(page+1)*30)} user={user} onEdit={row=>setModal({type:'payment-save',values:row})} onDelete={row=>setModal({type:'confirm-payment-delete',values:row})} onClear={row=>setModal({type:'confirm-clear',values:{...row,match:String(row.id),code:'00',ticket_name:`Phép thuật: ${row.host_name} → ${row.user_name}`}})}/>:renderTable(filtered.slice(page*30,(page+1)*30),columns,true)}</section>}
    {(isMatch?groups.length:filtered.length)>30&&<div className="pagination"><button disabled={page===0} onClick={()=>setPage(page-1)}>← Trước</button><span>Trang {page+1} / {Math.ceil((isMatch?groups.length:filtered.length)/30)}</span><button disabled={(page+1)*30>=(isMatch?groups.length:filtered.length)} onClick={()=>setPage(page+1)}>Sau →</button></div>}</div></>}
  </main></div>
  <nav className="mobile-dock" aria-label="Điều hướng nhanh">
    {[...dockItems,'more'].map(id=>{
      const more=id==='more';
      return <button key={id} className={dockActive===id?'active':''}
        aria-current={section===id?'page':undefined} aria-expanded={more?menuOpen:undefined}
        aria-controls={more?'section-menu':undefined}
        onClick={()=>{if(more)setMenuOpen(!menuOpen);else if(id===section)setMenuOpen(false);else navigate(id);}}>
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={more?3.5:1.8} strokeLinejoin="round" strokeLinecap="round"><path d={dockPaths[id]}/></svg>
        {more?'Thêm':sections.find(([key])=>key===id)?.[1]}
      </button>;
    })}
  </nav>
  {webImport&&<WebImportDialog mode={webImport} catalog={catalog} onClose={()=>setWebImport(null)} onDone={()=>{void load(section,true);}}/>} {modal&&<div className="overlay"><section className={`dialog ${modal.type}`} data-delete={modal.type.includes("delete")} role="dialog" aria-modal="true" aria-labelledby="dialog-title"><div className="dialog-head"><h2 id="dialog-title"><Icon name={modal.type==='match-save'?'futbol':modal.type==='ticket'?'ticket':modal.type.includes('result')?'flag-checkered':'pen-to-square'}/> {modal.type==='password'?`Đổi mật khẩu: ${user.name}`:modal.type==='ticket-list'?(modal.values.kind==='football'?`Vé cược – ${modal.values.title}`:'Danh sách vé cược'):modal.type==='ticket'?clean(modal.values.title||modal.values.season||'Nhập vé cược'):modal.type.includes('result')?'Cập nhật kết quả':modal.type.startsWith('confirm')?'Xác nhận thao tác':modal.values.edit?'Chỉnh sửa':modal.type==='match-save'?'Thêm mới trận đấu':modal.type==='esport-save'?'Thêm mới trận Esport':modal.type==='champion-save'?'Thêm kèo chung cuộc':modal.type==='payment-save'?(modal.values.view?'Xem phép thuật':'Làm phép'):modal.type==='catalog-save'?(modal.values.kind==='team'?'Thêm đội':'Thêm mùa giải'):'Thêm mới'}</h2><button className="ghost" aria-label="Đóng" disabled={busy} onClick={()=>{setModal(null);setError('');}}>✕</button></div><div className="dialog-body">{error&&<p className="error" role="alert">{error}</p>}<Editor key={`${modal.type}:${modal.values.match||''}`} modal={modal} catalog={catalog} codes={codes} busy={busy} user={user} onTicketAction={(type,row)=>{if(modal.type==='ticket-list')void ticketPopupAction(type,row);else setModal({type,values:row});}} onCancel={()=>setModal(null)} onSubmit={save} onUser={async target=>{const values={...modal.values,user_id:target};setBusy(true);try{setCodes(await api('ticket-codes',values));setModal({...modal,values});}catch(e){setError((e as Error).message);}finally{setBusy(false);}}}/></div></section></div>}</div>;
}
function MatchInfo({row,showMarkets=true,action}:{row:Row;showMarkets?:boolean;action?:React.ReactNode}){
 const home=clean(row.home_name||row.home),away=clean(row.way_name||row.way);
 const host=clean(row.host_name);
 const hostColors=[['#dbeafe','#1e40af'],['#fce7f3','#9d174d'],['#dcfce7','#166534'],['#fef3c7','#92400e'],['#ede9fe','#5b21b6'],['#cffafe','#155e75'],['#ffedd5','#9a3412'],['#fae8ff','#86198f']];
 const hostHash=Array.from(host.toLocaleUpperCase('vi')).reduce((hash,char)=>(hash*31+char.codePointAt(0)!)>>>0,0);
 const [hostBackground,hostColor]=hostColors[hostHash%hostColors.length];
 const status=clean(row.statusname||row.status_name)||({1:'Trực tiếp',2:'Sắp tới',3:'Chờ kết quả',4:'Chưa tất toán',5:'Kết thúc'} as Record<string,string>)[row.status];
 const groups=[{title:'Bàn thắng',icon:'futbol',markets:[['Tài bàn','goal_over_under'],['Chấp chủ nhà','goal_handicap']]},{title:'Phạt góc',icon:'flag',markets:[['Tài góc','conner_over_under'],['Chấp chủ nhà','conner_handicap']]},{title:'Thẻ phạt',icon:'clone',markets:[['Tài thẻ','card_over_under'],['Chấp chủ nhà','card_handicap']]},{title:'1X2',icon:'trophy',markets:[[home,'euro_home'],['Hòa','euro_draw'],[away,'euro_way']]}];
 const periods=showMarkets?[['h1','Hiệp 1'],...(!action?[['h2','Hiệp 2']]:[]),['ft','Cả trận']].map(([part,title])=>({
   part,title,
   groups:groups.map(group=>({
     ...group,
     columns:group.markets.length,
     markets:group.markets.map(([name,key],index)=>({name,key,column:index+1,value:row[`${part}_${key}`]}))
       .filter(({value})=>value!=null && String(value).trim()!=='')
   })).filter(group=>group.markets.length>0)
 })).filter(period=>period.groups.length>0):[];
 return <div className="football-info">
  <header className="football-header"><div className="football-meta"><span className="football-season"><Icon name="trophy"/>{clean(row.season_name||row.season)||'Chưa có giải đấu'}</span><div className="football-time"><Icon name="clock"/>{display(row.time||row.match_time)}</div></div><div className="football-badges">{action??<span className={`football-status state-${row.status}`}>{status}</span>}{host&&<span className="football-host" style={{backgroundColor:hostBackground,color:hostColor}}><Icon name="user"/> Cái: {host}</span>}</div></header>
  <div className="football-teams">{row.bet_print_type==='champion'?<h3>{clean(row.name||row.home)}</h3>:<><h3>{home}</h3><span>VS</span><h3>{away}</h3></>}</div>
  {periods.length>0&&<div className="football-periods">
    {periods.map(period=><section className="football-period" key={period.part} aria-label={period.title}>
      <h4>{period.title}</h4>
      {period.groups.map(group=><div className="football-market" key={group.title}>
        <h5><Icon name={group.icon}/>{group.title}</h5>
        <dl style={{gridTemplateColumns:`repeat(${group.columns}, minmax(0, 1fr))`}}>
          {group.markets.map(({name,key,column,value})=><div className="football-odd" key={key} style={{gridColumn:column}}>
          <dt>
            <span className="odd-name">{name}</span>
            {key.endsWith('_over_under')&&<span aria-hidden="true" className="odd-label" title="Tài xỉu">O/U</span>}
            {key.endsWith('_handicap')&&<span aria-hidden="true" className="odd-label handicap" title="Cược chấp">H</span>}
          </dt>
          <dd>{key.includes('handicap')&&Number(value)>0?'+':''}{decimalText(value)}</dd>
        </div>)}</dl>
      </div>)}
    </section>)}
  </div>}
 </div>;
}
function CopySheet({rows,catalog,user,source,onSource,loading,busy,onSave}:{rows:Row[];catalog:Catalog;user:User;source:string;onSource:(value:string)=>void;loading:boolean;busy:boolean;onSave:(action:string,values:Row)=>Promise<void>}){
 const [chosen,setChosen]=useState<Record<string,boolean>>({}),[amounts,setAmounts]=useState<Record<string,string>>({}),[target,setTarget]=useState(String(user.id));
 const all=useRef<HTMLInputElement>(null);
 useEffect(()=>{setChosen({});setAmounts({});},[source,loading]);
 const key=(r:Row)=>`${r.match}:${r.code}`;
 const details=rows.filter(r=>clean(r.code));
 const selected=(r:Row)=>!!clean(r.code)&&chosen[key(r)]===true;
 const amount=(r:Row)=>amounts[key(r)]??String(r.money??0);
 const originals=details.filter(r=>!r.source_code);
 const selectedRows=details.filter(selected);
 const allOriginals=selectedRows.length===originals.length&&originals.every(selected);
 function chooseTicket(r:Row,checked:boolean){
  const other=details.find(t=>t.match===r.match&&(t.code===r.source_code||t.source_code===r.code));
  const next={...chosen,[key(r)]:checked};
  if(checked&&other){
   next[key(other)]=false;
   if(r.source_code&&!Number(amount(r)))change(r,amount(other));
  }
  setChosen(next);
 }
 const count=selectedRows.length;
 const selectedTotal=selectedRows.reduce((sum,r)=>sum+Number(amount(r)||0),0);
 useEffect(()=>{if(all.current)all.current.indeterminate=count>0&&!allOriginals;},[count,allOriginals]);
 function change(r:Row,value:string){setAmounts(current=>({...current,[key(r)]:value}));}
 const grouped=useMemo(()=>{
  const groups=new Map<string,Row[]>();
  for(const row of rows){const match=String(row.match),items=groups.get(match);if(items)items.push(row);else groups.set(match,[row]);}
  return groups;
 },[rows]);
 let position=0;
 const matches=Array.from(grouped,([match,items])=>{
  const tickets=items.filter(r=>clean(r.code));
  const originalCount=tickets.filter(r=>!r.source_code).length;
  const sides=new Map(tickets.filter(r=>r.source_code).map(r=>[r.source_code,r]));
  const ordered=tickets.filter(r=>!r.source_code).flatMap(r=>{
   const other=sides.get(r.code);
   if(!other)return [r];
   return [r,other].sort((a,b)=>ticketOptionOrder(a.code)-ticketOptionOrder(b.code)||a.code.localeCompare(b.code));
  });
  const title=items.find(r=>!clean(r.code))?.code_name||items[0]?.match_name||clean(items[0]?.code_name).split(' · ')[0];
  const start=position+2;
  position+=tickets.length+1;
  return {match,title,start,tickets:ordered,originalCount,total:tickets.filter(r=>r.source_code?selected(r):!selected(sides.get(r.code)??{})).reduce((sum,r)=>sum+Number(amount(r)||0),0)};
 });
 function chooseMatch(tickets:Row[],checked:boolean){
  setChosen(current=>({...current,...Object.fromEntries(tickets.map(r=>[key(r),checked&&!r.source_code]))}));
 }
 function submit(e:FormEvent){e.preventDefault();if(busy||!count)return;void onSave('copy-save',{user_id:target,details:selectedRows.map(r=>({match:r.match,code:r.code,money:amount(r)}))});}
 const dragonIcons:Record<string,[string,string]>={FDT:['microchip','#0284c7'],FDCHEM:['flask-vial','#4d7c0f'],FDWIND:['wind','#0f766e'],FDWATER:['droplet','#2563eb'],FDFIRE:['fire-flame-curved','#ea580c'],FDEARTH:['mountain','#92400e']};
 return <><form className="copy-sheet" inert={busy} onSubmit={submit}><div className="copy-selectors"><label className="field"><span>Người cược</span><select aria-label="Người cược" value={target} onChange={e=>setTarget(e.target.value)}>{(user.admin?catalog.allUsers:catalog.users.filter(u=>u.id===user.id)).map(u=><option key={u.id} value={u.id}>{u.fullName||u.name}</option>)}</select></label><label className="field"><span>Chọn học sinh giỏi</span><select aria-label="Chọn học sinh giỏi" value={source} onChange={e=>onSource(e.target.value)}><option value="">Chọn học sinh giỏi</option>{catalog.allUsers.map(u=><option key={u.id} value={u.id}>{u.fullName||u.name}</option>)}</select></label></div><div className="copy-list"><section className="panel">
 <label className="copy-all"><input ref={all} aria-label="Chọn tất cả vé" type="checkbox" disabled={busy||!details.length} checked={originals.length>0&&allOriginals} onChange={e=>chooseMatch(details,e.target.checked)}/> Chọn tất cả vé <span>{count}/{originals.length}</span></label>
 <div className="table-scroll copy-matches" aria-busy={loading}>
 {matches.map(({match,title,start,tickets,total,originalCount})=>{
  const picked=tickets.filter(selected).length;
  const full=picked===originalCount&&tickets.every(r=>selected(r)===!r.source_code);
  return <section className="copy-match" key={match}>
   <label className="copy-match-head">
    <input type="checkbox" aria-label={`Chọn cả trận ${title}`} disabled={busy||!tickets.length}
     checked={picked>0&&full} ref={el=>{if(el)el.indeterminate=picked>0&&!full;}}
     onChange={e=>chooseMatch(tickets,e.target.checked)}/>
    <strong>{title}</strong><span aria-label={`Tổng tiền trận ${match}`}>{money(total)}</span>
   </label>
   <div className="wager-pair">{tickets.map((r,index)=>{
    const number=start+index,dragon=dragonIcons[String(r.code).split('.')[1]];
    const style=betRowStyle(r.code);
    const next=tickets[index+1];
    const startsPair=next&&(r.source_code===next.code||next.source_code===r.code);
    return <div key={key(r)} style={startsPair?{gridColumn:1}:undefined} className="wager-cell"  data-active={selected(r)} data-edited={amounts[key(r)]!==undefined}>
     <label style={{background:style.background||'Lavender'}}>
      <input type="checkbox" aria-label={`Chọn vé ${number}`} disabled={busy} checked={selected(r)} onChange={e=>chooseTicket(r,e.target.checked)}/>
      <span>{r.source_code&&<small>Đối ứng · </small>}{dragon&&<span style={{color:dragon[1]}}><Icon name={dragon[0]}/> </span>}{betLabel(clean(r.code_name))}</span>
     </label>
     <div className="money-stepper"><button type="button" className="danger" aria-label={`Giảm tiền vé ${number}`} disabled={busy} onClick={()=>change(r,String(Math.max(0,Number(amount(r)||0)-50000)))}>−</button><input aria-label={`Tiền vé ${number}`} inputMode="numeric" autoComplete="off" disabled={busy} value={money(amount(r))} onFocus={e=>e.currentTarget.select()} onClick={e=>e.currentTarget.select()} onChange={e=>{const raw=e.target.value.replace(/\s/g,'');if(/^\d{0,12}$/.test(raw))change(r,raw);}}/><button type="button" className="bet" aria-label={`Tăng tiền vé ${number}`} disabled={busy} onClick={()=>change(r,String(Math.min(999999999999,Number(amount(r)||0)+50000)))}>+</button></div>
    </div>;
   })}</div>
  </section>;
 })}
 {!rows.length&&<div className="copy-empty">{busy?'Đang tải…':source?'Không có dữ liệu':'Chưa có dữ liệu'}</div>}
 </div></section></div>
 <footer className="copy-summary">
   <output aria-live="polite">{count} vé · <strong>{money(selectedTotal)}</strong></output>
   <button type="submit" disabled={busy||!count}>Chép bài</button>
 </footer></form>{busy&&<div className="web-import-loading copy-loading" role="status"><div><span className="import-spinner" aria-hidden="true"/>{loading?'Đang tải vé cược… Vui lòng chờ.':'Đang lưu vé cược… Vui lòng chờ.'}</div></div>}</>;
}
function PrintOdds({row}:{row:Row}){
 return <div className="print-odds">{[['h1','Hiệp 1'],['h2','Hiệp 2'],['ft','Cả trận']].map(([part,title])=>{const lines=[['conner','Tài góc','góc'],['goal','Tài bàn',''],['card','Tài thẻ','thẻ']].map(([family,title,unit])=>{const line=row[`${part}_${family}_over_under`],hc=row[`${part}_${family}_handicap`];return [line!=null?`${title} ${Number(line)}`:'',hc!=null?`${clean(row.home)} ${Number(hc)>=0?'+':'-'} ${decimalText(Math.abs(Number(hc)))} ${unit}`:''].filter(Boolean);});const euro=['home','draw','way'].filter(k=>row[`${part}_euro_${k}`]!=null).map(k=>`${k==='draw'?'Hòa':clean(row[k])}: ${Number(row[`${part}_euro_${k}`])}`);if(part==='h1'&&row.has_serve)euro.push(`${clean(row.home)} +0`);if(!lines.flat().length&&!euro.length)return null;return <section key={part}><strong>{title}</strong>{[...lines,euro].map((chips,i)=>chips.length?<div className="market-chips" key={i}>{chips.map(c=>{const metric=c.match(/[+-]?\d+(?:\.\d+)?(?=\s*(?:góc|thẻ)?$)/);return <span key={c}>{metric?<>{c.slice(0,metric.index)}<strong className="odds-metric">{metric[0]}</strong>{c.slice(metric.index!+metric[0].length)}</>:c}</span>;})}</div>:null)}</section>;})}</div>;
}
function EsportDetails({row}:{row:Row}){
 const [games,setGames]=useState<Row[]|null>(null),[error,setError]=useState('');
 useEffect(()=>{let active=true;api('esport-detail',{match:clean(row.match_id||row.match)}).then(v=>{if(active)setGames(v);}).catch(()=>{if(active)setError('Không tải được kèo Esport.');});return()=>{active=false;};},[row.match_id,row.match]);
 if(error||!games)return <div className="esport-games">{error||'Đang tải...'}</div>;
 const available=games.map(game=>({game,lines:esportListLines(row,game)})).filter(({lines})=>lines.length);
 if(!available.length)return <div className="esport-games">Chưa có kèo</div>;
 const rounds=available.filter(({game})=>Number(game.game_no)<6);
 return <div className="esport-games">
   {rounds.length>0&&rounds.every(({game},i)=>Number(game.game_no)===i+1)&&<div className="esport-bo">BO{rounds.length}</div>}
   {available.map(({game,lines})=><section key={game.game_no} className="football-period">
     <h4>{Number(game.game_no)===6?'BO x':`Game ${game.game_no}`}</h4>
     <dl>{lines.map(([key,title])=><div key={key}><dt>{title}</dt>
       <dd>{key.endsWith('hc_line')&&Number(game[key])>0?'+':''}{decimalText(game[key])}</dd></div>)}</dl>
   </section>)}
 </div>;
}
function esportListLines(row:Row,current:Row){
 const present=(key:string)=>clean(current[key])!=='';
 const home=clean(row.home_name||row.home),away=clean(row.way_name||row.way);
 const bo=Number(current.game_no)===6,unit=bo?'game':'kill';
 const lines:[string,string][]=[['ou_line','Tài '+unit],['hc_line','Chấp '+unit+' · '+home]];
 if(bo)return lines.filter(([key])=>present(key));
 lines.push(['minute_line','Tài phút'],['dragon_ou_line','Tài rồng'],['dragon_hc_line','Chấp rồng · '+home]);
 for(const [key,title] of [['first_dragon','Rồng đầu'],['first','Mạng đầu'],['third','3 mạng đầu'],['five','5 mạng đầu'],['ten','10 mạng đầu'],['win','Thắng']]){
   lines.push([key+'_home_win',title+' · '+home],[key+'_way_win',title+' · '+away]);
 }
 ['tech','chemtech','wind','water','fire','earth'].forEach((key,i)=>lines.push(['first_dragon_'+key+'_win','Rồng đầu '+['công nghệ','hóa kỹ','gió','nước','lửa','đất'][i]]));
 for(const [key,title] of [['ou','Tổng '+unit],['hc','Chấp '+unit],['minute','Phút'],['dragon_ou','Tổng rồng'],['dragon_hc','Chấp rồng']]){
   // Stored default prices do not open a market without its line.
   if(!present(key+'_line'))continue;
   const handicap=key.endsWith('hc');
   lines.push([key+(handicap?'_home_win':'_over_win'),title+' · '+(handicap?home:'Tài')],
     [key+(handicap?'_way_win':'_under_win'),title+' · '+(handicap?away:'Xỉu')]);
 }
 return lines.filter(([key])=>present(key));
}

function Field({name,title,type='text',...props}:{name:string;title?:string;type?:string}&React.InputHTMLAttributes<HTMLInputElement>){const Input=type==='number'?NumericInput:'input';return <label className="field"><span>{title||label(name)}</span><Input name={name} type={type} {...props}/></label>;}
function ResultSelect({name,title,value}:{name:string;title:string;value:unknown}){const dragon=name.endsWith('result_first_dragon_type');return <label className="field"><span>{title}</span><select name={name} defaultValue={clean(value)}><option value="">Chưa có kết quả</option>{(dragon?[['tech','Công nghệ'],['chemtech','Hóa kỹ'],['wind','Gió'],['water','Nước'],['fire','Lửa'],['earth','Đất']]:[['H','Home'],['W','Way']]).map(([code,text])=><option key={code} value={code}>{text}</option>)}</select></label>;}

function Editor({modal,catalog,codes,busy,user,onTicketAction,onCancel,onSubmit,onUser}:{modal:Modal;catalog:Catalog;codes:Row[];busy:boolean;user:User;onTicketAction:(type:string,row:Row)=>void;onCancel:()=>void;onSubmit:(action:string,values:Row)=>Promise<void>;onUser:(id:number)=>Promise<void>}){
  const {type,values:v}=modal;
  function pick(name:string,list:Row[],key:string,title:string){const teamLabel=type==='esport-save'?(name==='home'?'Đội 1':name==='way'?'Đội 2':null):null;return <label className="field" key={name}><span>{teamLabel||label(name)}</span><SearchSelect name={name} title={teamLabel||(name==='season'?'Giải đấu':name==='home'?'Home':'Way')} defaultValue={clean(v[name])} required placeholder={teamLabel||(name==='season'?'Giải đấu':name==='home'?'Home':'Way')} options={list.filter(r=>r.is_active||clean(r[key])===clean(v[name])).map(r=>({value:clean(r[key]),label:clean(r[title])}))}/></label>;}
  function field(name:string,type='text',value?:any){if(type==='datetime-local')return <label className="field" key={name}><span>{label(name)}</span><LegacyDateInput name={name} title={label(name)} defaultValue={value??timeInput(v[name])} dateOnly={modal.type==='champion-save'&&name==='time'} required/></label>;if(name==='serve_result')return <ResultSelect key={name} name={name} title={label(name)} value={v[name]}/>;return <Field key={name} name={name} type={scoreFields.includes(name as typeof scoreFields[number])?'number':type} step={scoreFields.includes(name as typeof scoreFields[number])?'1':'any'} min={scoreFields.includes(name as typeof scoreFields[number])?0:undefined} defaultValue={value??(type==='datetime-local'?timeInput(v[name]):v[name]??'')}/>;}
  function submit(e:FormEvent<HTMLFormElement>){
    e.preventDefault();if(v.view)return;const data:Row={...v,...Object.fromEntries(Array.from(new FormData(e.currentTarget),([key,value])=>[key,typeof value==='string'&&e.currentTarget.querySelector<HTMLInputElement>(`input[name="${CSS.escape(key)}"]`)?.inputMode.match(/^(decimal|numeric)$/)?value.replace(/\s/g,'').replace(',','.'):value]))};
    if(type==='catalog-save')data.is_active=data.active==='1';
    if(type==='copy-save')data.details=v.details.filter((r:Row,i:number)=>data[`choose:${i}`]).map((r:Row,i:number)=>({...r,code:clean(r.code),match:clean(r.match),money:data[`amount:${v.details.indexOf(r)}`]}));
    if(type==='ticket'&&v.late&&!window.confirm('Đã qua giờ nhận cược. Lưu lại có thể thay thế vé cũ và xóa dấu thanh toán của người chơi đã chọn. Tiếp tục?'))return;
    if(type==='ticket'){data.details=codes.filter(c=>Number(data[`money:${c.code}`])>0).map(c=>({code:clean(c.code),money:data[`money:${c.code}`]}));void onSubmit('ticket-save',data);return;}
    if(type.startsWith('esport'))data.games=Array.from({length:6},(_,i)=>{const row:Row={game_no:i+1};for(const c of type==='esport-result'?gameResults:gameOdds)row[c]=data[`game:${i}:${c}`]??'';return row;}).filter(g=>type==='esport-result'?v.games?.some((old:Row)=>Number(old.game_no)===g.game_no):gameOdds.some(key=>g[key]!=='')||v.games?.some((old:Row)=>Number(old.game_no)===g.game_no));
    if(type==='champion-save'&&/^\d{4}-\d\d-\d\d$/.test(data.time))data.time+='T00:00:00';
    if(type==='champion-save')data.details=Object.keys(data).filter(k=>k.startsWith('champion-id:')).map((key,i)=>({id:data[key],team:data[`team:${i}`],rate:data[`rate:${i}`]}));
    if(type==='champion-result')data.details=(v.details||[]).map((r:Row,i:number)=>({id:r.id,result_win:data[`result:${i}`]==='win'?true:data[`result:${i}`]==='lost'?false:null}));
    if(type==='esport-result'){data.end_game=data.end_game==='on';if(data.end_game)data.games=data.games.map((g:Row)=>Object.fromEntries(Object.entries(g).filter(([key,value])=>key==='game_no'||String(value??'')!==String(v.games?.find((old:Row)=>Number(old.game_no)===g.game_no)?.[key]??''))));}
    if(type==='confirm-bulk-clear'){void onSubmit('ticket-bulk-clear',data);return;}
    if(type==='confirm-catalog-delete'){void onSubmit('catalog-delete',data);return;}
    if(type==='confirm-delete'){void onSubmit(v.kind==='esport'?'esport-delete':v.kind==='champion'?'champion-delete':'match-delete',data);return;}
    if(type==='confirm-clear'){void onSubmit('ticket-clear',data);return;}
    if(type==='confirm-ticket-delete'){void onSubmit('ticket-delete',data);return;}
    if(type==='confirm-payment-delete'){void onSubmit('payment-delete',data);return;}
    void onSubmit(type,data);
  }
  return <form className="popup-form" onSubmit={submit}><div className="popup-fields">
    {type==='password'&&<><Field name="currentPass" title="Mật khẩu hiện tại" type="password" required autoComplete="current-password"/><Field name="newPass" title="Mật khẩu mới" type="password" minLength={8} required autoComplete="new-password"/><Field name="confirmPass" title="Xác nhận lại mật khẩu" type="password" required autoComplete="new-password" onInput={e=>{const field=e.currentTarget;field.setCustomValidity(field.value===(field.form?.elements.namedItem('newPass') as HTMLInputElement)?.value?'':'Mật khẩu xác nhận không khớp.');}}/></>}
    {type==='ticket-list'&&<>{v.kind!=='football'&&<div className="ticket-list-title">{clean(v.title)}</div>}<TicketLedger event={v} busy={busy} rows={v.list} user={user} onAction={onTicketAction}/></>}
    {type==='copy-save'&&<><p>Chọn các vé cần chép. Các vé được chọn sẽ thay thế vé hiện có của bạn trong cùng trận, theo quy tắc của hệ thống hiện tại.</p>{v.details.map((r:Row,i:number)=><label className="ticket-line" key={i}><input type="checkbox" name={`choose:${i}`} defaultChecked style={{width:18}}/><span>{clean(r.code_name||r.code)}</span><NumericInput name={`amount:${i}`} min="1" step="1" defaultValue={r.money} aria-label={`Tiền vé ${i+1}`}/></label>)}</>}
    {type==='payment-save'&&<PaymentFields values={v} users={catalog.allUsers}/>}
    {type==='ticket'&&<TicketEntryFields key={v.user_id} values={v} codes={codes} users={v.canChooseBettor?catalog.allUsers:[user]} busy={busy} onUser={onUser}/>}
    {type==='catalog-save'&&<><Field name="code" title="Mã" defaultValue={v.code} maxLength={16} required readOnly={!!v.is_used}/><Field name="name" title="Tên" defaultValue={v.name} maxLength={128} required/><label className="field"><span>Trạng thái</span><select name="active" defaultValue={v.is_active?'1':'0'}><option value="1">Đang sử dụng</option><option value="0">Ngừng sử dụng</option></select></label></>}
    {['match-save','esport-save','champion-save'].includes(type)&&<><div className="form-grid">{pick('season',catalog.seasons,'season','season_name')}{field(type==='esport-save'?'match_time':'time','datetime-local')}{type==='champion-save'?field('name'):<>{pick('home',catalog.teams,'team','team_name')}{pick('way',catalog.teams,'team','team_name')}</>}{type==='champion-save'&&field('time_lock','datetime-local')}</div></>}
    {type==='match-save'&&<FootballOdds values={v}/>}
    {type==='match-result'&&<FootballResultFields values={v}/>}
    {type==='esport-save'&&<EsportOddsFields values={v}/>}
    {type==='esport-result'&&<EsportResultFields values={v}/>}
    {(type==='match-result'||type==='esport-result')&&<button type="button" className="small danger clear-results" disabled={busy} onClick={()=>{
      if(window.confirm(type==='esport-result'?'Xóa kết quả tất cả game và BO x của trận này?':'Xóa toàn bộ kết quả trận này?'))
        void onSubmit(type==='match-result'?'match-result-clear':'esport-result-clear',{match:v.match});
    }}>Xóa kết quả</button>}
    {type==='champion-save'&&<ChampionFields values={v} teams={catalog.teams}/>}
    {type==='champion-result'&&<ChampionResultFields values={v}/>}
    {type.startsWith('confirm')&&<p>{type==='confirm-clear'?(Number(v.clear)===1?'Bỏ đánh dấu đã thanh toán cho vé này?':'Đánh dấu vé này đã thanh toán?'):type==='confirm-bulk-clear'?(v.kind==='all'?`Thanh toán tất cả vé đã có kết quả của người chơi trên mọi trận trong kỳ theo dõi, kể cả ngoài bộ lọc hiện tại${user.admin?'':' (chỉ những trận bạn làm cái)'}?`:'Thanh toán tất cả vé đã có kết quả của người chơi trong trận này?'):'Xác nhận xóa mục đã chọn?'} <strong>{clean(v.name||v.ticket_name||v.match)}</strong></p>}
    </div>{type==='ticket-list'&&<footer className="dialog-footer"><button type="button" className="cancel" disabled={busy} onClick={onCancel}>Đóng</button>{v.kind!=='football'&&<button type="button" disabled={busy} onClick={()=>window.print()}>In vé</button>}</footer>}
    {v.view&&<footer className="dialog-footer"><button type="button" className="cancel" onClick={onCancel}>Đóng</button>{type==='payment-save'&&(user.admin||Number(v.host_id??v.user_host)===user.id)&&<><button type="button" disabled={busy} onClick={()=>onTicketAction('payment-save',{...v,view:false})}>Sửa</button><button type="button" className="danger" disabled={busy} onClick={()=>onTicketAction('confirm-payment-delete',{...v,view:false})}>Xóa</button>{Number(v.clear)!==1&&<button type="button" disabled={busy} onClick={()=>onTicketAction('confirm-clear',{...v,view:false,match:String(v.id),code:'00',ticket_name:`Phép thuật: ${v.host_name} → ${v.user_name}`})}>Thanh toán</button>}</>}</footer>}
    {type!=='ticket-list'&&!v.view&&<footer className="dialog-footer"><button type="button" className="cancel" disabled={busy} onClick={onCancel}><Icon name="xmark"/> Hủy bỏ</button><button disabled={busy||(type==='ticket'&&!codes.length)}>{busy?'Đang lưu…':type.startsWith('confirm')?'Xác nhận':type==='catalog-save'||type==='payment-save'?'Lưu':type==='esport-result'||type==='champion-result'?'✓ Lưu kết quả':'✓ Lưu lại'}</button></footer>}
  </form>;
}

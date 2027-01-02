'use client';
import PullToRefresh from './pull-to-refresh';
import {notePrompt} from "../lib/note-prompt";

import {useEffect,useState} from 'react';
import {dateText,legacyApi} from './legacy-panels';

const statuses=['Tạo mới','Đang xử lý','Hoàn thành','Hủy'] as const;
type Milestone={stage:string;label:string;at:string;revision:number};
type Note={
  id:number; author_id:number; author_name:string; created_at:string;
  content:string; status:typeof statuses[number]; revision:number;
  progress?:Milestone[];
};

function NoteProgress({note}:{note:Note}){
  const last=note.progress?.at(-1);
  if(!last)return null;
  return <details className="note-progress">
    <summary>{last.revision===note.revision?last.label:'Lịch sử xử lý trước khi cập nhật'}
      <small>{dateText(last.at)}</small>
    </summary>
    <ol aria-label="Lịch sử xử lý">
      {note.progress?.map(event=><li key={event.revision}>
        <span>{event.label}</span><small>{dateText(event.at)}</small>
      </li>)}
    </ol>
  </details>;
}

function NoteContent({content}:{content:string}){
  const [expanded,setExpanded]=useState(false);
  const long=content.length>240||content.split('\n').length>4;
  return <>
    <p className="note-content" data-short={long&&!expanded}>{content}</p>
    {long&&<button type="button" className="note-expand" aria-expanded={expanded} onClick={()=>setExpanded(!expanded)}>
      {expanded?'Thu gọn':'Xem đầy đủ'}
    </button>}
  </>;
}

export default function NotesPanel({user}:{user:{id:number;admin:boolean}}){
  const [notes,setNotes]=useState<Note[]>([]);
  const [draft,setDraft]=useState('');
  const [edit,setEdit]=useState<{note:Note;content:string}|null>(null);
  const [filter,setFilter]=useState('');
  const [busy,setBusy]=useState(true);
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  const [fallback,setFallback]=useState('');
  const [refresh,setRefresh]=useState(0);
  useEffect(()=>{
    let active=true;
    setBusy(true);
    setError('');
    legacyApi('notes').then((data:Note[])=>{
      if(!active)return;
      setNotes(data);
      // A manual reload may find that someone completed the note being edited.
      setEdit(current=>current&&data.some(n=>n.id===current.note.id&&n.status!=='Hoàn thành')?current:null);
    })
      .catch(e=>{if(active)setError(e.message);})
      .finally(()=>{if(active)setBusy(false);});
    return ()=>{active=false;};
  },[refresh]);
  // Keep an open notes tab current when Codex advances a note.
  // Discard late responses during edits, explicit refreshes and saves.
  useEffect(()=>{
    if(busy||edit||error)return;
    let active=true,pending=false;
    async function sync(){
      if(pending||document.hidden)return;
      pending=true;
      try{
        const data:Note[]=await legacyApi('notes');
        if(active)setNotes(data);
      }catch(e){if(active)setError((e as Error).message);}
      finally{pending=false;}
    }
    const timer=setInterval(sync,30000);
    document.addEventListener('visibilitychange',sync);
    return ()=>{
      active=false;
      clearInterval(timer);
      document.removeEventListener('visibilitychange',sync);
    };
  },[busy,edit,error,refresh]);
  useEffect(()=>{
    if(!notice)return;
    const timer=setTimeout(()=>setNotice(''),3500);
    return ()=>clearTimeout(timer);
  },[notice]);

  async function change(action:'note-create'|'note-edit'|'note-delete'|'note-status',note?:Note,status?:string){
    if(busy)return;
    if(action==='note-delete'&&!window.confirm(`Xóa yêu cầu #${note?.id}?`))return;
    setBusy(true);setError('');setNotice('');setFallback('');
    try{
      const saved:Note=await legacyApi(action,{
        id:note?.id,revision:note?.revision,status,
        content:action==='note-create'?draft.trim():action==='note-edit'?edit?.content.trim():undefined
      });
      if(action==='note-create'){
        setNotes(current=>[saved,...current]);
        setDraft('');setFilter('');
      }else if(action==='note-delete'){
        setNotes(current=>current.filter(n=>n.id!==saved.id));
      }else{
        setNotes(current=>current.map(n=>n.id===saved.id?saved:n));
        if(action==='note-edit')setEdit(null);
      }
      setNotice(action==='note-delete'?'Đã xóa yêu cầu.':'Đã lưu yêu cầu #'+saved.id+'.');
      if(user.admin)setRefresh(n=>n+1);
    }catch(e){setError((e as Error).message);}
    finally{setBusy(false);}
  }

  async function copy(note:Note){
    const prompt=notePrompt(note);
    setFallback('');setNotice('');
    try{
      await navigator.clipboard.writeText(prompt);
      setNotice('Đã sao chép prompt cho yêu cầu #'+note.id+'.');
    }catch{setFallback(prompt);}
  }

  const visible=notes.filter(note=>!filter||note.status===filter);
  async function pull(){
    setBusy(true);
    setError('');
    try{setNotes(await legacyApi('notes'));return true;}
    catch(e){setError((e as Error).message);return false;}
    finally{setBusy(false);}
  }
  return <section className="notes-panel">
    <PullToRefresh disabled={busy||!!edit} refresh={pull}/>
    {user.admin&&<form className="panel note-composer" onSubmit={e=>{e.preventDefault();void change('note-create');}}>
      <textarea required aria-label="Nội dung yêu cầu" maxLength={4000} rows={3} value={draft}
        onChange={e=>setDraft(e.target.value)} placeholder="Mô tả lỗi hoặc tính năng bạn muốn bổ sung…"/>
      <div className="note-tools">
        <small>Mọi thành viên đều xem được yêu cầu.</small>
        <button disabled={busy||!draft.trim()}>Thêm yêu cầu</button>
      </div>
    </form>}
    <div className="note-tools note-filters">
      <select aria-label="Lọc trạng thái" value={filter} onChange={e=>setFilter(e.target.value)}>
        <option value="">Tất cả trạng thái ({notes.length})</option>
        {statuses.map(s=><option key={s} value={s}>{s} ({notes.filter(n=>n.status===s).length})</option>)}
      </select>
      <button type="button" className="ghost" disabled={busy} onClick={()=>setRefresh(n=>n+1)}>Tải lại</button>
    </div>
    {/* The existing API and database still use the old name in error messages. */}
    {error&&<p role="alert" className="error">{error.replace('Ghi chú','Yêu cầu').replace('ghi chú','yêu cầu')}</p>}
    {notice&&<p role="status" className="notice">{notice}</p>}
    {fallback&&<label>Sao chép prompt thủ công<textarea readOnly value={fallback} onFocus={e=>e.target.select()}/></label>}
    {!visible.length&&!error&&<div className="panel empty">{busy?'Đang tải…':'Chưa có yêu cầu phù hợp.'}</div>}
    {visible.map(note=>{
      const canChangeStatus=user.admin&&note.status!=='Hoàn thành';
      const canEdit=canChangeStatus||(note.author_id===user.id&&note.status==='Tạo mới');
      const editing=canEdit&&edit?.note.id===note.id;
      return <article className="panel note-item" key={note.id}>
        <div className="note-tools">
          <div className="note-byline"><strong>#{note.id} · {note.author_name}</strong>
            <small>{dateText(note.created_at)} (UTC+7)</small></div>
          {canChangeStatus?<select aria-label={'Trạng thái yêu cầu #'+note.id} className="note-status"
            data-state={note.status} value={note.status} disabled={busy||editing}
            onChange={e=>void change('note-status',note,e.target.value)}>
            {statuses.map(s=><option key={s}>{s}</option>)}
          </select>:<span className="note-status" data-state={note.status}>{note.status}</span>}
        </div>
        {editing?<form onSubmit={e=>{e.preventDefault();void change('note-edit',edit.note);}}>
          <textarea required maxLength={4000} rows={4} aria-label="Sửa nội dung" value={edit.content}
            onChange={e=>setEdit({...edit,content:e.target.value})}/>
          <div className="note-actions">
            <button type="button" className="ghost" disabled={busy} onClick={()=>setEdit(null)}>Bỏ sửa</button>
            <button disabled={busy||!edit.content.trim()}>Lưu</button>
          </div>
        </form>:<>
          <NoteContent key={note.revision} content={note.content}/>
          <NoteProgress note={note}/>
          {(canEdit||user.admin)&&<div className="note-actions">
            {user.admin&&<button className="ghost" onClick={()=>void copy(note)}>Sao chép prompt</button>}
            {canEdit&&<>
              <button className="ghost" disabled={busy||!!edit} onClick={()=>setEdit({note,content:note.content})}>Sửa</button>
              <button className="ghost danger" disabled={busy} onClick={()=>void change('note-delete',note)}>Xóa</button>
            </>}
          </div>}
        </>}
      </article>;
    })}
  </section>;
}

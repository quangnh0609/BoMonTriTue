'use client';
import {useEffect,useLayoutEffect,useId,useRef,useState,type InputHTMLAttributes} from 'react';
import {createPortal} from 'react-dom';

import {decimalText,decimalDraft} from '../lib/decimal';

type InputProps=InputHTMLAttributes<HTMLInputElement>;

// Text input keeps decimal commas and select-all behavior, while accepting no free text.
export function NumericInput({value,defaultValue,onChange,onFocus,onClick,onBlur,min,max,step='any',decimalPlaces=2,...props}:InputProps&{decimalPlaces?:number}){
  const integer=String(step)==='1';
  const digits=integer?0:decimalPlaces;
  const [local,setLocal]=useState(()=>decimalText(defaultValue,digits));
  const external=String(value??'');
  const current=value==null?local:decimalDraft(external,digits)?external:decimalText(value,digits);
  const signed=min==null||Number(min)<0;
  function validate(input:HTMLInputElement,next:string){
    const complete=next===''?!props.required:(integer?/^-?\d+$/:/^-?(?:\d+(?:[.,]\d*)?|[.,]\d+)$/).test(next);
    const number=Number(next.replace(',','.'));
    const inRange=next===''||(min==null||number>=Number(min))&&(max==null||number<=Number(max));
    const unit=Number(step),base=Number(min??0);
    const onStep=next===''||!Number.isFinite(unit)||unit<=0||Math.abs((number-base)/unit-Math.round((number-base)/unit))<1e-7;
    input.setCustomValidity(complete&&inRange&&onStep?'':'Nhập số hợp lệ'+(min!=null?` từ ${min}`:'')+(max!=null?` đến ${max}`:'')+'.');
  }
  return <input {...props} type="text" inputMode={integer?'numeric':'decimal'} autoComplete="off" value={current}
    onChange={e=>{const next=e.currentTarget.value;const draft=integer?/^-?\d*$/:/^-?\d*(?:[.,]\d*)?$/;if(!draft.test(next)||!decimalDraft(next,digits)||!signed&&next.startsWith('-')){e.currentTarget.value=current;return;}setLocal(next);validate(e.currentTarget,next);onChange?.(e);}}
    onFocus={e=>{e.currentTarget.select();onFocus?.(e);}}
    onClick={e=>{const input=e.currentTarget;input.select();requestAnimationFrame(()=>{if(document.activeElement===input)input.select();});onClick?.(e);}}
    onBlur={e=>{validate(e.currentTarget,e.currentTarget.value);onBlur?.(e);}}/>;
}

type Position={left:number;top:number;width:number};
function usePopup(open:boolean,close:()=>void,anchor:React.RefObject<HTMLInputElement|null>,popup:React.RefObject<HTMLDivElement|null>){
  const [position,setPosition]=useState<Position|null>(null);
  useLayoutEffect(()=>{
    if(!open){setPosition(null);return;}
    function update(){
      const box=anchor.current?.getBoundingClientRect();if(!box)return;
      const width=Math.min(Math.max(box.width,160),window.innerWidth-16),height=262;
      const next={width,left:Math.max(8,Math.min(box.left,window.innerWidth-width-8)),top:Math.max(8,Math.min(box.bottom+height+12<=window.innerHeight?box.bottom+4:box.top-height-4,window.innerHeight-height-8))};
      setPosition(current=>current?.width===next.width&&current.left===next.left&&current.top===next.top?current:next);
    }
    // Focusing a field in a short dialog can scroll its container. Keep the
    // portaled popup anchored instead of closing it during that focus scroll.
    function scroll(e:Event){if(!popup.current?.contains(e.target as Node))update();}
    update();document.addEventListener('scroll',scroll,true);window.addEventListener('resize',update);
    return()=>{document.removeEventListener('scroll',scroll,true);window.removeEventListener('resize',update);};
  },[open,anchor,popup]);
  useEffect(()=>{if(!open)return;function outside(e:Event){const node=e.target as Node;if(node!==anchor.current&&!popup.current?.contains(node))close();}document.addEventListener('pointerdown',outside,true);document.addEventListener('focusin',outside);return()=>{document.removeEventListener('pointerdown',outside,true);document.removeEventListener('focusin',outside);};},[open,close,anchor,popup]);
  return position;
}

export function SearchSelect({name,title,options,value,defaultValue='',onChange,required=false,placeholder='Chọn…'}:{name?:string;title:string;options:{value:string;label:string}[];value?:string;defaultValue?:string;onChange?:(value:string)=>void;required?:boolean;placeholder?:string}){
  const [local,setLocal]=useState(defaultValue),[query,setQuery]=useState<string|null>(null),[open,setOpen]=useState(false),[cursor,setCursor]=useState(0);
  const input=useRef<HTMLInputElement>(null),popup=useRef<HTMLDivElement>(null),list=useRef<HTMLDivElement>(null);const id=useId();
  const selected=value??local;const selectedLabel=options.find(o=>o.value===selected)?.label??'';
  const normalize=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').replace(/Đ/g,'D').toLocaleLowerCase('vi');
  const matches=options.filter(o=>normalize(o.value+' '+o.label).includes(normalize(query??'')));
  const close=()=>{setOpen(false);setQuery(null);};const position=usePopup(open,close,input,popup);
  useEffect(()=>{input.current?.setCustomValidity(required&&!selected?'Vui lòng chọn một mục trong danh sách.':'');},[required,selected]);
  useEffect(()=>{if(open)list.current?.querySelectorAll<HTMLElement>('[role=option]')[cursor]?.scrollIntoView({block:'nearest'});},[cursor,open]);
  function choose(next:string){setLocal(next);onChange?.(next);close();input.current?.setCustomValidity(required&&!next?'Vui lòng chọn một mục trong danh sách.':'');}
  return <div className="search-select"><input type="hidden" name={name} value={selected}/><input ref={input} role="combobox" aria-label={title} aria-autocomplete="list" aria-expanded={open} aria-controls={`${id}-list`} aria-activedescendant={open&&matches[cursor]?`${id}-${cursor}`:undefined} autoComplete="off" placeholder={placeholder} required={required} value={query??selectedLabel}
    onFocus={()=>{setOpen(true);setCursor(0);input.current?.select();}}
    onClick={()=>setOpen(true)} onChange={e=>{setQuery(e.target.value);setCursor(0);setOpen(true);}}
    onBlur={e=>{if(!popup.current?.contains(e.relatedTarget))close();}}
    onKeyDown={e=>{if(e.key==='Escape'){e.preventDefault();close();}else if(e.key==='Tab')close();else if(['ArrowDown','ArrowUp','Enter'].includes(e.key)){e.preventDefault();if(!open){setOpen(true);return;}if(e.key==='Enter'){if(matches[cursor])choose(matches[cursor].value);}else setCursor(i=>Math.max(0,Math.min(matches.length-1,i+(e.key==='ArrowDown'?1:-1))));}}}/><span className="control-chevron" aria-hidden="true">⌄</span>
    {open&&position&&createPortal(<div ref={popup} className="input-popup search-options" style={position} onMouseDown={e=>{if(e.target!==list.current)e.preventDefault();}}><button type="button" className="popup-clear" onClick={()=>choose('')}>{placeholder}</button><div ref={list} id={`${id}-list`} role="listbox" aria-label={title}>{matches.map((option,i)=><div id={`${id}-${i}`} role="option" aria-selected={selected===option.value} data-highlighted={cursor===i} key={option.value} onPointerMove={()=>setCursor(i)} onClick={()=>choose(option.value)}><span>{option.label}</span><small>{option.value}</small></div>)}{!matches.length&&<p className="popup-empty">Không tìm thấy kết quả</p>}</div></div>,document.body)}
  </div>;
}

export function LinePicker({name,defaultValue='',value:controlled,onValueChange,...props}:InputProps&{onValueChange?:(value:string)=>void}){
  const [local,setValue]=useState(decimalText(defaultValue)),[open,setOpen]=useState(false),[cursor,setCursor]=useState(0);
  const value=controlled==null?local:decimalText(controlled);
  const input=useRef<HTMLInputElement>(null),popup=useRef<HTMLDivElement>(null),list=useRef<HTMLDivElement>(null),restoring=useRef(false);const id=useId();
  const close=()=>setOpen(false);const position=usePopup(open,close,input,popup);
  function show(){if(restoring.current||props.disabled)return;const number=Number(value.replace(',','.'));setCursor(Math.max(-400,Math.min(400,Math.round((Number.isFinite(number)?number:0)*4))));setOpen(true);}
  useLayoutEffect(()=>{if(open&&position&&list.current)list.current.scrollTop=(cursor+400)*32;},[open,position,cursor]);
  function choose(next:string){setValue(next);onValueChange?.(next);setOpen(false);restoring.current=true;input.current?.focus({preventScroll:true});restoring.current=false;}
  return <div className="line-picker"><input {...props} ref={input} name={name} value={value} readOnly inputMode="none" data-line-picker="true" role="combobox" aria-haspopup="listbox" aria-controls={`${id}-list`} aria-expanded={open} aria-activedescendant={open?`${id}-${cursor}`:undefined} onFocus={show} onClick={show}
    onKeyDown={e=>{if(e.key==='Tab'){close();return;}if(e.key==='Escape'){e.preventDefault();close();return;}if(!['ArrowDown','ArrowUp','PageDown','PageUp','Home','End','Enter',' '].includes(e.key))return;e.preventDefault();if(!open){show();return;}if(e.key==='Enter'||e.key===' '){choose(String(cursor/4));return;}setCursor(i=>e.key==='Home'?-400:e.key==='End'?400:Math.max(-400,Math.min(400,i+({ArrowDown:1,ArrowUp:-1,PageDown:7,PageUp:-7}[e.key]??0))));}}/><span className="control-chevron" aria-hidden="true">⌄</span>
    {open&&position&&createPortal(<div ref={popup} className="input-popup line-popup" data-bet-line-popup="" style={position} onMouseDown={e=>{if(e.target!==list.current)e.preventDefault();}}><button type="button" className="popup-clear" onClick={()=>choose('')}>Bỏ kèo (để trống)</button><div ref={list} className="line-options" id={`${id}-list`} role="listbox" aria-label={props['aria-label']||'Mốc kèo'}>{Array.from({length:801},(_,i)=>{const tick=i-400;return <div role="option" id={`${id}-${tick}`} aria-selected={cursor===tick} key={tick} onClick={()=>choose(String(tick/4))}>{tick/4}</div>;})}</div></div>,document.body)}
  </div>;
}

export function LegacyDateInput({name,title,defaultValue='',value:controlled,onValueChange,dateOnly=false,required=false,disabled=false}:{name:string;title:string;defaultValue?:unknown;value?:string;onValueChange?:(value:string)=>void;dateOnly?:boolean;required?:boolean;disabled?:boolean}){
 const [local,setValue]=useState(String(defaultValue??'').replace(/Z$/,'').slice(0,dateOnly?10:16));
 const value=controlled??local;
 const formatted=value?(dateOnly?value.split('-').reverse().join('/'):value.slice(11,16)+' '+value.slice(0,10).split('-').reverse().join('/')):'';
 return <div className="legacy-date-input"><input name={name} aria-label={title} type={dateOnly?'date':'datetime-local'} required={required} disabled={disabled} value={value} onChange={e=>{setValue(e.target.value);onValueChange?.(e.target.value);}}/><input aria-hidden="true" tabIndex={-1} value={formatted} placeholder={dateOnly?'dd/MM/yyyy':'hh:mm dd/MM/yyyy'} readOnly disabled={disabled}/></div>;
}

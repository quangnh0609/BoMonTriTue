'use client';
import {useEffect,useEffectEvent,useRef,useState} from 'react';

const threshold=70;
export default function PullToRefresh({refresh,disabled}:{refresh:()=>Promise<boolean>,disabled:boolean}){
  const indicator=useRef<HTMLDivElement>(null);
  const [distance,setDistance]=useState(0);
  const [status,setStatus]=useState('');
  const run=useEffectEvent(refresh);
  const blocked=useEffectEvent(()=>disabled);
  useEffect(()=>{
    const main=indicator.current!.closest('main')!;
    const mobile=matchMedia('(max-width:1023px)');
    let start:{x:number;y:number}|undefined, pulled=0, locked=false, disposed=false;
    let timer:number|undefined;
    function cancel(){
      start=undefined;
      pulled=0;
      setDistance(0);
    }
    function allowed(){
      return !blocked()&&mobile.matches&&!main.closest('.shell')?.querySelector('.sidebar-shade,[role="dialog"],dialog[open]') &&
        !main.matches('[aria-busy=true]')&&window.scrollY<=1;
    }
    function begin(e:TouchEvent){
      cancel();
      const target=e.target;
      if(locked||e.touches.length!==1||!allowed()||!(target instanceof Element)||
        target.closest('input,textarea,select,[contenteditable=true],[draggable=true],[role=slider],[role=listbox]'))return;
      for(let el:Element|null=target;el;el=el.parentElement)if(el.scrollTop>1)return;
      const touch=e.touches[0];
      start={x:touch.clientX,y:touch.clientY};
    }
    function move(e:TouchEvent){
      if(!start)return;
      if(e.touches.length!==1)return cancel();
      const touch=e.touches[0],dy=touch.clientY-start.y;
      const dx=Math.abs(touch.clientX-start.x);
      if(!pulled){
        if(Math.max(dx,Math.abs(dy))<4)return;
        if(dy<=dx)return cancel();
      }
      // Safari can deliver non-cancelable moves once native scrolling starts.
      if(e.cancelable)e.preventDefault();
      if(dy<=0)return cancel();
      if(pulled<threshold&&dy>=threshold)navigator.vibrate?.(12);
      pulled=dy;
      setDistance(Math.min(90,dy));
    }
    async function end(){
      const ready=start&&pulled>=threshold&&allowed();
      cancel();
      if(!ready)return;
      locked=true;
      setStatus('Đang cập nhật');
      const ok=await run().catch(()=>false);
      if(disposed)return;
      setStatus(ok?'Đã cập nhật':'Không thể cập nhật');
      timer=window.setTimeout(()=>{locked=false;setStatus('');},ok?550:1200);
    }
    main.addEventListener('touchstart',begin,{passive:true});
    main.addEventListener('touchmove',move,{passive:false,capture:true});
    main.addEventListener('touchend',end);
    main.addEventListener('touchcancel',cancel);
    return ()=>{
      disposed=true;
      clearTimeout(timer);
      main.removeEventListener('touchstart',begin);
      main.removeEventListener('touchmove',move,true);
      main.removeEventListener('touchend',end);
      main.removeEventListener('touchcancel',cancel);
    };
  },[]);
  return <div ref={indicator} className="pull-indicator" role="status" aria-label={status||undefined}
    style={{transform:`translate(-50%,${status?64:distance}px)`,opacity:status?1:distance/threshold}}>
    <span aria-hidden="true" className={status==='Đang cập nhật'?'pull-spinner':''}>
      {status==='Đang cập nhật'?'':status==='Đã cập nhật'?'✓':status?'!':distance>=threshold?'↑':'↓'}
    </span>
  </div>;
}

'use client';
import {Fragment,useState,type ReactNode} from 'react';

type Standing={name?:unknown;money_win?:unknown;balance?:unknown};
const amount=(value:unknown)=>{const number=Number(value);return Number.isFinite(number)?number:0;};
const format=(value:number)=>new Intl.NumberFormat('vi-VN',{maximumFractionDigits:0,signDisplay:'exceptZero'}).format(value);
const metrics=[['money_win','Lãi/lỗ'],['balance','Số dư']] as const;

export default function RankingPanel({userId,rows,children}:{userId:number;rows:Standing[];children:ReactNode}){
 const storageKey=`ranking-view:user:${userId}`;
 const [chart,setChart]=useState(()=>{
  try{return localStorage.getItem(storageKey)!=='table';}
  catch{return true;}
 });
 function toggleChart(){
  setChart(!chart);
  try{localStorage.setItem(storageKey,chart?'table':'chart');}
  catch{/* Switching views still works when storage is blocked. */}
 }
 const [selected,setSelected]=useState<(typeof metrics)[number][0]|null>(null);
 const visible=metrics.filter(([key])=>!selected||selected===key);
 const limit=Math.max(1,...rows.flatMap(row=>visible.map(([key])=>Math.abs(amount(row[key])))));
 return <section className="panel ranking">
  <div className="ranking-heading"><h2><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M6 3h12v6a6 6 0 0 1-12 0ZM6 5H2q0 7 5 7m11-7h4q0 7-5 7m-5 3v6m-5 0h10"/></svg> Bảng xếp hạng</h2><button type="button" className="small" aria-pressed={chart} aria-label={chart?'Chuyển sang bảng xếp hạng':'Chuyển sang biểu đồ xếp hạng'} onClick={toggleChart}><i aria-hidden="true" className={`fa-solid fa-${chart?'table':'chart-bar'}`}/> {chart?'Bảng':'Biểu đồ'}</button></div>
  {chart?<div className="ranking-chart" aria-label={`Biểu đồ ${visible.map(([,label])=>label).join(' và ')} từng người`}>
   <div className="ranking-legend">
    {metrics.map(([key,label])=><button key={key} type="button"
     aria-pressed={selected===key} title={selected===key?'Hiện cả hai':'Chỉ hiện '+label}
     onClick={()=>setSelected(selected===key?null:key)}>
     <i aria-hidden="true" className={key}/>{label}
    </button>)}
    <span>Âm ← 0 → Dương</span>
   </div>
   {!rows.length?<div className="empty">Chưa có dữ liệu xếp hạng.</div>:<ul className="ranking-chart-list">{rows.map((row,index)=>{
    const name=String(row.name??'');
    const values=visible.map(([key,label])=>({key,label,value:amount(row[key])}));
    return <li key={index} className="ranking-chart-person" aria-label={[name,...values.map(({label,value})=>label+': '+format(value))].join(', ')}>
     <strong title={name} style={{gridRow:`span ${visible.length}`}} className={values[0].value<0?'negative':'positive'}>{name}</strong>
     {values.map(({key,value})=>{
      const width=Math.abs(value)/limit*50;
      return <Fragment key={key}>
       <div className="ranking-bar-track" aria-hidden="true">
        <span className={`ranking-bar ${key}`} style={{left:`${value<0?50-width:50}%`,width:`${width}%`}}/>
       </div>
       <span className={`ranking-chart-value ${value<0?'negative':'positive'}`}>{format(value)}</span>
      </Fragment>;
     })}
    </li>;
   })}</ul>}
  </div>:children}
 </section>;
}

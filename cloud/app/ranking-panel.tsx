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
 const limit=Math.max(1,...rows.flatMap(row=>metrics.map(([key])=>Math.abs(amount(row[key])))));
 return <section className="panel ranking">
  <div className="ranking-heading"><h2>Bảng xếp hạng</h2><button type="button" className="small" aria-pressed={chart} aria-label={chart?'Chuyển sang bảng xếp hạng':'Chuyển sang biểu đồ xếp hạng'} onClick={toggleChart}><i aria-hidden="true" className={`fa-solid fa-${chart?'table':'chart-bar'}`}/> {chart?'Bảng':'Biểu đồ'}</button></div>
  {chart?<div className="ranking-chart" aria-label="Biểu đồ Lãi/lỗ và Số dư từng người">
   <div className="ranking-legend">
    {metrics.map(([key,label])=><span key={key}><i aria-hidden="true" className={key}/>{label}</span>)}
    <span>Âm ← 0 → Dương</span>
   </div>
   {!rows.length?<div className="empty">Chưa có dữ liệu xếp hạng.</div>:<ul className="ranking-chart-list">{rows.map((row,index)=>{
    const name=String(row.name??'');
    const values=metrics.map(([key,label])=>({key,label,value:amount(row[key])}));
    return <li key={index} className="ranking-chart-person" aria-label={[name,...values.map(({label,value})=>label+': '+format(value))].join(', ')}>
     <strong title={name} className={amount(row.money_win)<0?'negative':'positive'}>{name}</strong>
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

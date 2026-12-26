'use client';
import {useState,type ReactNode} from 'react';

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
 const [metric,setMetric]=useState<'money_win'|'balance'>('money_win');
 const metricLabel=metrics.find(([key])=>key===metric)![1];
 const limit=Math.max(1,...rows.map(row=>Math.abs(amount(row[metric]))));
 return <section className="panel ranking">
  <div className="ranking-heading"><h2>Bảng xếp hạng</h2><button type="button" className="small" aria-pressed={chart} aria-label={chart?'Chuyển sang bảng xếp hạng':'Chuyển sang biểu đồ xếp hạng'} onClick={toggleChart}><i aria-hidden="true" className={`fa-solid fa-${chart?'table':'chart-bar'}`}/> {chart?'Bảng':'Biểu đồ'}</button></div>
  {chart?<div className="ranking-chart" aria-label={`Biểu đồ ${metricLabel} từng người`}>
   <div className="ranking-legend"><div className="ranking-metric-switch" role="group" aria-label="Giá trị biểu đồ">{metrics.map(([key,label])=><button type="button" key={key} aria-pressed={metric===key} onClick={()=>setMetric(key)}>{label}</button>)}</div><span>Âm ← 0 → Dương</span></div>
   {!rows.length?<div className="empty">Chưa có dữ liệu xếp hạng.</div>:<ul className="ranking-chart-list">{rows.map((row,index)=>{
    const name=String(row.name??''),value=amount(row[metric]),width=Math.abs(value)/limit*50;
    return <li key={index} className="ranking-chart-person" aria-label={`${name}, ${metricLabel}: ${format(value)}`}>
     <strong title={name} className={amount(row.money_win)<0?'negative':'positive'}>{name}</strong><div className="ranking-bar-track" aria-hidden="true"><span className={`ranking-bar ${metric}`} style={{left:`${value<0?50-width:50}%`,width:`${width}%`}}/></div><span className={`ranking-chart-value ${value<0?'negative':'positive'}`}>{format(value)}</span>
    </li>;
   })}</ul>}
  </div>:children}
 </section>;
}

'use client';
import {useState,type ReactNode} from 'react';

type Standing={name?:unknown;money_win?:unknown;balance?:unknown};
const amount=(value:unknown)=>{const number=Number(value);return Number.isFinite(number)?number:0;};
const format=(value:number)=>new Intl.NumberFormat('vi-VN',{maximumFractionDigits:0,signDisplay:'exceptZero'}).format(value);
const metrics=[['money_win','Lãi/lỗ'],['balance','Số dư']] as const;

export default function RankingPanel({rows,children}:{rows:Standing[];children:ReactNode}){
 const [chart,setChart]=useState(false);
 const limit=Math.max(1,...rows.flatMap(row=>metrics.map(([key])=>Math.abs(amount(row[key])))));
 return <section className="panel ranking">
  <div className="ranking-heading"><h2>Bảng xếp hạng</h2><button type="button" className="small" aria-pressed={chart} aria-label={chart?'Chuyển sang bảng xếp hạng':'Chuyển sang biểu đồ xếp hạng'} onClick={()=>setChart(value=>!value)}><i aria-hidden="true" className={`fa-solid fa-${chart?'table':'chart-bar'}`}/> {chart?'Bảng':'Biểu đồ'}</button></div>
  {chart?<div className="ranking-chart" aria-label="Biểu đồ Lãi/lỗ và Số dư từng người">
   <div className="ranking-legend">{metrics.map(([key,label])=><span key={key}><i className={`ranking-swatch ${key}`}/>{label}</span>)}<span>Âm ← 0 → Dương</span></div>
   {!rows.length?<div className="empty">Chưa có dữ liệu xếp hạng.</div>:<ul className="ranking-chart-list">{rows.map((row,index)=><li key={index} className="ranking-chart-person">
    <strong>{String(row.name??'')}</strong>
    {metrics.map(([key,label])=>{const value=amount(row[key]),width=Math.abs(value)/limit*50;return <div key={key} className="ranking-chart-metric" aria-label={`${String(row.name??'')}, ${label}: ${format(value)}`}>
     <span className={`ranking-metric-label ${key}`}>{label}</span><div className="ranking-bar-track" aria-hidden="true"><span className={`ranking-bar ${key}`} style={{left:`${value<0?50-width:50}%`,width:`${width}%`}}/></div><span className="ranking-chart-value">{format(value)}</span>
    </div>;})}
   </li>)}</ul>}
  </div>:children}
 </section>;
}

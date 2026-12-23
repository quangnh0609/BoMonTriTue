'use client';

import {useState} from 'react';
import {LinePicker, NumericInput} from './input-controls';

function marketRows(key:string, title:string, unit:string){
  return [
    [key+'_over_under', 'Tài '+unit],
    [key+'_over_win', 'Rate tài'],
    [key+'_under_win', 'Rate xỉu'],
    [key+'_handicap', title+' (chủ nhà)'],
    [key+'_home_win', 'Rate chủ'],
    [key+'_way_win', 'Rate khách'],
  ];
}

// Keep the two prices next to their line, in the order used by ucAddMatch.ascx.
const rows=[
  ...marketRows('goal','Bàn','bàn'),
  ['euro_home','Chủ'], ['euro_draw','Hòa'], ['euro_way','Khách'],
  ...marketRows('conner','Góc','góc'),
  ...marketRows('card','Thẻ','thẻ'),
];

export default function FootballOdds({values}:{values:Record<string,any>}){
  const [showRates,setShowRates]=useState(false);
  return <div className="table-scroll"><table className="odds-editor">
    <thead><tr>
      <th><button type="button" className="rate-toggle" aria-expanded={showRates} onClick={()=>setShowRates(!showRates)}>Rate</button></th>
      <th>Hiệp 1</th><th>Cả trận</th>
    </tr></thead>
    <tbody>{rows.map(([key,title])=>{
      const rate=key.endsWith('_win'), euro=key.startsWith('euro_');
      const group=key.startsWith('goal_')?'Bàn':key.startsWith('conner_')?'Góc':'Thẻ';
      return <tr key={key} hidden={rate&&!showRates} className={rate?'rate-row':euro?'euro-row':''}>
        <td>{title}</td>
        {['h1','ft'].map(part=>{
          const name=part+'_'+key;
          const ariaLabel=(part==='h1'?'Hiệp 1':'Cả trận')+' · '+(rate?group+' · ':'')+title;
          const value=values[name]??(rate&&!values.edit?0.9:'');
          return <td key={part}>{rate||euro
            ?<NumericInput aria-label={ariaLabel} name={name} step="any" defaultValue={value}/>
            :<LinePicker aria-label={ariaLabel} name={name} defaultValue={value}/>}</td>;
        })}
      </tr>;
    })}</tbody>
  </table></div>;
}

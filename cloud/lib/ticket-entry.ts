function isOneXTwo(kind:string,code:string){
 return kind==='football' && /^4[123]\.[HDW]$/.test(code);
}

export function ticketEntryLabel(kind:string,code:string,label:string){
 const quote=/\s*\(tỷ lệ ([^)]+)\)$/i.exec(label);
 const name=quote?label.slice(0,quote.index):label;
 const price=/\s*\(([+-]?\d+(?:[.,]\d+)?)\)$/.exec(name);
 const title=price?name.slice(0,price.index):name;
 const rate=Number((price?.[1]??quote?.[1]??'').replace(',','.'));
 return isOneXTwo(kind,code)&&Number.isFinite(rate)&&rate>0
  ? title+' ('+Number(rate.toFixed(2))+')'
  : title;
}

export function updateTicketAmounts(current:Record<string,string>,kind:string,code:string,value:string){
 const next={...current,[code]:value};
 if(Number(value)>0&&kind!=='champion'&&!isOneXTwo(kind,code)){
  const group=(key:string)=>key.split('.').slice(0,kind==='esport'?2:1).join('.');
  const selected=group(code);
  for(const key of Object.keys(current))if(key!==code&&group(key)===selected)next[key]='0';
 }
 return next;
}

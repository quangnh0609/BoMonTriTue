import type {Market} from './web-market-adapter';

// The IIS matrix permits adding missing H1/FT markets and clearing their line.
export function editPreviewMarkets(original:Market[],edits:Record<string,Record<string,unknown>>,prefix:string):Market[]{
 const result:Market[]=[];
 for(const code of ['01','03','11','13','21','23','31','33','41','43','51','53','61','63','71']){
  const old=original.find(m=>m.code===code),change=edits[prefix+':'+code]||{};
  const euro=code[0]==='4';
  const read=(key:string)=>String(change[key]??old?.[key as keyof Market]??(code==='71'?(key==='line'?'0':'1'):key==='line'||euro?'':'.9')).trim().replace(',','.');
  if(euro?!['home','away','draw'].some(k=>read(k)!==''):read('line')==='')continue;
  const number=(key:string)=>{const raw=read(key),value=Number(raw);if(!/^-?(?:\d+(?:\.\d*)?|\.\d+)$/.test(raw)||!Number.isFinite(value)||Math.abs(value)>1000||Math.abs(value*10000-Math.round(value*10000))>1e-7)throw Error('Giá trị kèo phải là số hợp lệ, tối đa 4 chữ số thập phân.');return value;};
  const home=number('home'),away=number('away'),draw=euro?number('draw'):undefined,line=euro?undefined:number('line');
  if(home<=0||away<=0||euro&&(home<1||away<1||(draw??0)<1))throw Error('Giá hai cửa phải lớn hơn 0; giá 1X2 phải từ 1 trở lên và đủ ba cửa.');
  if(line!=null&&(Math.abs(line)>100||line%.25!==0||['0','2','5'].includes(code[0])&&line<0))throw Error('Mốc phải là bội số 0,25 từ -100 đến 100; mốc tài/xỉu không được âm.');
  result.push({...old,code,name:old?.name||'Kèo nhập tay '+code,home,away,draw,line,bookmaker:old?.bookmaker||'Chỉnh sửa thủ công'});
 }
 if(!result.some(m=>m.code==='71'))throw Error('Thiếu kèo giao bóng hiệp 1.');
 return result;
}

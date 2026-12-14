import {decimalText} from './decimal';
export function betRowStyle(code:unknown){
 const value=String(code??'').trim(),game=/^G(\d+)\./.exec(value);
 const background=game?(Number(game[1])%2?'Lavender':'LightYellow'):value.startsWith('71.')?'LightSkyBlue':/^\d1\./.test(value)?'Lavender':/^\d3\./.test(value)?'LightYellow':/^\d2\./.test(value)?'LightSkyBlue':undefined;
 const color=game||!/^\d{2}\./.test(value)?undefined:({0:'green',1:'red',2:'blue',3:'brown',4:'orange',5:'green',6:'red'} as Record<string,string>)[value[0]];
 return {background,color};
}
export function betLabel(value:unknown){
 return String(value??'').replace(/[+-]?\d+\.\d{3,}/g,v=>(v.startsWith('+')?'+':'')+decimalText(v)).replace(/(^|\s)([+-]\s*)(\d+(?:\.\d+)?)/g,(_,space,sign,n)=>space+sign+decimalText(n));
}

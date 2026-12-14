// Compact persisted numbers; input drafts are kept separately while typing.
export function decimalText(value:unknown,digits=2):string {
 if(value==null||value==='')return '';
 const number=Number(String(value).replace(',','.'));
 return Number.isFinite(number)?String(Number(number.toFixed(digits))):String(value);
}
export function decimalDraft(value:string,digits:number){
 return new RegExp(`^-?\\d*(?:[.,]\\d{0,${digits}})?$`).test(value);
}
export function validDecimal(value:unknown,digits:number){
 if(value==null||value==='')return true;
 const number=Number(String(value).replace(',','.'));
 const scale=10**digits;
 return /^-?(?:\d+(?:[.,]\d*)?|[.,]\d+)$/.test(String(value))&&Number.isFinite(number)&&Math.abs(number*scale-Math.round(number*scale))<1e-7;
}

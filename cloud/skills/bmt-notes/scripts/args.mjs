const gates=new Map([
 ['received',''],['analysis',''],['review',''],['coding','--approved'],
 ['testing',''],['blocked',''],['ready','--tests-passed'],
 ['deploying','--deploy-requested'],['deploy_failed',''],['done','--live-confirmed']
]);
export class UsageError extends Error {}
export function requireInput(ok,message){
 if(!ok)throw new UsageError(message);
}

export function parseArgs(argv){
 const [action,...args]=argv;
 if(action==='check'&&!args.length)return {action};
 if(action==='list'){
  requireInput(args.every(id=>/^[1-9]\d{0,9}$/.test(id)&&Number(id)<=2147483647),'Dùng list hoặc list 12 15.');
  return {action,ids:args.map(Number)};
 }
 requireInput(action==='advance','Dùng check, list [ID...] hoặc advance STEP ID@REV ...');
 const stage=args.shift();
 requireInput(gates.has(stage),'Bước xử lý không hợp lệ.');
 const gate=gates.get(stage);
 if(gate)requireInput(args.pop()===gate,'Thiếu xác nhận '+gate);
 requireInput(args.length>0,'Cần chỉ rõ ID@REV cho từng ghi chú.');
 const refs=args.map(ref=>{
  requireInput(/^[1-9]\d{0,9}@[1-9]\d{0,9}$/.test(ref),'Mỗi ghi chú cần đúng ID@REV.');
  const [id,revision]=ref.split('@').map(Number);
  requireInput(id<=2147483647&&revision<=2147483647,'ID hoặc phiên bản không hợp lệ.');
  return {id,revision};
 }).sort((a,b)=>a.id-b.id);
 requireInput(new Set(refs.map(r=>r.id)).size===refs.length,'ID bị lặp.');
 return {action,stage,refs};
}

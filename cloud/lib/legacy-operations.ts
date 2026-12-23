import 'server-only';
import {webImportOperation} from './web-import';
import {clearResultsSql} from './clear-results';
import {query,transaction,procedure} from './db';
import {requireAdmin,type User} from './auth';
import {HttpError,id,text} from './validation';
type Body=Record<string,unknown>;
export async function legacyOperation(action:string,b:Body,user:User):Promise<unknown>{
 if(action.startsWith('web-'))return webImportOperation(action,b,user);
 switch(action){
  case 'settings':return {accounts:await query(`SELECT id,name,comment AS "fullName" FROM bmt.userinfo2 WHERE user_yn=1 ${user.admin?'':'AND id=@actor'} ORDER BY id`,{actor:user.id}),cutoffs:user.admin?await query(`SELECT id,cutoff_at,declared_at_utc+interval '7 hours' AS declared_at_local,declared_by_name,note,CASE WHEN id=(SELECT max(id) FROM bmt.bet_ticket_tracking_cutoff) THEN 'Đang áp dụng' ELSE 'Lịch sử' END state FROM bmt.bet_ticket_tracking_cutoff ORDER BY id DESC`):[]};
  case 'cutoff-save':{
   requireAdmin(user);const cutoff=text(b.cutoff_at,32),note=text(b.note,500);if(!/^\d{4}-\d\d-\d\dT\d\d:\d\d(?::\d\d)?$/.test(cutoff)||Number.isNaN(Date.parse(cutoff)))throw new HttpError(400,'Mốc theo dõi không hợp lệ.');
   return (await query('SELECT bmt.bet_ticket_tracking_cutoff_append(@cutoff::timestamp,@actor::integer,@note) data',{cutoff,actor:user.id,note})).map(r=>r.data);
  }
  case 'account-password':{
   const target=id(b.user_id);if(target!==user.id)requireAdmin(user);
   const current=text(b.currentPass,256),next=text(b.newPass,256);if(next.trim().length<8)throw new HttpError(400,'Mật khẩu mới cần ít nhất 8 ký tự.');
   return transaction(async tx=>{const actor=await query('SELECT id FROM bmt.userinfo2 WHERE id=@actor AND substring(keys,3,1)||substring(password,2,length(password)-2)||substring(keys,2,1)=md5(@current) FOR UPDATE',{actor:user.id,current:current.trim()},tx);if(!actor.length)throw new HttpError(400,'Mật khẩu hiện tại không chính xác.');const changed=await query("UPDATE bmt.userinfo2 SET password=md5(@next),keys=left(keys,1)||right(md5(@next),1)||left(md5(@next),1)||right(keys,3) WHERE id=@target AND user_yn=1 RETURNING id",{next:next.trim(),target},tx);if(!changed.length)throw new HttpError(404,'Không tìm thấy tài khoản.');return [{msg:'Cập nhật mật khẩu thành công.'}];});
  }
  case 'catalog-rename':{
   requireAdmin(user);const kind=text(b.kind,16),old=text(b.original_code,16),code=text(b.code,16).toUpperCase(),name=text(b.name,128);if(!['team','season'].includes(kind)||!/^[A-Z0-9_-]{1,16}$/.test(code)||!name)throw new HttpError(400,'Mã hoặc tên danh mục không hợp lệ.');
   return transaction(async tx=>{for(const key of ['bmt_match_save','bmt_esport_save','bmt_champion_save'])await query('SELECT pg_advisory_xact_lock(hashtext(@key))',{key},tx);await query(`SELECT ${kind} FROM bmt.bet_${kind} WHERE ${kind}=@old FOR UPDATE`,{old},tx);const used=await query(kind==='team'?`SELECT 1 FROM bmt.bet_match WHERE home=@old OR way=@old UNION ALL SELECT 1 FROM bmt.bet_esport_match WHERE home=@old OR way=@old UNION ALL SELECT 1 FROM bmt.bet_champion WHERE team=@old LIMIT 1`:`SELECT 1 FROM bmt.bet_match WHERE season=@old UNION ALL SELECT 1 FROM bmt.bet_esport_match WHERE season=@old UNION ALL SELECT 1 FROM bmt.bet_champion WHERE season=@old LIMIT 1`,{old},tx);if(used.length)throw new HttpError(400,'Mã đã dùng trong trận đấu nên bị khóa.');const changed=await query(`UPDATE bmt.bet_${kind} SET ${kind}=@code,${kind}_name=@name,is_active=@active WHERE ${kind}=@old RETURNING ${kind}`,{code,name,old,active:b.is_active!==false},tx);if(!changed.length)throw new HttpError(404,'Không tìm thấy danh mục.');return [{msg:'Đã lưu danh mục.'}];});
  }
  case 'catalog-delete':{
   requireAdmin(user);const kind=text(b.kind,16),code=text(b.code,16);if(!['team','season'].includes(kind))throw new HttpError(400,'Danh mục không hợp lệ.');
   return transaction(async tx=>{await query(`SELECT ${kind} FROM bmt.bet_${kind} WHERE ${kind}=@code FOR UPDATE`,{code},tx);const used=await query(kind==='team'?`SELECT 1 FROM bmt.bet_match WHERE home=@code OR way=@code UNION ALL SELECT 1 FROM bmt.bet_esport_match WHERE home=@code OR way=@code UNION ALL SELECT 1 FROM bmt.bet_champion WHERE team=@code LIMIT 1`:`SELECT 1 FROM bmt.bet_match WHERE season=@code UNION ALL SELECT 1 FROM bmt.bet_esport_match WHERE season=@code UNION ALL SELECT 1 FROM bmt.bet_champion WHERE season=@code LIMIT 1`,{code},tx);if(used.length)throw new HttpError(400,'Danh mục đã phát sinh dữ liệu, chỉ có thể ẩn.');await query(`DELETE FROM bmt.bet_${kind} WHERE ${kind}=@code`,{code},tx);return [{msg:'Đã xóa danh mục.'}];});
  }
  case 'match-result-clear':case 'esport-result-clear':{
   const kind=action==='match-result-clear'?'football':'esport';
   const match=text(b.match,32);
   if(!match)throw new HttpError(400,'Thiếu mã trận.');
   const [result]=await query(clearResultsSql(kind),{match,actor:user.id});
   if(!result.allowed)throw new HttpError(403,'Tài khoản không có quyền cập nhật kết quả.');
   if(!result.found)throw new HttpError(404,'Không tìm thấy trận hoặc game.');
   return [{isSuccess:1,msg:'Đã xóa kết quả.'}];
  }
  default:throw new HttpError(404,'Chức năng không tồn tại.');
 }
}

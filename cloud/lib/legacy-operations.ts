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
  case 'ticket-bulk-clear':{
   const target=b.user_id==null?user.id:id(b.user_id),match=text(b.match,32),champion=String(b.code)==='46';if(!match)throw new HttpError(400,'Chọn trận cần thanh toán.');
   return transaction(async tx=>{
    if(b.kind==='football'){
     if(!user.admin)await query("SELECT bmt.require_owner('football',jsonb_build_object('match',@match::text),@actor::integer)",{match,actor:user.id},tx);
     await query(`UPDATE bmt.bet_ticket t SET clear='1'
       WHERE t.user_id=@target AND t.match=@match AND t.clear IS DISTINCT FROM '1'
       AND EXISTS(SELECT 1 FROM bmt.vbet_ticket_settled r WHERE r.kind='football'
        AND r.match=t.match AND r.code=t.code AND r.ticket=t.ticket AND r.user_id=t.user_id AND r.result<>'')`,{target,match},tx);
     return [{msg:'Đã thanh toán các vé có kết quả của người chơi trong trận.'}];
    }
    const owner=champion?await query('SELECT 1 FROM bmt.bet_champion WHERE season=@season AND time=@time::timestamp AND user_host=@actor LIMIT 1',{season:text(b.season,16),time:text(b.time,40),actor:user.id},tx):await query('SELECT 1 FROM bmt.bet_match_total WHERE match=@match AND user_host=@actor UNION ALL SELECT 1 FROM bmt.bet_esport_match WHERE match_id=@match AND created_by=@actor',{match,actor:user.id},tx);
    if(!user.admin&&!owner.length)throw new HttpError(403,'Chỉ nhà cái hoặc quản trị viên được thanh toán.');
    if(champion)await query("UPDATE bmt.bet_ticket_champion t SET clear='1' FROM bmt.bet_champion c WHERE t.id=c.id AND t.user_id=@target AND c.season=@season AND c.time=@time::timestamp AND c.result_win IS NOT NULL",{target,season:text(b.season,16),time:text(b.time,40)},tx);
    else{await query("UPDATE bmt.bet_ticket t SET clear='1' WHERE user_id=@target AND match=@match AND EXISTS(SELECT 1 FROM bmt.vbet_ticket_settled r WHERE r.kind='football' AND r.match=t.match AND r.code=t.code AND r.ticket=t.ticket AND r.user_id=@target AND r.result<>'')",{target,match},tx);await query("UPDATE bmt.bet_ticket_esport t SET clear=true WHERE user_id=@target AND match_id=@match AND EXISTS(SELECT 1 FROM bmt.vbet_ticket_settled r WHERE r.kind='esport' AND r.match=t.match_id AND r.code=t.code AND r.user_id=@target AND r.result<>'')",{target,match},tx);}
    return [{msg:'Đã thanh toán các vé có kết quả trong trận.'}];
   });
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

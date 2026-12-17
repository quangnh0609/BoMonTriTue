// Only scores can change. Group edits and deletion still require the host.
export const championResultSql=`
 UPDATE bmt.bet_champion c SET result_win=d.result_win
 FROM jsonb_to_recordset(@details::jsonb) AS d(id integer,result_win boolean)
 WHERE c.id=d.id AND c.season=@season AND c.time=@time::timestamp
 AND EXISTS (SELECT 1 FROM bmt.userinfo2 u WHERE u.id=@actor AND u.user_yn=1
   AND bmt.bet_check_right(u.id,'bet_champion_result'))
 RETURNING c.id`;

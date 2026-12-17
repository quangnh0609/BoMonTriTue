import {gameResults} from './domain.ts';

// Use the same result permission on installations with either version of save_result.
export function clearResultsSql(kind:'football'|'esport'){
 const update=kind==='football'
  ? 'UPDATE bmt.bet_match SET result_home=NULL,result_way=NULL WHERE match=@match'
  : `UPDATE bmt.bet_esport_game SET ${gameResults.map(field=>field+'=NULL').join(',')} WHERE match_id=@match`;
 return `WITH permission AS (
   SELECT EXISTS(SELECT 1 FROM bmt.userinfo2 WHERE id=@actor AND user_yn=1
     AND bmt.bet_check_right(id,'bet_match_result')) AS allowed
 ), cleared AS (
   ${update} AND (SELECT allowed FROM permission) RETURNING 1
 )
 SELECT allowed, EXISTS(SELECT 1 FROM cleared) AS found FROM permission`;
}

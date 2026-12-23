// Exclude payments, tickets without results and anything outside the tracking
// period. Authorization applies per ticket, including when settling across hosts.
const eligibleTickets=`
 SELECT s.user_id,s.kind,s.match,s.code,s.ticket,s.season,s.time
 FROM bmt.vbet_ticket_settled s
 WHERE s.kind IN ('football','esport','champion') AND s.clear=0 AND s.result<>''
   AND s.filter_time>=bmt.tracking_cutoff()
   AND (s.user_host=@actor OR bmt.is_admin(@actor::integer))`;

// Evaluate independently of report filters, pagination and mirrored host totals.
export const pendingPlayersSql=`
 SELECT DISTINCT user_id FROM (${eligibleTickets}) eligible`;

export const settlePlayerSql=`
 WITH eligible AS MATERIALIZED (
   ${eligibleTickets} AND s.user_id=@target
     AND (@kind::text='all'
       OR (s.kind=@kind AND s.kind IN ('football','esport') AND s.match=@match)
       OR (@kind='champion' AND s.kind='champion' AND s.season=@season AND s.time=@time::timestamp))
 ), football AS (
   UPDATE bmt.bet_ticket t SET clear='1' FROM eligible r
   WHERE r.kind='football' AND t.user_id=r.user_id AND t.match=r.match
     AND t.code=r.code AND t.ticket=r.ticket AND t.clear IS DISTINCT FROM '1'
   RETURNING 1
 ), esport AS (
   UPDATE bmt.bet_ticket_esport t SET clear=true FROM eligible r
   WHERE r.kind='esport' AND t.user_id=r.user_id AND t.match_id=r.match
     AND t.code=r.code AND t.clear IS NOT TRUE
   RETURNING 1
 ), champion AS (
   UPDATE bmt.bet_ticket_champion t SET clear='1' FROM eligible r
   JOIN bmt.bet_champion c ON c.season=r.season AND c.time=r.time
     AND c.id=CASE WHEN r.kind='champion' THEN right(r.match,6)::integer END
   WHERE r.kind='champion' AND t.id=c.id AND t.user_id=r.user_id AND t.clear IS DISTINCT FROM '1'
   RETURNING 1
 )
 SELECT ((SELECT count(*) FROM football)+(SELECT count(*) FROM esport)+(SELECT count(*) FROM champion))::integer AS changed`;

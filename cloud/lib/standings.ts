// IIS bet_table excludes payments before summing both sides of each ticket.
export const standingsSql=`
 WITH entries AS (
   SELECT side.user_id, side.profit, side.fee, s.clear
   FROM bmt.vbet_ticket_settled s
   CROSS JOIN LATERAL (VALUES
     (s.user_id, s.money_win, s.fee),
     (s.user_host, -s.money_win, 0)
   ) AS side(user_id,profit,fee)
   WHERE s.code <> '00' AND s.filter_time >= bmt.tracking_cutoff()
     AND side.user_id IS NOT NULL
 )
 SELECT e.user_id,u.comment AS name,0 AS rate_of_win,
   round(coalesce(sum(profit),0)/1000,4)::float8 AS money_win,
   round(coalesce(sum(profit) FILTER (WHERE clear=0),0)/1000,4)::float8 AS balance,
   round(coalesce(sum(fee),0)/1000,4)::float8 AS fee
 FROM entries e LEFT JOIN bmt.userinfo2 u ON u.id=e.user_id
 GROUP BY e.user_id,u.comment ORDER BY money_win DESC,e.user_id`;

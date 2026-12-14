-- Keep the public view columns, ordering and settlement rules unchanged.
CREATE UNIQUE INDEX ux_userinfo2_id ON bmt.userinfo2(id);
CREATE INDEX ix_bet_ticket_match_code ON bmt.bet_ticket(match,code) INCLUDE(clear);

-- This parameter-heavy report has very different selectivities per request.
-- Keep PostgreSQL from switching to a generic cached plan after repeated calls.
ALTER FUNCTION bmt.bet_ticket_result(jsonb) SET plan_cache_mode = force_custom_plan;

CREATE OR REPLACE VIEW bmt.vbet_esport_match AS
WITH pending AS MATERIALIZED (
 -- Evaluate the existing outcome rules once for the ticket set, rather than
 -- once per match and again for every reference to the status expression.
 SELECT t.match FROM bmt.vbet_ticket_settled t
 WHERE t.kind='esport' AND t.result='' GROUP BY t.match
), games AS (
 SELECT match_id,count(*) AS total_games,
 count(*) FILTER(WHERE game_no BETWEEN 1 AND 5) AS timed_games
 FROM bmt.bet_esport_game GROUP BY match_id
), uncleared AS (
 SELECT match_id FROM bmt.bet_ticket_esport
 WHERE NOT coalesce(clear,false) GROUP BY match_id
), state AS MATERIALIZED (
 SELECT m.*,m.created_by AS user_host,coalesce(u.comment,'') AS host_name,coalesce(s.season_name,m.season) AS season_name,
 coalesce(h.team_name,m.home) AS home_name,coalesce(w.team_name,m.way) AS way_name,
 coalesce(g.total_games,0::bigint) AS total_games,
 CASE WHEN bmt.business_now()<m.match_time THEN 2
 WHEN p.match IS NOT NULL THEN
   CASE WHEN bmt.business_now()<m.match_time+coalesce(g.timed_games,0::bigint)*interval '30 minutes' THEN 1 ELSE 3 END
 WHEN c.match_id IS NOT NULL THEN 4 ELSE 5 END AS status
 FROM bmt.bet_esport_match m
 LEFT JOIN bmt.bet_season s ON s.season=m.season
 LEFT JOIN bmt.bet_team h ON h.team=m.home LEFT JOIN bmt.bet_team w ON w.team=m.way
 LEFT JOIN bmt.userinfo2 u ON u.id=m.created_by
 LEFT JOIN games g ON g.match_id=m.match_id
 LEFT JOIN pending p ON p.match=m.match_id
 LEFT JOIN uncleared c ON c.match_id=m.match_id
)
SELECT s.*,CASE status WHEN 1 THEN 'Trực tiếp' WHEN 2 THEN 'Sắp tới' WHEN 3 THEN 'Chờ kết quả' WHEN 4 THEN 'Chưa tất toán' ELSE 'Kết thúc' END AS statusname,
 row_number() OVER(ORDER BY status,abs(extract(epoch FROM(date_trunc('minute',match_time)-date_trunc('minute',bmt.business_now())))/60),match_id) AS "xKey" FROM state s;

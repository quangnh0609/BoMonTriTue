-- Keep the public view columns, ordering and settlement rules unchanged.
CREATE UNIQUE INDEX ux_userinfo2_id ON bmt.userinfo2(id);
CREATE INDEX ix_bet_ticket_match_code ON bmt.bet_ticket(match,code) INCLUDE(clear);

CREATE OR REPLACE VIEW bmt.vbet_match_total AS
WITH state AS MATERIALIZED (
 SELECT a.*,coalesce(u.comment,'') AS host_name,a.home||' - '||a.way AS name,
 CASE WHEN bmt.business_now() BETWEEN a.time AND a.time+interval '120 minutes' THEN 1 WHEN bmt.business_now()<a.time THEN 2
 WHEN EXISTS(SELECT 1 FROM bmt.bet_match x JOIN bmt.bet_ticket y ON x.match=y.match AND x.code=y.code WHERE x.match=a.match AND x.result_home IS NULL) THEN 3
 WHEN EXISTS(SELECT 1 FROM bmt.bet_ticket t WHERE t.match=a.match AND coalesce(t.clear,'0')='0') THEN 4 ELSE 5 END AS status
 FROM bmt.bet_match_total a LEFT JOIN bmt.userinfo2 u ON u.id=a.user_host
)
SELECT s.*,CASE status WHEN 1 THEN 'Trực tiếp' WHEN 2 THEN 'Sắp tới' WHEN 3 THEN 'Chờ kết quả' WHEN 4 THEN 'Chưa tất toán' ELSE 'Kết thúc' END AS statusname,
 row_number() OVER(ORDER BY CASE WHEN status IN(1,2) THEN status ELSE 3 END,abs(extract(epoch FROM (date_trunc('minute',time)-date_trunc('minute',bmt.business_now())))/60),match) AS "xKey"
FROM state s;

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

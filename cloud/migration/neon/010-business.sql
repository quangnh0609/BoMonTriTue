-- PostgreSQL equivalents of the SQL Server business clock, permissions and
-- settlement pipeline. All monetary arithmetic stays NUMERIC in PostgreSQL.
CREATE OR REPLACE FUNCTION bmt.is_admin(p_id integer) RETURNS boolean LANGUAGE sql STABLE AS $$
 SELECT EXISTS(SELECT 1 FROM bmt.userinfo2 WHERE id=p_id AND admin=1)
$$;
CREATE OR REPLACE FUNCTION bmt.bet_check_right(p_id integer,p_action text) RETURNS boolean LANGUAGE sql STABLE AS $$
 SELECT bmt.is_admin(p_id) OR p_action=ANY(ARRAY['bet_match_insert','bet_champion_insert','bet_champions_insert','bet_match_update','bet_match_delete','bet_champion_update','bet_champion_delete','bet_champions_update','bet_champions_delete','bet_match_result','bet_champion_result','bet_ticket_insert','bet_ticket_delete','bet_ticket_result','bet_ticket_clear','bet_report'])
$$;
CREATE OR REPLACE FUNCTION bmt.ff_inlist(p_value text,p_list text) RETURNS boolean LANGUAGE sql IMMUTABLE AS $$
 SELECT btrim(p_value)=ANY(regexp_split_to_array(p_list,'\s*,\s*'))
$$;
CREATE OR REPLACE FUNCTION bmt.ff_numberformat(p_value numeric,p_format text DEFAULT '') RETURNS text LANGUAGE sql IMMUTABLE AS $$ SELECT round(p_value,2)::text $$;

CREATE OR REPLACE VIEW bmt.vbet_esport_market AS
SELECT m.match_id,m.season,m.match_time,m.created_by AS user_host,
 coalesce(h.team_name,m.home) AS home,coalesce(w.team_name,m.way) AS way,g.game_no,
 'G'||g.game_no||'.'||v.market||'.'||v.ticket AS code,v.market,v.ticket,v.over_under,v.over_win,v.under_win,v.handicap,v.home_win,v.way_win,
 v.result_home,v.result_way,
 CASE WHEN v.outcome IS NULL THEN '' WHEN lower(v.outcome)='draw' THEN 'D'
   WHEN lower(v.outcome)=v.expected THEN 'W' ELSE 'L' END AS initial_result,
 CASE WHEN g.game_no=6 THEN 'BO x' ELSE 'G'||g.game_no END AS part,
 v.title AS code_name,v.offered
FROM bmt.bet_esport_match m JOIN bmt.bet_esport_game g ON g.match_id=m.match_id
LEFT JOIN bmt.bet_team h ON h.team=m.home LEFT JOIN bmt.bet_team w ON w.team=m.way
CROSS JOIN LATERAL (VALUES
 ('OU','O',g.ou_line,g.ou_over_win,g.ou_under_win,NULL::numeric,NULL::numeric,NULL::numeric,g.result_kill_home,g.result_kill_way,NULL::text,NULL::text,'Tài '||g.ou_line, g.ou_line IS NOT NULL),
 ('OU','U',g.ou_line,g.ou_over_win,g.ou_under_win,NULL,NULL,NULL,g.result_kill_home,g.result_kill_way,NULL,NULL,'Xỉu '||g.ou_line,g.ou_line IS NOT NULL),
 ('HC','H',NULL,NULL,NULL,g.hc_line,g.hc_home_win,g.hc_way_win,g.result_kill_home,g.result_kill_way,NULL,NULL,'Chủ chấp '||g.hc_line,g.hc_line IS NOT NULL),
 ('HC','W',NULL,NULL,NULL,g.hc_line,g.hc_home_win,g.hc_way_win,g.result_kill_home,g.result_kill_way,NULL,NULL,'Khách chấp '||(-g.hc_line),g.hc_line IS NOT NULL),
 ('MIN','O',g.minute_line,g.minute_over_win,g.minute_under_win,NULL,NULL,NULL,g.result_minute,0,NULL,NULL,'Tài phút '||g.minute_line,g.game_no<>6 AND g.minute_line IS NOT NULL),
 ('MIN','U',g.minute_line,g.minute_over_win,g.minute_under_win,NULL,NULL,NULL,g.result_minute,0,NULL,NULL,'Xỉu phút '||g.minute_line,g.game_no<>6 AND g.minute_line IS NOT NULL),
 ('DOU','O',g.dragon_ou_line,g.dragon_ou_over_win,g.dragon_ou_under_win,NULL,NULL,NULL,g.result_dragon_home,g.result_dragon_way,NULL,NULL,'Tài rồng '||g.dragon_ou_line,g.game_no<>6 AND g.dragon_ou_line IS NOT NULL),
 ('DOU','U',g.dragon_ou_line,g.dragon_ou_over_win,g.dragon_ou_under_win,NULL,NULL,NULL,g.result_dragon_home,g.result_dragon_way,NULL,NULL,'Xỉu rồng '||g.dragon_ou_line,g.game_no<>6 AND g.dragon_ou_line IS NOT NULL),
 ('DHC','H',NULL,NULL,NULL,g.dragon_hc_line,g.dragon_hc_home_win,g.dragon_hc_way_win,g.result_dragon_home,g.result_dragon_way,NULL,NULL,'Chủ chấp rồng '||g.dragon_hc_line,g.game_no<>6 AND g.dragon_hc_line IS NOT NULL),
 ('DHC','W',NULL,NULL,NULL,g.dragon_hc_line,g.dragon_hc_home_win,g.dragon_hc_way_win,g.result_dragon_home,g.result_dragon_way,NULL,NULL,'Khách chấp rồng '||(-g.dragon_hc_line),g.game_no<>6 AND g.dragon_hc_line IS NOT NULL),
 ('FD','H',NULL,NULL,NULL,NULL,g.first_dragon_home_win,g.first_dragon_way_win,NULL,0,g.result_first_dragon,'home','Rồng đầu · Chủ',g.game_no<>6 AND g.first_dragon_home_win IS NOT NULL),
 ('FD','W',NULL,NULL,NULL,NULL,g.first_dragon_home_win,g.first_dragon_way_win,NULL,0,g.result_first_dragon,'way','Rồng đầu · Khách',g.game_no<>6 AND g.first_dragon_way_win IS NOT NULL),
 ('FDT','H',NULL,NULL,NULL,NULL,g.first_dragon_tech_win,NULL,NULL,0,g.result_first_dragon_type,'tech','Rồng đầu · Công nghệ',g.game_no<>6 AND g.first_dragon_tech_win IS NOT NULL),
 ('FDCHEM','H',NULL,NULL,NULL,NULL,g.first_dragon_chemtech_win,NULL,NULL,0,g.result_first_dragon_type,'chemtech','Rồng đầu · Hóa kỹ',g.game_no<>6 AND g.first_dragon_chemtech_win IS NOT NULL),
 ('FDWIND','H',NULL,NULL,NULL,NULL,g.first_dragon_wind_win,NULL,NULL,0,g.result_first_dragon_type,'wind','Rồng đầu · Gió',g.game_no<>6 AND g.first_dragon_wind_win IS NOT NULL),
 ('FDWATER','H',NULL,NULL,NULL,NULL,g.first_dragon_water_win,NULL,NULL,0,g.result_first_dragon_type,'water','Rồng đầu · Nước',g.game_no<>6 AND g.first_dragon_water_win IS NOT NULL),
 ('FDFIRE','H',NULL,NULL,NULL,NULL,g.first_dragon_fire_win,NULL,NULL,0,g.result_first_dragon_type,'fire','Rồng đầu · Lửa',g.game_no<>6 AND g.first_dragon_fire_win IS NOT NULL),
 ('FDEARTH','H',NULL,NULL,NULL,NULL,g.first_dragon_earth_win,NULL,NULL,0,g.result_first_dragon_type,'earth','Rồng đầu · Đất',g.game_no<>6 AND g.first_dragon_earth_win IS NOT NULL),
 ('FIRST','H',NULL,NULL,NULL,NULL,g.first_home_win,g.first_way_win,NULL,0,g.result_first,'home','Mạng đầu · Chủ',g.game_no<>6 AND g.first_home_win IS NOT NULL),
 ('FIRST','W',NULL,NULL,NULL,NULL,g.first_home_win,g.first_way_win,NULL,0,g.result_first,'way','Mạng đầu · Khách',g.game_no<>6 AND g.first_way_win IS NOT NULL),
 ('THIRD','H',NULL,NULL,NULL,NULL,g.third_home_win,g.third_way_win,NULL,0,g.result_third,'home','3 mạng đầu · Chủ',g.game_no<>6 AND g.third_home_win IS NOT NULL),
 ('THIRD','W',NULL,NULL,NULL,NULL,g.third_home_win,g.third_way_win,NULL,0,g.result_third,'way','3 mạng đầu · Khách',g.game_no<>6 AND g.third_way_win IS NOT NULL),
 ('FIVE','H',NULL,NULL,NULL,NULL,g.five_home_win,g.five_way_win,NULL,0,g.result_five,'home','5 mạng đầu · Chủ',g.game_no<>6 AND g.five_home_win IS NOT NULL),
 ('FIVE','W',NULL,NULL,NULL,NULL,g.five_home_win,g.five_way_win,NULL,0,g.result_five,'way','5 mạng đầu · Khách',g.game_no<>6 AND g.five_way_win IS NOT NULL),
 ('TEN','H',NULL,NULL,NULL,NULL,g.ten_home_win,g.ten_way_win,NULL,0,g.result_ten,'home','10 mạng đầu · Chủ',g.game_no<>6 AND g.ten_home_win IS NOT NULL),
 ('TEN','W',NULL,NULL,NULL,NULL,g.ten_home_win,g.ten_way_win,NULL,0,g.result_ten,'way','10 mạng đầu · Khách',g.game_no<>6 AND g.ten_way_win IS NOT NULL),
 ('WIN','H',NULL,NULL,NULL,NULL,g.win_home_win,g.win_way_win,NULL,0,g.result_win,'home','Thắng game · Chủ',g.win_home_win IS NOT NULL),
 ('WIN','W',NULL,NULL,NULL,NULL,g.win_home_win,g.win_way_win,NULL,0,g.result_win,'way','Thắng game · Khách',g.win_way_win IS NOT NULL)
) v(market,ticket,over_under,over_win,under_win,handicap,home_win,way_win,result_home,result_way,outcome,expected,title,offered);

CREATE OR REPLACE VIEW bmt.vbet_ticket_basis AS
SELECT t.user_id,t.match::text,m.season::text,m.home::text,m.way::text,m.time,t.code::text,t.ticket::text,t.money,
 m.over_under,m.over_win,m.under_win,m.handicap,m.home_win,m.way_win,m.draw_win,m.result_home,m.result_way,''::text initial_result,
 coalesce(t.clear,'0')::integer AS clear,mt.user_host,'football'::text kind,m.time filter_time,c.name::text name,c.part::text part
FROM bmt.bet_ticket t JOIN bmt.bet_match m ON t.match=m.match AND t.code=m.code
JOIN bmt.bet_match_total mt ON mt.match=m.match LEFT JOIN bmt.bet_code c ON c.code=t.code
UNION ALL
SELECT t.user_id,lpad(c.season,16,' ')||to_char(c.time,'YYYYMMDD')||lpad(c.id::text,6,'0'),c.season,c.team,'',c.time,'46','H',t.money,
 NULL,NULL,NULL,NULL,c.rate_win,NULL,NULL,c.result_win::integer,0,'',coalesce(t.clear,'0')::integer,c.user_host,'champion',c.time_lock,c.name,NULL
FROM bmt.bet_ticket_champion t JOIN bmt.bet_champion c ON c.id=t.id
UNION ALL
SELECT t.user_id,t.match_id,m.season,m.home,m.way,m.match_time,t.code,m.ticket,t.money,
 m.over_under,m.over_win,m.under_win,m.handicap,m.home_win,m.way_win,NULL,m.result_home,m.result_way,m.initial_result,
 coalesce(t.clear,false)::integer,m.user_host,'esport',m.match_time,'Esports',m.part
FROM bmt.bet_ticket_esport t JOIN bmt.vbet_esport_market m ON m.match_id=t.match_id AND m.code=t.code
UNION ALL
SELECT p.user_id,p.id::text,'','','',p.datetime,'00','',p.money,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,'',coalesce(p.clear,'0')::integer,p.user_host,'payment',p.datetime,'Làm phép',NULL
FROM bmt.bet_payment p;

CREATE OR REPLACE VIEW bmt.vbet_ticket_settled AS
WITH difference AS (
 SELECT b.*,CASE WHEN ticket IN ('O','U') THEN result_home+result_way-over_under ELSE result_home+handicap-result_way END::numeric(19,4) result_dif FROM bmt.vbet_ticket_basis b
), outcome AS (
 SELECT d.*,CASE WHEN code LIKE '4%' THEN
   CASE WHEN (ticket='H' AND result_home>result_way) OR (ticket='D' AND result_home=result_way) OR (ticket='W' AND result_home<result_way) THEN 'W'
        WHEN (ticket='H' AND result_home<=result_way) OR (ticket='D' AND result_home<>result_way) OR (ticket='W' AND result_home>=result_way) THEN 'L' ELSE initial_result END
 ELSE CASE WHEN (ticket IN ('O','H') AND result_dif>0) OR (ticket IN ('U','W') AND result_dif<0) THEN 'W'
           WHEN (ticket IN ('O','H') AND result_dif<0) OR (ticket IN ('U','W') AND result_dif>0) THEN 'L'
           WHEN result_dif=0 THEN 'D' ELSE initial_result END END AS result
 FROM difference d
), rates AS (
 SELECT o.*,CASE WHEN code='00' THEN 1 WHEN result='L' THEN -1 WHEN result='D' THEN 0 WHEN result='W' THEN
 CASE ticket WHEN 'O' THEN over_win WHEN 'U' THEN under_win WHEN 'H' THEN home_win-CASE WHEN code LIKE '4%' OR (code LIKE 'G%.%' AND split_part(code,'.',2) IN ('FD','FDT','FDCHEM','FDWIND','FDWATER','FDFIRE','FDEARTH','FIRST','THIRD','FIVE','TEN','WIN') AND home_win>0) THEN 1 ELSE 0 END
 WHEN 'W' THEN way_win-CASE WHEN code LIKE '4%' OR (code LIKE 'G%.%' AND split_part(code,'.',2) IN ('FD','FDT','FDCHEM','FDWIND','FDWATER','FDFIRE','FDEARTH','FIRST','THIRD','FIVE','TEN','WIN') AND way_win>0) THEN 1 ELSE 0 END
 WHEN 'D' THEN draw_win-CASE WHEN code LIKE '4%' THEN 1 ELSE 0 END END ELSE NULL END::numeric(19,4) raw_rate,
 CASE WHEN abs(result_dif)=0.25 THEN 0.5 ELSE 1 END AS half
 FROM outcome o
)
SELECT r.*,round(raw_rate*half,4)::numeric(19,4) rate_win,
 CASE WHEN code='00' THEN 0 ELSE round(money*raw_rate*half,4) END::numeric(19,4) money_win,
 CASE WHEN code='00' THEN money WHEN clear=1 THEN 0 ELSE round(money*raw_rate*half,4) END::numeric(19,4) balance,
 CASE WHEN code='00' THEN 0 ELSE round(money*CASE WHEN code NOT IN ('41','42','43') AND result='W' THEN 1-raw_rate ELSE 0 END*half,4) END::numeric(19,4) fee,
 CASE WHEN code='00' THEN 0 ELSE 1 END::numeric(9,2) count_of_ticket,
 CASE WHEN code<>'00' AND result='W' THEN 1 ELSE 0 END::numeric(9,2) count_of_win
FROM rates r;

CREATE OR REPLACE VIEW bmt.vbet_payment AS
SELECT p.id,p.user_host AS host_id,p.user_id,coalesce(h.comment,'') AS host_name,coalesce(u.comment,'') AS user_name,p.money,p.datetime,p.clear
FROM bmt.bet_payment p LEFT JOIN bmt.userinfo2 h ON h.id=p.user_host LEFT JOIN bmt.userinfo2 u ON u.id=p.user_id;

CREATE OR REPLACE VIEW bmt.vbet_match_total AS
WITH state AS (
 SELECT a.*,coalesce(u.comment,'') AS host_name,a.home||' - '||a.way AS name,
 CASE WHEN bmt.business_now() BETWEEN a.time AND a.time+interval '120 minutes' THEN 1 WHEN bmt.business_now()<a.time THEN 2
 WHEN EXISTS(SELECT 1 FROM bmt.bet_match x JOIN bmt.bet_ticket y ON x.match=y.match AND x.code=y.code WHERE x.match=a.match AND x.result_home IS NULL) THEN 3
 WHEN EXISTS(SELECT 1 FROM bmt.bet_ticket t WHERE t.match=a.match AND coalesce(t.clear,'0')='0') THEN 4 ELSE 5 END AS status
 FROM bmt.bet_match_total a LEFT JOIN bmt.userinfo2 u ON u.id=a.user_host
)
SELECT s.*,CASE status WHEN 1 THEN 'Trực tiếp' WHEN 2 THEN 'Sắp tới' WHEN 3 THEN 'Chờ kết quả' WHEN 4 THEN 'Chưa tất toán' ELSE 'Kết thúc' END AS statusname,
 row_number() OVER(ORDER BY CASE WHEN status IN(1,2) THEN status ELSE 3 END,abs(extract(epoch FROM (date_trunc('minute',time)-date_trunc('minute',bmt.business_now())))/60),match) AS "xKey"
FROM state s;
CREATE OR REPLACE VIEW bmt.vbet_match_total_for_web AS SELECT * FROM bmt.vbet_match_total;

CREATE OR REPLACE VIEW bmt.vbet_esport_match AS
WITH state AS (
 SELECT m.*,m.created_by AS user_host,coalesce(u.comment,'') AS host_name,coalesce(s.season_name,m.season) AS season_name,
 coalesce(h.team_name,m.home) AS home_name,coalesce(w.team_name,m.way) AS way_name,
 (SELECT count(*) FROM bmt.bet_esport_game g WHERE g.match_id=m.match_id) AS total_games,
 CASE WHEN bmt.business_now()<m.match_time THEN 2
 WHEN EXISTS(SELECT 1 FROM bmt.vbet_ticket_settled t WHERE t.kind='esport' AND t.match=m.match_id AND t.result='') THEN
   CASE WHEN bmt.business_now()<m.match_time+(SELECT count(*) FROM bmt.bet_esport_game g WHERE g.match_id=m.match_id AND g.game_no BETWEEN 1 AND 5)*interval '30 minutes' THEN 1 ELSE 3 END
 WHEN EXISTS(SELECT 1 FROM bmt.bet_ticket_esport t WHERE t.match_id=m.match_id AND NOT coalesce(t.clear,false)) THEN 4 ELSE 5 END AS status
 FROM bmt.bet_esport_match m LEFT JOIN bmt.bet_season s ON s.season=m.season LEFT JOIN bmt.bet_team h ON h.team=m.home LEFT JOIN bmt.bet_team w ON w.team=m.way LEFT JOIN bmt.userinfo2 u ON u.id=m.created_by
)
SELECT s.*,CASE status WHEN 1 THEN 'Trực tiếp' WHEN 2 THEN 'Sắp tới' WHEN 3 THEN 'Chờ kết quả' WHEN 4 THEN 'Chưa tất toán' ELSE 'Kết thúc' END AS statusname,
 row_number() OVER(ORDER BY status,abs(extract(epoch FROM(date_trunc('minute',match_time)-date_trunc('minute',bmt.business_now())))/60),match_id) AS "xKey" FROM state s;

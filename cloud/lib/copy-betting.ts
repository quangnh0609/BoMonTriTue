export const copyBettingSql=`WITH originals AS (SELECT s.kind, s.match,s.time,coalesce(h.team_name,s.home)||' vs '||coalesce(w.team_name,s.way) AS match_name,CASE WHEN s.kind='football' THEN s.code||'.'||s.ticket ELSE s.code END code,CASE WHEN s.kind='esport' THEN e.part||'. '||e.code_name
    WHEN s.code='71' THEN CASE s.ticket WHEN 'H' THEN coalesce(h.team_name,s.home) ELSE coalesce(w.team_name,s.way) END||' giao bóng'
    WHEN s.ticket IN ('O','U') THEN coalesce(s.part||'. ','')||CASE s.ticket WHEN 'O' THEN 'Tài ' ELSE 'Xỉu ' END||round(s.over_under,2)||' '||coalesce(s.name,'')
    WHEN s.handicap IS NOT NULL THEN coalesce(s.part||'. ','')||CASE s.ticket WHEN 'H' THEN coalesce(h.team_name,s.home) ELSE coalesce(w.team_name,s.way) END||' '||CASE WHEN (CASE s.ticket WHEN 'H' THEN s.handicap ELSE -s.handicap END)>=0 THEN '+' ELSE '' END||round(CASE s.ticket WHEN 'H' THEN s.handicap ELSE -s.handicap END,2)||' '||replace(coalesce(s.name,''),'chấp','')
    ELSE coalesce(s.part||'. ','')||CASE s.ticket WHEN 'H' THEN coalesce(h.team_name,s.home) WHEN 'W' THEN coalesce(w.team_name,s.way) ELSE 'Hòa' END||' ('||round(coalesce(CASE s.ticket WHEN 'H' THEN s.home_win WHEN 'W' THEN s.way_win ELSE s.draw_win END,0),2)||')' END code_name,trim_scale(s.money)::text AS money FROM bmt.vbet_ticket_settled s LEFT JOIN bmt.bet_team h ON h.team=s.home LEFT JOIN bmt.bet_team w ON w.team=s.way LEFT JOIN bmt.vbet_esport_market e ON e.match_id=s.match AND e.code=s.code WHERE s.user_id=@target AND (s.kind='football' AND EXISTS(SELECT 1 FROM bmt.vbet_match_total v WHERE v.match=s.match AND v.status=2) OR s.kind='esport' AND EXISTS(SELECT 1 FROM bmt.vbet_esport_match v WHERE v.match_id=s.match AND v.status=2))
), candidates AS (
 SELECT o.*,left(code,-1)||translate(right(code,1),'OUHW','UOWH') AS opposite
 FROM originals o WHERE code ~ '[.][OUHW]$'
), missing AS (
 SELECT c.* FROM candidates c WHERE NOT EXISTS (
  SELECT 1 FROM originals o WHERE o.kind=c.kind AND o.match=c.match AND o.code=c.opposite
 )
)
SELECT match,time,match_name,code,code_name,money,NULL::text AS source_code FROM originals
UNION ALL
SELECT c.match,c.time,c.match_name,m.code,m.code_name,'0',c.code
FROM missing c JOIN bmt.vbet_football_market m ON m.match=c.match AND m.code=c.opposite
WHERE c.kind='football'
UNION ALL
SELECT c.match,c.time,c.match_name,m.code,m.part||'. '||m.code_name,'0',c.code
FROM missing c JOIN bmt.vbet_esport_market m ON m.match_id=c.match AND m.code=c.opposite
WHERE c.kind='esport' AND m.offered
ORDER BY match,code`;

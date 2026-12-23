-- Each period owns its rates. A default price alone must never create a market.
CREATE OR REPLACE FUNCTION bmt.save_match(p jsonb,actor integer) RETURNS jsonb LANGUAGE plpgsql AS $$
DECLARE k text; owner_id integer; edit boolean:=coalesce((p->>'edit')::boolean,false); old_results jsonb;
BEGIN
 PERFORM pg_advisory_xact_lock(hashtext('bmt_match_save'));
 IF NOT bmt.bet_check_right(actor,CASE WHEN edit THEN 'bet_match_update' ELSE 'bet_match_insert' END) THEN RAISE EXCEPTION 'Không có quyền.' USING ERRCODE='42501'; END IF;
 PERFORM bmt.require_catalog(p->>'season',ARRAY[p->>'home',p->>'way']);
 IF p->>'home'=p->>'way' THEN RAISE EXCEPTION 'Hai đội phải khác nhau.'; END IF;
 IF edit THEN
  PERFORM bmt.require_owner('football',p,actor);k:=p->>'match';
  SELECT user_host INTO owner_id FROM bmt.bet_match_total WHERE match=k;
  SELECT jsonb_agg(jsonb_build_object('code',code,'result_home',result_home,'result_way',result_way)) INTO old_results FROM bmt.bet_match WHERE match=k;
  DELETE FROM bmt.bet_match WHERE match=k;
 ELSE
  IF EXISTS(SELECT 1 FROM bmt.bet_match_total WHERE season=p->>'season' AND home=p->>'home' AND way=p->>'way' AND time=(p->>'time')::timestamp) THEN RAISE EXCEPTION 'Đã có trận đấu này rồi.'; END IF;
  SELECT (coalesce(max(match::bigint),0)+1)::text INTO k FROM bmt.bet_match WHERE match~'^[0-9]+$';owner_id:=actor;
 END IF;
 INSERT INTO bmt.bet_match(match,season,time,home,way,code,over_under,over_win,under_win,handicap,home_win,way_win,draw_win)
 WITH periods(prefix,suffix) AS (
   SELECT 'h1_', '1' UNION ALL SELECT 'ft_', '3'
   -- Only edits of legacy matches can carry existing H2 lines.
   UNION ALL SELECT 'h2_', '2' WHERE edit
 ), lines AS (
   SELECT prefix||family||'_' AS key,ou||suffix AS total_code,hc||suffix AS handicap_code
   FROM periods CROSS JOIN (VALUES ('conner','0','1'),('goal','2','3'),('card','5','6')) f(family,ou,hc)
 ), markets(code,ou,over_price,under_price,hc,home_price,away_price,draw_price) AS (
   SELECT total_code,bmt.input_numeric(p->>(key||'over_under')),
     coalesce(nullif(bmt.input_numeric(p->>(key||'over_win')),0),.9),
     coalesce(nullif(bmt.input_numeric(p->>(key||'under_win')),0),.9),
     NULL::numeric,NULL::numeric,NULL::numeric,NULL::numeric FROM lines
   UNION ALL
   SELECT handicap_code,NULL,NULL,NULL,bmt.input_numeric(p->>(key||'handicap')),
     coalesce(nullif(bmt.input_numeric(p->>(key||'home_win')),0),.9),
     coalesce(nullif(bmt.input_numeric(p->>(key||'way_win')),0),.9),NULL FROM lines
   UNION ALL
   SELECT '4'||suffix,NULL,NULL,NULL,NULL,bmt.input_numeric(p->>(prefix||'euro_home')),
     bmt.input_numeric(p->>(prefix||'euro_way')),bmt.input_numeric(p->>(prefix||'euro_draw')) FROM periods
   UNION ALL SELECT '71',NULL,NULL,NULL,0,1,1,NULL
 )
 SELECT k,p->>'season',(p->>'time')::timestamp,p->>'home',p->>'way',code,ou,over_price,under_price,hc,home_price,away_price,draw_price
 FROM markets
 WHERE (ou IS NOT NULL OR hc IS NOT NULL OR (left(code,1)='4' AND home_price IS NOT NULL))
   AND (right(code,1)<>'2' OR old_results @> jsonb_build_array(jsonb_build_object('code',code)));
 UPDATE bmt.bet_match_total SET user_host=owner_id WHERE match=k;
 IF edit THEN UPDATE bmt.bet_match m SET result_home=bmt.input_numeric(r->>'result_home'),result_way=bmt.input_numeric(r->>'result_way') FROM jsonb_array_elements(old_results) r WHERE m.match=k AND m.code=r->>'code'; END IF;
 RETURN jsonb_build_object('isSuccess',1,'msg','Đã lưu trận đấu.','match',k);
END $$;

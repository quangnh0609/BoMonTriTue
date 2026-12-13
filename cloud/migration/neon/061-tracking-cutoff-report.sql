-- Latest history ID wins, even when its cutoff moves backwards.
CREATE OR REPLACE FUNCTION bmt.tracking_cutoff() RETURNS timestamp(0)
LANGUAGE plpgsql STABLE AS $$
DECLARE value timestamp(0); BEGIN
 SELECT cutoff_at INTO value FROM bmt.bet_ticket_tracking_cutoff ORDER BY id DESC LIMIT 1;
 IF value IS NULL THEN RAISE EXCEPTION 'Tracking cutoff history is not initialized.'; END IF;
 RETURN value;
END $$;

CREATE OR REPLACE FUNCTION bmt.parse_report_datetime(value text) RETURNS timestamp(0)
LANGUAGE plpgsql IMMUTABLE AS $$
BEGIN
 IF nullif(btrim(value),'') IS NULL THEN RETURN NULL; END IF;
 IF value ~ '^([0-9]{12}|[0-9]{14})$' THEN
  RETURN make_timestamp(substring(value,1,4)::integer,substring(value,5,2)::integer,substring(value,7,2)::integer,substring(value,9,2)::integer,substring(value,11,2)::integer,CASE WHEN length(value)=14 THEN substring(value,13,2)::integer ELSE 0 END)::timestamp(0);
 END IF;
 RETURN value::timestamp(0);
EXCEPTION WHEN OTHERS THEN RAISE EXCEPTION 'Invalid report start date.';
END $$;

CREATE OR REPLACE FUNCTION bmt.bet_ticket_tracking_cutoff_append(p_cutoff timestamp(0),actor integer,p_note text DEFAULT '') RETURNS jsonb
LANGUAGE plpgsql AS $$
DECLARE actor_name text; new_id bigint; BEGIN
 IF p_cutoff IS NULL THEN RAISE EXCEPTION 'A tracking cutoff is required.'; END IF;
 IF length(coalesce(p_note,''))>500 THEN RAISE EXCEPTION 'Note must not exceed 500 characters.'; END IF;
 SELECT name INTO actor_name FROM bmt.userinfo2 WHERE id=actor AND admin=1;
 IF actor_name IS NULL THEN RAISE EXCEPTION 'Only administrators can declare a tracking cutoff.' USING ERRCODE='42501'; END IF;
 PERFORM pg_advisory_xact_lock(hashtext('bmt_tracking_cutoff_append'));
 INSERT INTO bmt.bet_ticket_tracking_cutoff(cutoff_at,declared_by,declared_by_name,note) VALUES(p_cutoff,actor,actor_name,coalesce(p_note,'')) RETURNING id INTO new_id;
 RETURN jsonb_build_object('isSuccess',1,'id',new_id,'msg','Đã khai báo mốc theo dõi.');
END $$;

CREATE OR REPLACE FUNCTION bmt.bet_ticket_result(p jsonb DEFAULT '{}') RETURNS SETOF jsonb
LANGUAGE plpgsql STABLE SET search_path=bmt,pg_temp AS $$
DECLARE v_from timestamp(0); v_exact_esport boolean:=coalesce((p->>'exactEsportMatch')::boolean,false); v_exact_football boolean:=coalesce((p->>'exactFootballMatch')::boolean,false);
BEGIN
 v_from:=greatest(coalesce(bmt.parse_report_datetime(p->>'df'),bmt.tracking_cutoff()),bmt.tracking_cutoff());
 IF v_exact_esport AND (coalesce(p->>'match','')='' OR coalesce((p->>'isChampion')::boolean,false) OR coalesce(p->>'type','0')<>'0') THEN RAISE EXCEPTION 'Exact esports mode requires a match and detail output.'; END IF;
 IF v_exact_football AND (coalesce(p->>'match','')='' OR coalesce((p->>'isChampion')::boolean,false) OR coalesce(p->>'type','0')<>'0' OR v_exact_esport) THEN RAISE EXCEPTION 'Exact football mode requires a match, detail output and no esports mode.'; END IF;
 RETURN QUERY WITH args AS (
 SELECT coalesce((p->>'user_id')::integer,0) uid,coalesce(p->>'match','') match_filter,coalesce(p->>'season','') season_filter,
 coalesce(p->>'type','0') report_type,coalesce(p->>'clear','2') clear_filter,coalesce(p->>'result','2') result_filter,
 v_from df,
 nullif(p->>'dt','')::timestamp dt,coalesce((p->>'isChampion')::boolean,false) champion_only
), data AS (
 SELECT s.*,0 AS systotal FROM bmt.vbet_ticket_settled s CROSS JOIN args a
 WHERE (a.uid<=0 OR s.user_id=a.uid)
 AND (NOT v_exact_esport OR s.kind='esport') AND (NOT v_exact_football OR s.kind='football')
 AND CASE WHEN v_exact_esport OR v_exact_football THEN s.match=a.match_filter
 ELSE (a.match_filter='' OR (s.kind IN('football','esport') AND (s.match=a.match_filter OR s.home||' vs '||s.way ILIKE '%'||a.match_filter||'%'))) END
 AND (a.season_filter='' OR s.season=a.season_filter)
 AND (a.clear_filter='2' OR s.clear=a.clear_filter::integer)
 AND (s.filter_time>=a.df AND (a.dt IS NULL OR s.filter_time<=a.dt))
 AND (NOT a.champion_only OR s.kind='champion')
 AND (s.kind<>'payment' OR a.uid<>0 OR s.clear=0)
 AND (a.result_filter='2' OR s.kind='payment' OR
      (CASE WHEN s.kind='esport' THEN s.result<>'' ELSE s.result_home IS NOT NULL END)= (a.result_filter='1'))
), mirrored AS (
 SELECT * FROM data
 UNION ALL
 SELECT d.user_host,d.match,d.season,d.home,d.way,d.time,d.code,d.ticket,d.money,
 d.over_under,d.over_win,d.under_win,d.handicap,d.home_win,d.way_win,d.draw_win,d.result_home,d.result_way,d.initial_result,
 d.clear,d.user_host,d.kind,d.filter_time,d.name,d.part,d.result_dif,
 CASE d.result WHEN 'W' THEN 'L' WHEN 'L' THEN 'W' ELSE d.result END,-d.raw_rate,d.half,-d.rate_win,-d.money_win,-d.balance,0,d.count_of_ticket,
 CASE d.count_of_win WHEN 1 THEN 0 WHEN 0 THEN 1 END,d.systotal
 FROM data d CROSS JOIN args a WHERE a.report_type<>'0' AND a.uid IN(0,-1) AND d.user_host IS NOT NULL
), detail AS (
 SELECT systotal,user_id,match,season,home,way,time,code,ticket,money,rate_win,money_win,balance,fee,clear,count_of_ticket,count_of_win,
 over_under,over_win,under_win,handicap,home_win,way_win,draw_win,result_home,result_way,result_dif,result,name,part,kind
 FROM mirrored
), summaries AS (
 SELECT 1 systotal,user_id,match,max(season) season,max(home) home,max(way) way,max(time) time,''::text code,''::text ticket,
 sum(money) money,NULL::numeric rate_win,sum(money_win) money_win,sum(balance) balance,sum(fee) fee,NULL::integer clear,sum(count_of_ticket) count_of_ticket,sum(count_of_win) count_of_win,
 NULL::numeric over_under,NULL::numeric over_win,NULL::numeric under_win,NULL::numeric handicap,NULL::numeric home_win,NULL::numeric way_win,NULL::numeric draw_win,NULL::numeric result_home,NULL::numeric result_way,NULL::numeric result_dif,NULL::text result,NULL::text name,NULL::text part,'summary'::text kind
 FROM detail WHERE code NOT IN('00','46') GROUP BY user_id,match
 UNION ALL
 SELECT 1,user_id,season||to_char(time,'YYYYMMDD')||'000000',season,'','',time,'46','',sum(money),NULL,sum(money_win),sum(balance),sum(fee),NULL,sum(count_of_ticket),sum(count_of_win),NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,'summary'
 FROM detail WHERE code='46' GROUP BY user_id,season,time
 UNION ALL
 SELECT 2,user_id,'','','','',NULL,'','',sum(money),NULL,sum(money_win),sum(balance),sum(fee),NULL,sum(count_of_ticket),sum(count_of_win),NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,'summary'
 FROM detail GROUP BY user_id
), combined AS (
 SELECT * FROM detail UNION ALL SELECT * FROM summaries
), filtered AS (
 SELECT c.* FROM combined c CROSS JOIN args a
 WHERE (a.report_type='0' OR c.systotal=(SELECT max(systotal) FROM combined))
 AND NOT (c.match<>'' AND c.code='' AND (SELECT count(DISTINCT match) FROM combined WHERE match<>'')=1)
 AND NOT (c.match<>'' AND c.code='46' AND c.ticket='' AND (SELECT count(DISTINCT match) FROM combined WHERE match<>'' AND code='46' AND ticket='')=1)
), named AS (
 SELECT f.*,CASE WHEN f.systotal=2 THEN u.comment WHEN f.systotal=1 THEN CASE WHEN f.code='46' THEN f.season ELSE coalesce(v.name,f.home||' vs '||f.way) END ELSE f.name END display_name
 FROM filtered f LEFT JOIN bmt.userinfo2 u ON u.id=f.user_id LEFT JOIN bmt.vbet_match_total v ON v.match=f.match
), output AS (
 SELECT n.*,
 CASE WHEN n.systotal<>0 THEN n.display_name WHEN code='00' THEN 'Làm phép'
 WHEN kind='esport' THEN coalesce(e.label,code)
 WHEN code='46' THEN home||' '||coalesce(display_name,'')||' ('||home_win||')'
 WHEN code='71' THEN CASE ticket WHEN 'H' THEN home ELSE way END||' giao bóng'
 WHEN ticket IN('O','U') THEN coalesce(part||'. ','')||CASE ticket WHEN 'O' THEN 'Tài ' ELSE 'Xỉu ' END||round(over_under,2)||' '||coalesce(display_name,'')
 WHEN handicap IS NOT NULL THEN coalesce(part||'. ','')||CASE ticket WHEN 'H' THEN home ELSE way END||' '||CASE WHEN (CASE ticket WHEN 'H' THEN handicap ELSE -handicap END)>=0 THEN '+' ELSE '' END||(CASE ticket WHEN 'H' THEN handicap ELSE -handicap END)||' '||coalesce(display_name,'')
 ELSE coalesce(part||'. ','')||CASE ticket WHEN 'H' THEN home WHEN 'W' THEN way ELSE 'Hòa' END||' ('||coalesce(CASE ticket WHEN 'H' THEN home_win WHEN 'W' THEN way_win ELSE draw_win END,0)||')' END ticket_name
 FROM named n LEFT JOIN (SELECT match_id key_match,code key_code,part||'. '||code_name label FROM bmt.vbet_esport_market) e ON n.kind='esport' AND n.match=e.key_match AND n.code=e.key_code
)
SELECT (to_jsonb(o)-'display_name'-'kind') || jsonb_build_object(
 'name',display_name,'ticket_name',ticket_name,'result_name',CASE result WHEN 'W' THEN 'Thắng' WHEN 'L' THEN 'Thua' WHEN 'D' THEN 'Hòa' ELSE '' END,
 'systotal',systotal-coalesce((SELECT min(systotal) FROM filtered),0),
 'money',round(money/1000,4),'money_win',round(money_win/1000,4),'balance',round(balance/1000,4),'fee',round(fee/1000,4),
 'rate_of_win',CASE WHEN count_of_ticket=0 THEN 0 ELSE round(100*count_of_win/count_of_ticket,2) END,
 'rowBold',CASE WHEN systotal=0 THEN '0' ELSE '1' END,'textColor',CASE result WHEN 'W' THEN '#009900' WHEN 'L' THEN '#FF0000' WHEN 'D' THEN '#FF00FF' ELSE '#000000' END,
 'rowColor',CASE systotal WHEN 0 THEN CASE WHEN clear=1 THEN '#FFFFE0' ELSE '#FFFFFF' END WHEN 1 THEN '#0099FF' ELSE '#FF3333' END)
FROM output o
UNION ALL
SELECT jsonb_build_object('systotal',0,'user_id',0,'match','','code','','ticket','','money',0,'money_win',0,'balance',0,'fee',0,'ticket_name','') WHERE NOT EXISTS(SELECT 1 FROM output)
;
END;
$$;

CREATE OR REPLACE VIEW bmt.vbet_football_market AS
SELECT m.match,m.season,m.home,m.way,m.time,m.code||'.'||s.ticket AS code,m.code AS market_code,s.ticket,
 coalesce(c.part||'. ','')||CASE WHEN m.code='71' THEN CASE s.ticket WHEN 'H' THEN coalesce(h.team_name,m.home) ELSE coalesce(w.team_name,m.way) END||' giao bóng'
 WHEN s.ticket IN('O','U') THEN CASE s.ticket WHEN 'O' THEN 'Tài ' ELSE 'Xỉu ' END||round(m.over_under,2)||' '||c.name
 WHEN m.handicap IS NOT NULL THEN CASE s.ticket WHEN 'H' THEN coalesce(h.team_name,m.home) ELSE coalesce(w.team_name,m.way) END||' '||CASE WHEN (CASE s.ticket WHEN 'H' THEN m.handicap ELSE -m.handicap END)>=0 THEN '+' ELSE '' END||(CASE s.ticket WHEN 'H' THEN m.handicap ELSE -m.handicap END)||' '||c.name
 ELSE CASE s.ticket WHEN 'H' THEN coalesce(h.team_name,m.home) WHEN 'W' THEN coalesce(w.team_name,m.way) ELSE 'Hòa' END||' ('||CASE s.ticket WHEN 'H' THEN m.home_win WHEN 'W' THEN m.way_win ELSE m.draw_win END||')' END AS code_name,
 CASE s.ticket WHEN 'O' THEN m.over_win WHEN 'U' THEN m.under_win WHEN 'H' THEN m.home_win WHEN 'W' THEN m.way_win ELSE m.draw_win END AS rate_quote
FROM bmt.bet_match m JOIN bmt.bet_code c ON c.code=m.code
LEFT JOIN bmt.bet_team h ON h.team=m.home LEFT JOIN bmt.bet_team w ON w.team=m.way
CROSS JOIN LATERAL unnest(CASE WHEN m.code LIKE '4%' THEN ARRAY['H','D','W'] WHEN left(m.code,1) IN('0','2','5') THEN ARRAY['O','U'] ELSE ARRAY['H','W'] END) s(ticket);

CREATE OR REPLACE FUNCTION bmt.ticket_codes(p jsonb,actor integer) RETURNS SETOF jsonb LANGUAGE plpgsql AS $$
DECLARE target integer:=coalesce((p->>'user_id')::integer,actor); kind text:=coalesce(p->>'kind','football'); BEGIN
 IF target<>actor THEN PERFORM bmt.require_owner(kind,p,actor); END IF;
 IF kind='champion' THEN
  RETURN QUERY SELECT jsonb_build_object('code',c.id::text,'code_name',t.team_name||' ('||c.rate_win||')','money',coalesce(v.money,0)) FROM bmt.bet_champion c JOIN bmt.bet_team t ON t.team=c.team LEFT JOIN bmt.bet_ticket_champion v ON v.id=c.id AND v.user_id=target WHERE c.season=p->>'season' AND c.time=(p->>'time')::timestamp ORDER BY c.id;
 ELSIF kind='esport' THEN
  RETURN QUERY SELECT jsonb_build_object('code',m.code,'code_name',m.part||'. '||m.code_name||' (tỷ lệ '||coalesce(round(CASE m.ticket WHEN 'O' THEN m.over_win WHEN 'U' THEN m.under_win WHEN 'H' THEN m.home_win ELSE m.way_win END,2)::text,'—')||')','money',coalesce(v.money,0)) FROM bmt.vbet_esport_market m LEFT JOIN bmt.bet_ticket_esport v ON v.match_id=m.match_id AND v.code=m.code AND v.user_id=target WHERE m.match_id=p->>'match' AND m.offered AND NOT(m.game_no=6 AND m.market='WIN') ORDER BY m.game_no,m.code;
 ELSIF kind='football' THEN
  RETURN QUERY SELECT jsonb_build_object('code',m.code,'code_name',m.code_name||' (tỷ lệ '||coalesce(round(m.rate_quote,2)::text,'—')||')','money',coalesce(v.money,0)) FROM bmt.vbet_football_market m LEFT JOIN bmt.bet_ticket v ON v.match=m.match AND v.code=m.market_code AND v.ticket=m.ticket AND v.user_id=target WHERE m.match=p->>'match' ORDER BY CASE WHEN m.market_code='71' THEN 0 ELSE 1 END,right(m.market_code,1),left(m.market_code,1),m.ticket;
 ELSE RAISE EXCEPTION 'Loại vé không hợp lệ.'; END IF;
END $$;

CREATE OR REPLACE FUNCTION bmt.save_ticket(p jsonb,actor integer) RETURNS jsonb LANGUAGE plpgsql AS $$
DECLARE target integer:=coalesce((p->>'user_id')::integer,actor);kind text:=coalesce(p->>'kind','football');item jsonb;allowed text[]; BEGIN
 IF NOT bmt.bet_check_right(actor,'bet_ticket_insert') THEN RAISE EXCEPTION 'Không có quyền.' USING ERRCODE='42501'; END IF;
 IF target<>actor THEN PERFORM bmt.require_owner(kind,p,actor); END IF;
 IF NOT EXISTS(SELECT 1 FROM bmt.userinfo2 WHERE id=target) THEN RAISE EXCEPTION 'Người dùng không tồn tại.'; END IF;
 IF jsonb_typeof(p->'details')<>'array' OR jsonb_array_length(p->'details') NOT BETWEEN 1 AND 200 THEN RAISE EXCEPTION 'Chọn ít nhất một kèo.'; END IF;
 PERFORM pg_advisory_xact_lock(hashtext('ticket_'||target||'_'||coalesce(p->>'match',p->>'season')));
 SELECT array_agg(c->>'code') INTO allowed FROM bmt.ticket_codes(p,actor) c;
 IF EXISTS(SELECT 1 FROM jsonb_array_elements(p->'details') r WHERE NOT coalesce(r->>'code'=ANY(allowed),false) OR bmt.input_numeric(r->>'money') IS NULL OR bmt.input_numeric(r->>'money')<=0) THEN RAISE EXCEPTION 'Mã kèo hoặc số tiền không hợp lệ. Tải lại dữ liệu.'; END IF;
 IF (SELECT count(*) FROM jsonb_array_elements(p->'details'))<>(SELECT count(DISTINCT r->>'code') FROM jsonb_array_elements(p->'details') r) THEN RAISE EXCEPTION 'Mã kèo bị trùng.'; END IF;
 IF NOT bmt.is_admin(actor) THEN
  IF kind='football' AND EXISTS(SELECT 1 FROM bmt.vbet_match_total WHERE match=p->>'match' AND status<>2 AND user_host IS DISTINCT FROM actor) THEN RAISE EXCEPTION 'Trận đã diễn ra, không thể vào cược.'; END IF;
  IF kind='esport' AND EXISTS(SELECT 1 FROM bmt.vbet_esport_match WHERE match_id=p->>'match' AND status<>2 AND created_by IS DISTINCT FROM actor) THEN RAISE EXCEPTION 'Trận Esports đã diễn ra, không thể vào cược.'; END IF;
  IF kind='champion' AND NOT EXISTS(SELECT 1 FROM bmt.bet_champion WHERE season=p->>'season' AND time=(p->>'time')::timestamp AND (user_host=actor OR time_lock>=bmt.business_now())) THEN RAISE EXCEPTION 'Kèo chung cuộc đã đóng.'; END IF;
 END IF;
 IF kind='football' THEN
  DELETE FROM bmt.bet_ticket WHERE user_id=target AND match=p->>'match';
  INSERT INTO bmt.bet_ticket(user_id,match,code,ticket,money,datetime,clear)
  SELECT target,p->>'match',left(r->>'code',2),right(r->>'code',1),round(bmt.input_numeric(r->>'money'),0),bmt.business_now(),NULL FROM jsonb_array_elements(p->'details') r;
 ELSIF kind='esport' THEN
  DELETE FROM bmt.bet_ticket_esport WHERE user_id=target AND match_id=p->>'match';
  INSERT INTO bmt.bet_ticket_esport(user_id,match_id,code,money,datetime,clear)
  SELECT target,p->>'match',r->>'code',round(bmt.input_numeric(r->>'money'),0),bmt.business_now(),NULL FROM jsonb_array_elements(p->'details') r;
 ELSIF kind='champion' THEN
  DELETE FROM bmt.bet_ticket_champion WHERE user_id=target AND id IN(SELECT (r->>'code')::integer FROM jsonb_array_elements(p->'details') r);
  INSERT INTO bmt.bet_ticket_champion(id,user_id,money,datetime,clear)
  SELECT (r->>'code')::integer,target,round(bmt.input_numeric(r->>'money'),0),bmt.business_now(),NULL FROM jsonb_array_elements(p->'details') r;
 ELSE RAISE EXCEPTION 'Loại vé không hợp lệ.'; END IF;
 RETURN jsonb_build_object('isSuccess',1,'msg','Vào cược thành công.');
END $$;

CREATE OR REPLACE FUNCTION bmt.ticket_command(action text,p jsonb,actor integer) RETURNS jsonb LANGUAGE plpgsql AS $$
DECLARE target integer:=coalesce((p->>'user_id')::integer,actor);k text:=btrim(p->>'match');c text:=btrim(p->>'code');kind text;champ integer;owner_id integer;status_id integer;done boolean;
BEGIN
 kind:=CASE WHEN c LIKE 'G%.%' THEN 'esport' WHEN c='46' THEN 'champion' WHEN c='00' THEN 'payment' ELSE 'football' END;
 IF kind='champion' THEN
  champ:=right(k,6)::integer;SELECT user_host INTO owner_id FROM bmt.bet_champion WHERE id=champ;
 ELSIF kind='esport' THEN SELECT created_by,status INTO owner_id,status_id FROM bmt.vbet_esport_match WHERE match_id=k;
 ELSIF kind='payment' THEN SELECT user_host INTO owner_id FROM bmt.bet_payment WHERE id=k::integer;
 ELSE SELECT user_host,status INTO owner_id,status_id FROM bmt.vbet_match_total WHERE match=k; END IF;
 IF target<>actor AND NOT bmt.is_admin(actor) AND owner_id IS DISTINCT FROM actor THEN RAISE EXCEPTION 'Không có quyền chọn người khác.' USING ERRCODE='42501'; END IF;
 IF action='clear' THEN
  IF NOT bmt.is_admin(actor) AND owner_id IS DISTINCT FROM actor THEN RAISE EXCEPTION 'Chỉ nhà cái hoặc quản trị viên được thanh toán.' USING ERRCODE='42501'; END IF;
  IF kind='football' THEN UPDATE bmt.bet_ticket t SET clear=CASE WHEN coalesce(t.clear,'0')='1' THEN '0' ELSE '1' END WHERE user_id=target AND match=k AND code=c AND EXISTS(SELECT 1 FROM bmt.bet_match m WHERE m.match=t.match AND m.code=t.code AND m.result_home IS NOT NULL);
  ELSIF kind='esport' THEN UPDATE bmt.bet_ticket_esport t SET clear=NOT coalesce(t.clear,false) WHERE user_id=target AND match_id=k AND code=c AND EXISTS(SELECT 1 FROM bmt.vbet_ticket_settled r WHERE r.kind='esport' AND r.match=t.match_id AND r.code=t.code AND r.user_id=target AND r.result<>'');
  ELSIF kind='champion' THEN UPDATE bmt.bet_ticket_champion SET clear=CASE WHEN coalesce(clear,'0')='1' THEN '0' ELSE '1' END WHERE id=champ AND user_id=target AND EXISTS(SELECT 1 FROM bmt.bet_champion WHERE id=champ AND result_win IS NOT NULL);
  ELSE UPDATE bmt.bet_payment SET clear='1' WHERE id=k::integer AND user_id=target AND coalesce(clear,'0')='0'; END IF;
 ELSIF action='delete' THEN
  IF NOT bmt.is_admin(actor) AND owner_id IS DISTINCT FROM actor THEN
   IF kind IN('football','esport') AND status_id<>2 THEN RAISE EXCEPTION 'Trận đã diễn ra, không thể xóa vé.'; END IF;
   IF kind='football' AND EXISTS(SELECT 1 FROM bmt.bet_match WHERE match=k AND code=c AND (result_home IS NOT NULL OR result_way IS NOT NULL)) THEN RAISE EXCEPTION 'Đã có kết quả, không thể xóa vé.'; END IF;
   IF kind='champion' AND EXISTS(SELECT 1 FROM bmt.bet_champion WHERE id=champ AND (result_win IS NOT NULL OR time_lock<=bmt.business_now())) THEN RAISE EXCEPTION 'Kèo đã đóng hoặc có kết quả.'; END IF;
   IF kind='payment' THEN RAISE EXCEPTION 'Chỉ nhà cái được xóa phép thuật.' USING ERRCODE='42501'; END IF;
  END IF;
  IF kind='football' THEN DELETE FROM bmt.bet_ticket WHERE user_id=target AND match=k AND code=c AND ticket=p->>'ticket';
  ELSIF kind='esport' THEN DELETE FROM bmt.bet_ticket_esport WHERE user_id=target AND match_id=k AND code=c;
  ELSIF kind='champion' THEN DELETE FROM bmt.bet_ticket_champion WHERE id=champ AND user_id=target;
  ELSE DELETE FROM bmt.bet_payment WHERE id=k::integer AND user_id=target; END IF;
 ELSE RAISE EXCEPTION 'Thao tác không hợp lệ.'; END IF;
 RETURN jsonb_build_object('isSuccess',1,'msg','Đã cập nhật vé.');
END $$;

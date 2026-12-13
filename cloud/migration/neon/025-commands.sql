
CREATE OR REPLACE FUNCTION bmt.input_numeric(v text) RETURNS numeric LANGUAGE sql IMMUTABLE AS $$ SELECT nullif(replace(btrim(v),',','.'),'')::numeric $$;
CREATE OR REPLACE FUNCTION bmt.require_catalog(p_season text,p_teams text[]) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM bmt.bet_season WHERE season=p_season AND is_active FOR SHARE) THEN RAISE EXCEPTION 'Mùa giải không còn sử dụng.'; END IF;
 IF EXISTS(SELECT 1 FROM unnest(p_teams) t WHERE NOT EXISTS(SELECT 1 FROM bmt.bet_team WHERE team=t AND is_active)) THEN RAISE EXCEPTION 'Đội không còn sử dụng.'; END IF;
END $$;
CREATE OR REPLACE FUNCTION bmt.require_owner(p_kind text,p jsonb,actor integer) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
 IF bmt.is_admin(actor) THEN RETURN; END IF;
 IF p_kind='football' AND EXISTS(SELECT 1 FROM bmt.bet_match_total WHERE match=p->>'match' AND user_host=actor) THEN RETURN; END IF;
 IF p_kind='esport' AND EXISTS(SELECT 1 FROM bmt.bet_esport_match WHERE match_id=p->>'match' AND created_by=actor) THEN RETURN; END IF;
 IF p_kind='champion' AND EXISTS(SELECT 1 FROM bmt.bet_champion WHERE season=p->>'season' AND time=(p->>'time')::timestamp AND user_host=actor) THEN RETURN; END IF;
 RAISE EXCEPTION 'Chỉ người tạo hoặc quản trị viên được thực hiện thao tác này.' USING ERRCODE='42501';
END $$;
CREATE OR REPLACE FUNCTION bmt.bet_login(p_username text,p_hash text) RETURNS SETOF jsonb LANGUAGE plpgsql AS $$
DECLARE u bmt.userinfo2; BEGIN
 SELECT * INTO u FROM bmt.userinfo2 WHERE upper(name)=upper(p_username) AND substring(keys,3,1)||substring(password,2,length(password)-2)||substring(keys,2,1)=p_hash;
 IF NOT FOUND THEN RETURN; END IF;
 UPDATE bmt.userinfo2 SET s9=bmt.business_now() WHERE name=u.name;
 RETURN NEXT jsonb_build_object('id',u.id,'name',u.name,'comment',u.comment,'admin',u.admin);
END $$;
CREATE OR REPLACE FUNCTION bmt.change_password(p jsonb,actor integer) RETURNS jsonb LANGUAGE plpgsql AS $$
DECLARE h text; BEGIN
 IF NOT EXISTS(SELECT 1 FROM bmt.userinfo2 WHERE id=actor AND substring(keys,3,1)||substring(password,2,length(password)-2)||substring(keys,2,1)=md5(btrim(p->>'currentPass'))) THEN RAISE EXCEPTION 'Mật khẩu hiện tại không chính xác.'; END IF;
 IF length(btrim(p->>'newPass'))<8 THEN RAISE EXCEPTION 'Mật khẩu mới cần ít nhất 8 ký tự.'; END IF;
 h:=md5(btrim(p->>'newPass'));
 UPDATE bmt.userinfo2 SET password=h,keys=left(keys,1)||right(h,1)||left(h,1)||right(keys,3) WHERE id=actor;
 RETURN jsonb_build_object('isSuccess',1,'msg','Cập nhật mật khẩu thành công.');
END $$;
CREATE OR REPLACE FUNCTION bmt.save_match(p jsonb,actor integer) RETURNS jsonb LANGUAGE plpgsql AS $$
DECLARE k text; owner_id integer; edit boolean:=coalesce((p->>'edit')::boolean,false); old_results jsonb; BEGIN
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
 SELECT k,p->>'season',(p->>'time')::timestamp,p->>'home',p->>'way',v.code,v.over_under,CASE WHEN v.over_win=0 THEN .9 ELSE v.over_win END,CASE WHEN v.under_win=0 THEN .9 ELSE v.under_win END,v.handicap,CASE WHEN v.home_win=0 THEN .9 ELSE v.home_win END,CASE WHEN v.way_win=0 THEN .9 ELSE v.way_win END,v.draw_win
 FROM (VALUES ('01',bmt.input_numeric(p->>'h1_conner_over_under'),bmt.input_numeric(p->>'h1_conner_over_win'),bmt.input_numeric(p->>'h1_conner_under_win'),NULL::numeric,NULL::numeric,NULL::numeric,NULL::numeric),
('11',NULL,NULL,NULL,bmt.input_numeric(p->>'h1_conner_handicap'),bmt.input_numeric(p->>'h1_conner_home_win'),bmt.input_numeric(p->>'h1_conner_way_win'),NULL),
('21',bmt.input_numeric(p->>'h1_goal_over_under'),bmt.input_numeric(p->>'h1_goal_over_win'),bmt.input_numeric(p->>'h1_goal_under_win'),NULL::numeric,NULL::numeric,NULL::numeric,NULL::numeric),
('31',NULL,NULL,NULL,bmt.input_numeric(p->>'h1_goal_handicap'),bmt.input_numeric(p->>'h1_goal_home_win'),bmt.input_numeric(p->>'h1_goal_way_win'),NULL),
('51',bmt.input_numeric(p->>'h1_card_over_under'),bmt.input_numeric(p->>'h1_card_over_win'),bmt.input_numeric(p->>'h1_card_under_win'),NULL::numeric,NULL::numeric,NULL::numeric,NULL::numeric),
('61',NULL,NULL,NULL,bmt.input_numeric(p->>'h1_card_handicap'),bmt.input_numeric(p->>'h1_card_home_win'),bmt.input_numeric(p->>'h1_card_way_win'),NULL),
('41',NULL,NULL,NULL,NULL,bmt.input_numeric(p->>'h1_euro_home'),bmt.input_numeric(p->>'h1_euro_way'),bmt.input_numeric(p->>'h1_euro_draw')),
('02',bmt.input_numeric(p->>'h2_conner_over_under'),bmt.input_numeric(p->>'h2_conner_over_win'),bmt.input_numeric(p->>'h2_conner_under_win'),NULL::numeric,NULL::numeric,NULL::numeric,NULL::numeric),
('12',NULL,NULL,NULL,bmt.input_numeric(p->>'h2_conner_handicap'),bmt.input_numeric(p->>'h1_conner_home_win'),bmt.input_numeric(p->>'h1_conner_way_win'),NULL),
('22',bmt.input_numeric(p->>'h2_goal_over_under'),bmt.input_numeric(p->>'h2_goal_over_win'),bmt.input_numeric(p->>'h2_goal_under_win'),NULL::numeric,NULL::numeric,NULL::numeric,NULL::numeric),
('32',NULL,NULL,NULL,bmt.input_numeric(p->>'h2_goal_handicap'),bmt.input_numeric(p->>'h2_goal_home_win'),bmt.input_numeric(p->>'h2_goal_way_win'),NULL),
('52',bmt.input_numeric(p->>'h2_card_over_under'),bmt.input_numeric(p->>'h2_card_over_win'),bmt.input_numeric(p->>'h2_card_under_win'),NULL::numeric,NULL::numeric,NULL::numeric,NULL::numeric),
('62',NULL,NULL,NULL,bmt.input_numeric(p->>'h2_card_handicap'),bmt.input_numeric(p->>'h1_card_home_win'),bmt.input_numeric(p->>'h1_card_way_win'),NULL),
('42',NULL,NULL,NULL,NULL,bmt.input_numeric(p->>'h2_euro_home'),bmt.input_numeric(p->>'h2_euro_way'),bmt.input_numeric(p->>'h2_euro_draw')),
('03',bmt.input_numeric(p->>'ft_conner_over_under'),bmt.input_numeric(p->>'ft_conner_over_win'),bmt.input_numeric(p->>'ft_conner_under_win'),NULL::numeric,NULL::numeric,NULL::numeric,NULL::numeric),
('13',NULL,NULL,NULL,bmt.input_numeric(p->>'ft_conner_handicap'),bmt.input_numeric(p->>'h1_conner_home_win'),bmt.input_numeric(p->>'h1_conner_way_win'),NULL),
('23',bmt.input_numeric(p->>'ft_goal_over_under'),bmt.input_numeric(p->>'ft_goal_over_win'),bmt.input_numeric(p->>'ft_goal_under_win'),NULL::numeric,NULL::numeric,NULL::numeric,NULL::numeric),
('33',NULL,NULL,NULL,bmt.input_numeric(p->>'ft_goal_handicap'),bmt.input_numeric(p->>'ft_goal_home_win'),bmt.input_numeric(p->>'ft_goal_way_win'),NULL),
('53',bmt.input_numeric(p->>'ft_card_over_under'),bmt.input_numeric(p->>'ft_card_over_win'),bmt.input_numeric(p->>'ft_card_under_win'),NULL::numeric,NULL::numeric,NULL::numeric,NULL::numeric),
('63',NULL,NULL,NULL,bmt.input_numeric(p->>'ft_card_handicap'),bmt.input_numeric(p->>'h1_card_home_win'),bmt.input_numeric(p->>'h1_card_way_win'),NULL),
('43',NULL,NULL,NULL,NULL,bmt.input_numeric(p->>'ft_euro_home'),bmt.input_numeric(p->>'ft_euro_way'),bmt.input_numeric(p->>'ft_euro_draw')),
('71',NULL,NULL,NULL,0,1,1,NULL)) v(code,over_under,over_win,under_win,handicap,home_win,way_win,draw_win)
 WHERE over_under IS NOT NULL OR handicap IS NOT NULL OR home_win IS NOT NULL;
 UPDATE bmt.bet_match_total SET user_host=owner_id WHERE match=k;
 IF edit THEN UPDATE bmt.bet_match m SET result_home=bmt.input_numeric(r->>'result_home'),result_way=bmt.input_numeric(r->>'result_way') FROM jsonb_array_elements(old_results) r WHERE m.match=k AND m.code=r->>'code'; END IF;
 RETURN jsonb_build_object('isSuccess',1,'msg','Đã lưu trận đấu.','match',k);
END $$;
CREATE OR REPLACE FUNCTION bmt.save_esport(p jsonb,actor integer) RETURNS jsonb LANGUAGE plpgsql AS $$
DECLARE k text; g jsonb; number integer:=0; edit boolean:=coalesce((p->>'edit')::boolean,false); BEGIN
 PERFORM pg_advisory_xact_lock(hashtext('bmt_esport_save'));
 PERFORM bmt.require_catalog(p->>'season',ARRAY[p->>'home',p->>'way']);
 IF p->>'home'=p->>'way' THEN RAISE EXCEPTION 'Hai đội phải khác nhau.'; END IF;
 IF jsonb_array_length(p->'games') NOT BETWEEN 1 AND 10 THEN RAISE EXCEPTION 'Nhập từ 1 đến 10 game.'; END IF;
 IF edit THEN
  PERFORM bmt.require_owner('esport',p,actor);k:=p->>'match';
  UPDATE bmt.bet_esport_match SET season=p->>'season',home=p->>'home',way=p->>'way',match_time=(p->>'match_time')::timestamp,updated_by=actor,updated_at=bmt.business_now() WHERE match_id=k;
 ELSE
  IF EXISTS(SELECT 1 FROM bmt.bet_esport_match WHERE season=p->>'season' AND home=p->>'home' AND way=p->>'way' AND match_time=(p->>'match_time')::timestamp) THEN RAISE EXCEPTION 'Đã có trận Esports này rồi.'; END IF;
  SELECT 'E'||(coalesce(max(substring(match_id FROM 2)::integer),0)+1) INTO k FROM bmt.bet_esport_match WHERE match_id~'^E[0-9]+$';
  INSERT INTO bmt.bet_esport_match(match_id,season,home,way,match_time,created_by,created_at) VALUES(k,p->>'season',p->>'home',p->>'way',(p->>'match_time')::timestamp,actor,bmt.business_now());
 END IF;
 FOR g IN SELECT * FROM jsonb_array_elements(p->'games') LOOP
  number:=number+1;
  IF EXISTS(SELECT 1 FROM bmt.bet_esport_game WHERE match_id=k AND game_no=number) THEN
   UPDATE bmt.bet_esport_game SET ou_line=bmt.input_numeric(g->>'ou_line'),ou_over_win=CASE WHEN bmt.input_numeric(g->>'ou_line') IS NOT NULL THEN coalesce(nullif(bmt.input_numeric(g->>'ou_over_win'),0),0.9) ELSE bmt.input_numeric(g->>'ou_over_win') END,ou_under_win=CASE WHEN bmt.input_numeric(g->>'ou_line') IS NOT NULL THEN coalesce(nullif(bmt.input_numeric(g->>'ou_under_win'),0),0.9) ELSE bmt.input_numeric(g->>'ou_under_win') END,hc_line=bmt.input_numeric(g->>'hc_line'),hc_home_win=CASE WHEN bmt.input_numeric(g->>'hc_line') IS NOT NULL THEN coalesce(nullif(bmt.input_numeric(g->>'hc_home_win'),0),0.9) ELSE bmt.input_numeric(g->>'hc_home_win') END,hc_way_win=CASE WHEN bmt.input_numeric(g->>'hc_line') IS NOT NULL THEN coalesce(nullif(bmt.input_numeric(g->>'hc_way_win'),0),0.9) ELSE bmt.input_numeric(g->>'hc_way_win') END,minute_line=bmt.input_numeric(g->>'minute_line'),minute_over_win=CASE WHEN bmt.input_numeric(g->>'minute_line') IS NOT NULL THEN coalesce(nullif(bmt.input_numeric(g->>'minute_over_win'),0),0.9) ELSE bmt.input_numeric(g->>'minute_over_win') END,minute_under_win=CASE WHEN bmt.input_numeric(g->>'minute_line') IS NOT NULL THEN coalesce(nullif(bmt.input_numeric(g->>'minute_under_win'),0),0.9) ELSE bmt.input_numeric(g->>'minute_under_win') END,dragon_ou_line=bmt.input_numeric(g->>'dragon_ou_line'),dragon_ou_over_win=CASE WHEN bmt.input_numeric(g->>'dragon_ou_line') IS NOT NULL THEN coalesce(nullif(bmt.input_numeric(g->>'dragon_ou_over_win'),0),0.9) ELSE bmt.input_numeric(g->>'dragon_ou_over_win') END,dragon_ou_under_win=CASE WHEN bmt.input_numeric(g->>'dragon_ou_line') IS NOT NULL THEN coalesce(nullif(bmt.input_numeric(g->>'dragon_ou_under_win'),0),0.9) ELSE bmt.input_numeric(g->>'dragon_ou_under_win') END,dragon_hc_line=bmt.input_numeric(g->>'dragon_hc_line'),dragon_hc_home_win=CASE WHEN bmt.input_numeric(g->>'dragon_hc_line') IS NOT NULL THEN coalesce(nullif(bmt.input_numeric(g->>'dragon_hc_home_win'),0),0.9) ELSE bmt.input_numeric(g->>'dragon_hc_home_win') END,dragon_hc_way_win=CASE WHEN bmt.input_numeric(g->>'dragon_hc_line') IS NOT NULL THEN coalesce(nullif(bmt.input_numeric(g->>'dragon_hc_way_win'),0),0.9) ELSE bmt.input_numeric(g->>'dragon_hc_way_win') END,first_dragon_home_win=bmt.input_numeric(g->>'first_dragon_home_win'),first_dragon_way_win=bmt.input_numeric(g->>'first_dragon_way_win'),first_dragon_tech_win=bmt.input_numeric(g->>'first_dragon_tech_win'),first_dragon_chemtech_win=bmt.input_numeric(g->>'first_dragon_chemtech_win'),first_dragon_wind_win=bmt.input_numeric(g->>'first_dragon_wind_win'),first_dragon_water_win=bmt.input_numeric(g->>'first_dragon_water_win'),first_dragon_fire_win=bmt.input_numeric(g->>'first_dragon_fire_win'),first_dragon_earth_win=bmt.input_numeric(g->>'first_dragon_earth_win'),first_home_win=bmt.input_numeric(g->>'first_home_win'),first_way_win=bmt.input_numeric(g->>'first_way_win'),third_home_win=bmt.input_numeric(g->>'third_home_win'),third_way_win=bmt.input_numeric(g->>'third_way_win'),five_home_win=bmt.input_numeric(g->>'five_home_win'),five_way_win=bmt.input_numeric(g->>'five_way_win'),ten_home_win=bmt.input_numeric(g->>'ten_home_win'),ten_way_win=bmt.input_numeric(g->>'ten_way_win'),win_home_win=bmt.input_numeric(g->>'win_home_win'),win_way_win=bmt.input_numeric(g->>'win_way_win') WHERE match_id=k AND game_no=number;
  ELSE INSERT INTO bmt.bet_esport_game(match_id,game_no,ou_line,ou_over_win,ou_under_win,hc_line,hc_home_win,hc_way_win,minute_line,minute_over_win,minute_under_win,dragon_ou_line,dragon_ou_over_win,dragon_ou_under_win,dragon_hc_line,dragon_hc_home_win,dragon_hc_way_win,first_dragon_home_win,first_dragon_way_win,first_dragon_tech_win,first_dragon_chemtech_win,first_dragon_wind_win,first_dragon_water_win,first_dragon_fire_win,first_dragon_earth_win,first_home_win,first_way_win,third_home_win,third_way_win,five_home_win,five_way_win,ten_home_win,ten_way_win,win_home_win,win_way_win) VALUES(k,number,bmt.input_numeric(g->>'ou_line'),CASE WHEN bmt.input_numeric(g->>'ou_line') IS NOT NULL THEN coalesce(nullif(bmt.input_numeric(g->>'ou_over_win'),0),0.9) ELSE bmt.input_numeric(g->>'ou_over_win') END,CASE WHEN bmt.input_numeric(g->>'ou_line') IS NOT NULL THEN coalesce(nullif(bmt.input_numeric(g->>'ou_under_win'),0),0.9) ELSE bmt.input_numeric(g->>'ou_under_win') END,bmt.input_numeric(g->>'hc_line'),CASE WHEN bmt.input_numeric(g->>'hc_line') IS NOT NULL THEN coalesce(nullif(bmt.input_numeric(g->>'hc_home_win'),0),0.9) ELSE bmt.input_numeric(g->>'hc_home_win') END,CASE WHEN bmt.input_numeric(g->>'hc_line') IS NOT NULL THEN coalesce(nullif(bmt.input_numeric(g->>'hc_way_win'),0),0.9) ELSE bmt.input_numeric(g->>'hc_way_win') END,bmt.input_numeric(g->>'minute_line'),CASE WHEN bmt.input_numeric(g->>'minute_line') IS NOT NULL THEN coalesce(nullif(bmt.input_numeric(g->>'minute_over_win'),0),0.9) ELSE bmt.input_numeric(g->>'minute_over_win') END,CASE WHEN bmt.input_numeric(g->>'minute_line') IS NOT NULL THEN coalesce(nullif(bmt.input_numeric(g->>'minute_under_win'),0),0.9) ELSE bmt.input_numeric(g->>'minute_under_win') END,bmt.input_numeric(g->>'dragon_ou_line'),CASE WHEN bmt.input_numeric(g->>'dragon_ou_line') IS NOT NULL THEN coalesce(nullif(bmt.input_numeric(g->>'dragon_ou_over_win'),0),0.9) ELSE bmt.input_numeric(g->>'dragon_ou_over_win') END,CASE WHEN bmt.input_numeric(g->>'dragon_ou_line') IS NOT NULL THEN coalesce(nullif(bmt.input_numeric(g->>'dragon_ou_under_win'),0),0.9) ELSE bmt.input_numeric(g->>'dragon_ou_under_win') END,bmt.input_numeric(g->>'dragon_hc_line'),CASE WHEN bmt.input_numeric(g->>'dragon_hc_line') IS NOT NULL THEN coalesce(nullif(bmt.input_numeric(g->>'dragon_hc_home_win'),0),0.9) ELSE bmt.input_numeric(g->>'dragon_hc_home_win') END,CASE WHEN bmt.input_numeric(g->>'dragon_hc_line') IS NOT NULL THEN coalesce(nullif(bmt.input_numeric(g->>'dragon_hc_way_win'),0),0.9) ELSE bmt.input_numeric(g->>'dragon_hc_way_win') END,bmt.input_numeric(g->>'first_dragon_home_win'),bmt.input_numeric(g->>'first_dragon_way_win'),bmt.input_numeric(g->>'first_dragon_tech_win'),bmt.input_numeric(g->>'first_dragon_chemtech_win'),bmt.input_numeric(g->>'first_dragon_wind_win'),bmt.input_numeric(g->>'first_dragon_water_win'),bmt.input_numeric(g->>'first_dragon_fire_win'),bmt.input_numeric(g->>'first_dragon_earth_win'),bmt.input_numeric(g->>'first_home_win'),bmt.input_numeric(g->>'first_way_win'),bmt.input_numeric(g->>'third_home_win'),bmt.input_numeric(g->>'third_way_win'),bmt.input_numeric(g->>'five_home_win'),bmt.input_numeric(g->>'five_way_win'),bmt.input_numeric(g->>'ten_home_win'),bmt.input_numeric(g->>'ten_way_win'),bmt.input_numeric(g->>'win_home_win'),bmt.input_numeric(g->>'win_way_win')); END IF;
 END LOOP;
 RETURN jsonb_build_object('isSuccess',1,'msg','Đã lưu trận Esports.','match_id',k);
END $$;
CREATE OR REPLACE FUNCTION bmt.save_champion(p jsonb,actor integer) RETURNS jsonb LANGUAGE plpgsql AS $$
DECLARE item jsonb; owner_id integer; edit boolean:=coalesce((p->>'edit')::boolean,false); ids integer[]:='{}'; row_id integer; BEGIN
 PERFORM pg_advisory_xact_lock(hashtext('bmt_champion_save'));
 IF jsonb_array_length(p->'details') NOT BETWEEN 1 AND 100 THEN RAISE EXCEPTION 'Nhập danh sách đội.'; END IF;
 PERFORM bmt.require_catalog(p->>'season',ARRAY(SELECT r->>'team' FROM jsonb_array_elements(p->'details') r));
 IF edit THEN
  PERFORM bmt.require_owner('champion',p,actor);
  SELECT user_host INTO owner_id FROM bmt.bet_champion WHERE season=p->>'season' AND time=(p->>'time')::timestamp LIMIT 1;
  IF EXISTS(SELECT 1 FROM bmt.bet_champion c JOIN bmt.bet_ticket_champion t ON t.id=c.id WHERE c.season=p->>'season' AND c.time=(p->>'time')::timestamp AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(p->'details') r WHERE nullif(r->>'id','')::integer=c.id AND bmt.input_numeric(r->>'rate')=c.rate_win AND r->>'team'=c.team)) THEN RAISE EXCEPTION 'Đã có vé cược, không thể xóa hoặc đổi tỷ lệ đội này.'; END IF;
 ELSE
  owner_id:=actor;IF EXISTS(SELECT 1 FROM bmt.bet_champion WHERE season=p->>'season' AND time=(p->>'time')::timestamp) THEN RAISE EXCEPTION 'Đã có nhóm chung cuộc này.'; END IF;
 END IF;
 FOR item IN SELECT * FROM jsonb_array_elements(p->'details') LOOP
  row_id:=nullif(item->>'id','')::integer;
  IF edit AND row_id IS NOT NULL THEN
   UPDATE bmt.bet_champion SET time_lock=(p->>'time_lock')::timestamp,name=p->>'name',team=item->>'team',rate_win=bmt.input_numeric(item->>'rate') WHERE id=row_id AND season=p->>'season' AND time=(p->>'time')::timestamp;
   IF NOT FOUND THEN RAISE EXCEPTION 'Đội không thuộc nhóm đã chọn.'; END IF;
  ELSE INSERT INTO bmt.bet_champion(season,time,time_lock,name,team,rate_win,user_host) VALUES(p->>'season',(p->>'time')::timestamp,(p->>'time_lock')::timestamp,p->>'name',item->>'team',bmt.input_numeric(item->>'rate'),owner_id) RETURNING id INTO row_id;
  END IF;ids:=array_append(ids,row_id);
 END LOOP;
 IF edit THEN DELETE FROM bmt.bet_champion WHERE season=p->>'season' AND time=(p->>'time')::timestamp AND NOT(id=ANY(ids)); END IF;
 RETURN jsonb_build_object('isSuccess',1,'msg','Đã lưu kèo chung cuộc.');
END $$;

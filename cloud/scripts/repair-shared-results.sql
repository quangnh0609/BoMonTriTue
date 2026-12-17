CREATE OR REPLACE FUNCTION bmt_production.save_result(kind text,p jsonb,actor integer) RETURNS jsonb LANGUAGE plpgsql AS $$
DECLARE g jsonb; number integer; item jsonb; BEGIN
 IF kind='champion' THEN
  PERFORM bmt_production.require_owner(kind,p,actor);
 END IF;
 IF NOT bmt_production.bet_check_right(actor,CASE WHEN kind='champion' THEN 'bet_champion_result' ELSE 'bet_match_result' END) THEN RAISE EXCEPTION 'Không có quyền.' USING ERRCODE='42501'; END IF;
 IF kind='football' THEN
  IF coalesce((p->>'clear')::boolean,false) THEN UPDATE bmt_production.bet_match SET result_home=NULL,result_way=NULL WHERE match=p->>'match';
  ELSE UPDATE bmt_production.bet_match SET result_home=bmt_production.input_numeric(p->>'h1_conner_home'),result_way=bmt_production.input_numeric(p->>'h1_conner_way') WHERE match=p->>'match' AND code IN('01','11');
UPDATE bmt_production.bet_match SET result_home=bmt_production.input_numeric(p->>'ft_conner_home'),result_way=bmt_production.input_numeric(p->>'ft_conner_way') WHERE match=p->>'match' AND code IN('02','12','03','13');
UPDATE bmt_production.bet_match SET result_home=bmt_production.input_numeric(p->>'h1_goal_home'),result_way=bmt_production.input_numeric(p->>'h1_goal_way') WHERE match=p->>'match' AND code IN('21','31','41');
UPDATE bmt_production.bet_match SET result_home=bmt_production.input_numeric(p->>'ft_goal_home'),result_way=bmt_production.input_numeric(p->>'ft_goal_way') WHERE match=p->>'match' AND code IN('22','32','23','33','42','43');
UPDATE bmt_production.bet_match SET result_home=bmt_production.input_numeric(p->>'h1_card_home'),result_way=bmt_production.input_numeric(p->>'h1_card_way') WHERE match=p->>'match' AND code IN('51','61');
UPDATE bmt_production.bet_match SET result_home=bmt_production.input_numeric(p->>'ft_card_home'),result_way=bmt_production.input_numeric(p->>'ft_card_way') WHERE match=p->>'match' AND code IN('52','62','53','63');

   UPDATE bmt_production.bet_match SET result_home=CASE upper(p->>'serve_result') WHEN 'H' THEN 1 WHEN 'W' THEN 0 ELSE NULL END,result_way=CASE upper(p->>'serve_result') WHEN 'H' THEN 0 WHEN 'W' THEN 1 ELSE NULL END WHERE match=p->>'match' AND code='71';
  END IF;
 ELSIF kind='esport' AND coalesce((p->>'clear')::boolean,false) THEN
  UPDATE bmt_production.bet_esport_game SET
   result_kill_home=NULL,result_kill_way=NULL,result_minute=NULL,
   result_dragon_home=NULL,result_dragon_way=NULL,result_first_dragon=NULL,
   result_first_dragon_type=NULL,result_first=NULL,result_third=NULL,
   result_five=NULL,result_ten=NULL,result_win=NULL
  WHERE match_id=p->>'match';
  IF NOT FOUND THEN RAISE EXCEPTION 'Game không tồn tại.'; END IF;
 ELSIF kind='esport' THEN
  IF jsonb_array_length(p->'games') NOT BETWEEN 1 AND 10 THEN RAISE EXCEPTION 'Danh sách game không hợp lệ.'; END IF;
  FOR g IN SELECT * FROM jsonb_array_elements(p->'games') LOOP
   number:=(g->>'game_no')::integer;
   UPDATE bmt_production.bet_esport_game SET result_kill_home=CASE WHEN g?'result_kill_home' THEN bmt_production.input_numeric(g->>'result_kill_home') ELSE result_kill_home END,result_kill_way=CASE WHEN g?'result_kill_way' THEN bmt_production.input_numeric(g->>'result_kill_way') ELSE result_kill_way END,result_minute=CASE WHEN g?'result_minute' THEN bmt_production.input_numeric(g->>'result_minute') ELSE result_minute END,result_dragon_home=CASE WHEN g?'result_dragon_home' THEN bmt_production.input_numeric(g->>'result_dragon_home') ELSE result_dragon_home END,result_dragon_way=CASE WHEN g?'result_dragon_way' THEN bmt_production.input_numeric(g->>'result_dragon_way') ELSE result_dragon_way END,result_first_dragon=CASE WHEN g?'result_first_dragon' THEN bmt_production.game_outcome(g->>'result_first_dragon',false) ELSE result_first_dragon END,result_first_dragon_type=CASE WHEN g?'result_first_dragon_type' THEN bmt_production.game_outcome(g->>'result_first_dragon_type',true) ELSE result_first_dragon_type END,result_first=CASE WHEN g?'result_first' THEN bmt_production.game_outcome(g->>'result_first',false) ELSE result_first END,result_third=CASE WHEN g?'result_third' THEN bmt_production.game_outcome(g->>'result_third',false) ELSE result_third END,result_five=CASE WHEN g?'result_five' THEN bmt_production.game_outcome(g->>'result_five',false) ELSE result_five END,result_ten=CASE WHEN g?'result_ten' THEN bmt_production.game_outcome(g->>'result_ten',false) ELSE result_ten END,result_win=CASE WHEN g?'result_win' THEN bmt_production.game_outcome(g->>'result_win',false) ELSE result_win END
   WHERE match_id=p->>'match' AND game_no=number;
   IF NOT FOUND THEN RAISE EXCEPTION 'Game không tồn tại.'; END IF;
  END LOOP;
 ELSIF kind='champion' THEN
  IF jsonb_array_length(p->'details') NOT BETWEEN 1 AND 100 THEN RAISE EXCEPTION 'Nhập kết quả đội.'; END IF;
  FOR item IN SELECT * FROM jsonb_array_elements(p->'details') LOOP
   UPDATE bmt_production.bet_champion SET result_win=(item->>'result_win')::boolean WHERE id=(item->>'id')::integer AND season=p->>'season' AND time=(p->>'time')::timestamp;
   IF NOT FOUND THEN RAISE EXCEPTION 'Đội không thuộc nhóm đã chọn.'; END IF;
  END LOOP;
 ELSE RAISE EXCEPTION 'Loại trận không hợp lệ.'; END IF;
 RETURN jsonb_build_object('isSuccess',1,'msg','Đã lưu kết quả.');
END $$;

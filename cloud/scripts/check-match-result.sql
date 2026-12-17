-- Neon SQL Editor: run the entire script together. The inner block always rolls back.
BEGIN;
SET LOCAL lock_timeout = '2s';
SET LOCAL statement_timeout = '12s';
DO $check$
DECLARE
  target text;
  member_id integer;
  context_info text;
BEGIN
  SELECT m.match,u.id INTO target,member_id
  FROM bmt_production.bet_match_total m
  CROSS JOIN LATERAL (
    SELECT id FROM bmt_production.userinfo2
    WHERE admin=0 AND user_yn=1 AND id IS DISTINCT FROM m.user_host LIMIT 1
  ) u
  WHERE EXISTS (SELECT 1 FROM bmt_production.bet_match r WHERE r.match=m.match AND r.code IN ('22','23','32','33','42','43'))
  ORDER BY m.time DESC LIMIT 1;
  IF target IS NULL THEN
    PERFORM set_config('bmt_production.result_check','No suitable match or member',true);
    RETURN;
  END IF;
  BEGIN
    PERFORM bmt_production.save_result('football',jsonb_build_object('match',target,'ft_goal_home',2,'ft_goal_way',1,'clear',false),member_id);
    RAISE EXCEPTION USING ERRCODE='ZX081', MESSAGE='Rollback successful probe';
  EXCEPTION
    WHEN SQLSTATE 'ZX081' THEN
      PERFORM set_config('bmt_production.result_check','OK - test changes rolled back',true);
    WHEN OTHERS THEN
      GET STACKED DIAGNOSTICS context_info=PG_EXCEPTION_CONTEXT;
      PERFORM set_config('bmt_production.result_check',SQLSTATE||' '||SQLERRM||' '||left(context_info,400),true);
  END;
END $check$;
SELECT current_setting('bmt_production.result_check') AS result_check;
ROLLBACK;

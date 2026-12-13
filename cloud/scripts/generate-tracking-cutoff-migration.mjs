import {readFile,writeFile} from 'node:fs/promises';
// Derive a NEW migration from the already-applied report baseline; do not edit it.
let report=await readFile('migration/neon/015-report.sql','utf8');
const opening="LANGUAGE sql STABLE SET search_path=bmt,pg_temp AS $$\nWITH args AS (";
if(!report.includes(opening))throw new Error('Report baseline opening changed; review required.');
report=report.replace(opening,()=>`LANGUAGE plpgsql STABLE SET search_path=bmt,pg_temp AS $$
DECLARE v_from timestamp(0); v_exact_esport boolean:=coalesce((p->>'exactEsportMatch')::boolean,false); v_exact_football boolean:=coalesce((p->>'exactFootballMatch')::boolean,false);
BEGIN
 v_from:=greatest(coalesce(bmt.parse_report_datetime(p->>'df'),bmt.tracking_cutoff()),bmt.tracking_cutoff());
 IF v_exact_esport AND (coalesce(p->>'match','')='' OR coalesce((p->>'isChampion')::boolean,false) OR coalesce(p->>'type','0')<>'0') THEN RAISE EXCEPTION 'Exact esports mode requires a match and detail output.'; END IF;
 IF v_exact_football AND (coalesce(p->>'match','')='' OR coalesce((p->>'isChampion')::boolean,false) OR coalesce(p->>'type','0')<>'0' OR v_exact_esport) THEN RAISE EXCEPTION 'Exact football mode requires a match, detail output and no esports mode.'; END IF;
 RETURN QUERY WITH args AS (`);
const oldFrom="greatest(coalesce(nullif(p->>'df','')::timestamp,timestamp '2026-07-20 12:00:00'),timestamp '2026-07-20 12:00:00') df,";
if(!report.includes(oldFrom))throw new Error('Report baseline cutoff changed; review required.');
report=report.replace(oldFrom,'v_from df,');
const oldSearch="AND (a.match_filter='' OR (s.kind IN('football','esport') AND (s.match=a.match_filter OR s.home||' vs '||s.way ILIKE '%'||a.match_filter||'%')))";
if(!report.includes(oldSearch))throw new Error('Report search baseline changed; review required.');
report=report.replace(oldSearch,`AND (NOT v_exact_esport OR s.kind='esport') AND (NOT v_exact_football OR s.kind='football')
 AND CASE WHEN v_exact_esport OR v_exact_football THEN s.match=a.match_filter
 ELSE (a.match_filter='' OR (s.kind IN('football','esport') AND (s.match=a.match_filter OR s.home||' vs '||s.way ILIKE '%'||a.match_filter||'%'))) END`);
report=report.replace(/\$\$;\s*$/,()=>';\nEND;\n$$;\n');
const helpers=`-- Latest history ID wins, even when its cutoff moves backwards.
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

`;
await writeFile('migration/neon/061-tracking-cutoff-report.sql',helpers+report);
console.log('Generated a new migration for tracking history and exact-match reports.');

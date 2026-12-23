-- The web keeps the four original statuses. Skill milestones are separate
-- from user content and belong to the revision on which they were recorded.
ALTER TABLE bmt.development_note
 ADD COLUMN progress jsonb NOT NULL DEFAULT '[]'::jsonb
 CHECK (jsonb_typeof(progress)='array');

CREATE FUNCTION bmt.advance_note(note_id integer, expected_revision integer, next_stage text)
RETURNS bmt.development_note LANGUAGE plpgsql AS $$
DECLARE
 item bmt.development_note;
 previous_stage text;
 title text;
BEGIN
 SELECT * INTO item FROM bmt.development_note WHERE id=note_id FOR UPDATE;
 IF NOT FOUND OR item.revision IS DISTINCT FROM expected_revision THEN
   RAISE EXCEPTION 'Ghi chú đã thay đổi hoặc bị xóa. Đọc lại trước khi tiếp tục.';
 END IF;
 IF item.status IN ('Hoàn thành','Hủy') THEN
   RAISE EXCEPTION 'Ghi chú đã đóng.';
 END IF;
 -- A manual edit/status change invalidates previous decisions, retaining the log.
 IF (item.progress->-1->>'revision')::integer=item.revision THEN
   previous_stage:=item.progress->-1->>'stage';
 END IF;
 SELECT label INTO title FROM (VALUES
   ('received', 'B1 · Đã tiếp nhận', ARRAY['']),
   ('analysis', 'B2 · Đang phân tích', ARRAY['received','review','blocked']),
   ('review', 'B2 · Chờ chốt phương án', ARRAY['analysis','coding','testing']),
   ('coding', 'B3 · Đang viết mã', ARRAY['review','testing']),
   ('testing', 'B3 · Đang kiểm thử', ARRAY['coding']),
   ('blocked', 'B3 · Cần xử lý thêm', ARRAY['coding','testing']),
   ('ready', 'B4 · Chờ triển khai', ARRAY['testing']),
   ('deploying', 'B4 · Đang triển khai', ARRAY['ready','deploy_failed']),
   ('deploy_failed', 'B4 · Triển khai chưa thành công', ARRAY['deploying']),
   ('done', 'B4 · Đã triển khai', ARRAY['ready','deploying','deploy_failed'])
 ) AS transition(stage,label,sources)
 WHERE stage=next_stage AND coalesce(previous_stage,'')=ANY(sources);
 IF title IS NULL THEN RAISE EXCEPTION 'Không thể chuyển bước. Đọc lại tiến độ ghi chú.'; END IF;

 UPDATE bmt.development_note SET
   status=CASE WHEN next_stage='done' THEN 'Hoàn thành' ELSE 'Đang xử lý' END,
   revision=revision+1,
   progress=progress||jsonb_build_array(jsonb_build_object(
     'stage',next_stage,'label',title,'at',bmt.business_now(),'revision',revision+1))
 WHERE id=note_id RETURNING * INTO item;
 RETURN item;
END $$;
-- Only the migration owner runs the local helper. No web endpoint advances a skill.
REVOKE EXECUTE ON FUNCTION bmt.advance_note(integer,integer,text) FROM PUBLIC;

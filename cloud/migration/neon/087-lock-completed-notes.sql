-- Check the prior state so both manual completion and advance_note('done') can finish.
CREATE FUNCTION bmt.reject_completed_note_change()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 RAISE EXCEPTION 'Yêu cầu đã hoàn thành. Không thể sửa, xóa hoặc đổi trạng thái.'
   USING ERRCODE='42501';
END $$;

CREATE TRIGGER lock_completed_notes
 BEFORE UPDATE OR DELETE ON bmt.development_note
 FOR EACH ROW WHEN (OLD.status = 'Hoàn thành')
 EXECUTE FUNCTION bmt.reject_completed_note_change();

CREATE FUNCTION bmt.require_note_admin()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF NOT EXISTS (SELECT 1 FROM bmt.userinfo2 WHERE id=NEW.author_id AND admin=1 AND user_yn=1) THEN
   RAISE EXCEPTION 'Chỉ quản trị viên được thêm yêu cầu.' USING ERRCODE='42501';
 END IF;
 RETURN NEW;
END $$;

CREATE TRIGGER admin_note_create BEFORE INSERT ON bmt.development_note
 FOR EACH ROW EXECUTE FUNCTION bmt.require_note_admin();

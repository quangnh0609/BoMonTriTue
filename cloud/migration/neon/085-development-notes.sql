CREATE TABLE bmt.development_note (
 id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 author_id integer NOT NULL,
 author_name text NOT NULL,
 created_at timestamp without time zone NOT NULL DEFAULT bmt.business_now(),
 content text NOT NULL CHECK (length(btrim(content)) BETWEEN 1 AND 4000),
 status text NOT NULL DEFAULT 'Tạo mới' CHECK (status IN ('Tạo mới','Đang xử lý','Hoàn thành','Hủy')),
 revision integer NOT NULL DEFAULT 1
);

-- Take identity, creation time and privileges from the authenticated actor.
CREATE OR REPLACE FUNCTION bmt.change_note(op text, p jsonb, actor integer)
RETURNS bmt.development_note LANGUAGE plpgsql AS $$
DECLARE
 author text;
 item bmt.development_note;
 manager boolean;
BEGIN
 SELECT coalesce(nullif(btrim(comment),''),name),admin=1 INTO author,manager
 FROM bmt.userinfo2 WHERE id=actor AND user_yn=1;
 IF author IS NULL THEN RAISE EXCEPTION 'Tài khoản không hợp lệ.' USING ERRCODE='42501'; END IF;
 IF op='note-create' THEN
   INSERT INTO bmt.development_note(author_id,author_name,content)
   VALUES(actor,author,btrim(p->>'content')) RETURNING * INTO item;
   RETURN item;
 END IF;
 SELECT * INTO item FROM bmt.development_note WHERE id=(p->>'id')::integer FOR UPDATE;
 IF NOT FOUND OR item.revision IS DISTINCT FROM (p->>'revision')::integer THEN
   RAISE EXCEPTION 'Ghi chú đã thay đổi hoặc bị xóa. Hãy tải lại danh sách.';
 END IF;
 IF manager IS NOT TRUE AND (op='note-status' OR item.author_id<>actor OR item.status<>'Tạo mới') THEN
   RAISE EXCEPTION 'Bạn không có quyền thay đổi ghi chú này.' USING ERRCODE='42501';
 END IF;
 IF op='note-delete' THEN
   DELETE FROM bmt.development_note WHERE id=item.id;
 ELSIF op='note-edit' THEN
   UPDATE bmt.development_note SET content=btrim(p->>'content'),revision=revision+1 WHERE id=item.id RETURNING * INTO item;
 ELSIF op='note-status' THEN
   UPDATE bmt.development_note SET status=p->>'status',revision=revision+1 WHERE id=item.id RETURNING * INTO item;
 ELSE
   RAISE EXCEPTION 'Thao tác không hợp lệ.';
 END IF;
 RETURN item;
END $$;

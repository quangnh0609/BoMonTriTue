# Bàn giao hiện tại

## Tiến độ Yêu cầu qua Codex Cloud

Trên nhánh `cloud/vercel-neon`, bản `568a837` đã bỏ các nút gửi GitHub Actions và đường gọi cũ. Bản `d2d75d8` cập nhật [quy trình](../cloud/docs/note-cloud.md) và [skill](../cloud/skills/bmt-notes/SKILL.md). Quản trị viên sao chép prompt từ [trang Yêu cầu](../cloud/app/notes-panel.tsx) để dán vào Codex Cloud.

- Vercel đã phục vụ [API tiến độ](../cloud/app/api/note-progress/route.ts). Neon đã áp dụng [migration 089](../cloud/migration/neon/089-note-progress-access.sql). Môi trường BoMonTriTue đã lưu khóa HTTP theo tên miền, giới hạn Git trong repo này và giữ chế độ riêng tư.
- TypeScript và bản build đạt. Cả 35 kiểm thử đều qua. Đã kiểm tra giao diện mobile và desktop bằng dữ liệu giả, ghi thử trên Neon rồi hoàn tác, kiểm tra quyền và đọc theo ID qua Vercel.
- Trên production, trang trả 200 với prompt mới, API thiếu khóa trả 401, API cũ trả 404. Chưa xác minh lệnh chạy từ phiên Codex Cloud mới. Người dùng chọn tự thử trên điện thoại.

Xem [việc tiếp theo](TODO.md).

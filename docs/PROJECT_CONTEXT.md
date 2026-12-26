# Bộ Môn Trí Tuệ

Ứng dụng quản lý trận đấu, kèo, vé, kết quả và báo cáo theo tài khoản. Kho này chứa hai phiên bản web. Codex Cloud và Desktop đều có thể làm việc với cả hai.

- [cloud/](../cloud/README.md) chứa ứng dụng Next.js và tài liệu chuyển dữ liệu sang PostgreSQL.
- [iis/](../iis/README.md) chứa bản ASP.NET Web Forms dùng SQL Server để đối chiếu nghiệp vụ và giao diện.

- [Yêu cầu và tiến độ](../cloud/docs/note-cloud.md) hỗ trợ xử lý từ Codex Cloud trên điện thoại. Mã nguồn và hướng dẫn nằm trong repo. Khóa HTTP thuộc môi trường riêng của người dùng.

## Chuyển thiết bị

1. Ở máy gửi, kiểm tra thay đổi và [tiến độ](PROGRESS.md), commit cùng mã rồi push lên nhánh đã chọn. Ghi lại mã commit bằng `git rev-parse --short HEAD`.
2. Ở máy nhận, kiểm tra `git status -sb`. Giữ lại công việc cục bộ trước khi đổi nhánh. Nếu đang ở nhánh sạch có upstream đúng, chạy `git pull --ff-only`. Nếu hai nhánh đã phân kỳ, xem lịch sử trước khi tích hợp.
3. Kiểm tra `git log -5 --oneline` để xác nhận đã nhận bản bàn giao. Mở phiên Codex tại gốc repo và yêu cầu “Đọc tiến độ và tiếp tục việc đang dở”.

Git chỉ chuyển nội dung đã đưa lên remote. Cấu hình môi trường riêng và lịch sử chat không đi kèm.

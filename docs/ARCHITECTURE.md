# Kiến trúc

Cloud gửi tối đa 200 vé qua ticket-delete-many. Một câu SQL gọi bmt.ticket_command cho từng vé để kiểm tra quyền và hoàn tác cả nhóm khi có lỗi. Giao diện loại khoản thanh toán và chỉ chọn trong trang hiện tại.

Cloud dùng app/pull-to-refresh.tsx bắt thao tác cảm ứng trên main ở đầu vùng cuộn. Workspace tải dữ liệu nền và chờ vé Trang chủ nếu đã hiển thị. Yêu cầu và Cài đặt dùng API riêng.

Bảng xếp hạng Cloud dùng cloud/lib/standings.ts đọc vbet_ticket_settled từ tracking_cutoff(), cộng khoản Làm phép chưa thanh toán vào Số dư người chơi và ghi số đối ứng cho nhà cái. Lãi/Lỗ chỉ tính vé cược. Báo cáo vé vẫn dùng bet_ticket_result.

- **Cloud** dùng Next.js, React và TypeScript trên Vercel. Bắt đầu từ giao diện trong `cloud/app/`, lần theo route trong `cloud/app/api/`, logic trong `cloud/lib/` và các thay đổi SQL trong `cloud/migration/neon/`. Cơ sở dữ liệu là Neon PostgreSQL, schema mặc định `bmt`. Production dùng `bmt_production`.
- **IIS** dùng trang ASPX, control ASCX và mã máy chủ trong `iis/App_Code/`. Xem [đối chiếu giao diện](../cloud/UI-PARITY.md) khi chuyển màn hình.
- **Yêu cầu** dùng [quy trình Codex Cloud](../cloud/docs/note-cloud.md). Quản trị viên dán prompt có ID và phiên bản vào Codex. [Helper](../cloud/skills/bmt-notes/scripts/notes.mjs) gọi `POST /api/note-progress` qua HTTPS. [Máy chủ](../cloud/lib/note-progress-api.ts) xác thực khóa riêng, giới hạn một ID mỗi lệnh và dùng `advance_note` để kiểm tra phiên bản cùng thứ tự mốc trong Neon. Trang Yêu cầu đọc lại lịch sử từ cơ sở dữ liệu.

Tra [bản đồ mã nguồn](../cloud/CODEMAP.md) để tìm luồng cụ thể. Trong thư mục cloud/ với Node.js 24, dùng `npm ci` khi cần cài phụ thuộc, `npm run typecheck` để kiểm tra kiểu và `npm test` để chạy bộ kiểm thử.

- Luồng bmt-notes trong chat đi từ review qua một lần chốt đến coding, testing, ready rồi triển khai và xác minh. API Cloud ghi từng ID qua bmt.advance_note, bao gồm deploying, deploy_failed và done.

## Điều hướng từ màn hình chính
Trong chế độ standalone, workspace lưu bmtSection vào history.state và đọc lại khi popstate để giữ URL khởi chạy. Trình duyệt thông thường vẫn dùng đường dẫn .aspx.

# Kiến trúc

- **Cloud** dùng Next.js, React và TypeScript trên Vercel. Bắt đầu từ giao diện trong `cloud/app/`, lần theo route trong `cloud/app/api/`, logic trong `cloud/lib/` và các thay đổi SQL trong `cloud/migration/neon/`. Cơ sở dữ liệu là Neon PostgreSQL, schema `bmt`.
- **IIS** dùng trang ASPX, control ASCX và mã máy chủ trong `iis/App_Code/`. Xem [đối chiếu giao diện](../cloud/UI-PARITY.md) khi chuyển màn hình.
- **Yêu cầu** có [quy trình GitHub Actions riêng](../cloud/docs/note-cloud.md). Trạng thái chạy trên web độc lập với bàn giao qua Git.

Tra [bản đồ mã nguồn](../cloud/CODEMAP.md) để tìm luồng cụ thể. Trong thư mục cloud/ với Node.js 24, dùng `npm ci` khi cần cài phụ thuộc, `npm run typecheck` để kiểm tra kiểu và `npm test` để chạy bộ kiểm thử.

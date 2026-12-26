# Cập nhật tiến độ từ Codex Cloud

Trên [Yêu cầu](https://bo-mon-tri-tue.vercel.app/notes.aspx), quản trị viên bấm **Sao chép prompt**. Trong ChatGPT trên điện thoại, mở Codex, chọn Cloud và môi trường **BoMonTriTue** rồi dán prompt. Theo dõi kết quả trong cuộc trò chuyện. Trang Yêu cầu cập nhật khi trở lại tab hoặc sau tối đa 30 giây lúc trang đang mở, trừ khi đang sửa hoặc lưu.

## Cách hoạt động

Helper trong [skill bmt-notes](../skills/bmt-notes/SKILL.md) chọn HTTPS khi có `BMT_NOTES_TOKEN`, còn máy cục bộ vẫn có thể dùng cấu hình Neon trong `.env.local`. Mỗi lệnh qua HTTPS chỉ xử lý một ID. Website kiểm tra quyền, thứ tự bước và revision hiện tại trước khi ghi vào Neon. Khi phiên bản thay đổi, đọc lại và chờ xác nhận nếu nội dung đã đổi. Hủy hoặc hoàn thành sẽ khóa ghi tiến độ qua API.

Môi trường cloud được phép ghi đến **Chờ triển khai**. Giới hạn này áp dụng cho API ghi tiến độ. Với skill trong chat, quản trị viên chốt phương án một lần để Codex tự viết mã, kiểm thử và triển khai nếu có quyền trên môi trường đích. Khi chỉ có API này, quản trị viên cập nhật các mốc sau đó trên web. Chỉ đánh dấu **Hoàn thành** khi đã kiểm tra bản chạy thật. Gửi prompt tự nó chưa tạo một mốc mới. Mốc chỉ xuất hiện sau khi Codex chạy helper và website xác nhận.

## Cấu hình và kiểm tra

- Dùng repo `quangnh0609/BoMonTriTue`, nhánh `cloud/vercel-neon`, thư mục `cloud`, Node.js 24. Đặt môi trường ở chế độ **Only me** và giới hạn Git vào repo này.
- Website Vercel Production dùng schema `bmt_production` có migration 085–087 và 089. Tài khoản web cần đọc bảng `note_progress_access`, `development_note` và thực thi `advance_note`. Migration 089 chỉ tạo bảng mã băm, không cấp quyền. Chạy riêng bằng `node --env-file=.env.local --env-file=.env.neon.local scripts/apply-neon-business.mjs --note-progress-access`.
- Tạo khóa ngẫu nhiên 32 byte, mã hóa base64url không đệm và thêm tiền tố `bmt_`. Chỉ lưu SHA-256 dạng hex của toàn bộ chuỗi trong cột `token_sha256` của dòng duy nhất ở bảng `note_progress_access`. Dùng tham số SQL và không ghi khóa vào lệnh, nhật ký, prompt hay repo.
- Lưu khóa trong [HTTP secrets](https://learn.chatgpt.com/docs/environments/cloud-environments) của môi trường với tên `BMT_NOTES_TOKEN` và tên miền duy nhất `bo-mon-tri-tue.vercel.app`. Lưu cho phiên sau rồi mở phiên mới. Chạy `node skills/bmt-notes/scripts/notes.mjs check` từ thư mục cloud. Mong đợi `progressAvailable` bằng true. Không đưa DATABASE_URL hoặc SESSION_SECRET vào Codex.
- Để ngừng quyền ngay, đặt `enabled=false` cho dòng khóa và xóa HTTP secret khỏi môi trường. Thay khóa bằng cách thay mã băm, cập nhật HTTP secret và kiểm tra lại trên phiên mới. Chỉ chạy mã tin cậy trong môi trường có quyền này.

Website không còn gửi workflow tới kho phụ. API cũ đã ngừng hoạt động. Các bản ghi lịch sử vẫn được giữ. Không cần chạy migration 088 để dùng API tiến độ mới.

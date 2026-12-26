# Việc tiếp theo

## Xác nhận trên điện thoại

- [ ] Người dùng tự mở tác vụ Cloud mới trong môi trường BoMonTriTue và yêu cầu chạy `node skills/bmt-notes/scripts/notes.mjs check` từ thư mục `cloud`. Kết quả mong đợi là `progressAvailable: true`. Không tự gửi tác vụ thay người dùng.
- [ ] Khi người dùng thực sự xử lý yêu cầu, đối chiếu mốc mới trên website. Trang làm mới khi quay lại tab hoặc sau khoảng 30 giây khi không sửa hay lưu. Không ghi thử vào yêu cầu thật.
- Nếu có lỗi, kiểm tra phiên mới dùng đúng nhánh, HTTP secret và tên miền theo [hướng dẫn](../cloud/docs/note-cloud.md). Không in khóa hoặc thông tin kết nối. Nếu không xác nhận được lần ghi, đọc lại revision trước khi thử tiếp.

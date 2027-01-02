# Việc tiếp theo

- [ ] Thử xóa nhiều vé trên Neon thử nghiệm, kiểm tra hoàn tác khi một vé đã khóa và tổng tiền trong cửa sổ trận.
- [ ] Kiểm tra đổi cửa trên Chép bài và tổng tiền ở điện thoại thật sau triển khai.
- [ ] Kiểm tra vị trí Xỉu và Tài trong popup nhập vé bóng đá và Esport trên điện thoại.
- [ ] Kiểm tra form Cược và nút Sửa, Xóa trên Trận đấu và Esport với thành viên thường, chủ trận và quản trị viên.
- [ ] Xác minh hết kéo giãn ở đầu danh sách và vẫn cuộn được ở giữa, khi mở popup và mất mạng trên iOS và Android thật, cả trình duyệt và PWA.
- [ ] Khi triển khai biểu tượng, kiểm tra hình bộ não và bóng sau khi thêm lại trên iOS và Android.
- [ ] Sau triển khai, thêm lại web vào màn hình chính iPhone, thử chuyển menu nhanh, menu Thêm và quay lại, kiểm tra thanh URL vẫn ẩn.

- [ ] So sánh kèo Esport ở Trang chủ và danh sách trên điện thoại thật khi trận có nhiều game.
- [ ] Đối chiếu thẻ BO x trên điện thoại thật với hai mốc đã nhập.
- [ ] Kiểm tra bàn phím thiết bị thật với popup Cược, đặc biệt khi nhập số dài trên mobile.
- [ ] Trên điện thoại thật, kiểm tra chọn cả trận và bàn phím khi nhập số dài ở Chép bài và phần chân hộp thoại khi sửa dữ liệu.
- [ ] Khi phát hành, kiểm tra thanh công cụ và sáu nút trên điện thoại thật, màu dòng người chơi và dòng trận cùng việc ẩn Phế trên trang Vé cược.

- [ ] Đối chiếu bảng vé nhiều chữ số trên điện thoại thật và các trận Esport có kèo đã bỏ mốc nhưng còn tỷ lệ mặc định.

- [ ] Kiểm tra thao tác vuốt thanh kéo menu Thêm trên Safari iOS và Chrome Android với tài khoản quản trị.

- [ ] Đối chiếu khoảng trống dưới thanh điều hướng trên iPhone có vùng an toàn và bàn phím Android khi nhập vé.

- [ ] Khi phát hành Dark Glass, kiểm tra bàn phím ảo trên điện thoại thật và đăng nhập thành công trên PC.

- [x] #10 Kiểm thử lọc từng chỉ tiêu, đổi trực tiếp, bỏ lọc và tải lại. Khi phát hành, chạy lại ranking.spec.ts trên Production với API giả lập.

- [x] #9 Kiểm tra hai thanh mỗi người, giá trị âm, dương, 0, dữ liệu trống và chuyển chế độ bảng. Khi phát hành, đối chiếu giao diện trên Vercel Production.

- [x] Đã đối chiếu Số dư với báo cáo tổng hợp Neon khi có khoản Làm phép chưa thanh toán trong kỳ.

- [ ] #8 Xác minh bản Vercel, danh sách Primeira Liga và lọc trận trên Production. Giao diện Kèo đấu mở API-Football trực tiếp.

- [ ] Khi phát hành thay đổi Cài đặt, kiểm tra lại hai bảng bằng settings-smoke.mjs trên Production.

- [ ] Kiểm tra họ tên, đổi giao diện, đăng xuất trên bản thật.

- [ ] Sau khi phát hành, kiểm tra prompt mới từ trang Yêu cầu trong một phiên Cloud có HEAD cũ, đối chiếu SHA trước khi ghi tiến độ.

- [ ] #5 kiểm tra mục mốc theo dõi trong Cài đặt sau khi Vercel cập nhật Production.

## Xác nhận trên điện thoại

- [ ] Người dùng tự mở tác vụ Cloud mới trong môi trường BoMonTriTue và yêu cầu chạy `node skills/bmt-notes/scripts/notes.mjs check` từ thư mục `cloud`. Kết quả mong đợi là `progressAvailable: true`. Không tự gửi tác vụ thay người dùng.
- [ ] Khi người dùng thực sự xử lý yêu cầu, đối chiếu mốc mới trên website. Trang làm mới khi quay lại tab hoặc sau khoảng 30 giây khi không sửa hay lưu. Không ghi thử vào yêu cầu thật.
- Nếu có lỗi, kiểm tra phiên mới dùng đúng nhánh, HTTP secret và tên miền theo [hướng dẫn](../cloud/docs/note-cloud.md). Không in khóa hoặc thông tin kết nối. Nếu không xác nhận được lần ghi, đọc lại revision trước khi thử tiếp.

## BMT #3

- [ ] Khi được phép triển khai #3, áp dụng 090-admin-note-create.sql bằng scripts/apply-neon-business.mjs --admin-note-create trong cloud với đúng BMT_SCHEMA. Triển khai ứng dụng và xác minh menu, quyền tạo của hai vai trò trước khi đóng yêu cầu.

Ở lần xử lý tiếp theo, kiểm tra thông báo phạm vi trước khi chốt và đối chiếu trạng thái web với bản thực tế sau triển khai.

## BMT #4

- [ ] Sau khi triển khai, kiểm tra trên trang chủ bằng tài khoản chưa có lựa chọn, đổi sang bảng rồi tải lại để xác nhận chế độ được giữ nguyên. Không cần migration.

## API tiến độ sau ready

- [ ] Sau khi Vercel cập nhật API, đọc lại #4 và xác minh bản đang chạy trước khi ghi done nếu yêu cầu vẫn mở. Không triển khai lại riêng #4 để cập nhật tiến độ.

# Đối chiếu giao diện IIS

Các màn hình đã chuyển: đăng nhập, Trang chủ, Trận đấu, Esport, Kèo chung cuộc, Vé cược, Chép bài, Phép thuật, Đội, Mùa giải và Cài đặt. Điều hướng giữ các URL `.aspx`, tải lại trang và nút quay lại của trình duyệt.

`app/workspace.tsx` dựng bố cục, bảng kèo, bộ lọc và cửa sổ thao tác. `app/legacy-panels.tsx` dựng sổ vé, thanh toán và cài đặt. `app/legacy-editors.tsx` dựng nhập vé, kết quả bóng đá, các tab Game/BO x và kèo chung cuộc. `app/web-import-dialog.tsx` dựng quy trình theo `WebMatchDialogs.html` và `Scripts/web-match-import.js`: Lấy từ web → Kèo đấu / Kết quả. Kèo đấu đi thẳng API-Football (IIS đặt `allowSourceSelection=false`), chọn ngày và giải, chọn trận, xem bảng Hiệp 1/Cả trận có Rate, rồi đối chiếu các tên chưa nhận diện. Đối chiếu có tạo mã mới hoặc tìm/chọn danh mục có sẵn; tên API được ghi lại khi tạo thành công. Kết quả tự tải danh sách và hiển thị phản hồi ngay trên từng trận.

Đội/giải/Home/Way có tìm kiếm mã và tên. Bộ chọn kèo có 801 mức từ -100 đến 100, bước 0.25, bảy dòng và hỗ trợ bàn phím. Ô số kiểm tra ký tự, khoảng và bước; số tiền thanh toán giữ đúng đơn vị khi sửa. Mobile dùng chữ nhập liệu tối thiểu 16px và viewport ngăn zoom khi focus.

## Kiểm chứng

- `npm test`: nghiệp vụ PostgreSQL trên PGlite, Game/BO x giữ số game, tự hoàn tất kết quả và chuyển đổi dữ liệu nhà cung cấp.
- `npm run typecheck` và `npm run build`.
- `node scripts/full-parity-smoke.mjs`: API giả, mười màn hình desktop/mobile; nhập vé, in, nhập web, kết quả, copy Game 1, thanh toán, danh mục, quản trị mật khẩu, tải lại URL và quay lại. Ảnh tại `test-results/parity/`.
- `node scripts/input-controls-smoke.mjs`: tìm kiếm, chọn kèo, nhập số và mobile; API giả.
- `UI_TEST_ORIGIN` chọn URL cho các bài kiểm tra giao diện. `scripts/ui-smoke-test.mjs` dùng phiên local và truy vấn Neon chỉ đọc; không lưu dữ liệu nghiệp vụ.

Các bài giả lập không gọi nhà cung cấp thật. Chưa xác nhận pixel tuyệt đối của mọi trạng thái trên IIS, hoặc kiểm tra trực tiếp việc tiêu thụ quota API bên ngoài. Chưa triển khai bản sửa lên máy chủ cloud.

## Hai migration chờ phê duyệt

1. `migration/neon/070-explicit-game-numbers.sql`: thay hàm lưu Esport để giữ số Game/BO x khi chỉ nhập một số tab.
2. `migration/neon/071-web-import-receipts.sql`: thêm bảng biên nhận để chống tạo trùng trận từ web.

Bộ duyệt tự động đã từ chối áp dụng vào Neon schema `bmt` vì phạm vi cập nhật database chưa được người dùng phê duyệt rõ. Hai file chưa được áp dụng trong công việc đối chiếu UI này. Ứng dụng trả thông báo chờ kích hoạt cho thao tác cần các migration, tránh lưu sai số game hoặc nhập trùng trận. Các migration đã được kiểm tra trong database giả lập; không sửa vé hay kết quả hiện có.

## Điều chỉnh bố cục và nhập cược

Trang chủ chỉ hiển thị Cái, Giải, Home vs Way, thời gian và nút Cược trong danh sách sắp tới. Trên desktop vùng này giới hạn theo chiều cao màn hình; trên mobile cao 450px, cuộn bên trong. Không tải bảng kèo/chi tiết Esport từ các thẻ trang chủ.

Màu dòng Cược/Chép bài dùng quy tắc IIS: H1 Lavender, FT LightYellow, H2 và giao bóng LightSkyBlue; Esport Game lẻ Lavender, Game chẵn LightYellow. Kèo chấp hiển thị hai chữ số thập phân, giữ dấu cộng/trừ. Các popup chia riêng nội dung cuộn và thanh hành động cố định, kể cả wizard lấy web và đổi mật khẩu.

Bài `full-parity-smoke.mjs` dùng 40 trận và 63 dòng cược giả để kiểm tra giới hạn chiều cao, màu dòng, định dạng và vị trí nút trên desktop/mobile; không ghi dữ liệu thật.

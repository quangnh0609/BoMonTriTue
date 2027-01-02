# Quyết định và lý do

- Kéo xuống 70px trên mobile gọi API của màn hình hiện tại để giữ bộ lọc và dữ liệu khi lỗi kết nối.
- Dùng chung EsportDetails giữa Trang chủ và danh sách để cùng lọc kèo. Nút Cược Esport theo trạng thái như bóng đá, máy chủ tiếp tục xác thực quyền lưu.
- Danh sách Esport chỉ hiện mốc BO x, ẩn tỷ lệ Tài, Xỉu và hai đội để tránh nhầm tỷ lệ với kèo riêng.
- Chép bài xếp hai vé có sẵn trong cùng trận cạnh nhau để giảm cuộn trên mobile. Vé lẻ chiếm cả hàng, không tạo thêm cửa đối diện.
- Popup Cược dùng hai cột để so sánh hai cửa cùng kèo. Với 1X2 đặt Hòa ở hàng riêng để đủ ba lựa chọn.
- Chép bài chỉ cộng các vé đã chọn vào tổng ở chân màn hình để người dùng đối chiếu trước khi gửi. Giữ tiêu đề hộp thoại và bỏ tiêu đề trang trùng với điều hướng.
- Giữ Vé cược dạng bảng trên PC và mobile để so sánh nhiều dòng, bỏ hiển thị Phế trên trang Vé cược cho mọi tài khoản. Ba trang Trận đấu, Esport và Vé cược dùng trạng thái điều hướng thay cho tiêu đề trang.

- Bỏ thanh tiêu đề chung để tăng diện tích nội dung. Tài khoản và giao diện nằm cuối sidebar PC hoặc đầu menu Thêm trên mobile. Đăng xuất tách khỏi các nút chuyển trang để hạn chế bấm nhầm.

- Trang chủ dùng hai cột từ 1024 px để so sánh trận và xếp hạng. Dưới ngưỡng này dùng thanh điều hướng dưới để dễ thao tác bằng một tay, gom các mục còn lại vào Thêm theo quyền.

- Skill bmt-notes gộp quyền triển khai vào lần chốt phương án để tránh hỏi hai lần cho cùng phạm vi. Phải nêu đích triển khai trước khi chốt.

- **Bàn giao qua Git.** Lưu trạng thái công việc cùng mã để phiên mới trên thiết bị khác tiếp tục được mà không cần lịch sử chat. Dùng đường dẫn tương đối để hỗ trợ cả Windows và Linux.
- **Tài liệu chuyên môn ở cạnh mã.** Giữ hướng dẫn Next.js và bản đồ mã nguồn trong cloud/ để tránh phải đồng bộ nhiều bản sao.
- **Phân quyền của ứng dụng cloud.** Theo [README](../cloud/README.md), máy chủ xác định tài khoản qua cookie HttpOnly đã ký và kiểm tra quyền trong cơ sở dữ liệu. Cách này tránh phụ thuộc vào ID hoặc quyền admin do trình duyệt gửi lên.
- **Giới hạn quyền của Codex Cloud.** Website giữ kết nối Neon. Codex Cloud chỉ gọi API của website bằng khóa HTTP riêng để đọc từng yêu cầu và ghi đến mốc Hoàn thành sau xác minh. Cách này tránh chia sẻ mật khẩu Neon, tách quyền ghi tiến độ khỏi quyền phát hành và cho phép thu hồi khóa độc lập. Bên gọi chịu trách nhiệm xác minh bản thật trước khi xác nhận done.

# Quyết định và lý do

- Skill bmt-notes gộp quyền triển khai vào lần chốt phương án để tránh hỏi hai lần cho cùng phạm vi. Phải nêu đích triển khai trước khi chốt.

- **Bàn giao qua Git.** Lưu trạng thái công việc cùng mã để phiên mới trên thiết bị khác tiếp tục được mà không cần lịch sử chat. Dùng đường dẫn tương đối để hỗ trợ cả Windows và Linux.
- **Tài liệu chuyên môn ở cạnh mã.** Giữ hướng dẫn Next.js và bản đồ mã nguồn trong cloud/ để tránh phải đồng bộ nhiều bản sao.
- **Phân quyền của ứng dụng cloud.** Theo [README](../cloud/README.md), máy chủ xác định tài khoản qua cookie HttpOnly đã ký và kiểm tra quyền trong cơ sở dữ liệu. Cách này tránh phụ thuộc vào ID hoặc quyền admin do trình duyệt gửi lên.
- **Giới hạn quyền của Codex Cloud.** Website giữ kết nối Neon. Codex Cloud chỉ gọi API của website bằng khóa HTTP riêng để đọc từng yêu cầu và ghi đến mốc Chờ triển khai. Cách này tránh chia sẻ mật khẩu Neon, tách quyền ghi tiến độ khỏi quyền phát hành và cho phép thu hồi khóa độc lập. Khi chốt cả triển khai trong chat, quản trị viên chỉ cần cập nhật các mốc sau ready nếu skill thiếu quyền ghi.

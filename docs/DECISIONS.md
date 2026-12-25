# Quyết định và lý do

- **Bàn giao qua Git.** Lưu trạng thái công việc cùng mã để phiên mới trên thiết bị khác tiếp tục được mà không cần lịch sử chat. Dùng đường dẫn tương đối để hỗ trợ cả Windows và Linux.
- **Tài liệu chuyên môn ở cạnh mã.** Giữ hướng dẫn Next.js và bản đồ mã nguồn trong cloud/ để tránh phải đồng bộ nhiều bản sao.
- **Phân quyền của ứng dụng cloud.** Theo [README](../cloud/README.md), máy chủ xác định tài khoản qua cookie HttpOnly đã ký và kiểm tra quyền trong cơ sở dữ liệu. Cách này tránh phụ thuộc vào ID hoặc quyền admin do trình duyệt gửi lên.

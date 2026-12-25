# Bàn giao giữa Codex Cloud và Desktop

## Đầu phiên

- Trao đổi và viết tài liệu bàn giao bằng tiếng Việt. Chạy `git status -sb` và `git log -5 --oneline`. Giữ nguyên thay đổi cục bộ của người khác.
- Đọc [tổng quan](docs/PROJECT_CONTEXT.md), [tiến độ](docs/PROGRESS.md), [việc tiếp theo](docs/TODO.md), [kiến trúc](docs/ARCHITECTURE.md) và [quyết định](docs/DECISIONS.md). Đối chiếu với mã và lịch sử nhánh hiện tại. Nếu có khác biệt, nêu rõ trước khi dựa vào thông tin cũ.
- Khi làm trong cloud/, tuân thủ thêm [hướng dẫn Next.js](cloud/AGENTS.md). Nếu được yêu cầu tiếp tục, ưu tiên việc đang dở đã được giao. Khi chưa có việc được giao, hỏi mục tiêu tiếp theo.

## Trước khi kết thúc hoặc chuyển máy

- Khi công việc có thay đổi hoặc phát hiện mới cần bàn giao, chủ động cập nhật PROGRESS.md và TODO.md trong docs/ trước khi báo kết quả. Ghi mục tiêu, phần đã làm, tệp liên quan, kiểm tra và kết quả, việc còn vướng, bước tiếp theo. Thay trạng thái cũ để bản bàn giao luôn ngắn gọn.
- Cập nhật PROJECT_CONTEXT.md khi phạm vi đổi, ARCHITECTURE.md khi luồng xử lý đổi và DECISIONS.md khi có quyết định mới kèm lý do. Phân biệt đề xuất với quyết định đã chốt.
- Với câu hỏi chỉ đọc, giữ nguyên tệp. Không ghi bí mật, dữ liệu thật, nội dung yêu cầu riêng tư hay toàn bộ hội thoại vào Git.
- Khi commit, đưa tài liệu liên quan vào cùng thay đổi và kiểm tra diff. Báo rõ nhánh, commit nếu có và trạng thái push. Chỉ push hoặc triển khai khi được phép.

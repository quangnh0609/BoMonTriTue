# Bàn giao giữa Codex Cloud và Desktop

## Đầu phiên

- Khi bắt đầu xử lý BMT Notes trong phiên mới, kể cả khi gọi trực tiếp, đồng bộ trước khi đọc skill hoặc ghi tiến độ. Nếu prompt đã đồng bộ và xác minh trong phiên này thì dùng kết quả đó. Nếu chưa, chạy `git fetch --no-tags origin refs/heads/cloud/vercel-neon` từ gốc kho và lưu SHA bằng `git rev-parse --verify FETCH_HEAD`. Lỗi thì dừng, không dùng kết quả fetch cũ.
- Chỉ cập nhật tại chỗ bằng `git merge --ff-only --no-overwrite-ignore <SHA>` khi sạch (kể cả file chưa theo dõi), HEAD là tổ tiên của SHA và đang ở work, cloud/vercel-neon hoặc detached HEAD. Trường hợp khác dùng `git worktree add --detach <thư-mục-mới> <SHA>` và làm việc trong thư mục đó. Không reset, stash hay đẩy ép. Nếu không xác minh được HEAD bằng SHA đã fetch thì dừng. Đọc lại AGENTS.md và cloud/skills/bmt-notes/SKILL.md tại SHA này, báo commit khi phân tích. Không đồng bộ đè lên việc đang làm khi tiếp tục cùng phiên.

- Trao đổi và viết tài liệu bàn giao bằng tiếng Việt. Chạy `git status -sb` và `git log -5 --oneline`. Giữ nguyên thay đổi cục bộ của người khác.
- Đọc [tổng quan](docs/PROJECT_CONTEXT.md), [tiến độ](docs/PROGRESS.md), [việc tiếp theo](docs/TODO.md), [kiến trúc](docs/ARCHITECTURE.md) và [quyết định](docs/DECISIONS.md). Đối chiếu với mã và lịch sử nhánh hiện tại. Nếu có khác biệt, nêu rõ trước khi dựa vào thông tin cũ.
- Khi làm trong cloud/, tuân thủ thêm [hướng dẫn Next.js](cloud/AGENTS.md). Nếu được yêu cầu tiếp tục, ưu tiên việc đang dở đã được giao. Khi chưa có việc được giao, hỏi mục tiêu tiếp theo.

## Trước khi kết thúc hoặc chuyển máy

- Khi công việc có thay đổi hoặc phát hiện mới cần bàn giao, chủ động cập nhật PROGRESS.md và TODO.md trong docs/ trước khi báo kết quả. Ghi mục tiêu, phần đã làm, tệp liên quan, kiểm tra và kết quả, việc còn vướng, bước tiếp theo. Thay trạng thái cũ để bản bàn giao luôn ngắn gọn.
- Cập nhật PROJECT_CONTEXT.md khi phạm vi đổi, ARCHITECTURE.md khi luồng xử lý đổi và DECISIONS.md khi có quyết định mới kèm lý do. Phân biệt đề xuất với quyết định đã chốt.
- Với câu hỏi chỉ đọc, giữ nguyên tệp. Không ghi bí mật, dữ liệu thật, nội dung yêu cầu riêng tư hay toàn bộ hội thoại vào Git.
- Khi commit, đưa tài liệu liên quan vào cùng thay đổi và kiểm tra diff. Báo rõ nhánh, commit nếu có và trạng thái push. Chỉ push hoặc triển khai khi được phép.

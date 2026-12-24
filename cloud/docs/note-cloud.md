# Chạy Codex từ trang Yêu cầu

Tại [Yêu cầu](https://bo-mon-tri-tue.vercel.app/notes.aspx), quản trị viên bấm **Chạy Codex** để phân tích một yêu cầu. Bạn có thể đóng trình duyệt và tắt máy. Khi có kết quả, đọc phương án trên trang rồi chọn **Chốt và viết mã** hoặc **Phân tích lại**. Mỗi lượt có thể phát sinh chi phí OpenAI API và GitHub Actions.

## Cấu hình lần đầu

1. [Tạo kho riêng tư](https://github.com/new) tên `quangnh0609/BoMonTriTue-Codex`. Chọn **Private**, dùng nhánh mặc định `main` và bật GitHub Actions. Giữ các thành viên được phép đọc kho ở mức tối thiểu vì họ có thể xem nội dung tác vụ, nhật ký và bản sửa. Kho này tách riêng với mã nguồn công khai `quangnh0609/BoMonTriTue`.
2. Trong kho riêng, [tạo tệp workflow](https://github.com/quangnh0609/BoMonTriTue-Codex/new/main?filename=.github%2Fworkflows%2Fbmt-notes.yml) ở đường dẫn `.github/workflows/bmt-notes.yml`. Sao chép nguyên văn [tệp mẫu](../skills/bmt-notes/bmt-notes.yml) vào đó. Giữ bản ở kho riêng đồng bộ khi cập nhật mẫu. Workflow đọc nhánh `cloud/vercel-neon` của kho công khai và ghim cùng một commit cho các bước của lần chạy. [GitHub yêu cầu workflow có trên nhánh mặc định](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#workflow_dispatch).
3. Đặt `OPENAI_API_KEY` tại [Actions secrets của kho riêng](https://github.com/quangnh0609/BoMonTriTue-Codex/settings/secrets/actions). Dùng [khóa API](https://platform.openai.com/api-keys) của dự án OpenAI có quyền gọi mô hình. Chỉ bước [OpenAI Codex Action](https://developers.openai.com/codex/github-action/) nhận khóa này. Không chép tệp đăng nhập Codex trên máy lên GitHub.
4. [Tạo fine-grained token GitHub](https://github.com/settings/personal-access-tokens/new) chỉ cho `BoMonTriTue-Codex` với quyền **Actions → Read and write** và quyền đọc metadata mặc định. Chọn ngày hết hạn và lên kế hoạch thay khóa. [Quyền khởi chạy workflow](https://docs.github.com/en/rest/actions/workflows#create-a-workflow-dispatch-event) không yêu cầu quyền ghi mã nguồn.
5. Trong dự án [Vercel](https://vercel.com/dashboard), mở **Settings → Environment Variables** và lưu token ở `BMT_GITHUB_ACTIONS_TOKEN` cho **Production**. Kiểm tra `APP_ORIGIN=https://bo-mon-tri-tue.vercel.app` và biến hệ thống `VERCEL_ENV=production`. Không đặt tiền tố `NEXT_PUBLIC_`. Không đưa mật khẩu Neon, khóa phiên hay khóa Vercel vào kho chạy tác vụ.
6. Sau khi được phép phát hành, chạy các lệnh dưới đây từ `cloud`, trên schema đã có migration 085–087. Kiểm tra `progressAvailable` là `true`. Migration 088 tạo bảng lưu lần chạy riêng. Tài khoản kết nối của ứng dụng cần quyền SELECT, INSERT, UPDATE trên bảng đó và quyền gọi `advance_note`. Script không tự cấp quyền.

```powershell
node skills/bmt-notes/scripts/notes.mjs check
node --env-file=.env.local --env-file=.env.neon.local scripts/apply-neon-business.mjs --note-cloud
```

7. Phát hành mã ứng dụng lên nhánh `cloud/vercel-neon`. Kiểm tra bản Production trên Vercel đã nhận biến môi trường mới. Chạy thử **một yêu cầu không chứa thông tin nhạy cảm** bằng tài khoản quản trị. Chỉ bấm **Chốt và viết mã** nếu chấp thuận bản sửa đề xuất.

## Phạm vi và cách kiểm tra

- Người dùng thông thường xem tiến độ chung. Nội dung phân tích, nút chạy và liên kết GitHub chỉ xuất hiện cho quản trị viên trên web. Nội dung yêu cầu được chuyển tới kho chạy riêng và OpenAI khi quản trị viên xác nhận. Không nhập thông tin đăng nhập hay dữ liệu cá nhân vào yêu cầu.
- Vercel chuyển mã lần chạy cho GitHub. Chỉ các bước điều phối được cấp [danh tính OIDC GitHub](https://docs.github.com/en/actions/reference/security/oidc). Máy chủ kiểm tra kho, workflow, nhánh, ID lần chạy, người duyệt và phiên bản yêu cầu. Bước tạo mã và bước chạy kiểm thử không được cấp quyền callback.
- Phân tích chỉ đọc. Khi chốt, nếu yêu cầu hoặc commit mã nguồn đã đổi, hãy phân tích lại. Bản sửa chỉ gồm tệp TypeScript, TSX, CSS trong `cloud/app`, `cloud/lib`, `cloud/tests` và tệp SQL mới trong `cloud/migration/neon`. Giới hạn bản sửa là 1 MiB.
- **Chờ triển khai** nghĩa là một máy chạy mới đã áp dụng bản sửa và chạy thành công `npm run typecheck`, `npm test`, `npm run build`. Bấm **Xem bản sửa trên GitHub** và tải artifact `bmt-result` trong vòng 14 ngày. Giải nén, đọc `response.txt`, kiểm tra `changes.patch` và chạy `git apply --check đường-dẫn-tới-tệp` từ gốc kho ở commit đã kiểm thử. Không có bước tự đẩy mã, chạy migration hoặc phát hành. Artifact chứa prompt được giữ một ngày. Nhật ký tuân theo chính sách lưu trữ của kho riêng.
- Trang tự tải lại sau mỗi 8 giây khi đang chạy và 30 giây khi rảnh, tạm dừng khi ẩn tab hoặc sửa yêu cầu. Mỗi yêu cầu có tối đa một lượt đang hoạt động. Toàn hệ thống cho phép 12 lượt trong một giờ, bao gồm phân tích và viết mã. Không đảm bảo một mức trần chi phí bằng tiền.
- Nếu thiếu nút chạy, kiểm tra quyền quản trị, môi trường Production, tên miền, migration và quyền kết nối. Nếu GitHub trả 403 hoặc 404, kiểm tra tên kho, nhánh, đường dẫn workflow, hạn token và quyền Actions. Nếu thấy lỗi 401 ở bước callback, kiểm tra cấu hình OIDC và tên kho. Không dùng nút chạy lại trên GitHub vì lần chạy mới phải gắn với yêu cầu trên web. Khi mất kết nối, kiểm tra nhật ký trước khi chạy lại. Sau 75 phút, web cho phép phân tích lại nếu lần chạy cũ chưa kết thúc.
- Để ngừng nhận việc mới, vô hiệu hóa workflow trong kho riêng. Khi các lần chạy hiện có kết thúc, gỡ `BMT_GITHUB_ACTIONS_TOKEN` rồi phát hành lại ứng dụng nếu cần tắt tích hợp. Nút sao chép prompt cục bộ vẫn hoạt động.

## Kiểm thử cục bộ

Dùng Node 24. Bài kiểm thử cloud dùng PGlite, bộ khóa thử nghiệm và kho Git tạm. Kiểm tra giao diện dùng Edge ở chế độ ẩn, máy chủ loopback và dữ liệu giả. Các lệnh này không khởi chạy workflow có tính phí.

```powershell
npm run typecheck
npm test
npm run build
node scripts/note-cloud-smoke.mjs
```

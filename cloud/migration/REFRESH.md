# Cập nhật dữ liệu từ gói export trên server

Bản đang chạy tại `http://127.0.0.1:3000` dùng **Neon / neondb / bmt**, từ gói `BMT-Neon-Export-20261214-000502.zip` xuất lúc **00:05 ngày 14/12/2026**, giờ Việt Nam. Toàn bộ **16 bảng, 77.550 bản ghi** đã được đối chiếu nội dung và 11 báo cáo tiền vé khớp nguồn. Kết quả tổng hợp nằm trong `VERIFICATION.json`.

Schema `bmt_trial` là bản cũ được giữ riêng để đối soát. Cấu hình local đã đổi `BMT_SCHEMA=bmt` và website production-mode đã khởi động lại để nạp thay đổi. Chưa deploy lên Vercel.

## Những thay đổi của database nguồn

- Thêm `bet_api_football_fixture`: liên kết mã trận với API-Football, giữ PK/unique/check dương của fixture ID.
- Thêm `bet_ticket_tracking_cutoff`: nhập đủ 21 dòng lịch sử, giữ ID, giờ nghiệp vụ và thời gian khai báo UTC.
- Báo cáo dùng mốc của **dòng lịch sử có ID mới nhất**, không dùng MAX(cutoff_at). Giữ trường hợp quản trị viên khai báo một mốc lùi về trước.
- Chuyển procedure khai báo mốc, quyền admin và chế độ tra cứu chính xác football/esports sang PostgreSQL.

Các thay đổi này ở migration `060-latest-source-tables.schema.sql` và `061-tracking-cutoff-report.sql`. Không sửa các migration 001–050 đã áp dụng. Metadata/SQL nguồn mới được lưu ở `sqlserver/20261214/`, không chứa dữ liệu tài khoản hoặc vé.

## Quy trình cho lần xuất tiếp theo

### Tự động giữ tối ưu tốc độ load

Lệnh tải ZIP bên dưới tự áp dụng `080-load-performance.sql` cho cả **tạo schema mới** và **ghi đè schema cũ**, gồm view trạng thái esports tối ưu và kế hoạch truy vấn riêng cho báo cáo. Không cần chạy thêm `apply-load-performance.mjs` sau import. Migration được ghi checksum trong `schema_migration`; thiếu file tối ưu hoặc cấu hình báo cáo không đúng sẽ làm import thất bại và rollback.

Sau khi nạp dữ liệu, script chạy `ANALYZE` trên các bảng vừa import để PostgreSQL có thống kê lập kế hoạch ngay lần tải đầu. Những bước này chạy trong transaction import, trước commit và bước đối chiếu dữ liệu/báo cáo hiện có. `-ValidateOnly` vẫn chỉ kiểm tra ZIP, không kết nối hoặc thay đổi Neon.

### Chạy một lệnh PowerShell

```powershell
powershell -ExecutionPolicy Bypass -File "D:\Project\BoMonTriTue\Program\cloud\scripts\Push-BmtZipToNeon.ps1" -ZipPath "D:\Project\BoMonTriTue\Databases\TEN_FILE_MOI.zip"
```

Script hỏi **tạo mới** hay **ghi đè**. Tạo mới hỏi tên schema do bạn đặt (ví dụ `bmt_20261214`) và không đổi website. Tên gồm chữ thường a–z, số, dấu gạch dưới, bắt đầu bằng `bmt_`, tối đa 63 ký tự; `bmt_archive_*` và `bmt_fixture` được dành riêng. Nếu tên đã tồn tại, script từ chối ghi đè; hãy chọn chế độ ghi đè để thay dữ liệu. Ghi đè liệt kê các schema BMT có lịch sử import trong database của `.env.neon.local`, yêu cầu chọn số và nhập đúng tên đích để xác nhận. Đây là chọn schema bên trong database Neon đã cấu hình, không phải chọn project/database Neon khác.

Trước khi ghi đè, tạm dừng nhập liệu website đến khi hoàn tất. Script nhập vào schema tạm và đối chiếu toàn bộ bảng/báo cáo trước. Sau đó nhập lại vào tên đích trong một transaction: schema cũ được đổi tên thành `bmt_archive_...`, nếu import lỗi thì rollback về schema cũ. Không xóa dữ liệu cũ. Archive giữ bảng dữ liệu để phục hồi/đối soát, không dùng như website độc lập vì hàm SQL có thể tham chiếu tên schema gốc. Sau commit có thêm lượt đối chiếu đích; nếu lượt này lỗi, giữ dừng nhập liệu và kiểm tra thông báo, vì commit đã xảy ra.

Ghi đè đúng schema website đang dùng (hiện là `bmt`) sẽ thay dữ liệu website bằng ZIP. Snapshot tạm và archive cũ vẫn chiếm dung lượng Neon; cần dọn riêng sau nghiệm thu. Chưa có bước tự dọn. Nếu cấu trúc hoặc nghiệp vụ SQL nguồn thay đổi, cần cập nhật migration trước khi dùng lệnh.

1. Chạy `scripts/Export-BmtForNeon.ps1` trên server chứa DB mới nhất. Tạm dừng nhập liệu đến khi export xong để dữ liệu và báo cáo mẫu cùng một thời điểm.
2. Chép ZIP về máy migration. Giải nén trong `migration/private/`, kiểm tra đường dẫn ZIP, checksum, số dòng, cấu trúc, index/constraint và module SQL thay đổi. Không đưa ZIP hoặc JSONL lên GitHub.
3. Nếu cấu trúc/nghiệp vụ đổi, thêm migration có số mới và kiểm thử; không tự ghi đè file migration đã chạy.
4. Dùng kết nối Neon **direct**, chọn schema mới. Script từ chối schema đã tồn tại. Ví dụ dưới đây chỉ áp dụng khi schema `bmt` chưa được tạo; bản hiện tại đã có `bmt` nên không chạy lại để ghi đè:

   ```powershell
   $env:EXPORT_BUNDLE_DIR = "migration/private/THU_MUC_GOI_DA_GIAI_NEN"
   $env:MIGRATION_SCHEMA = "bmt"
   node --env-file=.env.neon.local scripts/import-neon.mjs
   node --env-file=.env.neon.local scripts/verify-portable-neon.mjs
   ```

Importer nạp migration `.schema.sql` trước dữ liệu, giữ nguyên ID/sequence, rồi nạp trigger và hàm nghiệp vụ. Đối chiếu đọc gói ZIP xuất từ server, không cần kết nối lại SQL Server hay restore `.bak`. Tiền được so sánh bằng chuỗi NUMERIC lấy từ PostgreSQL để tránh sai số JavaScript.

Chỉ chuyển website sau khi toàn bộ nội dung bảng và các báo cáo mẫu đều khớp. Khi đổi schema phải khởi động lại `next start`; sửa `.env.local` không tự cập nhật môi trường của một tiến trình production đang chạy. Giữ snapshot trước đó đến khi nghiệm thu, và đối soát trước khi quay lại nếu đã có phát sinh vé mới.

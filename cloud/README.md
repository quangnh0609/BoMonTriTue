# Bộ Môn Trí Tuệ — Vercel + Neon PostgreSQL

Bản đồ mã nguồn: [CODEMAP.md](CODEMAP.md) — kiến trúc, luồng UI/API/SQL, migration, test và [chỉ mục từng file](docs/codemap-files.md). Tạo lại chỉ mục bằng `node scripts/generate-codemap.mjs`.

Ứng dụng Next.js / React / TypeScript chạy cả giao diện và API trên Vercel. Database đích là Neon PostgreSQL, project **BoMonTriTue**, database **neondb**, Singapore. Không cần IIS hoặc backend ASP.NET riêng.

Bản hiện tại dùng schema **bmt** trên Neon, cập nhật từ gói export server ngày 14/12/2026. Xem [chi tiết cập nhật](migration/REFRESH.md). Database SQL Server đang dùng và schema `public` trên Neon không bị thay đổi. Chưa chuyển người dùng production và chưa deploy lên Vercel.

## Đã thực hiện và kiểm chứng

- Đọc source Web Forms và metadata DB mới nhất: 16 bảng, 30 procedure, 4 view, 3 function, 1 trigger.
- Xuất nhất quán toàn bộ 16 bảng; giữ số thập phân dạng chuỗi chính xác, thời gian theo giờ nghiệp vụ Việt Nam, ID và giá trị identity hiện tại.
- Chuyển PK/FK/index/default/identity và kiểu dữ liệu sang PostgreSQL. Thêm khóa không phân biệt hoa/thường để giữ tính duy nhất của các mã/tài khoản như collation SQL Server cũ.
- Import vào `bmt`, đối chiếu số dòng và toàn bộ nội dung từng bảng, không chỉ số dòng.
- Chuyển tính tiền sang view/hàm PostgreSQL dùng NUMERIC. Đối chiếu 11 trường hợp báo cáo với SQL Server: chi tiết theo tài khoản, tiền thắng/thua, phí, số dư, số vé, tỷ lệ thắng và tổng nhà cái đều khớp, sau khi bỏ khoảng trắng padding của CHAR.
- Kiểm thử mutation trên PostgreSQL nhúng PGlite với dữ liệu giả: đăng nhập cũ, quyền sở hữu, tạo/sửa trận, vé, kết quả, kèo chung cuộc, giữ kết quả khi sửa kèo và đổi mật khẩu.
- Kiểm tra API đọc, phân quyền, giao diện desktop/mobile trên ứng dụng kết nối Neon thật. Không thử ghi lên các bản vé thật đã import.

Xem `migration/VERIFICATION.json` và `migration/SQL-MAPPING.md`. Dữ liệu, hash đối chiếu chi tiết và báo cáo có nội dung vé nằm trong `migration/private/`, bị Git bỏ qua.

## Luồng web đã chuyển

Đăng nhập tài khoản hiện tại, đổi mật khẩu; danh sách/tạo/sửa/xóa bóng đá, esports và chung cuộc; nhập vé có kiểm tra quyền; xem vé cá nhân, thanh toán/xóa vé; bảng tổng hợp; chép bài; phép thuật; quản lý đội/mùa giải cho admin. Mọi yêu cầu lấy danh tính từ cookie HttpOnly đã ký và kiểm tra quyền trong DB, không tin user ID/admin do trình duyệt tự khai báo.

Chưa chuyển màn hình import tự động API-Football/WebMatches, cấu hình tài khoản nâng cao, mẫu in vé cũ, khai báo lịch sử mốc theo dõi và thao tác thanh toán hàng loạt. Chức năng tự kết thúc game/BO x của màn hình esports cũ chưa có nút tương ứng; hiện nhập kết quả trực tiếp. Cần nghiệm thu các luồng này trước khi tắt server cũ. Giao diện cloud đã được đưa về bố cục IIS gốc: thanh đầu trang 64px, menu 256px, menu trượt mobile, trang chủ ba khung, thẻ trận với bảng kèo ba cột, bộ lọc thu gọn, bảng vé, chép bài trực tiếp, danh mục đội/mùa giải và cửa sổ nhập liệu. Đã đối chiếu trực tiếp trang chủ, danh sách trận và cửa sổ thêm trận của bản IIS. Những luồng chưa chuyển ở trên vẫn là giới hạn khi nghiệm thu toàn bộ giao diện; chưa xác nhận khớp từng pixel của mọi màn hình.

Một số hành vi được làm chặt hơn: không hủy nhóm chung cuộc đã có vé; không cho ghi kết quả vào ID thuộc nhóm khác; không nhận mã kèo không tồn tại; sửa kèo giữ kết quả đã nhập. Các thay đổi này không sửa kết quả tiền của dữ liệu lịch sử.

## Chạy local

Yêu cầu Node.js **24.x**.

```powershell
cd Program/cloud
npm ci
Copy-Item .env.example .env.local
# Điền DATABASE_URL, DIRECT_DATABASE_URL, SESSION_SECRET, APP_ORIGIN
npm run dev -- --hostname 127.0.0.1
```

Mở `http://127.0.0.1:3000`. APP_ORIGIN phải khớp origin đang truy cập. DATABASE_URL dùng hostname Neon có `-pooler`; DIRECT_DATABASE_URL dùng endpoint trực tiếp cho migration. Driver luôn xác minh SSL. BMT_SCHEMA hiện là `bmt`; cần nghiệm thu trước khi nhận vé production.

File local đã chuẩn bị tại máy này:

- `.env.local`: website dùng Neon pooled connection.
- `.env.neon.local`: kết nối Neon trực tiếp dùng khi migration.
- `.env.sqlserver.local`: kết nối SQL Server nguồn để export/đối chiếu.

Các file trên không được commit. Không đặt biến bí mật dưới tiền tố NEXT_PUBLIC_. Next.js nội suy dấu `$` trong file env, nên escape thành `\$` nếu giá trị chứa ký tự này; trên Vercel nhập giá trị gốc trực tiếp vào Environment Variables.

## Migration từ SQL Server

Nếu không restore được backup do khác phiên bản SQL Server, chạy `scripts/Export-BmtForNeon.ps1` trực tiếp trên server đang chứa DB mới nhất. Script dùng Windows PowerShell 5.1/.NET, không cần Node.js hoặc cài LocalDB. Ví dụ:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\Export-BmtForNeon.ps1 -Server ".\SQL2019" -Database "BoMonTriTue" -User "sa"
```

Thay server/database/user bằng thông tin kết nối SSMS thực tế. Mật khẩu được hỏi riêng và không được ghi vào gói export. Bỏ `-User` nếu dùng Windows Authentication có đủ quyền. Tạm dừng nhập liệu cho đến khi xuất xong để báo cáo đối chiếu khớp ảnh chụp dữ liệu. File ZIP trên Desktop gồm dữ liệu JSONL, checksum, cấu trúc, module SQL và báo cáo mẫu; giữ riêng tư, chuyển về máy migration để kiểm tra cấu trúc/nghiệp vụ mới trước khi import Neon. Không đưa ZIP vào GitHub.

Với gói export ZIP mới nhất, dùng quy trình trong [REFRESH.md](migration/REFRESH.md), không cần kết nối lại SQL Server. Các lệnh phía dưới là luồng export trực tiếp từ SQL Server dành cho bản khảo sát ban đầu.

Các file `migration/neon/*.sql` là migration hiện hành. `database/schema.sql` và `migration/sqlserver/` là snapshot tham chiếu của SQL Server, không dùng chạy trực tiếp trên Neon.

### Cập nhật kèo, vé và ghi chú phát triển

Trước khi chạy bản web mới trên schema Neon hiện có, kiểm tra `BMT_SCHEMA` và kết nối trực tiếp `DIRECT_DATABASE_URL` cùng trỏ đến môi trường đích. Lệnh sau chỉ áp dụng các migration 083–085 trong một transaction và kiểm tra phiên bản đã ghi nhận.

```powershell
node --env-file=.env.local --env-file=.env.neon.local scripts/apply-neon-business.mjs --match-notes
```

Migration 083 sửa quy tắc lưu kèo, giữ nguyên dữ liệu lịch sử. Migration 084 lọc vé chung cuộc theo mùa giải và giờ sự kiện. Migration 085 tạo bảng ghi chú và hàm kiểm tra quyền. Nếu web dùng role riêng, cần cấp quyền sử dụng bảng, sequence và hàm mới cho role đó.

Trong **Vé cược**, nút **Tất cả** tại dòng tên người chơi áp dụng trên mọi trận trong kỳ theo dõi, kể cả ngoài bộ lọc hiện tại. Trong popup, nút này chỉ áp dụng cho trận hoặc kèo đang mở. Hệ thống chỉ đánh dấu vé đã có kết quả, chưa thanh toán và thuộc quyền quản lý của tài khoản. Các khoản Phép thuật được giữ nguyên.

Tại `/notes.aspx`, thành viên có thể thêm và đọc yêu cầu, sửa hoặc xóa yêu cầu của mình khi còn ở trạng thái **Tạo mới**. Quản trị viên có thể sửa, xóa và đổi trạng thái cho đến khi yêu cầu **Hoàn thành**. Từ thời điểm đó, mọi người vẫn xem được nội dung và lịch sử xử lý, quản trị viên vẫn sao chép được prompt.

Migration 087 khóa cả các yêu cầu đã hoàn thành từ trước. Chạy riêng migration này trên schema đã có bảng yêu cầu trước khi triển khai giao diện mới.

```powershell
node --env-file=.env.local --env-file=.env.neon.local scripts/apply-neon-business.mjs --lock-completed-notes
```

### Tiến độ ghi chú trong Codex

Trên `/notes.aspx`, quản trị viên chọn **Sao chép prompt** rồi dán vào Codex Cloud trong môi trường **BoMonTriTue**. [Hướng dẫn cập nhật tiến độ](docs/note-cloud.md) giải thích cách Codex đọc một yêu cầu và ghi từng mốc qua API của website. Tính năng này không cần GitHub Actions hoặc khóa OpenAI API.

[Skill bmt-notes](skills/bmt-notes/SKILL.md) dùng Node 24 và kết nối Neon của checkout `cloud`. Lần triển khai đầu cần có migration 085, sau đó áp dụng riêng 086 và triển khai web. Lệnh kiểm tra chỉ đọc cấu hình và quyền của kết nối.

```powershell
node --env-file=.env.local --env-file=.env.neon.local scripts/apply-neon-business.mjs --note-progress
node skills/bmt-notes/scripts/notes.mjs check
```

Gọi `$bmt-notes` để nhận ghi chú mới hoặc `$bmt-notes #12` để chọn ghi chú. Skill dừng để chốt phương án một lần rồi tự viết mã, kiểm thử và triển khai trong phạm vi đã chốt khi đủ quyền. Khi tự triển khai xong, xác nhận với Codex kèm ID hoặc cập nhật trạng thái thủ công. Web hiển thị tiến độ theo giờ Việt Nam và làm mới mỗi 30 giây khi tab đang mở, trừ lúc sửa hoặc lưu.

### Xuất dữ liệu từ SQL Server và tạo schema mới

```powershell
# Các lệnh chạy từ thư mục cloud.
# Export chỉ đọc nguồn, có shared table locks trong thời gian chụp dữ liệu.
node --env-file=.env.sqlserver.local scripts/export-sqlserver-data.mjs
node scripts/generate-postgres-schema.mjs
node scripts/generate-postgres-commands.mjs
node scripts/generate-postgres-results.mjs
node scripts/generate-casefold-indexes.mjs

# Mặc định tạo bmt_trial; từ chối nếu schema đã tồn tại.
node --env-file=.env.neon.local scripts/import-neon.mjs

# Chỉ dùng để cập nhật các định nghĩa nghiệp vụ trên schema đã import.
node --env-file=.env.neon.local scripts/apply-neon-business.mjs

# Đối chiếu nội dung và báo cáo với nguồn; không ghi dữ liệu vé.
node --env-file=.env.sqlserver.local --env-file=.env.neon.local scripts/verify-neon.mjs
```

Import kiểm tra checksum nguồn, dùng một transaction, sắp xếp bảng theo FK, giữ ID, reset sequence theo identity nguồn, rồi tạo trigger sau khi nạp dữ liệu. Không truncate/drop schema hoặc ghi đè bản đã import. Nếu lỗi, transaction rollback. Bảng schema_migration lưu số phiên bản và SHA-256 của từng migration; script từ chối file đã áp dụng nhưng bị sửa nội dung. Những thay đổi tiếp theo phải thêm migration mới.

Các bảng/cột, Unicode, NULL và số tiền được giữ. Kiểu `datetime` chuyển thành timestamp without time zone, vẫn mang ý nghĩa giờ nghiệp vụ Việt Nam. `business_now()` dùng Asia/Ho_Chi_Minh, không cộng thêm 7 giờ vào dữ liệu lịch sử. `bit` chuyển boolean, numeric giữ precision/scale, char/nchar bỏ padding khi xuất; PK văn bản có unique index lower để giữ tính duy nhất không phân biệt hoa/thường.

Khi chuyển chính thức: dừng ghi ở ứng dụng cũ, export lại, import vào một schema mới đã chọn (ví dụ `MIGRATION_SCHEMA=bmt`), đối chiếu lại, cấu hình BMT_SCHEMA tương ứng rồi mới mở người dùng. Bản export hiện tại là ảnh chụp tại thời điểm khảo sát, không tự đồng bộ các thay đổi phát sinh về sau. Không chuyển ngược sang DB cũ sau khi đã nhận vé mới trên Neon nếu chưa đối soát dữ liệu.

## Vercel và GitHub

Import repository GitHub, chọn nhánh bản cloud, **Root Directory = cloud**, framework Next.js, Node.js **24.x**, build `npm run build`. Cấu hình các biến trong `.env.example` cho từng môi trường. APP_ORIGIN là URL deployment/domain chính xác; mỗi preview cần origin riêng và database/schema phù hợp.

Function đặt ở `sin1` để gần Neon Singapore. Website dùng pooled connection, pool tối đa 3 connection mỗi instance. Migration dùng direct connection. SQL không phụ thuộc session state hoặc bảng tạm, phù hợp PgBouncer transaction pooling.

Tạo role database riêng cho web trước production, cấp SELECT và DML/EXECUTE cần dùng, không cấp quyền quản lý role/database/schema. Role owner trong chuỗi migration chỉ dùng quản lý/migration. Giữ bí mật tại Vercel Environment Variables; GitHub chỉ lưu code, schema, migration và cấu hình mẫu. GitHub Actions kiểm tra type, test và build, không truy cập DB production.

Tài khoản hiện tại tiếp tục dùng cách kiểm tra mật khẩu MD5 của hệ thống cũ để tương thích; việc nâng thuật toán lưu mật khẩu là một thay đổi riêng. Vercel Hobby chỉ dành cho mục đích cá nhân/phi thương mại; gói miễn phí vẫn có hạn mức riêng.

Tài liệu: [Neon pooling](https://neon.com/docs/connect/connection-pooling), [Neon branching](https://neon.com/docs/introduction/branching), [Vercel Hobby](https://vercel.com/docs/plans/hobby).

## Kiểm tra

```powershell
npm run typecheck
npm test
npm run build
```

`tests/postgres-business.test.ts` dựng toàn bộ schema/hàm PostgreSQL trong PGlite, dùng dữ liệu giả và không cần secret hoặc database cloud. `scripts/smoke-test.mjs` kiểm tra API/UI local bằng Edge headless; phần chọn danh tính kiểm thử dùng SQL Server chỉ đọc. Các script SQL Server còn lại phục vụ đọc/xuất nguồn; website không dùng SQL Server khi vận hành.

## Kiểm tra giao diện theo bản IIS

Sau khi mở ứng dụng local tại `http://127.0.0.1:3000`, chạy `node scripts/ui-smoke-test.mjs`. Script dùng Edge headless, lấy danh tính quản trị từ schema thử nghiệm bằng truy vấn chỉ đọc, và tạo phiên kiểm tra local. Kiểm tra đăng nhập, trang chủ, chín mục menu, bộ lọc ngày, mở/hủy cửa sổ thêm trận, menu mobile và tràn ngang. Ảnh đối chiếu nằm trong `test-results/iis-parity-*.png` (không commit). Script không lưu trận, vé hoặc thay đổi mật khẩu.

Ô “Lưu mật khẩu” lưu/điền lại tài khoản và mật khẩu trên trình duyệt hiện tại bằng hai khóa `login_saved_user`/`login_saved_pass`, cùng hành vi IIS. Bỏ chọn và gửi form sẽ xóa dữ liệu đã lưu. Chức năng này độc lập với cookie “Ghi nhớ đăng nhập”. Trang Cài đặt hỗ trợ đổi mật khẩu, quản trị đổi mật khẩu tài khoản khác và lịch sử mốc theo dõi. Chi tiết phạm vi đối chiếu và hai migration đang chờ duyệt nằm trong [UI-PARITY.md](UI-PARITY.md).

## Kiểm tra các điều khiển nhập liệu

Đội/giải đấu/Home/Way dùng danh sách tìm kiếm theo cả mã và tên (không phân biệt dấu). Mức kèo dùng bộ chọn chỉ đọc từ -100 đến 100, bước 0.25, bảy dòng với giá trị hiện tại ở giữa, có xóa kèo và điều khiển bằng bàn phím. Tỷ lệ, số tiền và kết quả số dùng ô số có kiểm tra ký tự, khoảng giá trị và bước; dấu phẩy thập phân được đổi thành dấu chấm khi gửi. Các kết quả Home/Way/loại rồng dùng danh sách lựa chọn.

Chạy `node scripts/input-controls-smoke.mjs` với ứng dụng local tại cổng 3001, hoặc đặt `UI_TEST_ORIGIN` để chọn cổng khác. Bài kiểm thử chặn toàn bộ API bằng dữ liệu giả, kiểm tra tìm kiếm, 801 mức kèo, căn giữa bảy dòng, giới hạn, xóa/chọn bằng phím, chặn chữ khi nhập/dán, chọn toàn bộ số khi focus, dữ liệu form, kèo Esport và cấu hình/font mobile. Không truy cập database. Ảnh kiểm tra: `test-results/input-controls-mobile.png`.

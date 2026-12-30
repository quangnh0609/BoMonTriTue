# Codemap — Bộ Môn Trí Tuệ Cloud

Phân tích tĩnh source trong thư mục `cloud`, ngày 15/12/2026. Bản đồ này mô tả code đang có; không xác nhận trạng thái deployment, migration hay dữ liệu trên Neon hiện tại. Không đọc secret `.env.local`, gói export private, dependencies hoặc build output như mã nguồn của dự án.

Tra cứu từng file, hàm, SQL object, action và import tại [chỉ mục source](docs/codemap-files.md). [Chỉ mục JSON](docs/codemap-index.json) có số dòng, SHA-256 nội dung chuẩn hóa LF và tham chiếu SQL để công cụ khác sử dụng. Tạo lại hai chỉ mục bằng `node scripts/generate-codemap.mjs`; phần giải thích trong tài liệu này được duy trì thủ công.

## 1. Kiến trúc tổng thể

Ứng dụng Next.js App Router + React + TypeScript phục vụ cả UI và API, dùng Node.js 24.x. `package.json` khai báo Next `^16.5.1`, React `^19.3.1`, `pg` và `jose`. PostgreSQL/Neon giữ phần lớn nghiệp vụ và phép tính tiền; SQL Server chỉ xuất hiện trong bộ công cụ migration/đối chiếu. Không có ORM hoặc backend ASP.NET trong thư mục cloud.

```mermaid
flowchart TD
  URL["/ và các URL .aspx"] --> Rewrite["next.config.ts: rewrites về /"]
  Rewrite --> Page["app/layout.tsx + app/page.tsx"]
  Page --> UI["app/workspace.tsx: Workspace"]
  UI --> Components["legacy-panels / legacy-editors / input-controls"]
  UI --> Wizard["web-import-dialog.tsx"]
  UI --> AuthAPI["/api/auth: GET, POST"]
  UI --> DataAPI["/api/data: POST action"]
  Wizard --> DataAPI
  AuthAPI --> Auth["auth + session-token + login-limit"]
  DataAPI --> Auth
  DataAPI --> Ops["operations.ts: operate"]
  Ops --> Legacy["legacy-operations.ts"]
  Legacy --> Web["web-import.ts"]
  Web --> Providers["API-Football / The Odds API"]
  Auth --> DB["db.ts: pg Pool, query, command, transaction"]
  AuthAPI --> DB
  Ops --> DB
  Legacy --> DB
  Web --> DB
  DB --> PG["Neon PostgreSQL: schema BMT_SCHEMA"]
  SQL["migration/neon/*.sql"] --> PG
```

## 2. Thư mục và điểm vào

| Vị trí | Trách nhiệm |
|---|---|
| [app/page.tsx](app/page.tsx) | Điểm vào trang, chỉ dựng `Workspace` |
| [app/layout.tsx](app/layout.tsx) | Metadata, viewport, ngôn ngữ Việt, CSS toàn cục, Font Awesome qua CDN |
| [app/workspace.tsx](app/workspace.tsx) | Đăng nhập, điều hướng, state, tải dữ liệu, lọc/phân trang, modal, các màn hình chính |
| [app/api/auth/route.ts](app/api/auth/route.ts) | Đọc phiên, đăng nhập, đăng xuất |
| [app/api/data/route.ts](app/api/data/route.ts) | Cổng nghiệp vụ dùng chung, xử lý lỗi HTTP/SQL |
| [lib](lib) | Điều phối server, auth, truy cập DB và hàm thuần dùng chung |
| [migration/neon](migration/neon) | Schema, view, function, trigger PostgreSQL thực thi |
| [migration/sqlserver](migration/sqlserver) | T-SQL và metadata nguồn để đối chiếu; snapshot cập nhật trong `20261214` |
| [database](database) | Schema/columns SQL Server ban đầu, đầu vào cho generator |
| [scripts](scripts) | Export/import/verify DB, generator SQL, smoke test và đo hiệu năng |
| [tests](tests) | Unit test và PostgreSQL nhúng bằng PGlite |

`next.config.ts` rewrite `default/login/home/matches/champions/esports/tickets/copybetting/magic/teams/seasons/settings.aspx` về `/`. UI dùng History API và `popstate` để chọn section; mỗi `.aspx` không phải một page component riêng. `/default.aspx` và đường dẫn không khớp section được UI xem là `home`.

## 3. Bản đồ giao diện

| Module | Component/hàm đáng đọc | Vai trò |
|---|---|---|
| [workspace.tsx](app/workspace.tsx) | `Workspace`, `api`, `load`, `save`, `edit`, `openTicket`, `showTickets`, `ticketPopupAction` | Điều phối giao diện và request; `loadId` bỏ response cũ khi chuyển trang/tải lại |
| Cùng file | `Editor`, `CopySheet`, `OddsTable`, `PrintOdds`, `EsportDetails` | Form theo loại modal, chép bài, bảng kèo và chi tiết Esport |
| [legacy-panels.tsx](app/legacy-panels.tsx) | `SettingsPanel`, `TicketLedger`, `PaymentHistory`, `PaymentFields`, `legacyApi` | Mật khẩu/mốc theo dõi, sổ vé, phép thuật và API helper thứ hai |
| [legacy-editors.tsx](app/legacy-editors.tsx) | `FootballResultFields`, `EsportOddsFields`, `EsportResultFields`, `ChampionFields`, `ChampionResultFields`, `TicketEntryFields` | Các form chuyên biệt; Game 1–5, BO x là game 6; chọn kèo và tiền |
| [input-controls.tsx](app/input-controls.tsx) | `NumericInput`, `SearchSelect`, `LinePicker`, `LegacyDateInput`, `usePopup` | Số với dấu phẩy thập phân, tìm không dấu, 801 line bước 0,25, ngày giờ và popup portal |
| [web-import-dialog.tsx](app/web-import-dialog.tsx) | `WebImportDialog`, `WebOddsPreview`, `mappingNeeds`, `WebCatalogMapping` | Wizard lấy trận/kèo/kết quả, sửa preview, đối chiếu tên đội/giải |
| [popup-body.tsx](app/popup-body.tsx) | `PopupBody` | Tách footer khỏi vùng cuộn của wizard |
| [styles.css](app/styles.css) | Các khối home, match, modal, web import, copy, ticket; media query và print | CSS toàn cục, nhiều lớp bổ sung/ghi đè; phải xét thứ tự rule khi sửa responsive |

Luồng tải chính: kiểm tra `/api/auth` → có user → `load()` gọi `catalog` và action của section song song. Trang chủ gọi thêm `standings` và `tickets`. `settings` tự tải trong `SettingsPanel`; danh mục lấy từ `catalog`; `copy` chờ chọn nguồn. Chi tiết Esport tải khi dựng `EsportDetails`, không tải từ danh sách sắp tới trên trang chủ.

Tìm kiếm và phân trang nhiều màn hình thực hiện trên trình duyệt (thường 30 dòng/thẻ mỗi trang), sau khi API trả danh sách; đây không phải phân trang SQL. Sau mutation, `reconcileRows` giữ thứ tự/object của dòng không đổi; riêng thanh toán và trạng thái trận có cập nhật cục bộ. Lưu vé ở trang chủ đóng modal/thông báo rồi không tải lại toàn bộ trang chủ.

## 4. Hợp đồng API và nơi xử lý

`GET /api/auth` trả trực tiếp user. `POST /api/auth` nhận `{username,password,remember}` hoặc `{action:"logout"}`. `POST /api/data` nhận `{action,...payload}`, thành công trả `{data}`, lỗi trả `{error}`.

Hai route dùng Node runtime và `force-dynamic`; data route có `maxDuration=60`. POST kiểm tra Origin; data route lấy user từ cookie trước khi gọi `operate()`. Giới hạn 200.000 byte ở route dựa trên header `Content-Length`, không phải bộ đếm stream body.

| Nhóm / section | Action | Đích xử lý |
|---|---|---|
| Dùng chung | `catalog` | `operate`: đội, mùa giải, users/allUsers; UI dùng quyền để giới hạn lựa chọn |
| `home` | `home`, `standings` | View trận mở + nhóm chung cuộc. Xếp hạng dùng `lib/standings.ts` trên `vbet_ticket_settled`, cộng mã 00 chưa thanh toán vào Số dư. |
| `matches` | `matches`, `match-detail`, `match-status`, `match-scores`, `match-result-fields` | `bet_match_total`, `bet_match`, `vbet_match_total` |
| `esports` | `esports`, `esport-info`, `esport-detail` | `vbet_esport_match`, `bet_esport_match`, `bet_esport_game` |
| `champions` | `champions` | `bet_champion` và các bảng danh mục/user |
| Tạo/sửa trận | `match-save`, `esport-save`, `champion-save` | `command`: `save_match`, `save_esport`, `save_champion` |
| Kết quả | `match-result`, `esport-result`, `champion-result` | `save_result(kind,p,actor)`; end-game dùng `completeEsportResults` trong transaction |
| Xóa trận | `match-delete`, `esport-delete`, `champion-delete` | `delete_match(kind,p,actor)` |
| Vé | `tickets`, `match-tickets`, `report-matches` | `bet_ticket_result` hoặc danh sách trận cho bộ lọc; popup chọn exact football/esport |
| Nhập/xử lý vé | `ticket-codes`, `ticket-save`, `ticket-delete`, `ticket-clear` | `ticket_codes`, `save_ticket`, `ticket_command` |
| `copy` | `copy`, `copy-save` | `copyBettingSql`; nhóm theo trận rồi `save_ticket` trong một transaction |
| `payments` | `payments`, `payment-users`, `payment-save`, `payment-delete` | `vbet_payment`, DML `bet_payment`; sửa/xóa kiểm tra nhà cái/admin |
| `teams`, `seasons` | `catalog-save` | Upsert theo `lower(code)`; đổi mã chuyển sang `catalog-rename` |
| Mật khẩu | `password` | `change_password` cho actor |
| Cài đặt | `settings`, `account-password`, `cutoff-save` | `legacyOperation`: tài khoản, lịch sử cutoff, đổi mật khẩu có kiểm tra mật khẩu actor |
| Tương thích | `catalog-rename`, `catalog-delete`, `ticket-bulk-clear`, `match-result-clear` | `legacyOperation`: khóa/kiểm tra dữ liệu đã dùng, thanh toán vé có kết quả, xóa kết quả bóng đá |
| Web | `web-leagues`, `web-search`, `web-preview`, `web-create`, `web-result-list`, `web-result-import` | `legacyOperation` chuyển mọi action `web-*` sang `webImportOperation` |

Action không nhận diện kết thúc bằng `HttpError(404)`. Chi tiết từng vị trí action nằm trong [chỉ mục](docs/codemap-files.md#action-phía-server).

## 5. Auth, DB và module dùng chung

| File | Trách nhiệm và phụ thuộc |
|---|---|
| [auth.ts](lib/auth.ts) | `currentUser` xác minh JWT rồi đọc `userinfo2`; quyền admin lấy lại từ DB. `setSession` tạo cookie `bmt_session` HttpOnly, SameSite=Lax, Secure ở production |
| [session-token.ts](lib/session-token.ts) | JWT HS256, issuer/audience cố định, hết hạn 12 giờ, secret tối thiểu 32 ký tự |
| [login-limit.ts](lib/login-limit.ts) | Bucket SHA-256 theo username lưu DB, tối đa 10 lần/15 phút; có cờ bỏ throttle chỉ ngoài production |
| [validation.ts](lib/validation.ts) | `HttpError`, `text`, `id`, Origin và kiểm tra chi tiết vé; `ticketXml` được gọi để validate dù payload sang PostgreSQL là JSON |
| [db.ts](lib/db.ts) | Pool toàn cục tối đa 3 connection, verify-full TLS, statement timeout 45s; chuyển `@name` thành `$n`, đổi prefix `bmt.` theo schema, normalize thời gian; `transaction` commit/rollback |
| Cùng file | `procedure` chỉ hỗ trợ `bet_login` và `bet_ticket_result`; `command` chỉ cho 5 tên hàm được liệt kê. Đây là gọi PostgreSQL function, không thực thi T-SQL procedure |
| [domain.ts](lib/domain.ts) | Các khóa odds/kết quả và nhãn tiếng Việt; giữ tên legacy `conner`, `way` xuyên suốt hợp đồng |
| [decimal.ts](lib/decimal.ts) | Định dạng số, giữ draft khi gõ, kiểm tra scale; không phải engine tính tiền |
| [ticket-entry.ts](lib/ticket-entry.ts) | Giữ đồng thời ba cửa 1X2; kèo hai cửa tự xóa tiền cửa đối diện ở UI |
| [ticket-report-order.ts](lib/ticket-report-order.ts) | Sắp báo cáo theo thứ tự IIS trước lọc/phân trang, gồm game number và market Esport |
| [copy-betting.ts](lib/copy-betting.ts) | SQL đọc vé football/Esport của nguồn ở trận sắp tới, dựng nhãn và tiền dạng text không padding |
| [list-updates.ts](lib/list-updates.ts) | Khóa dòng và hợp nhất danh sách sau lưu, giữ object không đổi và phân biệt khóa lặp |
| [bet-presentation.ts](lib/bet-presentation.ts) | Màu dòng theo kỳ/game/mã kèo, rút gọn phần thập phân của nhãn |
| [esport-end-game.ts](lib/esport-end-game.ts) | Tự bổ sung hòa cho thị trường có vé, giữ kết quả đã nhập và tính tổng thắng game cho BO x |
| [web-market-adapter.ts](lib/web-market-adapter.ts) | Chuẩn hóa bookmaker, allowlist thị trường, chọn line/giá và suy H1 từ FT; ánh xạ sang field legacy |
| [web-preview-edits.ts](lib/web-preview-edits.ts) | Thêm/bỏ/sửa kèo preview H1/FT, kiểm tra line bước 0,25 và giá, bắt buộc giao bóng `71` |

`legacyReportFilter` còn được test nhưng không được dùng trong đường báo cáo hiện tại. `PrintOdds` và nhánh chọn provider trong wizard có thể xuất hiện trong source mà không nằm trên đường UI đang mở mặc định; xem import/call thực tế trước khi mở rộng.

## 6. Mô hình dữ liệu và pipeline báo cáo

Sơ đồ dưới biểu diễn quan hệ nghiệp vụ; không hàm ý mọi cạnh đều có FOREIGN KEY vật lý. DDL/metadata là căn cứ xác định constraint thực tế.

```mermaid
flowchart LR
  Catalog["bet_team / bet_season / bet_code"] --> Football["bet_match: một dòng mỗi mã kèo"]
  Football -->|trigger refresh_match_total| Pivot["bet_match_total: pivot theo trận"]
  Football --> FT["bet_ticket: user, match, code, ticket"]
  Esport["bet_esport_match"] --> Games["bet_esport_game: game_no 1..6"]
  Games --> EM["vbet_esport_market"]
  EM --> ET["bet_ticket_esport"]
  Champion["bet_champion: nhóm season + time"] --> CT["bet_ticket_champion"]
  FT --> Basis["vbet_ticket_basis"]
  ET --> Basis
  CT --> Basis
  Payment["bet_payment"] --> Basis
  Basis --> Settled["vbet_ticket_settled: NUMERIC"]
  Settled --> Report["bet_ticket_result JSONB"]
  Cutoff["bet_ticket_tracking_cutoff: ID mới nhất"] --> Report
  Report --> Order["orderTicketReport"]
  Order --> Ledger["TicketLedger"]
  Settled --> Ranking["standings"]
  Cutoff --> Ranking
```

| Nhóm bảng | Ý nghĩa |
|---|---|
| `userinfo2`, `bet_host` | Tài khoản tương thích nguồn và dữ liệu nhà cái; auth dùng `userinfo2` |
| `bet_team`, `bet_season`, `bet_code` | Danh mục và mã thị trường |
| `bet_match`, `bet_match_total`, `bet_ticket` | Kèo bóng đá, pivot, vé |
| `bet_esport_match`, `bet_esport_game`, `bet_ticket_esport` | Trận, Game/BO x, vé Esport |
| `bet_champion`, `bet_ticket_champion` | Lựa chọn chung cuộc và vé theo ID lựa chọn |
| `bet_payment` | Phép thuật, tham gia báo cáo dưới mã `00` |
| `bet_api_football_fixture` | Liên kết mã trận nội bộ với fixture ID nhà cung cấp |
| `bet_ticket_tracking_cutoff` | Lịch sử khai báo mốc báo cáo; không xóa vé cũ |
| `cloud_login_attempt`, `migration_import`, `schema_migration`, `bet_web_import_receipt` | Throttle, dấu import, checksum migration và chống nhập web trùng |

Các quy tắc phải giữ khi thay code:

- `save_ticket` football/Esport **xóa rồi ghi lại toàn bộ vé của target trong trận**. Chung cuộc chỉ thay các ID lựa chọn được gửi. `copy-save` cũng đi qua quy tắc này.
- Tiền trong bảng là đơn vị gốc; báo cáo `bet_ticket_result` chia `money/money_win/balance/fee` cho **1.000**. Input vé và `vbet_payment.money` dùng đơn vị gốc. Tránh lấy số hiển thị báo cáo ghi ngược vào bảng.
- Tính tiền ở PostgreSQL bằng NUMERIC: chênh lệch, W/L/D, nửa thắng/thua khi độ lệch 0,25, rate, profit, balance và fee. Một số fee âm được giữ để tương thích nguồn.
- Mốc báo cáo lấy `ORDER BY id DESC LIMIT 1`, không lấy ngày lớn nhất. Hàm báo lỗi nếu lịch sử mốc chưa được khởi tạo.
- `bet_match_total` do trigger cập nhật; quyền sở hữu được hàm lưu phục hồi/đặt lại. Không xem nó là bảng độc lập để chỉ sửa kèo.
- Trạng thái: 1 trực tiếp, 2 sắp tới, 3 chờ kết quả, 4 chưa tất toán, 5 kết thúc. Nhiều trạng thái phụ thuộc vé đang tồn tại.
- Thời gian nghiệp vụ là UTC+7, lưu `timestamp without time zone`; `business_now()` dùng `Asia/Ho_Chi_Minh`. DB helper thêm `Z` để UI hiển thị lại bằng UTC mà giữ giờ tường nguồn. Không tự đổi toàn bộ sang UTC khi sửa format.
- Mã bóng đá gồm family `0..7` và kỳ `1=H1, 2=H2, 3=FT`; `71` giao bóng. Vé thường ghép `code.side`; Esport dùng `G<game>.MARKET.SIDE`; `46` chung cuộc, `00` phép thuật trong báo cáo.

## 7. Các luồng chính

### Đăng nhập

`Workspace.login` → `POST /api/auth` → Origin + validate + throttle → MD5 mật khẩu → `procedure('bet_login')` → đối chiếu legacy `keys/password`, cập nhật lần đăng nhập → JWT cookie → `GET /api/auth` đọc lại danh tính. “Ghi nhớ đăng nhập” điều khiển thời gian tồn tại cookie; “Lưu mật khẩu” lưu username/password ở localStorage theo hành vi IIS, là cơ chế riêng.

### Lưu kèo, nhập vé và kết quả

`Editor` dựng payload → `operate` kiểm tra field/scale → `command` → hàm SQL kiểm tra danh mục/quyền/ownership → ghi bảng → view và trigger phản ánh kết quả. `ticket_codes` lấy kèo hợp lệ và tiền hiện có; `ticketXml` validate phía TypeScript; SQL kiểm tra lại code/target/thời gian nhận vé. Quyền được thực thi phía server/DB, không dựa vào việc ẩn nút UI.

Với `esport-result` có `end_game`, server mở transaction → `require_owner` → khóa dòng game → đọc market có vé → `completeEsportResults` → `save_result`. Thanh toán vé chuyển cờ clear; không phải xóa vé hay chốt số tiền bằng JavaScript.

### Import từ web

`WebImportDialog` → chọn nguồn mặc định API-Football → `web-leagues` → `web-search` → fixture token → `web-preview` → preview token → chỉnh kèo/đối chiếu danh mục → `web-create`.

Server kiểm quyền qua `bet_check_right`, ký receipt JWT theo actor/audience riêng, thời hạn 15 phút. Lấy dữ liệu qua fetch timeout 20s, cache 120s trong tiến trình; API-Football xếp lịch gọi cách nhau khoảng 6,1s. Tạo trận dùng transaction và advisory lock theo external ID, kiểm receipt/link fixture trùng, lưu alias danh mục, gọi `save_match`, loại kèo H2 phát sinh ngoài preview và lưu biên nhận.

Code backend hỗ trợ cả The Odds API; đường “Kèo đấu” mặc định trong UI đi thẳng API-Football. Import kết quả chỉ dùng fixture đã liên kết, kiểm quyền nhà cái/admin, giữ kết quả cũ khi thiếu thống kê. Backend nhận trạng thái HT/FT/AET/PEN, dù lời mô tả trên UI nói chỉ lưu khi kết thúc; H1 có thể cập nhật ở HT.

## 8. Migration và công cụ vận hành

| Migration | Vai trò / đối tượng chính |
|---|---|
| `001-schema.sql` | Schema cơ sở, `business_now`, bảng nguồn ban đầu, throttle/import marker |
| `010-business.sql` | Quyền, market Esport, basis/settled, payment và view trạng thái trận |
| `015-report.sql` | Baseline `bet_ticket_result`, sau đó bị 061 thay thế |
| `020-trigger.sql` | `refresh_match_total`, trigger pivot kèo |
| `025-commands.sql` | Auth, ownership/catalog, `save_match`, `save_esport`, `save_champion`, đổi mật khẩu |
| `030-tickets.sql` | Market bóng đá, `ticket_codes`, `save_ticket`, `ticket_command` |
| `035-results.sql` | `game_outcome`, `save_result`, `delete_match` |
| `040-casefold-keys.sql` | Unique index lower để giữ khóa không phân biệt hoa/thường |
| `050-migration-ledger.sql` | `schema_migration` |
| `060-latest-source-tables.schema.sql` | Fixture link và lịch sử cutoff bổ sung từ nguồn 14/12 |
| `061-tracking-cutoff-report.sql` | Cutoff theo lịch sử, append, parse thời gian và exact-match report |
| `070-explicit-game-numbers.sql` | Thay `save_esport`, giữ `game_no` cụ thể, gồm BO x riêng |
| `071-web-import-receipts.sql` | Biên nhận import ngoài, khóa duy nhất source/external ID |
| `080-load-performance.sql` | Custom plan cho report và view trạng thái Esport gom tập vé một lần |

Importer tạo `001` → các file `.schema.sql` → dữ liệu theo FK → reset sequence → các migration còn lại theo tên → ledger/checksum → ANALYZE → import marker → commit. Đây không phải chỉ chạy mọi SQL theo thứ tự rồi mới chèn dữ liệu.

```mermaid
flowchart LR
  MSSQL["SQL Server nguồn"] --> Export["Export-BmtForNeon.ps1"]
  Export --> ZIP["ZIP private: metadata + JSONL + report mẫu"]
  ZIP --> Push["Push-BmtZipToNeon.ps1"]
  Push --> Import["import-neon.mjs"]
  Import --> Stage["Schema mới / staging"]
  Stage --> Verify["verify-portable-neon.mjs"]
  Verify --> Mode{"Chế độ"}
  Mode -->|tạo mới| Activate["Đổi cấu hình website riêng sau nghiệm thu"]
  Mode -->|thay schema| Archive["Đổi tên schema cũ thành archive trong transaction"]
  Archive --> Reimport["Import đích + verify lần cuối"]
```

| Nhóm script | File và công việc |
|---|---|
| Export portable | `Export-BmtForNeon.ps1`: đọc SQL Server bằng .NET, snapshot dữ liệu/metadata/module, xuất báo cáo và ZIP; báo cáo chạy sau khi nhả khóa bảng nên nguồn cần dừng nhập tới hết export |
| Nạp ZIP | `Push-BmtZipToNeon.ps1`: kiểm đường dẫn ZIP, validate-only hoặc hỏi tạo/thay schema; `neon-import-targets.mjs` liệt kê schema quản lý được |
| Import | `import-neon.mjs`: checksum, transaction, FK order, identity, ledger và tối ưu 080; cho phép thay schema chỉ khi `REPLACE_SCHEMA` khớp đích và có import marker |
| Verify | `verify-portable-neon.mjs`: so nội dung toàn bảng và report với gói xuất; `verify-neon.mjs`: luồng cũ kết nối SQL Server để đối chiếu |
| Nâng nghiệp vụ | `apply-neon-business.mjs`: checksum ledger, áp dụng file chưa ghi nhận, giới hạn target bmt/bmt_trial |
| Hiệu năng | `audit-load-performance.mjs`: read-only EXPLAIN; `apply-load-performance.mjs`: so tương đương/benchmark, mặc định rollback, `--apply` mới commit |
| Sinh SQL | `generate-postgres-schema.mjs` → 001/020; `generate-postgres-commands.mjs` → 025; `generate-postgres-results.mjs` → 035; `generate-casefold-indexes.mjs` → 040; `generate-tracking-cutoff-migration.mjs` → 061 |
| Khảo sát nguồn cũ | `inspect-legacy.ps1`, `export-schema.ps1`, `export-sqlserver-data.mjs`, `check-database.mjs` |
| Cấu hình local | `prepare-neon-env.mjs`, `prepare-sqlserver-env.ps1` tạo file env riêng; không phải dependency của website |
| Codemap | `generate-codemap.mjs` chỉ đọc file công khai trong phạm vi và sinh hai chỉ mục docs |

Generator SQL có thể ghi đè file migration cũ: đọc để hiểu nguồn gốc, không chạy tùy tiện sau khi migration đã được áp dụng. Thay đổi tiếp theo cần migration mới để giữ checksum ledger.

Schema archive giữ dữ liệu cũ để đối soát; không dùng trực tiếp làm website vì function có thể vẫn tham chiếu schema gốc. Verify sau commit thất bại không đồng nghĩa importer có thể tự rollback commit đó.

## 9. Test và cấu hình

| Test | Phạm vi |
|---|---|
| `postgres-business.test.ts` | Full migration trên PGlite; login/quyền, kèo/vé/kết quả, giữ kết quả khi sửa, BO x, cutoff, tiền/phí, thanh toán và mật khẩu |
| `copy-betting.test.ts` | Nhãn, line, đơn vị/chuỗi tiền, lưu vé chép qua PostgreSQL |
| `schema-replacement.test.ts` | Thay schema, giữ archive, rollback lỗi, custom schema và 080 |
| `load-performance.test.ts` | View Esport tối ưu giữ trạng thái/thứ tự/dữ liệu settlement |
| `legacy-parity.test.ts` | Adapter provider, preview H1/FT, end-game |
| `security.test.ts` | Origin, ID, JWT, chi tiết vé và helper bộ lọc legacy |
| `decimal.test.ts`, `ticket-entry.test.ts` | Scale/draft, nhãn/tiền ba cửa 1X2 và kèo hai cửa |
| `list-updates.test.ts`, `ticket-report-order.test.ts` | Hợp nhất dòng và thứ tự IIS |

Smoke UI: `full-parity-smoke.mjs`, `input-controls-smoke.mjs`, `copy-ui-smoke.mjs`, `copy-stability-smoke.mjs`, `saved-login-smoke.mjs`, `ticket-mobile-layout.mjs`, `ui-smoke-test.mjs`, `smoke-test.mjs`. Một số chặn API bằng fixture; một số tạo phiên local và đọc DB. Phải xem script trước khi chọn chạy. Ảnh/report được lưu dưới `test-results`, không phải source.

Lệnh chuẩn trong package: `npm run typecheck`, `npm test`, `npm run build`. Codemap được kiểm tra bằng generator và kiểm liên kết; việc viết tài liệu không đòi kết nối DB hoặc chạy migration.

| Biến / file | Ý nghĩa |
|---|---|
| `DATABASE_URL` | Kết nối website pooled |
| `DIRECT_DATABASE_URL` | Kết nối migration trực tiếp |
| `BMT_SCHEMA` | Schema runtime, mặc định `bmt`, chặn archive |
| `SESSION_SECRET`, `APP_ORIGIN` | Chữ ký phiên/receipt và kiểm Origin |
| `API_FOOTBALL_KEY`, `THE_ODDS_API_KEY` | Provider phía server |
| `SHOW_FEE_COLUMN` | Cờ hiển thị phí trong user payload; chưa có trong `.env.example` |
| `DEV_SKIP_LOGIN_THROTTLE` | Bỏ throttle ngoài production khi bằng `true` |
| `MIGRATION_SCHEMA`, `EXPORT_BUNDLE_DIR`, `REPLACE_SCHEMA` | Target/gói nguồn/chế độ thay schema của script |
| `UI_TEST_ORIGIN` | Origin cho nhiều smoke UI; xem default từng script |
| `vercel.json` | Framework Next.js, vùng function `sin1` |
| `tsconfig.json` | Strict, alias `@/*`, cho import đuôi `.ts` |
| `.gitignore` | Bỏ env riêng, private export, build, ảnh/test output |

## 10. Chỗ cần chú ý khi bảo trì

1. `workspace.tsx` tập trung state, view và form serialization; đổi khóa payload thường cần sửa đồng thời `domain`, editor, `operate` và SQL function.
2. Quyền nằm cả TypeScript và SQL. Nút trong `TicketLedger` có thể hiện theo user nhưng server vẫn chỉ cho nhà cái/admin thanh toán; test theo actor thực tế.
3. `README.md` và `SQL-MAPPING.md` còn mô tả một số luồng chưa chuyển trong khi code đã có web import/end-game/cutoff/bulk clear. `UI-PARITY.md` ghi 070/071 từng chờ phê duyệt; importer hiện áp dụng chúng cho schema mới. Không suy ra trạng thái DB hiện tại từ hai mô tả này.
4. `migration/VERIFICATION.json` là kết quả lịch sử: 16 bảng, 77.550 dòng, 11 report, 0 chênh lệch; không phải phép kiểm tra vừa chạy hoặc chứng nhận mọi thay đổi sau đó.
5. Không có kiểm chứng provider thật, deployment hay nội dung DB trong lần dựng codemap. Hash/import/action/SQL reference trong chỉ mục là phân tích mẫu tĩnh; SQL động và nhánh UI cần đọc thêm theo luồng.

## 11. Đọc code theo mục tiêu

| Muốn thay đổi | Bắt đầu từ | Đọc tiếp / kiểm tra liên quan |
|---|---|---|
| Layout/mobile/modal | `workspace`, `styles`, `popup-body`, `input-controls` | UI smoke tương ứng |
| Nhập vé/1X2 | `legacy-editors.TicketEntryFields`, `ticket-entry` | `operations.ticket-save` → 030, ticket-entry/security/Postgres tests |
| Tiền/lãi lỗ/phí | 010 `vbet_ticket_settled` | 061 report → `db.procedure` → `TicketLedger`; test Postgres + đối chiếu nguồn |
| Trạng thái trận/tốc độ load | 010 football, 080 Esport | `operations`, audit/apply-load-performance, load-performance test |
| Game/BO x và end-game | `legacy-editors`, `esport-end-game` | `operations.esport-result`, 070 và 035, legacy-parity/Postgres tests |
| Lấy trận/kèo ngoài | `web-import-dialog`, `web-import` | adapter/preview-edits, 071, legacy-parity + full-parity smoke |
| Phiên đăng nhập/quyền | auth route, `auth`, `session-token`, `login-limit` | 025 ownership/login và 010 quyền; security/Postgres tests |
| Thay nguồn dữ liệu/import | `REFRESH.md`, `Push-BmtZipToNeon`, `import-neon` | portable verify, metadata và schema-replacement test |

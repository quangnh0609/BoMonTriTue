# Rà soát thiết kế DB và tốc độ load — 14/12/2026

Phạm vi chính: bản cloud Next.js + Neon PostgreSQL trong `Program/cloud`. Đọc schema, migration, view, hàm báo cáo, API và luồng tải giao diện. Không thay đổi DB hoặc logic tính tiền. Kết nối đo chỉ đọc thất bại với `ENOTFOUND`, vì vậy các nhận định dưới đây là phân tích mã nguồn, chưa phải kết quả benchmark Neon. Index thực tế trên server chưa được kiểm tra; danh sách index nhận định theo migration trong repository.

## Các điểm ưu tiên

| Ưu tiên | Phát hiện | Hướng cải tiến |
| --- | --- | --- |
| 1 | `vbet_match_total` và `vbet_esport_match` tính status rồi `row_number()` theo status/khoảng cách thời gian. API lọc bên ngoài view; window function có thể ngăn đẩy bộ lọc xuống trước bước xếp thứ tự. | Tách view dữ liệu/trạng thái khỏi thứ tự hiển thị; lọc tập trận trước khi tính thứ tự. Xem EXPLAIN để xác nhận phạm vi xử lý. |
| 1 | `vbet_esport_match` dùng EXISTS qua `vbet_ticket_settled` để tìm vé chưa có kết quả; nhánh esports mở rộng 28 lựa chọn mỗi game và JOIN bằng chuỗi mã kèo. | Tách phép xác định kết quả cần cho status khỏi công thức tiền; chỉ kiểm tra các market có vé. Đối chiếu toàn bộ status trước/sau, gồm BO x, hòa, kết quả NULL và các thị trường đặc biệt. |
| 1 | `userinfo2` có PK theo `name`; xác thực mỗi API và nhiều JOIN dùng `id`, chưa có index `id` trong migration. | Kiểm tra NULL/trùng `id`; bổ sung unique index nếu dữ liệu đáp ứng. Không cần đổi PK ngay. Lợi ích thời gian tùy số tài khoản, có thể nhỏ. |
| 1 | PK `bet_ticket(user_id,match,code,ticket)` phục vụ theo người; nhiều EXISTS/JOIN và thao tác theo trận dùng `match` trước. | Thử index bắt đầu `(match,code) INCLUDE(clear)`; đo reads và execution time trước/sau. |
| 2 | API danh sách trả toàn bộ dòng, giao diện mới cắt 30 trận bằng `slice`. Ngày mặc định có thể để trống. | Phân trang ở SQL/API, giữ thứ tự ổn định và tie-break bằng ID. Champion phân trang theo nhóm `(season,time)` để không tách nhóm. Tổng báo cáo phải tính trên toàn bộ tập lọc, không chỉ trang hiện tại. |
| 2 | `workspace.load()` luôn chờ catalog rồi mới tải dữ liệu, sau đó mới tải standings/tickets cho trang chủ. Catalog có nhiều EXISTS và các query nối tiếp; home có ba query nối tiếp. | Giữ catalog trong phiên giao diện, làm mới sau mutation danh mục; chạy các request độc lập đồng thời có giới hạn. Catalog vẫn phải giữ phạm vi người dùng; không cache dùng chung dữ liệu quyền. Pool hiện tối đa 3 connection mỗi instance nên đo hàng đợi trước khi tăng đồng thời. |
| 2 | Báo cáo tính lại settlement, tạo detail và nhiều cấp summary, rồi JOIN bổ sung tên/market. | Đo riêng detail, tổng hợp và lọc đúng trận. Tối ưu nhánh báo cáo để không tính cấp tổng không sử dụng; phải giữ nguyên kết quả số tiền, phí và dòng tổng. Chưa nên lưu cứng tổng tiền khi chưa có cơ chế vô hiệu hóa sau sửa kết quả/vé/mốc theo dõi. |

## Index ứng viên để thử trên bản sao

Không phải migration đã áp dụng. Kiểm tra index thực tế và kế hoạch truy vấn trước khi chọn; không thêm tất cả theo mặc định.

```sql
-- Chỉ tạo UNIQUE sau khi kiểm tra id NULL/trùng.
CREATE UNIQUE INDEX ux_userinfo2_id ON bmt.userinfo2(id);
CREATE INDEX ix_bet_ticket_match_code ON bmt.bet_ticket(match,code) INCLUDE(clear);
-- Hỗ trợ lọc ngày sau khi chỉnh truy vấn để lọc trước window/status.
CREATE INDEX ix_bet_match_total_time ON bmt.bet_match_total(time,match);
CREATE INDEX ix_bet_esport_match_time ON bmt.bet_esport_match(match_time,match_id);
```

Nếu lọc giải là luồng chính, thử `(season,time,match)` / `(season,match_time,match_id)` thay vì thêm cả hai loại index ngay. Lọc đội dạng `home=... OR way=...` cần đo trước khi cân nhắc index riêng. Index theo thời gian không giải quyết trực tiếp ORDER BY status động/abs(khoảng cách thời gian).

`bet_esport_game(match_id,game_no)` và `bet_ticket_esport(match_id,code) INCLUDE(clear)` đã có trong schema PostgreSQL; không đề xuất tạo lặp. Kết quả cải thiện khoảng 20 lần trong báo cáo SQL Server tháng 10 là số đo của hệ thống cũ, không áp dụng làm dự báo Neon.

## Nhận xét cấu trúc

`bet_match_total` chứa các cột kèo và `bet_match` chứa các dòng market tương ứng: dữ liệu trùng được đồng bộ bởi trigger. Chưa có bằng chứng cần chuẩn hóa lại ngay để tăng tốc. Chuyển cấu trúc này có phạm vi ảnh hưởng lớn hơn việc sửa truy vấn/index. Giữ NUMERIC cho tiền; không đổi sang float để tối ưu.

Mã esports hiện đóng gói game/market/lựa chọn trong `code`. Về dài hạn có thể thêm các cột định danh có cấu trúc hoặc khóa market để JOIN trực tiếp, nhưng cần ràng buộc nhất quán với mã cũ và đo trước khi triển khai. Không thêm partition hoặc materialized view ở bước đầu khi chưa biết dung lượng, phân bố dữ liệu và chi phí làm mới.

## Xác nhận trước khi triển khai

1. Đọc pg_indexes và số dòng/dung lượng hiện tại; đo EXPLAIN (ANALYZE, BUFFERS) trên bản sao cho danh sách rộng/hẹp, trang chủ, vé một trận và standings.
2. Đo riêng thời gian SQL, thời gian chờ pool, API/TTFB và payload; tách lần kết nối đầu với lần chạy lại. Đo nhiều mẫu thay vì suy ra tốc độ toàn trang từ một truy vấn.
3. Thử index và sửa query từng bước, so sánh kết quả đầy đủ trước/sau. Trạng thái phụ thuộc thời gian nên đối chiếu ở cùng mốc thời gian/transaction.
4. Kiểm tra status, thứ tự, quyền xem, tiền thắng/thua, phí, số dư, dòng tổng và phân trang. Chỉ chuyển migration mới sau khi có bằng chứng cải thiện và kết quả tương đương.

Nguồn mã: `cloud/migration/neon/001-schema.sql`, `010-business.sql`, `040-casefold-keys.sql`, `061-tracking-cutoff-report.sql`; `cloud/lib/operations.ts`, `auth.ts`, `db.ts`; `cloud/app/workspace.tsx`. Báo cáo SQL Server cũ: `20261014-esport-audit.md` cùng thư mục.

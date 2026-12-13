# Đối chiếu nghiệp vụ SQL Server → PostgreSQL

Đích hiện tại: schema `bmt` trong Neon `neondb`, đã cập nhật từ gói export ngày 14/12/2026. Giữ bản định nghĩa gốc trong `sqlserver/modules/` và snapshot cập nhật trong `sqlserver/20261214/` để kiểm tra và đối chiếu. Không chạy T-SQL trực tiếp trên Neon. Xem [quy trình cập nhật dữ liệu](REFRESH.md).

| Procedure nguồn | Đích PostgreSQL / API |
|---|---|
| bet_login | bmt.bet_login, giữ kiểm tra MD5/keys của tài khoản cũ |
| bet_ucChangePass | bmt.change_password, chỉ đổi tài khoản đang đăng nhập |
| bet_setting | Truy vấn tài khoản an toàn trong API auth; chưa chuyển toàn bộ cấu hình nâng cao |
| bet_matches | bmt.vbet_match_total và API matches |
| bet_print | bmt.vbet_match_total và API home; bố cục mới |
| bet_match_insert | bmt.save_match |
| bet_match_result | API match-scores, tổng hợp kết quả từ bet_match |
| bet_match_result_update | bmt.save_result('football', ...) |
| bet_match_delete | bmt.delete_match('football', ...) |
| bet_esport_matches | bmt.vbet_esport_match và API esports |
| bet_esport_match_save | bmt.save_esport, gồm cả các game trước đây được ghi trong C# |
| bet_esport_match_delete | bmt.delete_match('esport', ...) |
| bet_champions | API champions, giữ nhóm mở hoặc còn vé chưa thanh toán |
| bet_champion_insert | bmt.save_champion |
| bet_champion_result | bmt.save_result('champion', ...) |
| bet_champion_delete | bmt.delete_match('champion', ...), chặn hủy nhóm có vé |
| bet_ticket_code | bmt.vbet_football_market và bmt.ticket_codes |
| bet_ticket_esport_code | bmt.vbet_esport_market và bmt.ticket_codes |
| bet_ticket_champion_code | bmt.ticket_codes với kind=champion |
| bet_ticket_insert | bmt.save_ticket với kind=football |
| bet_ticket_esport_insert | bmt.save_ticket với kind=esport |
| bet_ticket_champion_insert | bmt.save_ticket với kind=champion |
| bet_ticket_delete | bmt.ticket_command('delete', ...), gồm cả vé chung cuộc trước đây xử lý riêng bằng C# |
| bet_ticket_clear | bmt.ticket_command('clear', ...), hiện áp dụng từng vé; thao tác hàng loạt chưa có UI/API |
| bet_ticket_copy | API copy đọc các vé đang mở; copy-save ghi bằng transaction và bmt.save_ticket |
| bet_ticket_match | API danh sách trận và kiểm tra người dùng từ phiên |
| bet_ticket_user | API catalog, giữ quy tắc admin/nhà cái được chọn người khác |
| bet_ticket_result | bmt.vbet_ticket_basis → vbet_ticket_settled → bmt.bet_ticket_result(jsonb) |
| bet_table | bmt.bet_ticket_result với user_id=0, type=1; API standings |

Ba function nguồn: `bet_check_right` chuyển cùng danh sách quyền sang `bmt.bet_check_right`; `ff_Inlist` sang `bmt.ff_inlist`; `ff_NumberFormat` được thay bằng định dạng số trong giao diện/hàm làm tròn PostgreSQL cho mẫu đang dùng. Không cam kết giữ bộ diễn giải mọi chuỗi format tùy ý của function cũ.

Bốn view nguồn đều có đối tượng tương ứng trong `010-business.sql`. Dữ liệu nền của `vbet_match_total` dùng số thực NUMERIC thay vì các chuỗi HTML/format ở tầng SQL; trình bày do giao diện đảm nhiệm. `vbet_match_total_for_web` là lớp đọc tương thích cho bố cục mới. Trigger `bet_match_total_insert` chuyển thành function `refresh_match_total` và trigger PostgreSQL, giữ pivot mã kèo và quyền sở hữu trận.

## Các quy tắc tiền được giữ

- Mốc báo cáo theo dòng ID mới nhất trong `bet_ticket_tracking_cutoff`, như DB server mới nhất; giữ đầy đủ lịch sử và cho phép khai báo mốc lùi. Migration 061 thay thế mốc cố định `2026-07-20 12:00:00` của bản khảo sát ban đầu.
- Công thức kết quả/handicap/tài xỉu, half win/half loss khi abs(result_dif)=0.25, tỷ lệ kèo châu Âu và các thị trường esports.
- Công thức fee, kể cả các trường hợp fee âm của hệ thống cũ; không đổi sang một công thức cược khác.
- Đơn vị tiền gốc trong bảng, làm tròn số tiền nhập như các procedure XML cũ; báo cáo chia 1000 và giữ scale của nguồn.
- Tiền/số dư đối ứng nhà cái, thanh toán, số vé và tỷ lệ thắng trong báo cáo tổng hợp.
- Các trường hợp NULL/chưa có kết quả, Hòa và cách các tổng hợp SQL bỏ qua NULL.

11 trường hợp báo cáo đã được đối chiếu trên dữ liệu thật. Test PGlite còn kiểm tra quarter-line, thắng châu Âu, thắng esports, phí chung cuộc, phân quyền, cập nhật mật khẩu và giữ kết quả khi sửa kèo.

## Thay đổi có chủ đích

Không giữ lỗi tạo trận đầu tiên khi bảng trống; không ẩn nhóm chung cuộc mới khi chưa có vé; chỉ cho ghi kết quả đội thuộc nhóm được chọn; chặn xóa nhóm đã có vé; xác minh mã kèo/số tiền trước khi ghi; giữ kết quả khi sửa kèo; bỏ ghép chuỗi SQL động trong bộ lọc báo cáo. Các thay đổi này không biến đổi số liệu lịch sử đã import.

Các tác vụ C# nhập API-Football, in vé và tự xử lý End Game/BO x vẫn cần chuyển riêng để đạt đủ tính năng giao diện cũ. Bản hiện tại là bản chạy thử và bộ migration đã đối chiếu, chưa phải xác nhận có thể tắt ngay server cũ.

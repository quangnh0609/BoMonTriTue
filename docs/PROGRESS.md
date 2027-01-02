# Bàn giao hiện tại

## Xóa nhiều vé

Đã thêm chọn vé tại báo cáo và cửa sổ từng trận trong cloud/app/legacy-panels.tsx, workspace.tsx, styles.css và cloud/lib/operations.ts. TypeScript và ca Playwright mới trong tests/sports.spec.ts đạt với API giả lập. Chưa thử Neon hoặc triển khai.

## Chép bài và phát hành

cloud/lib/copy-betting.ts và cloud/app/workspace.tsx hiển thị thêm cửa đối ứng đang mở. Chọn tất cả chỉ chép vé gốc, đổi cửa lấy số tiền gốc nếu chưa nhập. Build, tests/copy-betting.test.ts với bóng đá và Esport, scripts/copy-pair-smoke.mjs trên Chromium với API giả lập đạt. Phát hành cùng thay đổi popup qua cloud/vercel-neon.

## Popup nhập vé

Đã đặt Xỉu bên trái, Tài bên phải trong cloud/app/legacy-editors.tsx và cloud/lib/ticket-entry.ts. Typecheck và cloud/tests/ticket-entry.test.ts đạt.

## Kéo xuống làm mới trên mobile

Đã sửa kéo giãn danh sách bằng overscroll-behavior-y trên các vùng cuộn con và giữ nhận diện khi touchmove không thể hủy. Build, typecheck, 40 test và 11 màn hình Chromium giả lập đạt. Đã kiểm tra danh sách 50 đội ở đầu, giữa và sự kiện không thể hủy.

Đã nối PullToRefresh với Workspace, NotesPanel và SettingsPanel trên 11 màn hình. TypeScript, build và 40 kiểm thử đạt. Chromium giả lập cảm ứng với API mô phỏng xác nhận kéo 45px bỏ qua, 100px tải đúng API. Phát hành qua cloud/vercel-neon.

## Phân quyền giao diện Cloud

Trong cloud/app/legacy-editors.tsx và workspace.tsx, ẩn trường Người cược và nút Sửa, Xóa theo quyền hiện có. Typecheck đạt sau khi tạo lại kiểu route. Cả 17 tệp kiểm thử đạt, gồm hai tệp Notes chạy lại ngoài sandbox. Chưa kiểm tra trực tiếp trên trình duyệt.

## Biểu tượng màn hình chính

Đã thêm cloud/app/apple-icon.png cho iOS và cloud/public/bmt-{192,512}.png qua app/manifest.ts cho Android. Build đạt. Triển khai qua cloud/vercel-neon, cần kiểm tra trên thiết bị thật.

## Màn hình chính iOS

Cloud bổ sung app/manifest.ts, metadata trong app/layout.tsx và giữ URL khi đổi menu trong app/workspace.tsx. TypeScript và hai ca Chromium 390 px trong tests/navigation.spec.ts đạt. 15/17 tệp kiểm thử đạt trong sandbox, hai tệp note-cloud và note-prompt đạt khi chạy lại ngoài sandbox. Triển khai qua nhánh cloud/vercel-neon. Cần thử trên iPhone thật.

## Kèo Esport trên Trang chủ và nút Cược

app/workspace.tsx dùng chung EsportDetails, app/styles.css dùng chung lưới game. Mở Cược cho trận Esport sắp tới (status 2). Giữ điều kiện quản lý với trận quá giờ. Không đổi API hoặc quyền lưu. tests/sports.spec.ts mô phỏng thành viên gửi vé từ cả hai màn hình. Build, TypeScript và 6 kiểm thử Chromium trên 320, 390, 1280 px đạt.

## Danh sách kèo Esport

BO x chỉ hiển thị hai mốc Tài game và Chấp game. tests/sports.spec.ts kiểm tra mốc -0,75 và +0,5 khi có đủ bốn tỷ lệ 0,9. Không đổi Game 1 hoặc Rồng đầu.

app/workspace.tsx lọc tỷ lệ theo mốc của từng kèo trước khi dựng thẻ game. Giữ chấp 0, các cửa độc lập và giới hạn BO x ở tổng game và chấp game. Không thay đổi API, dữ liệu hay cách tính. tests/sports.spec.ts có dữ liệu mô phỏng tỷ lệ mặc định khi thiếu mốc. Build và kiểm tra Chromium 320, 390, 1280 px đạt.

## Chép bài hai cột

app/workspace.tsx và app/styles.css nhóm vé theo trận, thêm chọn cả trận và tô viền các vé đã chọn. Giữ tổng mọi vé tại đầu trận và tổng vé đã chọn ở chân màn hình. Không sửa API. Build và kiểm tra lưu vé chọn bằng scripts/copy-ui-smoke.mjs với API giả lập đạt. tests/menus.spec.ts đạt ở 320, 390, 1280 px. copy-stability-smoke đạt 3 lượt 1.000 vé mô phỏng.

## Popup Cược phương án C

app/legacy-editors.tsx ghép các cửa theo mã kèo và hiệp hoặc game, tô ô có tiền và tính tổng. app/workspace.tsx đưa tên trận vào tiêu đề. app/styles.css dùng hai cột cho PC và mobile. Giữ API và quy tắc lưu. Build, TypeScript, 3 kiểm thử ticket-entry và tests/sports.spec.ts trên Chromium 320, 390, 1280 px với API mô phỏng đạt.

## Bảy menu và hộp thoại

Đồng bộ Kèo chung cuộc, Chép bài, Phép thuật, Đội, Mùa giải, Yêu cầu và Cài đặt với Trang chủ. Giữ quyền, API và dữ liệu. Chép bài hiện tổng vé chọn trên thanh cố định. Kèo chung cuộc hỗ trợ thu gọn.

Build, TypeScript, 40 kiểm thử và tests/menus.spec.ts trên Chromium 320, 390 và 1280 px với API mô phỏng đạt. Phát hành qua cloud/vercel-neon.

## Trận đấu, Esport và Vé cược

Cloud đã gom thanh công cụ một hàng, khôi phục thẻ kèo và màu trạng thái, hiển thị sáu nút theo quyền trong app/workspace.tsx và app/styles.css. Esport thu gọn theo nhóm riêng. app/legacy-panels.tsx phân biệt dòng người chơi tím và dòng trận xanh trên trang Vé cược. Bỏ Phế riêng trên trang này. Không đổi API, công thức tính hay schema.

Build, TypeScript và tests/sports.spec.ts trên Chromium 320, 390 và 1280 px với API giả lập đạt. Phát hành qua cloud/vercel-neon.

## Điều hướng không dùng header

Cloud đã chuyển tài khoản, giao diện và đăng xuất vào sidebar PC hoặc menu Thêm trên mobile. Trang chủ dùng toàn bộ chiều cao, các trang khác có tiêu đề trong nội dung. Sửa app/workspace.tsx, app/styles.css, tests/navigation.spec.ts và các script smoke. Không thay đổi API hoặc cơ sở dữ liệu. Build, TypeScript, 40 kiểm thử, 6 bài Chromium và theme-refresh-smoke với API giả lập đều đạt.

## Trang chủ Sports Premium

Cloud cập nhật app/workspace.tsx, ranking-panel.tsx, layout.tsx và styles.css. PC giữ sidebar, trận và xếp hạng chia hai cột. Mobile xếp dọc, thanh dưới có bốn lối tắt và menu Thêm theo quyền. Vé nằm phía dưới. Giữ giao diện sáng đã chọn, mặc định tối cho tài khoản chưa chọn. Build và 40/40 kiểm thử đạt. Chromium đạt 6/6 bài điều hướng và xếp hạng với API giả lập ở 320, 390, 768 và 1280 px. Không cần migration.

## Đăng nhập Dark Glass

Cloud cập nhật app/workspace.tsx, app/styles.css và tên truy cập trong hai script smoke. Typecheck sau next typegen và Chromium 320, 390, 1440 px với API giả lập đạt, gồm hiện mật khẩu, lưu và xóa thông tin, báo lỗi. Build Production và 40/40 kiểm thử đạt. Phát hành qua cloud/vercel-neon.

## BMT #10

cloud/app/ranking-panel.tsx và cloud/app/styles.css cho phép lọc bằng chú thích, nhấn lại để xem cả hai. Thang đo và chiều cao hàng thay đổi theo bộ lọc. Không cần migration. Typecheck, build, 40/40 kiểm thử và cloud/tests/ranking.spec.ts trên Chromium 390 và 1280 px với API giả lập đều đạt.

## BMT #9

cloud/app/ranking-panel.tsx và cloud/app/styles.css hiển thị Lãi/lỗ và Số dư trên hai thanh chung thang đo cho từng người. Giữ nguyên API, thứ tự và chế độ bảng. Không cần migration. Typecheck, build, 40/40 kiểm thử và cloud/tests/ranking.spec.ts trên Chromium 390 và 1280 px với API giả lập đều đạt.

## Bảng xếp hạng Cloud

Đã sửa cloud/lib/standings.ts theo IIS 20261016_EsportTicketPopup/bet_ticket_result.sql. Khoản Làm phép chưa thanh toán đã nằm trong tổng trước khi bet_table lọc mã 00. Kiểm thử standings.test.ts kiểm tra cả người chơi và nhà cái. Typecheck, build đạt, 39 test đạt, 1 bỏ qua trên Windows. Neon có khoản mở trong kỳ, đối chiếu với bet_ticket_result không lệch hai cột. SQL Server cục bộ đang dừng, đã đối chiếu migration IIS và cloud/database/schema.sql. Không cần migration.

## Kèo lấy từ web #8

Đã thêm Primeira Liga (Bồ Đào Nha) cho API-Football và The Odds API trong cloud/lib/web-leagues.ts và web-import.ts. Không cần migration. Typecheck, 39 kiểm thử (gồm web-leagues.test.ts), build và lọc giải trên Chromium 390/1280 px với API giả lập đều đạt. Chờ xác minh Production.


## Cài đặt #7
Bản c8c4455 đã xác minh trên Production với API giả lập. Bổ sung trong cloud/app/styles.css và cloud/scripts/settings-smoke.mjs giữ tiêu đề hai bảng khi cuộn. Đã đo vị trí tiêu đề và hàng dữ liệu trên Chromium 390 và 1440 px. Typecheck, build và 37 kiểm thử đạt.

Trong cloud/app/legacy-panels.tsx và styles.css, quản trị viên chuyển giữa danh sách tài khoản và cấu hình mốc. Thành viên chỉ thấy tài khoản của mình. Không đổi API hay schema. Typecheck, 37/37 kiểm thử, build và cloud/scripts/settings-smoke.mjs đạt trên Chromium 390 và 1440 px với API giả lập.

## Thanh tài khoản Cloud

`cloud/app/workspace.tsx` và `cloud/app/styles.css` hiển thị họ tên cạnh nút giao diện, dùng tên đăng nhập khi thiếu họ tên. Đã đạt typecheck, 35 kiểm thử, build và kiểm thử Chromium với dữ liệu giả lập ở 320 và 1280 px (`cloud/scripts/theme-refresh-smoke.mjs`). Chờ triển khai, không cần migration.

## Khởi động BMT Notes

Prompt từ trang Yêu cầu đồng bộ trước khi đọc skill. AGENTS.md và skill hướng dẫn chuyển sang worktree riêng khi cần giữ thay đổi. Đã đạt typecheck, 37 kiểm thử, build và Chromium với API giả lập. Không cần migration. Chờ xác minh trên web sau khi phát hành.

## Cài đặt #5

Đã bỏ đoạn hướng dẫn trong `cloud/app/legacy-panels.tsx`. Typecheck, kiểm thử, build và kiểm tra bố cục Chromium ở 390 và 1280 px đều đạt. Không cần migration.

## Tiến độ Yêu cầu qua Codex Cloud

Trên nhánh `cloud/vercel-neon`, bản `568a837` đã bỏ các nút gửi GitHub Actions và đường gọi cũ. Bản `d2d75d8` cập nhật [quy trình](../cloud/docs/note-cloud.md) và [skill](../cloud/skills/bmt-notes/SKILL.md). Quản trị viên sao chép prompt từ [trang Yêu cầu](../cloud/app/notes-panel.tsx) để dán vào Codex Cloud.

- Vercel đã phục vụ [API tiến độ](../cloud/app/api/note-progress/route.ts). Neon đã áp dụng [migration 089](../cloud/migration/neon/089-note-progress-access.sql). Môi trường BoMonTriTue đã lưu khóa HTTP theo tên miền, giới hạn Git trong repo này và giữ chế độ riêng tư.
- TypeScript và bản build đạt. Cả 35 kiểm thử đều qua. Đã kiểm tra giao diện mobile và desktop bằng dữ liệu giả, ghi thử trên Neon rồi hoàn tác, kiểm tra quyền và đọc theo ID qua Vercel.
- Trên production, trang trả 200 với prompt mới, API thiếu khóa trả 401, API cũ trả 404. Chưa xác minh lệnh chạy từ phiên Codex Cloud mới. Người dùng chọn tự thử trên điện thoại.

Xem [việc tiếp theo](TODO.md).

## BMT #3
BMT #3 đã ẩn menu Yêu cầu và biểu mẫu tạo mới với thành viên trong cloud/app/workspace.tsx và notes-panel.tsx. Giữ quyền xem qua liên kết cũ. cloud/lib/operations.ts và migration 090 kiểm tra quyền tạo mới.

Build, typecheck, kiểm thử PostgreSQL và giao diện Chromium với API giả lập đều đạt. npm test đạt 13/14 tệp trong sandbox. Tệp note-cloud.test.ts đạt khi chạy riêng ngoài sandbox do Git bị chặn. Chưa chạy migration thật hoặc triển khai.

- Đã cập nhật cloud/skills/bmt-notes, cloud/README.md và cloud/docs/note-cloud.md cho quy trình chốt một lần. Đã rà soát hướng dẫn, chưa chạy triển khai thật.

## BMT #4

cloud/app/ranking-panel.tsx và cloud/app/workspace.tsx mặc định mở biểu đồ và lưu chế độ Bảng hoặc Biểu đồ theo tài khoản trong localStorage. Nếu lưu trữ bị chặn vẫn đổi được chế độ trong phiên xem.

Typecheck và build đạt sau khi tách cache Next.js cũ. npm test đạt 35/35 ngoài sandbox. cloud/tests/ranking.spec.ts đạt cả hai kích thước 390 và 1280 px trên Chromium với API giả lập. Đã được phép triển khai Production, không cần migration.

## API tiến độ sau ready

cloud/lib/note-progress-api.ts cho phép deploying, deploy_failed và done qua khóa HTTP hiện có. Đã cập nhật skill, tài liệu và cloud/tests/note-progress-api.test.ts. Typecheck, build và 35/35 kiểm thử đạt. Không cần migration. Đã được phép triển khai API lên Production.

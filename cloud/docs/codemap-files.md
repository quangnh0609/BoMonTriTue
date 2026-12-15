# Chỉ mục source code

Sinh bằng `node scripts/generate-codemap.mjs`. Đường dẫn và số dòng là vị trí của snapshot; chạy lại sau khi sửa source. Chỉ mục dùng mẫu tĩnh, không thay thế phân tích luồng trong [CODEMAP](../CODEMAP.md).

Tổng: **139 file**, **19349 dòng**. Không gồm dependencies, build, secret hoặc dữ liệu private.

## app

| File | Dòng | Điểm vào / đối tượng |
|---|---:|---|
| [app/api/auth/route.ts](../app/api/auth/route.ts) | 32 | GET L10; POST L14 |
| [app/api/data/route.ts](../app/api/data/route.ts) | 25 | POST L8 |
| [app/input-controls.tsx](../app/input-controls.tsx) | 91 | NumericInput L10; validate L17; usePopup L33; update L37; scroll L45; outside L49; SearchSelect L53; choose L62; LinePicker L72; show L77; choose L79; LegacyDateInput L86 |
| [app/layout.tsx](../app/layout.tsx) | 7 | Layout L5 |
| [app/legacy-editors.tsx](../app/legacy-editors.tsx) | 37 | FootballResultFields L9; EsportOddsFields L13; field L15; EsportResultFields L18; ChampionFields L23; ChampionResultFields L27; TicketEntryFields L28; ticketName L30; set L33 |
| [app/legacy-panels.tsx](../app/legacy-panels.tsx) | 48 | dateText L8; legacyApi L9; I L10; SettingsPanel L11; submit L14; TicketLedger L21; PaymentHistory L43; PaymentRows L46; PaymentFields L48 |
| [app/page.tsx](../app/page.tsx) | 2 | Page L2 |
| [app/popup-body.tsx](../app/popup-body.tsx) | 11 | PopupBody L6; collect L8 |
| [app/styles.css](../app/styles.css) | 1852 | Cấu hình, metadata, style hoặc dữ liệu kiểm chứng |
| [app/web-import-dialog.tsx](../app/web-import-dialog.tsx) | 68 | webTime L8; WebImportDialog L9; run L11; chooseSource L15; search L16; preview L17; confirmPreview L19; create L20; loadScores L21; onKeys L26; WebOddsPreview L43; mappingNeeds L53; WebCatalogMapping L64 |
| [app/workspace.tsx](../app/workspace.tsx) | 342 | Icon L19; display L22; timeInput L28; api L29; Workspace L35; load L66; persistLogin L90; login L97; logout L107; save L108; openTicket L151; ticketPopupAction L160; showTickets L176; edit L177; navigate L202; rowActions L203; renderTable L214; newItem L219; OddsTable L252; CopySheet L256; change L266; submit L277; PrintOdds L285; EsportDetails L288; Field L297; ResultSelect L298; Editor L300; pick L303; field L304; submit L305 |

## lib

| File | Dòng | Điểm vào / đối tượng |
|---|---:|---|
| [lib/auth.ts](../lib/auth.ts) | 24 | currentUser L8; setSession L18; requireAdmin L22 |
| [lib/bet-presentation.ts](../lib/bet-presentation.ts) | 10 | betRowStyle L2; betLabel L8 |
| [lib/copy-betting.ts](../lib/copy-betting.ts) | 5 | Cấu hình, metadata, style hoặc dữ liệu kiểm chứng |
| [lib/db.ts](../lib/db.ts) | 50 | database L9; normalize L18; query L26; transaction L35; procedure L40; command L45 |
| [lib/decimal.ts](../lib/decimal.ts) | 15 | decimalText L2; decimalDraft L7; validDecimal L10 |
| [lib/domain.ts](../lib/domain.ts) | 33 | label L25 |
| [lib/esport-end-game.ts](../lib/esport-end-game.ts) | 19 | completeEsportResults L4 |
| [lib/legacy-operations.ts](../lib/legacy-operations.ts) | 51 | legacyOperation L7 |
| [lib/list-updates.ts](../lib/list-updates.ts) | 19 | reconcileRows L3; listRowKey L12 |
| [lib/login-limit.ts](../lib/login-limit.ts) | 16 | limitLogin L5 |
| [lib/operations.ts](../lib/operations.ts) | 118 | required L12; date L13; array L14; checkedDate L15; ownerPayment L16; operate L17; decimals L18 |
| [lib/session-token.ts](../lib/session-token.ts) | 15 | sessionKey L2; signSession L6; verifySession L10 |
| [lib/ticket-entry.ts](../lib/ticket-entry.ts) | 24 | isOneXTwo L1; ticketEntryLabel L5; updateTicketAmounts L16 |
| [lib/ticket-report-order.ts](../lib/ticket-report-order.ts) | 29 | game L4; marketOrder L5; orderTicketReport L18 |
| [lib/validation.ts](../lib/validation.ts) | 39 | text L5; id L9; legacyReportFilter L14; escapeXml L21; ticketXml L24; requireOrigin L37 |
| [lib/web-import.ts](../lib/web-import.ts) | 99 | token L14; receipt L15; source L16; provider L17; leagues L38; fixture L39; getMarkets L41; webImportOperation L42; catalog L56 |
| [lib/web-market-adapter.ts](../lib/web-market-adapter.ts) | 17 | firstHalfLine L5; selectMarkets L6; footballBooks L16; marketFields L17 |
| [lib/web-preview-edits.ts](../lib/web-preview-edits.ts) | 19 | editPreviewMarkets L4 |

## scripts

| File | Dòng | Điểm vào / đối tượng |
|---|---:|---|
| [scripts/Export-BmtForNeon.ps1](../scripts/Export-BmtForNeon.ps1) | 165 | Quote-Identifier L41; New-Command L42; Read-Rows L49; Write-Json L64; Write-JsonLines L68 |
| [scripts/Push-BmtZipToNeon.ps1](../scripts/Push-BmtZipToNeon.ps1) | 97 | Cấu hình, metadata, style hoặc dữ liệu kiểm chứng |
| [scripts/apply-load-performance.mjs](../scripts/apply-load-performance.mjs) | 81 | snapshot L44; benchmark L51 |
| [scripts/apply-neon-business.mjs](../scripts/apply-neon-business.mjs) | 19 | Cấu hình, metadata, style hoặc dữ liệu kiểm chứng |
| [scripts/audit-load-performance.mjs](../scripts/audit-load-performance.mjs) | 37 | Cấu hình, metadata, style hoặc dữ liệu kiểm chứng |
| [scripts/check-database.mjs](../scripts/check-database.mjs) | 14 | Cấu hình, metadata, style hoặc dữ liệu kiểm chứng |
| [scripts/copy-stability-smoke.mjs](../scripts/copy-stability-smoke.mjs) | 37 | Cấu hình, metadata, style hoặc dữ liệu kiểm chứng |
| [scripts/copy-ui-smoke.mjs](../scripts/copy-ui-smoke.mjs) | 73 | Cấu hình, metadata, style hoặc dữ liệu kiểm chứng |
| [scripts/export-schema.ps1](../scripts/export-schema.ps1) | 37 | Cấu hình, metadata, style hoặc dữ liệu kiểm chứng |
| [scripts/export-sqlserver-data.mjs](../scripts/export-sqlserver-data.mjs) | 39 | Cấu hình, metadata, style hoặc dữ liệu kiểm chứng |
| [scripts/full-parity-smoke.mjs](../scripts/full-parity-smoke.mjs) | 55 | nav L23; snap L24 |
| [scripts/generate-casefold-indexes.mjs](../scripts/generate-casefold-indexes.mjs) | 10 | Cấu hình, metadata, style hoặc dữ liệu kiểm chứng |
| [scripts/generate-codemap.mjs](../scripts/generate-codemap.mjs) | 57 | walk L10 |
| [scripts/generate-postgres-commands.mjs](../scripts/generate-postgres-commands.mjs) | 116 | Cấu hình, metadata, style hoặc dữ liệu kiểm chứng |
| [scripts/generate-postgres-results.mjs](../scripts/generate-postgres-results.mjs) | 58 | Cấu hình, metadata, style hoặc dữ liệu kiểm chứng |
| [scripts/generate-postgres-schema.mjs](../scripts/generate-postgres-schema.mjs) | 46 | Cấu hình, metadata, style hoặc dữ liệu kiểm chứng |
| [scripts/generate-tracking-cutoff-migration.mjs](../scripts/generate-tracking-cutoff-migration.mjs) | 56 | Cấu hình, metadata, style hoặc dữ liệu kiểm chứng |
| [scripts/import-neon.mjs](../scripts/import-neon.mjs) | 66 | Cấu hình, metadata, style hoặc dữ liệu kiểm chứng |
| [scripts/input-controls-smoke.mjs](../scripts/input-controls-smoke.mjs) | 45 | Cấu hình, metadata, style hoặc dữ liệu kiểm chứng |
| [scripts/inspect-legacy.ps1](../scripts/inspect-legacy.ps1) | 20 | Cấu hình, metadata, style hoặc dữ liệu kiểm chứng |
| [scripts/neon-import-targets.mjs](../scripts/neon-import-targets.mjs) | 14 | Cấu hình, metadata, style hoặc dữ liệu kiểm chứng |
| [scripts/prepare-neon-env.mjs](../scripts/prepare-neon-env.mjs) | 11 | Cấu hình, metadata, style hoặc dữ liệu kiểm chứng |
| [scripts/prepare-sqlserver-env.ps1](../scripts/prepare-sqlserver-env.ps1) | 27 | Cấu hình, metadata, style hoặc dữ liệu kiểm chứng |
| [scripts/saved-login-smoke.mjs](../scripts/saved-login-smoke.mjs) | 24 | Cấu hình, metadata, style hoặc dữ liệu kiểm chứng |
| [scripts/smoke-test.mjs](../scripts/smoke-test.mjs) | 52 | Cấu hình, metadata, style hoặc dữ liệu kiểm chứng |
| [scripts/ticket-mobile-layout.mjs](../scripts/ticket-mobile-layout.mjs) | 49 | Cấu hình, metadata, style hoặc dữ liệu kiểm chứng |
| [scripts/ui-smoke-test.mjs](../scripts/ui-smoke-test.mjs) | 67 | Cấu hình, metadata, style hoặc dữ liệu kiểm chứng |
| [scripts/verify-neon.mjs](../scripts/verify-neon.mjs) | 53 | Cấu hình, metadata, style hoặc dữ liệu kiểm chứng |
| [scripts/verify-portable-neon.mjs](../scripts/verify-portable-neon.mjs) | 73 | Cấu hình, metadata, style hoặc dữ liệu kiểm chứng |

## tests

| File | Dòng | Điểm vào / đối tượng |
|---|---:|---|
| [tests/copy-betting.test.ts](../tests/copy-betting.test.ts) | 32 | Cấu hình, metadata, style hoặc dữ liệu kiểm chứng |
| [tests/decimal.test.ts](../tests/decimal.test.ts) | 27 | Cấu hình, metadata, style hoặc dữ liệu kiểm chứng |
| [tests/legacy-parity.test.ts](../tests/legacy-parity.test.ts) | 41 | Cấu hình, metadata, style hoặc dữ liệu kiểm chứng |
| [tests/list-updates.test.ts](../tests/list-updates.test.ts) | 22 | Cấu hình, metadata, style hoặc dữ liệu kiểm chứng |
| [tests/load-performance.test.ts](../tests/load-performance.test.ts) | 35 | Cấu hình, metadata, style hoặc dữ liệu kiểm chứng |
| [tests/postgres-business.test.ts](../tests/postgres-business.test.ts) | 83 | Cấu hình, metadata, style hoặc dữ liệu kiểm chứng |
| [tests/schema-replacement.test.ts](../tests/schema-replacement.test.ts) | 37 | Cấu hình, metadata, style hoặc dữ liệu kiểm chứng |
| [tests/security.test.ts](../tests/security.test.ts) | 29 | Cấu hình, metadata, style hoặc dữ liệu kiểm chứng |
| [tests/ticket-entry.test.ts](../tests/ticket-entry.test.ts) | 25 | Cấu hình, metadata, style hoặc dữ liệu kiểm chứng |
| [tests/ticket-report-order.test.ts](../tests/ticket-report-order.test.ts) | 22 | Cấu hình, metadata, style hoặc dữ liệu kiểm chứng |

## database

| File | Dòng | Điểm vào / đối tượng |
|---|---:|---|
| [database/schema.sql](../database/schema.sql) | 3043 | function ff_NumberFormat L13; function ff_Inlist L61; function [dbo].[bet_check_right] L86; table [dbo].[bet_season] L113; table [dbo].[bet_team] L130; table [dbo].[userinfo2] L147; table [dbo].[bet_esport_match] L235; table [dbo].[bet_esport_game] L256; table [dbo].[bet_ticket_esport] L321; view [dbo].[vbet_esport_match] L342; table [dbo].[bet_match_total] L444; table [dbo].[bet_match] L525; table [dbo].[bet_ticket] L553; view [dbo].[vbet_match_total_for_web] L576; table [dbo].[bet_payment] L644; view [dbo].[vbet_payment] L663; view [dbo].[vbet_match_total] L674; table [dbo].[bet_code] L749; table [dbo].[bet_host] L764; table [dbo].[bet_champion] L778; table [dbo].[bet_ticket_champion] L799; proc [dbo].[bet_ticket_champion_insert] L848; proc [dbo].[bet_ticket_champion_code] L874; proc [dbo].[bet_setting] L903; proc [dbo].[bet_ucChangePass] L923; proc [dbo].[bet_ticket_user] L949; proc [dbo].[bet_champion_insert] L970; proc [dbo].[bet_champion_delete] L1043; proc [dbo].[bet_esport_match_save] L1070; proc [dbo].[bet_login] L1155; proc [dbo].[bet_champions] L1171; proc [dbo].[bet_champion_result] L1208; proc [dbo].[bet_esport_match_delete] L1240; proc [dbo].[bet_match_insert] L1275; proc [dbo].[bet_match_delete] L1536; proc [dbo].[bet_match_result_update] L1561; proc [dbo].[bet_ticket_esport_code] L1620; proc [dbo].[bet_ticket_code] L1708; proc [dbo].[bet_ticket_clear] L1810; proc [dbo].[bet_match_result] L1948; proc [dbo].[bet_esport_matches] L1988; proc [dbo].[bet_ticket_result] L2012; proc [dbo].[bet_ticket_match] L2442; proc [dbo].[bet_ticket_insert] L2462; proc [dbo].[bet_ticket_esport_insert] L2499; proc [dbo].[bet_ticket_delete] L2552; proc [dbo].[bet_ticket_copy] L2610; proc [dbo].[bet_print] L2849; proc [dbo].[bet_matches] L2941; proc [dbo].[bet_table] L2973; trigger bet_match_total_insert L2999 |
| [database/source-columns.json](../database/source-columns.json) | 2657 | Cấu hình, metadata, style hoặc dữ liệu kiểm chứng |

## migration

| File | Dòng | Điểm vào / đối tượng |
|---|---:|---|
| [migration/REFRESH.md](../migration/REFRESH.md) | 50 | Cấu hình, metadata, style hoặc dữ liệu kiểm chứng |
| [migration/SQL-MAPPING.md](../migration/SQL-MAPPING.md) | 56 | Cấu hình, metadata, style hoặc dữ liệu kiểm chứng |
| [migration/VERIFICATION.json](../migration/VERIFICATION.json) | 99 | Cấu hình, metadata, style hoặc dữ liệu kiểm chứng |
| [migration/neon/001-schema.sql](../migration/neon/001-schema.sql) | 331 | function bmt.business_now L4; table bmt."bet_champion" L6; table bmt."bet_code" L19; table bmt."bet_esport_game" L26; index "uq_bet_esport_game" L77; table bmt."bet_esport_match" L79; table bmt."bet_host" L92; table bmt."bet_match" L98; table bmt."bet_match_total" L117; table bmt."bet_payment" L190; table bmt."bet_season" L200; table bmt."bet_team" L209; table bmt."bet_ticket" L218; table bmt."bet_ticket_champion" L229; table bmt."bet_ticket_esport" L238; index "ix_bet_ticket_esport_match_code" L247; table bmt."userinfo2" L249; table bmt.cloud_login_attempt L330; table bmt.migration_import L331 |
| [migration/neon/010-business.sql](../migration/neon/010-business.sql) | 131 | function bmt.is_admin L3; function bmt.bet_check_right L6; function bmt.ff_inlist L9; function bmt.ff_numberformat L12; view bmt.vbet_esport_market L14; view bmt.vbet_ticket_basis L56; view bmt.vbet_ticket_settled L75; view bmt.vbet_payment L102; view bmt.vbet_match_total L106; view bmt.vbet_match_total_for_web L117; view bmt.vbet_esport_match L119 |
| [migration/neon/015-report.sql](../migration/neon/015-report.sql) | 74 | function bmt.bet_ticket_result L1 |
| [migration/neon/020-trigger.sql](../migration/neon/020-trigger.sql) | 9 | function bmt.refresh_match_total L1; trigger bet_match_total_insert L9 |
| [migration/neon/025-commands.sql](../migration/neon/025-commands.sql) | 119 | function bmt.input_numeric L2; function bmt.require_catalog L3; function bmt.require_owner L8; function bmt.bet_login L16; function bmt.change_password L23; function bmt.save_match L31; function bmt.save_esport L75; function bmt.save_champion L97 |
| [migration/neon/030-tickets.sql](../migration/neon/030-tickets.sql) | 84 | view bmt.vbet_football_market L1; function bmt.ticket_codes L12; function bmt.save_ticket L24; function bmt.ticket_command L55 |
| [migration/neon/035-results.sql](../migration/neon/035-results.sql) | 56 | function bmt.game_outcome L2; function bmt.save_result L10; function bmt.delete_match L42 |
| [migration/neon/040-casefold-keys.sql](../migration/neon/040-casefold-keys.sql) | 10 | index "bet_code_casefold_key" L2; index "bet_esport_match_casefold_key" L3; index "bet_match_casefold_key" L4; index "bet_match_total_casefold_key" L5; index "bet_season_casefold_key" L6; index "bet_team_casefold_key" L7; index "bet_ticket_casefold_key" L8; index "bet_ticket_esport_casefold_key" L9; index "userinfo2_casefold_key" L10 |
| [migration/neon/050-migration-ledger.sql](../migration/neon/050-migration-ledger.sql) | 5 | table bmt.schema_migration L1 |
| [migration/neon/060-latest-source-tables.schema.sql](../migration/neon/060-latest-source-tables.schema.sql) | 17 | table bmt.bet_api_football_fixture L3; index bet_api_football_fixture_casefold_key L7; table bmt.bet_ticket_tracking_cutoff L9 |
| [migration/neon/061-tracking-cutoff-report.sql](../migration/neon/061-tracking-cutoff-report.sql) | 115 | function bmt.tracking_cutoff L2; function bmt.parse_report_datetime L10; function bmt.bet_ticket_tracking_cutoff_append L21; function bmt.bet_ticket_result L33 |
| [migration/neon/070-explicit-game-numbers.sql](../migration/neon/070-explicit-game-numbers.sql) | 24 | function bmt.save_esport L2 |
| [migration/neon/071-web-import-receipts.sql](../migration/neon/071-web-import-receipts.sql) | 8 | table bmt.bet_web_import_receipt L1 |
| [migration/neon/080-load-performance.sql](../migration/neon/080-load-performance.sql) | 37 | view bmt.vbet_esport_match L7 |
| [migration/sqlserver/20261214/bet_ticket_result.sql](../migration/sqlserver/20261214/bet_ticket_result.sql) | 477 | proc [dbo].[bet_ticket_result] L2 |
| [migration/sqlserver/20261214/bet_ticket_tracking_cutoff_append.sql](../migration/sqlserver/20261214/bet_ticket_tracking_cutoff_append.sql) | 29 | proc dbo.bet_ticket_tracking_cutoff_append L2 |
| [migration/sqlserver/20261214/relational-metadata.json](../migration/sqlserver/20261214/relational-metadata.json) | 426 | Cấu hình, metadata, style hoặc dữ liệu kiểm chứng |
| [migration/sqlserver/20261214/source-columns.json](../migration/sqlserver/20261214/source-columns.json) | 3551 | Cấu hình, metadata, style hoặc dữ liệu kiểm chứng |
| [migration/sqlserver/modules/bet_champion_delete.sql](../migration/sqlserver/modules/bet_champion_delete.sql) | 21 | proc [dbo].[bet_champion_delete] L2 |
| [migration/sqlserver/modules/bet_champion_insert.sql](../migration/sqlserver/modules/bet_champion_insert.sql) | 67 | proc [dbo].[bet_champion_insert] L2 |
| [migration/sqlserver/modules/bet_champion_result.sql](../migration/sqlserver/modules/bet_champion_result.sql) | 25 | proc [dbo].[bet_champion_result] L1 |
| [migration/sqlserver/modules/bet_champions.sql](../migration/sqlserver/modules/bet_champions.sql) | 32 | proc [dbo].[bet_champions] L2 |
| [migration/sqlserver/modules/bet_check_right.sql](../migration/sqlserver/modules/bet_check_right.sql) | 22 | function [dbo].[bet_check_right] L2 |
| [migration/sqlserver/modules/bet_esport_match_delete.sql](../migration/sqlserver/modules/bet_esport_match_delete.sql) | 29 | proc [dbo].[bet_esport_match_delete] L2 |
| [migration/sqlserver/modules/bet_esport_match_save.sql](../migration/sqlserver/modules/bet_esport_match_save.sql) | 79 | proc [dbo].[bet_esport_match_save] L2 |
| [migration/sqlserver/modules/bet_esport_matches.sql](../migration/sqlserver/modules/bet_esport_matches.sql) | 17 | proc [dbo].[bet_esport_matches] L1 |
| [migration/sqlserver/modules/bet_login.sql](../migration/sqlserver/modules/bet_login.sql) | 10 | proc [dbo].[bet_login] L2 |
| [migration/sqlserver/modules/bet_match_delete.sql](../migration/sqlserver/modules/bet_match_delete.sql) | 20 | proc [dbo].[bet_match_delete] L2 |
| [migration/sqlserver/modules/bet_match_insert.sql](../migration/sqlserver/modules/bet_match_insert.sql) | 255 | proc [dbo].[bet_match_insert] L2 |
| [migration/sqlserver/modules/bet_match_result.sql](../migration/sqlserver/modules/bet_match_result.sql) | 34 | proc [dbo].[bet_match_result] L1 |
| [migration/sqlserver/modules/bet_match_result_update.sql](../migration/sqlserver/modules/bet_match_result_update.sql) | 52 | proc [dbo].[bet_match_result_update] L1 |
| [migration/sqlserver/modules/bet_match_total_insert.sql](../migration/sqlserver/modules/bet_match_total_insert.sql) | 42 | trigger bet_match_total_insert L1 |
| [migration/sqlserver/modules/bet_matches.sql](../migration/sqlserver/modules/bet_matches.sql) | 25 | proc [dbo].[bet_matches] L1 |
| [migration/sqlserver/modules/bet_print.sql](../migration/sqlserver/modules/bet_print.sql) | 86 | proc [dbo].[bet_print] L1 |
| [migration/sqlserver/modules/bet_setting.sql](../migration/sqlserver/modules/bet_setting.sql) | 14 | proc [dbo].[bet_setting] L2 |
| [migration/sqlserver/modules/bet_table.sql](../migration/sqlserver/modules/bet_table.sql) | 21 | proc [dbo].[bet_table] L2 |
| [migration/sqlserver/modules/bet_ticket_champion_code.sql](../migration/sqlserver/modules/bet_ticket_champion_code.sql) | 22 | proc [dbo].[bet_ticket_champion_code] L1 |
| [migration/sqlserver/modules/bet_ticket_champion_insert.sql](../migration/sqlserver/modules/bet_ticket_champion_insert.sql) | 20 | proc [dbo].[bet_ticket_champion_insert] L1 |
| [migration/sqlserver/modules/bet_ticket_clear.sql](../migration/sqlserver/modules/bet_ticket_clear.sql) | 133 | proc [dbo].[bet_ticket_clear] L2 |
| [migration/sqlserver/modules/bet_ticket_code.sql](../migration/sqlserver/modules/bet_ticket_code.sql) | 95 | proc [dbo].[bet_ticket_code] L1 |
| [migration/sqlserver/modules/bet_ticket_copy.sql](../migration/sqlserver/modules/bet_ticket_copy.sql) | 233 | proc [dbo].[bet_ticket_copy] L1 |
| [migration/sqlserver/modules/bet_ticket_delete.sql](../migration/sqlserver/modules/bet_ticket_delete.sql) | 53 | proc [dbo].[bet_ticket_delete] L2 |
| [migration/sqlserver/modules/bet_ticket_esport_code.sql](../migration/sqlserver/modules/bet_ticket_esport_code.sql) | 83 | proc [dbo].[bet_ticket_esport_code] L2 |
| [migration/sqlserver/modules/bet_ticket_esport_insert.sql](../migration/sqlserver/modules/bet_ticket_esport_insert.sql) | 47 | proc [dbo].[bet_ticket_esport_insert] L2 |
| [migration/sqlserver/modules/bet_ticket_insert.sql](../migration/sqlserver/modules/bet_ticket_insert.sql) | 31 | proc [dbo].[bet_ticket_insert] L2 |
| [migration/sqlserver/modules/bet_ticket_match.sql](../migration/sqlserver/modules/bet_ticket_match.sql) | 14 | proc [dbo].[bet_ticket_match] L2 |
| [migration/sqlserver/modules/bet_ticket_result.sql](../migration/sqlserver/modules/bet_ticket_result.sql) | 424 | proc [dbo].[bet_ticket_result] L2 |
| [migration/sqlserver/modules/bet_ticket_user.sql](../migration/sqlserver/modules/bet_ticket_user.sql) | 15 | proc [dbo].[bet_ticket_user] L2 |
| [migration/sqlserver/modules/bet_ucChangePass.sql](../migration/sqlserver/modules/bet_ucChangePass.sql) | 20 | proc [dbo].[bet_ucChangePass] L2 |
| [migration/sqlserver/modules/ff_Inlist.sql](../migration/sqlserver/modules/ff_Inlist.sql) | 19 | function ff_Inlist L1 |
| [migration/sqlserver/modules/ff_NumberFormat.sql](../migration/sqlserver/modules/ff_NumberFormat.sql) | 42 | function ff_NumberFormat L1 |
| [migration/sqlserver/modules/vbet_esport_match.sql](../migration/sqlserver/modules/vbet_esport_match.sql) | 97 | view [dbo].[vbet_esport_match] L2 |
| [migration/sqlserver/modules/vbet_match_total.sql](../migration/sqlserver/modules/vbet_match_total.sql) | 70 | view [dbo].[vbet_match_total] L2 |
| [migration/sqlserver/modules/vbet_match_total_for_web.sql](../migration/sqlserver/modules/vbet_match_total_for_web.sql) | 63 | view [dbo].[vbet_match_total_for_web] L2 |
| [migration/sqlserver/modules/vbet_payment.sql](../migration/sqlserver/modules/vbet_payment.sql) | 5 | view [dbo].[vbet_payment] L2 |
| [migration/sqlserver/relational-metadata.json](../migration/sqlserver/relational-metadata.json) | 341 | Cấu hình, metadata, style hoặc dữ liệu kiểm chứng |

## (root)

| File | Dòng | Điểm vào / đối tượng |
|---|---:|---|
| [.env.example](../.env.example) | 11 | Cấu hình, metadata, style hoặc dữ liệu kiểm chứng |
| [.gitignore](../.gitignore) | 12 | Cấu hình, metadata, style hoặc dữ liệu kiểm chứng |
| [AGENTS.md](../AGENTS.md) | 17 | Cấu hình, metadata, style hoặc dữ liệu kiểm chứng |
| [README.md](../README.md) | 122 | Cấu hình, metadata, style hoặc dữ liệu kiểm chứng |
| [UI-PARITY.md](../UI-PARITY.md) | 32 | Cấu hình, metadata, style hoặc dữ liệu kiểm chứng |
| [next-env.d.ts](../next-env.d.ts) | 7 | Cấu hình, metadata, style hoặc dữ liệu kiểm chứng |
| [next.config.ts](../next.config.ts) | 15 | Cấu hình, metadata, style hoặc dữ liệu kiểm chứng |
| [package.json](../package.json) | 36 | Cấu hình, metadata, style hoặc dữ liệu kiểm chứng |
| [tsconfig.json](../tsconfig.json) | 42 | Cấu hình, metadata, style hoặc dữ liệu kiểm chứng |
| [vercel.json](../vercel.json) | 1 | Cấu hình, metadata, style hoặc dữ liệu kiểm chứng |

## Quan hệ import nội bộ

| File gọi | File được import |
|---|---|
| [app/api/auth/route.ts](../app/api/auth/route.ts) L4 | [lib/auth.ts](../lib/auth.ts) |
| [app/api/auth/route.ts](../app/api/auth/route.ts) L5 | [lib/db.ts](../lib/db.ts) |
| [app/api/auth/route.ts](../app/api/auth/route.ts) L6 | [lib/validation.ts](../lib/validation.ts) |
| [app/api/auth/route.ts](../app/api/auth/route.ts) L7 | [lib/login-limit.ts](../lib/login-limit.ts) |
| [app/api/data/route.ts](../app/api/data/route.ts) L2 | [lib/auth.ts](../lib/auth.ts) |
| [app/api/data/route.ts](../app/api/data/route.ts) L3 | [lib/operations.ts](../lib/operations.ts) |
| [app/api/data/route.ts](../app/api/data/route.ts) L4 | [lib/validation.ts](../lib/validation.ts) |
| [app/input-controls.tsx](../app/input-controls.tsx) L5 | [lib/decimal.ts](../lib/decimal.ts) |
| [app/layout.tsx](../app/layout.tsx) L2 | [app/styles.css](../app/styles.css) |
| [app/legacy-editors.tsx](../app/legacy-editors.tsx) L3 | [lib/bet-presentation.ts](../lib/bet-presentation.ts) |
| [app/legacy-editors.tsx](../app/legacy-editors.tsx) L4 | [lib/ticket-entry.ts](../lib/ticket-entry.ts) |
| [app/legacy-editors.tsx](../app/legacy-editors.tsx) L5 | [lib/domain.ts](../lib/domain.ts) |
| [app/legacy-editors.tsx](../app/legacy-editors.tsx) L6 | [app/input-controls.tsx](../app/input-controls.tsx) |
| [app/legacy-editors.tsx](../app/legacy-editors.tsx) L7 | [app/legacy-panels.tsx](../app/legacy-panels.tsx) |
| [app/legacy-panels.tsx](../app/legacy-panels.tsx) L2 | [lib/bet-presentation.ts](../lib/bet-presentation.ts) |
| [app/legacy-panels.tsx](../app/legacy-panels.tsx) L4 | [app/input-controls.tsx](../app/input-controls.tsx) |
| [app/page.tsx](../app/page.tsx) L1 | [app/workspace.tsx](../app/workspace.tsx) |
| [app/web-import-dialog.tsx](../app/web-import-dialog.tsx) L2 | [app/popup-body.tsx](../app/popup-body.tsx) |
| [app/web-import-dialog.tsx](../app/web-import-dialog.tsx) L4 | [app/input-controls.tsx](../app/input-controls.tsx) |
| [app/web-import-dialog.tsx](../app/web-import-dialog.tsx) L5 | [app/legacy-panels.tsx](../app/legacy-panels.tsx) |
| [app/web-import-dialog.tsx](../app/web-import-dialog.tsx) L6 | [lib/web-preview-edits.ts](../lib/web-preview-edits.ts) |
| [app/workspace.tsx](../app/workspace.tsx) L3 | [lib/list-updates.ts](../lib/list-updates.ts) |
| [app/workspace.tsx](../app/workspace.tsx) L4 | [lib/decimal.ts](../lib/decimal.ts) |
| [app/workspace.tsx](../app/workspace.tsx) L5 | [lib/bet-presentation.ts](../lib/bet-presentation.ts) |
| [app/workspace.tsx](../app/workspace.tsx) L6 | [app/web-import-dialog.tsx](../app/web-import-dialog.tsx) |
| [app/workspace.tsx](../app/workspace.tsx) L7 | [app/legacy-panels.tsx](../app/legacy-panels.tsx) |
| [app/workspace.tsx](../app/workspace.tsx) L8 | [app/legacy-editors.tsx](../app/legacy-editors.tsx) |
| [app/workspace.tsx](../app/workspace.tsx) L9 | [app/input-controls.tsx](../app/input-controls.tsx) |
| [app/workspace.tsx](../app/workspace.tsx) L10 | [lib/domain.ts](../lib/domain.ts) |
| [lib/auth.ts](../lib/auth.ts) L3 | [lib/db.ts](../lib/db.ts) |
| [lib/auth.ts](../lib/auth.ts) L4 | [lib/validation.ts](../lib/validation.ts) |
| [lib/auth.ts](../lib/auth.ts) L5 | [lib/session-token.ts](../lib/session-token.ts) |
| [lib/bet-presentation.ts](../lib/bet-presentation.ts) L1 | [lib/decimal.ts](../lib/decimal.ts) |
| [lib/db.ts](../lib/db.ts) L2 | [lib/ticket-report-order.ts](../lib/ticket-report-order.ts) |
| [lib/legacy-operations.ts](../lib/legacy-operations.ts) L2 | [lib/web-import.ts](../lib/web-import.ts) |
| [lib/legacy-operations.ts](../lib/legacy-operations.ts) L3 | [lib/db.ts](../lib/db.ts) |
| [lib/legacy-operations.ts](../lib/legacy-operations.ts) L4 | [lib/auth.ts](../lib/auth.ts) |
| [lib/legacy-operations.ts](../lib/legacy-operations.ts) L5 | [lib/validation.ts](../lib/validation.ts) |
| [lib/login-limit.ts](../lib/login-limit.ts) L3 | [lib/db.ts](../lib/db.ts) |
| [lib/login-limit.ts](../lib/login-limit.ts) L4 | [lib/validation.ts](../lib/validation.ts) |
| [lib/operations.ts](../lib/operations.ts) L2 | [lib/copy-betting.ts](../lib/copy-betting.ts) |
| [lib/operations.ts](../lib/operations.ts) L3 | [lib/decimal.ts](../lib/decimal.ts) |
| [lib/operations.ts](../lib/operations.ts) L4 | [lib/domain.ts](../lib/domain.ts) |
| [lib/operations.ts](../lib/operations.ts) L5 | [lib/esport-end-game.ts](../lib/esport-end-game.ts) |
| [lib/operations.ts](../lib/operations.ts) L6 | [lib/legacy-operations.ts](../lib/legacy-operations.ts) |
| [lib/operations.ts](../lib/operations.ts) L7 | [lib/db.ts](../lib/db.ts) |
| [lib/operations.ts](../lib/operations.ts) L8 | [lib/auth.ts](../lib/auth.ts) |
| [lib/operations.ts](../lib/operations.ts) L9 | [lib/validation.ts](../lib/validation.ts) |
| [lib/web-import.ts](../lib/web-import.ts) L2 | [lib/web-preview-edits.ts](../lib/web-preview-edits.ts) |
| [lib/web-import.ts](../lib/web-import.ts) L5 | [lib/db.ts](../lib/db.ts) |
| [lib/web-import.ts](../lib/web-import.ts) L6 | [lib/auth.ts](../lib/auth.ts) |
| [lib/web-import.ts](../lib/web-import.ts) L7 | [lib/validation.ts](../lib/validation.ts) |
| [lib/web-import.ts](../lib/web-import.ts) L8 | [lib/web-market-adapter.ts](../lib/web-market-adapter.ts) |
| [lib/web-preview-edits.ts](../lib/web-preview-edits.ts) L1 | [lib/web-market-adapter.ts](../lib/web-market-adapter.ts) |
| [scripts/smoke-test.mjs](../scripts/smoke-test.mjs) L4 | [lib/session-token.ts](../lib/session-token.ts) |
| [scripts/ui-smoke-test.mjs](../scripts/ui-smoke-test.mjs) L7 | [lib/session-token.ts](../lib/session-token.ts) |
| [tests/copy-betting.test.ts](../tests/copy-betting.test.ts) L5 | [lib/copy-betting.ts](../lib/copy-betting.ts) |
| [tests/copy-betting.test.ts](../tests/copy-betting.test.ts) L6 | [lib/validation.ts](../lib/validation.ts) |
| [tests/decimal.test.ts](../tests/decimal.test.ts) L3 | [lib/decimal.ts](../lib/decimal.ts) |
| [tests/decimal.test.ts](../tests/decimal.test.ts) L4 | [lib/web-preview-edits.ts](../lib/web-preview-edits.ts) |
| [tests/legacy-parity.test.ts](../tests/legacy-parity.test.ts) L3 | [lib/esport-end-game.ts](../lib/esport-end-game.ts) |
| [tests/legacy-parity.test.ts](../tests/legacy-parity.test.ts) L4 | [lib/web-market-adapter.ts](../lib/web-market-adapter.ts) |
| [tests/legacy-parity.test.ts](../tests/legacy-parity.test.ts) L9 | [lib/web-preview-edits.ts](../lib/web-preview-edits.ts) |
| [tests/list-updates.test.ts](../tests/list-updates.test.ts) L3 | [lib/list-updates.ts](../lib/list-updates.ts) |
| [tests/security.test.ts](../tests/security.test.ts) L3 | [lib/validation.ts](../lib/validation.ts) |
| [tests/security.test.ts](../tests/security.test.ts) L4 | [lib/session-token.ts](../lib/session-token.ts) |
| [tests/ticket-entry.test.ts](../tests/ticket-entry.test.ts) L3 | [lib/ticket-entry.ts](../lib/ticket-entry.ts) |
| [tests/ticket-entry.test.ts](../tests/ticket-entry.test.ts) L4 | [lib/validation.ts](../lib/validation.ts) |
| [tests/ticket-report-order.test.ts](../tests/ticket-report-order.test.ts) L3 | [lib/ticket-report-order.ts](../lib/ticket-report-order.ts) |

## Action phía server

| Action | Bộ xử lý |
|---|---|
| `settings` | [lib/legacy-operations.ts](../lib/legacy-operations.ts) L10 |
| `cutoff-save` | [lib/legacy-operations.ts](../lib/legacy-operations.ts) L11 |
| `account-password` | [lib/legacy-operations.ts](../lib/legacy-operations.ts) L15 |
| `catalog-rename` | [lib/legacy-operations.ts](../lib/legacy-operations.ts) L20 |
| `catalog-delete` | [lib/legacy-operations.ts](../lib/legacy-operations.ts) L24 |
| `ticket-bulk-clear` | [lib/legacy-operations.ts](../lib/legacy-operations.ts) L28 |
| `match-result-clear` | [lib/legacy-operations.ts](../lib/legacy-operations.ts) L46 |
| `match-save` | [lib/operations.ts](../lib/operations.ts) L19 |
| `esport-save` | [lib/operations.ts](../lib/operations.ts) L20 |
| `champion-save` | [lib/operations.ts](../lib/operations.ts) L21 |
| `match-result` | [lib/operations.ts](../lib/operations.ts) L22 |
| `esport-result` | [lib/operations.ts](../lib/operations.ts) L23 |
| `catalog` | [lib/operations.ts](../lib/operations.ts) L26 |
| `home` | [lib/operations.ts](../lib/operations.ts) L30 |
| `matches` | [lib/operations.ts](../lib/operations.ts) L40 |
| `esports` | [lib/operations.ts](../lib/operations.ts) L41 |
| `champions` | [lib/operations.ts](../lib/operations.ts) L42 |
| `match-tickets` | [lib/operations.ts](../lib/operations.ts) L43 |
| `tickets` | [lib/operations.ts](../lib/operations.ts) L49 |
| `standings` | [lib/operations.ts](../lib/operations.ts) L53 |
| `report-matches` | [lib/operations.ts](../lib/operations.ts) L54 |
| `match-status` | [lib/operations.ts](../lib/operations.ts) L55 |
| `match-detail` | [lib/operations.ts](../lib/operations.ts) L56 |
| `match-result-fields` | [lib/operations.ts](../lib/operations.ts) L57 |
| `match-scores` | [lib/operations.ts](../lib/operations.ts) L58 |
| `esport-info` | [lib/operations.ts](../lib/operations.ts) L64 |
| `esport-detail` | [lib/operations.ts](../lib/operations.ts) L65 |
| `ticket-codes` | [lib/operations.ts](../lib/operations.ts) L66 |
| `ticket-save` | [lib/operations.ts](../lib/operations.ts) L67 |
| `match-save` | [lib/operations.ts](../lib/operations.ts) L68 |
| `esport-save` | [lib/operations.ts](../lib/operations.ts) L69 |
| `champion-save` | [lib/operations.ts](../lib/operations.ts) L70 |
| `match-result` | [lib/operations.ts](../lib/operations.ts) L71 |
| `esport-result` | [lib/operations.ts](../lib/operations.ts) L71 |
| `champion-result` | [lib/operations.ts](../lib/operations.ts) L71 |
| `match-result` | [lib/operations.ts](../lib/operations.ts) L72 |
| `esport-result` | [lib/operations.ts](../lib/operations.ts) L72 |
| `match-delete` | [lib/operations.ts](../lib/operations.ts) L82 |
| `esport-delete` | [lib/operations.ts](../lib/operations.ts) L82 |
| `champion-delete` | [lib/operations.ts](../lib/operations.ts) L82 |
| `match-delete` | [lib/operations.ts](../lib/operations.ts) L83 |
| `esport-delete` | [lib/operations.ts](../lib/operations.ts) L83 |
| `ticket-delete` | [lib/operations.ts](../lib/operations.ts) L87 |
| `ticket-clear` | [lib/operations.ts](../lib/operations.ts) L87 |
| `ticket-delete` | [lib/operations.ts](../lib/operations.ts) L87 |
| `password` | [lib/operations.ts](../lib/operations.ts) L88 |
| `catalog-save` | [lib/operations.ts](../lib/operations.ts) L89 |
| `payments` | [lib/operations.ts](../lib/operations.ts) L95 |
| `payment-users` | [lib/operations.ts](../lib/operations.ts) L96 |
| `payment-save` | [lib/operations.ts](../lib/operations.ts) L97 |
| `payment-delete` | [lib/operations.ts](../lib/operations.ts) L106 |
| `copy` | [lib/operations.ts](../lib/operations.ts) L107 |
| `copy-save` | [lib/operations.ts](../lib/operations.ts) L111 |
| `web-leagues` | [lib/web-import.ts](../lib/web-import.ts) L44 |
| `web-search` | [lib/web-import.ts](../lib/web-import.ts) L45 |
| `web-preview` | [lib/web-import.ts](../lib/web-import.ts) L51 |
| `web-create` | [lib/web-import.ts](../lib/web-import.ts) L52 |
| `web-result-list` | [lib/web-import.ts](../lib/web-import.ts) L81 |
| `web-result-import` | [lib/web-import.ts](../lib/web-import.ts) L82 |

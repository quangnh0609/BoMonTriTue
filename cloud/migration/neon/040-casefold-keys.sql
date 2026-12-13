-- Preserve case-insensitive primary-key uniqueness from SQL_Latin1_General_CP1_CI_AS.
CREATE UNIQUE INDEX IF NOT EXISTS "bet_code_casefold_key" ON bmt."bet_code" (lower("code"));
CREATE UNIQUE INDEX IF NOT EXISTS "bet_esport_match_casefold_key" ON bmt."bet_esport_match" (lower("match_id"));
CREATE UNIQUE INDEX IF NOT EXISTS "bet_match_casefold_key" ON bmt."bet_match" (lower("match"),lower("code"));
CREATE UNIQUE INDEX IF NOT EXISTS "bet_match_total_casefold_key" ON bmt."bet_match_total" (lower("match"));
CREATE UNIQUE INDEX IF NOT EXISTS "bet_season_casefold_key" ON bmt."bet_season" (lower("season"));
CREATE UNIQUE INDEX IF NOT EXISTS "bet_team_casefold_key" ON bmt."bet_team" (lower("team"));
CREATE UNIQUE INDEX IF NOT EXISTS "bet_ticket_casefold_key" ON bmt."bet_ticket" ("user_id",lower("match"),lower("code"),lower("ticket"));
CREATE UNIQUE INDEX IF NOT EXISTS "bet_ticket_esport_casefold_key" ON bmt."bet_ticket_esport" ("user_id",lower("match_id"),lower("code"));
CREATE UNIQUE INDEX IF NOT EXISTS "userinfo2_casefold_key" ON bmt."userinfo2" (lower("name"));

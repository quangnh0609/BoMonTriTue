// Keep unlinked matches visible, but never guess an external fixture from team names.
export const pendingResultsSql = `SELECT v.match,f.fixture_id,v.name,v.time,v.statusname
 FROM bmt.vbet_match_total v
 LEFT JOIN bmt.bet_api_football_fixture f ON f.match=v.match
 WHERE v.status=3`;

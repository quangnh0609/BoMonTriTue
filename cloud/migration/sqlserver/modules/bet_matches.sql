CREATE PROC [dbo].[bet_matches]
	@team NVARCHAR(MAX) = '',
	@season NVARCHAR(MAX) = '',
	@datefrom DATETIME = NULL,
	@dateto DATETIME = NULL,
	@status NVARCHAR(MAX) = '1, 2, 3, 4, 5'
AS
BEGIN
	SELECT * 
		INTO #vbet_match_total
		FROM vbet_match_total 
		WHERE (home = @team OR way = @team or @team = '')
			AND (season = @season or @season = '')
			AND (CONVERT(CHAR(8), time, 112) >= @datefrom OR @datefrom IS NULL)
			AND (CONVERT(CHAR(8), time, 112) <= @dateto OR @dateto IS NULL)
			AND dbo.ff_Inlist(status, @status) = 1
		
	UPDATE a SET home = ISNULL(b.team_name, a.home), way = ISNULL(c.team_name, a.way)
			, name = ISNULL(b.team_name, a.home) + ' - ' + ISNULL(c.team_name, a.way)
		FROM #vbet_match_total a 
			LEFT JOIN bet_team b ON a.home = b.team
			LEFT JOIN bet_team c ON a.way = c.team

	SELECT * FROM #vbet_match_total ORDER BY xKey, time desc
END

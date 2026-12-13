CREATE PROC [dbo].[bet_esport_matches]
	@team    CHAR(16) = '',
	@season  CHAR(16) = '',
	@datefrom DATETIME = NULL,
	@dateto   DATETIME = NULL,
	@status  NVARCHAR(MAX) = '1, 2, 3, 4'
AS
BEGIN
	SELECT TOP 10 *
	FROM [dbo].[vbet_esport_match]
	WHERE (home = @team OR way = @team OR @team = '')
		AND (season = @season OR @season = '')
		AND (match_time >= CONVERT(DATE, @datefrom) OR @datefrom IS NULL)
		AND (match_time < DATEADD(DAY, 1, CONVERT(DATE, @dateto)) OR @dateto IS NULL)
		AND dbo.ff_Inlist(status, @status) = 1
	ORDER BY xKey, match_time DESC
END

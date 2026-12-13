
CREATE   PROC [dbo].[bet_ticket_match]
	@userID INT
AS
BEGIN
	DECLARE @admin BIT
	
	SELECT @admin = admin FROM dbo.userinfo2 WHERE id = @userID
	
	IF @admin = 1
		SELECT * FROM vbet_match_total ORDER BY time DESC, xKey
	ELSE 
		SELECT * FROM vbet_match_total WHERE status = '2' OR user_host = @userID ORDER BY time DESC, xKey
END

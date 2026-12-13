
CREATE   VIEW [dbo].[vbet_payment]
AS
	SELECT a.id, a.user_host AS host_id, b.comment AS host_name, a.user_id, c.comment AS user_name, a.money/1000 AS money, a.datetime, a.clear
		FROM bet_payment a JOIN dbo.userinfo2 b ON user_host = b.id JOIN dbo.userinfo2 c ON a.user_id = c.id

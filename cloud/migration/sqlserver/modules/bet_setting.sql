
CREATE   PROC [dbo].[bet_setting]
	@username NVARCHAR(MAX)
AS
BEGIN
	DECLARE @q NVARCHAR(MAX), @Key NVARCHAR(MAX)

	SET @Key = 'user_yn = ''1'''
	IF EXISTS (SELECT 1 FROM dbo.userinfo2 WHERE name = @username AND admin = 0)
		SET @Key = @Key + CASE WHEN @Key = '' THEN '' ELSE ' and ' END + 'name = ''' + @username + ''''

	SET @q = 'select * from dbo.userinfo2 where ' + @Key
	EXEC sp_executesql @q
END


CREATE   PROC [dbo].[bet_login]
	@username NVARCHAR(MAX),
	@password NVARCHAR(MAX)
AS
BEGIN
	SELECT * FROM dbo.userinfo2 WHERE name = @username AND substring(keys, 3, 1) + substring(password, 2, len(password) - 2) + substring(keys, 2, 1) = @password
	IF EXISTS (SELECT 1 FROM dbo.userinfo2 WHERE name = @username AND substring(keys, 3, 1) + substring(password, 2, len(password) - 2) + substring(keys, 2, 1) = @password)
		UPDATE dbo.userinfo2 SET s9 = GETDATE() WHERE name = @username
END

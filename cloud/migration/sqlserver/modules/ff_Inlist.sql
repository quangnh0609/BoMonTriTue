CREATE FUNCTION ff_Inlist(@cItem NVARCHAR(511), @strList NVARCHAR(4000))  
RETURNS INT
BEGIN 
	DECLARE @nStart INT, @nReturn INT
	SET @nStart = 1
	SET @nReturn = 0
	SET @cItem = RTRIM(LTRIM(@cItem))
	SET @strList = RTRIM(LTRIM(@strList)) + ','
	WHILE CHARINDEX(',', @strList,  @nStart) > 0
		BEGIN
			IF @cItem LIKE (RTRIM(LTRIM(SUBSTRING(@strList, @nStart, CHARINDEX(',', @strList,  @nStart) - @nStart))) + '%')
				BEGIN
					SET @nReturn = 1
					BREAK
				END
			SET @nStart = CHARINDEX(',', @strList,  @nStart) + 1
		END
	RETURN @nReturn
END
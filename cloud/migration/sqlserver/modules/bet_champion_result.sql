CREATE PROC [dbo].[bet_champion_result]
	@season nvarchar(max),
	@time datetime,
	@details xml,
	@userID int
AS
BEGIN
	SELECT LEFT(a.Item.value('(id)[1]', 'INT'), 16) AS id
		, a.Item.value('(result_win)[1]', 'BIT') AS result_win
		, a.Item.value('(result_lost)[1]', 'BIT') AS result_lost
		INTO #bet_champion
		FROM @details.nodes('/details/item') AS a(Item)
	
	if dbo.[bet_check_right](@userID, 'bet_champion_result') = '0' begin
		select 0 as isSuccess, N'Không được phân quyền thực hiện chức năng này!' as msg
		return
	end
	
	if not exists (select 1 from #bet_champion) begin
		select 0 as isSuccess, N'Cập nhật kết quả không thành công!' as msg
	end else begin
		update a set result_win = CASE WHEN b.result_win = 1 THEN 1 WHEN b.result_lost = 1 THEN 0 ELSE NULL END FROM bet_champion a join #bet_champion b on a.id = b.id
		select 1 as isSuccess, N'Cập nhật kết quả thành công!' as msg
	end
END

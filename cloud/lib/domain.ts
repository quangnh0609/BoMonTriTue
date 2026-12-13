export const odds = [
  'conner_over_under','conner_handicap','goal_over_under','goal_handicap','card_over_under','card_handicap',
  'euro_home','euro_draw','euro_way','conner_over_win','conner_under_win','conner_home_win','conner_way_win',
  'goal_over_win','goal_under_win','goal_home_win','goal_way_win','card_over_win','card_under_win','card_home_win','card_way_win',
] as const;
export const gameOdds = ['ou_line','ou_over_win','ou_under_win','hc_line','hc_home_win','hc_way_win','minute_line','minute_over_win','minute_under_win','dragon_ou_line','dragon_ou_over_win','dragon_ou_under_win','dragon_hc_line','dragon_hc_home_win','dragon_hc_way_win','first_dragon_home_win','first_dragon_way_win','first_dragon_tech_win','first_dragon_chemtech_win','first_dragon_wind_win','first_dragon_water_win','first_dragon_fire_win','first_dragon_earth_win','first_home_win','first_way_win','third_home_win','third_way_win','five_home_win','five_way_win','ten_home_win','ten_way_win','win_home_win','win_way_win'] as const;
export const gameResults = ['result_kill_home','result_kill_way','result_minute','result_dragon_home','result_dragon_way','result_first_dragon','result_first_dragon_type','result_first','result_third','result_five','result_ten','result_win'] as const;
export const scoreFields = ['h1_conner_home','h1_conner_way','h1_goal_home','h1_goal_way','h1_card_home','h1_card_way','ft_conner_home','ft_conner_way','ft_goal_home','ft_goal_way','ft_card_home','ft_card_way','serve_result'] as const;
export const labels: Record<string,string> = {
  team:'Mã đội',team_name:'Tên đội',season:'Mã mùa giải',season_name:'Tên mùa giải',home:'Đội nhà',way:'Đội khách',
  time:'Thời gian',match_time:'Thời gian thi đấu',time_lock:'Đóng nhận vé',name:'Tên',rate:'Tỷ lệ',code:'Mã kèo',money:'Số tiền',
  match:'Mã trận',match_id:'Mã trận',user_id:'Người dùng',ticket_name:'Nội dung vé',money_win:'Thắng / thua',fee:'Phí',result_name:'Kết quả',
  game_no:'Game',currentPass:'Mật khẩu hiện tại',newPass:'Mật khẩu mới',is_active:'Đang sử dụng',
  host_name:'Nhà cái',user_name:'Người dùng',datetime:'Thời gian',clear:'Đã thanh toán',status_name:'Trạng thái',statusname:'Trạng thái',host_id:'Nhà cái',
  conner:'Góc',goal:'Bàn',card:'Thẻ',over_under:'Tài xỉu',handicap:'Chấp',euro_home:'Nhà thắng',euro_draw:'Hòa',euro_way:'Khách thắng',
  over_win:'Tỷ lệ tài',under_win:'Tỷ lệ xỉu',home_win:'Tỷ lệ nhà',way_win:'Tỷ lệ khách',serve_result:'Giao bóng (H/W)',
  h1:'Hiệp 1',ft:'Cả trận',ou_line:'Mốc tổng mạng',ou_over_win:'Tỷ lệ tài mạng',ou_under_win:'Tỷ lệ xỉu mạng',
  hc_line:'Chấp mạng',hc_home_win:'Tỷ lệ nhà chấp',hc_way_win:'Tỷ lệ khách chấp',minute_line:'Mốc phút',minute_over_win:'Tỷ lệ tài phút',minute_under_win:'Tỷ lệ xỉu phút',
  result_kill_home:'Mạng đội nhà',result_kill_way:'Mạng đội khách',result_minute:'Số phút',result_dragon_home:'Rồng đội nhà',result_dragon_way:'Rồng đội khách',
  result_first_dragon:'Rồng đầu (H/W)',result_first_dragon_type:'Loại rồng đầu',result_first:'Mạng đầu (H/W)',result_third:'3 mạng đầu (H/W)',result_five:'5 mạng đầu (H/W)',result_ten:'10 mạng đầu (H/W)',result_win:'Đội thắng (H/W)',
  dragon_ou_line:'Mốc tổng rồng',dragon_ou_over_win:'Tỷ lệ tài rồng',dragon_ou_under_win:'Tỷ lệ xỉu rồng',dragon_hc_line:'Chấp rồng',dragon_hc_home_win:'Tỷ lệ nhà chấp rồng',dragon_hc_way_win:'Tỷ lệ khách chấp rồng',
  first_dragon_home_win:'Rồng đầu · Nhà',first_dragon_way_win:'Rồng đầu · Khách',first_dragon_tech_win:'Rồng đầu · Công nghệ',first_dragon_chemtech_win:'Rồng đầu · Hóa kỹ',first_dragon_wind_win:'Rồng đầu · Gió',first_dragon_water_win:'Rồng đầu · Nước',first_dragon_fire_win:'Rồng đầu · Lửa',first_dragon_earth_win:'Rồng đầu · Đất',
  first_home_win:'Mạng đầu · Nhà',first_way_win:'Mạng đầu · Khách',third_home_win:'3 mạng đầu · Nhà',third_way_win:'3 mạng đầu · Khách',five_home_win:'5 mạng đầu · Nhà',five_way_win:'5 mạng đầu · Khách',ten_home_win:'10 mạng đầu · Nhà',ten_way_win:'10 mạng đầu · Khách',win_home_win:'Thắng game · Nhà',win_way_win:'Thắng game · Khách',
};
export function label(key: string): string {
  if (labels[key]) return labels[key];
  const match = key.match(/^(h1|ft)_(conner|goal|card)_(.*)$/);
  if (match) return `${labels[match[1]]} · ${labels[match[2]]} · ${labels[match[3]] || match[3]}`;
  if (/^(h1|ft)_euro_/.test(key)) return `${labels[key.slice(0,2)]} · ${labels[key.slice(3)]}`;
  const score=key.match(/^(h1|ft)_(conner|goal|card)_(home|way)$/);
  if(score)return `${labels[score[1]]} · ${labels[score[2]]} · ${score[3]==='home'?'Nhà':'Khách'}`;
  return key.replaceAll('_',' ');
}

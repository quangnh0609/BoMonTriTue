import type {Provider} from './web-market-adapter';

type LeagueRow = {country?: {name?: string}; league?: {id: number; name: string}};

const competitions= [
  ['soccer_uefa_champs_league','Cúp C1 châu Âu (Champions League)','World|UEFA Champions League'],
  ['soccer_uefa_europa_league','Cúp C2 châu Âu (Europa League)','World|UEFA Europa League'],
  ['soccer_uefa_europa_conference_league','Cúp C3 châu Âu (Conference League)','World|UEFA Europa Conference League'],
  ['soccer_epl','Ngoại hạng Anh','England|Premier League'],
  ['soccer_spain_la_liga','La Liga (Tây Ban Nha)','Spain|La Liga'],
  ['soccer_italy_serie_a','Serie A (Ý)','Italy|Serie A'],
  ['soccer_germany_bundesliga','Bundesliga (Đức)','Germany|Bundesliga'],
  ['soccer_portugal_primeira_liga','Primeira Liga (Bồ Đào Nha)','Portugal|Primeira Liga'],
  ['soccer_efl_champ','Championship (Anh)','England|Championship'],
  ['soccer_england_efl_cup','Cúp EFL (Anh)','England|League Cup'],
  ['soccer_spain_copa_del_rey','Cúp Nhà vua Tây Ban Nha','Spain|Copa del Rey'],
  ['soccer_italy_coppa_italia','Cúp Quốc gia Ý','Italy|Coppa Italia'],
  ['soccer_uefa_nations_league','UEFA Nations League','World|UEFA Nations League'],
  ['soccer_uefa_european_championship','Euro','World|Euro Championship'],
  ['soccer_fifa_world_cup','World Cup','World|World Cup'],
  ['soccer_africa_cup_of_nations','AFCON','World|Africa Cup of Nations']
];

export function webLeagues(source: Provider, rows: LeagueRow[] = []) {
  if (source === 'the-odds-api') return competitions.map(([id, name]) => ({id, name}));
  return competitions.flatMap(([, name, target]) => {
    const matches = rows.filter(row => row.country?.name + '|' + row.league?.name === target);
    const id = matches[0]?.league?.id;
    return matches.length === 1 && id != null ? [{id: String(id), name}] : [];
  });
}

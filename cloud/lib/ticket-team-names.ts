type Row=Record<string,any>;

export function ticketTeamNames<T extends Row>(rows:T[],teams:Row[]):T[]{
 const names=new Map(teams.map(team=>[String(team.team),String(team.team_name||team.team)]));
 return rows.map(row=>{
  const replacements=[...new Set([row.home,row.way].filter(value=>value!=null&&String(value)!=='').map(String))]
   .filter(code=>names.has(code)&&names.get(code)!==code).sort((a,b)=>b.length-a.length);
  if(!replacements.length||!row.ticket_name)return row;
  const pattern=new RegExp(`(?<![\\p{L}\\p{N}_])(?:${replacements.map(code=>code.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|')})(?![\\p{L}\\p{N}_])`,'gu');
  return {...row,ticket_name:String(row.ticket_name).replace(pattern,code=>names.get(code)!)};
 });
}

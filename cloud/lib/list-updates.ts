type Row=Record<string,any>;
// Keep existing rows in place after mutations, even when server status sorting changes.
export function reconcileRows<T extends Row>(current:T[],incoming:T[],key:(row:T)=>string):T[]{
 const counts=new Map<string,number>();
 const identify=(row:T)=>{const base=key(row),count=counts.get(base)??0;counts.set(base,count+1);return `${base}:${count}`;};
 const fresh=new Map(incoming.map(row=>[identify(row),row]));
 counts.clear();
 const kept:T[]=[];
 for(const old of current){const id=identify(old),next=fresh.get(id);if(!next)continue;fresh.delete(id);kept.push(JSON.stringify(old)===JSON.stringify(next)?old:next);}
 return [...fresh.values(),...kept];
}
export function listRowKey(section:string,row:Row):string{
 if(section==='teams')return String(row.team);
 if(section==='seasons')return String(row.season);
 if(section==='matches')return String(row.match);
 if(section==='esports')return String(row.match_id??row.match);
 if(section==='champions'||section==='payments')return String(row.id);
 return JSON.stringify([row.user_id,row.match,row.code,row.ticket,row.rowBold,row.ticket_name??row.name]);
}

import 'server-only';
import {orderTicketReport} from './ticket-report-order';
import pg, {type PoolClient} from 'pg';
export type Params = Record<string,string|number|boolean|null>;
export const schema=process.env.BMT_SCHEMA?.trim()||'bmt';
if(!/^bmt(?:_[a-z0-9_]{1,59})?$/.test(schema)||/^bmt_archive_/.test(schema))throw new Error('Invalid BMT_SCHEMA: use the active PostgreSQL schema name (bmt or bmt_<suffix>), without quotes. Archive schemas cannot serve the application.');
pg.types.setTypeParser(1114,value=>value.replace(' ','T')+'Z');
const state=globalThis as typeof globalThis & {postgresPool?:pg.Pool};
export function database(){
 if(!state.postgresPool){
  if(!process.env.DATABASE_URL)throw new Error('Missing DATABASE_URL.');
  const url=new URL(process.env.DATABASE_URL);url.searchParams.set('sslmode','verify-full');
  state.postgresPool=new pg.Pool({connectionString:url.toString(),max:3,idleTimeoutMillis:10000,connectionTimeoutMillis:20000,statement_timeout:45000,allowExitOnIdle:true});
  state.postgresPool.on('error',()=>{state.postgresPool=undefined;});
 }
 return state.postgresPool;
}
function normalize(value:any):any{
 if(Array.isArray(value))return value.map(normalize);
 if(value&&typeof value==='object'&&!(value instanceof Date))return Object.fromEntries(Object.entries(value).map(([k,v])=>[k,normalize(v)]));
 if(typeof value==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?$/.test(value))return value+'Z';
 return value;
}
// Named placeholders apply only to developer-authored SQL outside quoted strings.
// User values always travel separately through node-postgres parameters.
export async function query(sql:string,params:Params={},tx?:PoolClient):Promise<Record<string,any>[]>{
 const values:unknown[]=[];const indexes=new Map<string,number>();
 const command=sql.replace(/'(?:''|[^'])*'|"(?:""|[^"])*"|@([A-Za-z_][A-Za-z0-9_]*)/g,(match,key)=>{
  if(!key)return match;if(!(key in params))throw new Error('Missing query parameter: '+key);
  if(!indexes.has(key)){values.push(params[key]);indexes.set(key,values.length);}return '$'+indexes.get(key);
 });
 return queryParams(command,values,tx);
}
export async function queryParams(sql:string,values:unknown[]=[],tx?:PoolClient):Promise<Record<string,any>[]>{
 const result=await(tx||database()).query(sql.replace(/\bbmt\./g,schema+'.'),values);
 return normalize(result.rows);
}
export async function transaction<T>(fn:(tx:PoolClient)=>Promise<T>){
 const client=await database().connect();
 try{await client.query('BEGIN');const value=await fn(client);await client.query('COMMIT');return value;}
 catch(e){await client.query('ROLLBACK');throw e;}finally{client.release();}
}
export async function procedure(name:string,params:Params={}){
 if(name==='bet_login')return(await query('SELECT * FROM bmt.bet_login(@username,@password)',params)).map(r=>r.bet_login);
 if(name==='bet_ticket_result')return orderTicketReport((await query('SELECT * FROM bmt.bet_ticket_result(@p::jsonb)',{p:JSON.stringify(params)})).map(r=>r.bet_ticket_result));
 throw new Error('Unsupported PostgreSQL procedure: '+name);
}
export async function command(name:string,body:Record<string,unknown>,actor:number,tx?:PoolClient){
 const allowed=['save_match','save_esport','save_champion','save_ticket','change_password'];
 if(!allowed.includes(name))throw new Error('Unknown command.');
 const rows=await query(`SELECT bmt.${name}(@p::jsonb,@actor::integer) data`,{p:JSON.stringify(body),actor},tx);
 return rows[0]?.data;
}

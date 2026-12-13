import pg from 'pg';import sql from 'mssql';
import {readFile,writeFile} from 'node:fs/promises';import {createHash} from 'node:crypto';
const schema=process.env.MIGRATION_SCHEMA||'bmt_trial';if(!['bmt','bmt_trial'].includes(schema))throw new Error('Invalid schema');
const url=new URL(process.env.DATABASE_URL);url.searchParams.set('sslmode','verify-full');
const pgClient=new pg.Client({connectionString:url.toString()});
const sourceColumns=JSON.parse(await readFile('database/source-columns.json','utf8'));
const manifest=JSON.parse(await readFile('migration/private/sqlserver-export/manifest.json','utf8'));
const q=s=>'"'+s.replaceAll('"','""')+'"';
const canonicalValue=(value,column)=>{
 if(value==null)return null;
 if(['datetime','datetime2','smalldatetime','date','time'].includes(column.type))return String(value).replace(' ','T').replace(/Z$/,'').replace(/\.0+$/,'').replace(/(\.\d*?[1-9])0+$/,'$1');
 return value;
};
const hashRows=(rows,columns)=>{
 const lines=rows.map(row=>JSON.stringify(columns.map(c=>canonicalValue(row[c.name],c)))).sort();return createHash('sha256').update(lines.join('\n')).digest('hex');
};
let source;
try{
 await pgClient.connect();
 for(const table of manifest.tables){
  const cols=sourceColumns.filter(c=>c.table_name===table.name);
  const expr=cols.map(c=>{
   const name=q(c.name);if(['numeric','decimal','money','smallmoney','bigint'].includes(c.type))return `${name}::text AS ${name}`;
   if(['datetime','datetime2','smalldatetime'].includes(c.type))return `to_char(${name},'YYYY-MM-DD"T"HH24:MI:SS.MS') AS ${name}`;
   return name;
  }).join(',');
  const target=(await pgClient.query(`SELECT ${expr} FROM ${schema}.${q(table.name)}`)).rows;
  const raw=await readFile(`migration/private/sqlserver-export/${table.name}.jsonl`,'utf8');const original=raw.trim()?raw.trim().split('\n').map(JSON.parse):[];
  if(target.length!==original.length||hashRows(target,cols)!==hashRows(original,cols))throw new Error('Row-content verification failed for '+table.name);
  console.log(`${table.name}: count and complete row contents match`);
 }
 source=await sql.connect({server:process.env.AZURE_SQL_SERVER,port:Number(process.env.AZURE_SQL_PORT||1433),database:process.env.AZURE_SQL_DATABASE,user:process.env.AZURE_SQL_USER,password:process.env.AZURE_SQL_PASSWORD,options:{encrypt:true,trustServerCertificate:process.env.SQL_LOCAL_TRUST_CERTIFICATE==='true',useUTC:true},requestTimeout:60000});
 const users=(await source.request().query('SELECT id FROM dbo.userinfo2 ORDER BY id')).recordset;
 const cases=[...users.map(u=>({user_id:u.id,type:'0'})),{user_id:0,type:'1'},{user_id:-1,type:'1'}];
 const fields=['money','money_win','balance','fee','rate_win','count_of_ticket','count_of_win','rate_of_win','result','result_dif','result_home','result_way'];
 const key=r=>[r.systotal,r.user_id,String(r.match||'').trim(),String(r.code||'').trim(),String(r.ticket||'').trim()].join('|');
 const norm=v=>v==null?null:typeof v==='number'||/^-?\d+(\.\d+)?$/.test(String(v).trim())?Number(Number(v).toFixed(4)):String(v).trim();
 const failures=[];
 for(const c of cases){
  const params={user_id:c.user_id,match:'',season:'',type:c.type,clear:'2',result:'2',df:null,dt:null,zcInssert:''};
  const request=source.request();for(const [k,v]of Object.entries(params))request.input(k,v);
  const expected=(await request.execute('bet_ticket_result')).recordset;
  const actual=(await pgClient.query(`SELECT * FROM ${schema}.bet_ticket_result($1::jsonb)`,[JSON.stringify(params)])).rows.map(r=>r.bet_ticket_result);
  const target=new Map(actual.map(r=>[key(r),r]));const expectedKeys=new Set(expected.map(key));const diffs=[];
  for(const e of expected){const a=target.get(key(e));if(!a){diffs.push({key:key(e),missing:true});continue;}for(const f of fields)if(norm(a[f])!==norm(e[f]))diffs.push({key:key(e),field:f,expected:e[f],actual:a[f]});}
  for(const a of actual)if(!expectedKeys.has(key(a)))diffs.push({key:key(a),extra:true});
  if(diffs.length)failures.push({case:c,expectedCount:expected.length,actualCount:actual.length,differences:diffs});
  console.log(`Report case ${cases.indexOf(c)+1}: ${expected.length} SQL Server rows / ${actual.length} PostgreSQL rows; ${diffs.length} differences`);
 }
 await writeFile('migration/private/report-verification.json',JSON.stringify({checkedAt:new Date().toISOString(),cases:cases.length,failures},null,2));
 if(failures.length){console.log('Mismatched financial fields:',[...new Set(failures.flatMap(f=>f.differences.map(d=>d.field||'row identity')))]);process.exitCode=1;}
 else console.log('All monetary, settlement and report comparisons passed.');
}finally{await source?.close();await pgClient.end();}

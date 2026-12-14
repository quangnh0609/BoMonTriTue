// Apply only 080, after checking the ledger and exact view/report equivalence.
// Default is a rehearsal rolled back in full. --apply commits on success.
import pg from 'pg';
import {readFile,readdir,mkdir,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const schema=process.env.MIGRATION_SCHEMA||process.env.BMT_SCHEMA;
if(!schema||!/^bmt(?:_[a-z0-9_]{1,59})?$/.test(schema)||/^bmt_(archive_|fixture$)/.test(schema))throw new Error('Specify the verified active MIGRATION_SCHEMA');
const apply=process.argv.includes('--apply');
const url=new URL(process.env.DIRECT_DATABASE_URL||process.env.DATABASE_URL);
if(url.hostname.includes('-pooler'))throw new Error('Use direct connection for migration');
url.searchParams.set('sslmode','verify-full');
const db=new pg.Client({connectionString:url.toString(),connectionTimeoutMillis:15000,statement_timeout:60000});
const version='080-load-performance.sql';
const hash=s=>createHash('sha256').update(s.replace(/\r\n/g,'\n').replace(/^\uFEFF/,'')).digest('hex');
const content=await readFile('migration/neon/'+version,'utf8');
let transaction=false;
try{
 await db.connect();await db.query('BEGIN ISOLATION LEVEL REPEATABLE READ');transaction=true;
 await db.query("SET LOCAL lock_timeout='3s'");
 // Compare equally parameter-aware plans; otherwise PL/pgSQL switches to a
 // generic plan mid-benchmark after its first five invocations.
 await db.query('SET LOCAL plan_cache_mode=force_custom_plan');
 await db.query("SELECT pg_advisory_xact_lock(hashtext('bmt_business_migration'))");
 const marker=await db.query(`SELECT 1 FROM ${schema}.migration_import LIMIT 1`);
 if(!marker.rowCount)throw new Error('Missing verified import marker');
 const ledger=(await db.query(`SELECT version,sha256 FROM ${schema}.schema_migration ORDER BY version`)).rows;
 const files=(await readdir('migration/neon')).filter(f=>/^\d+.*\.sql$/.test(f)).sort();
 for(const file of files){
  const recorded=ledger.find(r=>r.version===file);
  if(recorded&&recorded.sha256!==hash(await readFile('migration/neon/'+file,'utf8')))throw new Error('Applied migration changed: '+file);
  if(file<version&&!recorded)throw new Error('Missing prerequisite: '+file);
 }
 if(ledger.some(r=>r.version===version)){await db.query('ROLLBACK');transaction=false;console.log('Already applied; ledger checksum verified.');}
 else{
  const checks=[
   ['football',`SELECT * FROM ${schema}.vbet_match_total`],
   ['esports',`SELECT * FROM ${schema}.vbet_esport_match`],
   ['settlement',`SELECT * FROM ${schema}.vbet_ticket_settled`],
   ['report-detail',`SELECT * FROM ${schema}.bet_ticket_result('{"user_id":0,"type":"0","clear":"2","result":"2"}')`],
   ['report-summary',`SELECT * FROM ${schema}.bet_ticket_result('{"user_id":0,"type":"1","clear":"2","result":"2"}')`],
   ['report-mirrored',`SELECT * FROM ${schema}.bet_ticket_result('{"user_id":-1,"type":"1","clear":"2","result":"2"}')`],
  ];
  // Only aggregate checksums/counts leave PostgreSQL, never account or ticket rows.
  async function snapshot(){
   const result=[];
   for(const[name,sql]of checks){
    const r=await db.query(`SELECT count(*)::integer rows,md5(coalesce(string_agg(j,'' ORDER BY j),'')) digest FROM (SELECT to_jsonb(v)::text j FROM (${sql}) v) q`);
    result.push({name,...r.rows[0]});
   }return result;
  }
  async function benchmark(){
   const timings=[];
   for(const[name,sql]of checks.filter(([n])=>['football','esports','report-summary'].includes(n))){
    const samples=[];for(let i=0;i<3;i++){
     const p=(await db.query('EXPLAIN (ANALYZE,BUFFERS,FORMAT JSON) '+sql)).rows[0]['QUERY PLAN'][0];
     samples.push({executionMs:p['Execution Time'],rows:p.Plan['Actual Rows'],sharedHits:p.Plan['Shared Hit Blocks']});
    }timings.push({name,samples});
   }return timings;
  }
  const before=await snapshot();
  const baseline=await benchmark();
  await db.query(content.replace(/\bbmt\b/g,schema));
  const after=await snapshot();
  if(JSON.stringify(before)!==JSON.stringify(after))throw new Error('View/report equivalence failed; rolling back');
  const timings=await benchmark();
  const median=s=>s.map(v=>v.executionMs).sort((a,b)=>a-b)[1];
  for(const result of timings){
   if(median(result.samples)>median(baseline.find(b=>b.name===result.name).samples)*1.3+5){
    console.log(JSON.stringify({baseline,timings}));
    throw new Error('Performance regression in '+result.name);
   }
  }
  if(apply){await db.query(`INSERT INTO ${schema}.schema_migration(version,sha256) VALUES($1,$2)`,[version,hash(content)]);await db.query('COMMIT');}
  else await db.query('ROLLBACK');
  transaction=false;
  await mkdir('test-results',{recursive:true});
  const report={schema,version,committed:apply,equivalence:before.map(({name,rows})=>({name,rows,matched:true})),baseline,timings};
  await writeFile(`test-results/load-performance-${apply?'applied':'rehearsal'}.json`,JSON.stringify(report,null,2));
  console.log(JSON.stringify(report));
 }
}catch(e){if(transaction)await db.query('ROLLBACK');console.error('Performance migration rolled back:',e.code||e.name,e.message);process.exitCode=1;}finally{await db.end();}

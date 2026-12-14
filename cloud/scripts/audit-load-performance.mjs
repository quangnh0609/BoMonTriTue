// Metadata and EXPLAIN only. No account/ticket values are printed or saved.
import pg from 'pg';
import {mkdir,writeFile} from 'node:fs/promises';
const schema=process.env.BMT_SCHEMA||'bmt';
if(!/^bmt(?:_[a-z0-9_]{1,59})?$/.test(schema)||/^bmt_archive_/.test(schema))throw new Error('Invalid active schema');
const url=new URL(process.env.DIRECT_DATABASE_URL||process.env.DATABASE_URL);
url.searchParams.set('sslmode','verify-full');
const db=new pg.Client({connectionString:url.toString(),connectionTimeoutMillis:15000,statement_timeout:60000});
try{
 await db.connect();await db.query('BEGIN READ ONLY');
 const tables=(await db.query('SELECT relname,n_live_tup FROM pg_stat_user_tables WHERE schemaname=$1 ORDER BY relname',[schema])).rows;
 const indexes=(await db.query('SELECT indexname,indexdef FROM pg_indexes WHERE schemaname=$1 ORDER BY indexname',[schema])).rows;
 const versions=(await db.query(`SELECT version FROM ${schema}.schema_migration ORDER BY version`)).rows;
 const identity=(await db.query(`SELECT count(*)::integer total,count(DISTINCT id)::integer distinct_ids,count(*) FILTER(WHERE id IS NULL)::integer null_ids FROM ${schema}.userinfo2`)).rows[0];
 const plans=[];
 for(const [name,sql]of [
  ['football',`SELECT * FROM ${schema}.vbet_match_total ORDER BY "xKey"`],
  ['esports',`SELECT * FROM ${schema}.vbet_esport_match ORDER BY "xKey"`],
  ['home-football',`SELECT * FROM ${schema}.vbet_match_total WHERE status=2 ORDER BY "xKey"`],
  ['home-esports',`SELECT * FROM ${schema}.vbet_esport_match WHERE status=2`],
  ['standings',`SELECT * FROM ${schema}.bet_ticket_result('{"user_id":0,"type":"1","clear":"2","result":"2"}'::jsonb)`],
 ]){
  const samples=[];
  for(let i=0;i<(name==='standings'?8:3);i++){
   const started=performance.now();const r=await db.query('EXPLAIN (ANALYZE,BUFFERS,FORMAT JSON) '+sql);
   const p=r.rows[0]['QUERY PLAN'][0];
   samples.push({wallMs:Math.round(performance.now()-started),executionMs:p['Execution Time'],planningMs:p['Planning Time'],rows:p.Plan['Actual Rows'],sharedHits:p.Plan['Shared Hit Blocks'],sharedReads:p.Plan['Shared Read Blocks']});
  }
  plans.push({name,samples});console.log(JSON.stringify(plans.at(-1)));
 }
 await db.query('ROLLBACK');
 const result={at:new Date().toISOString(),schema,tables,indexes,versions,identity,plans};
 await mkdir('test-results',{recursive:true});
 const suffix=process.argv[2]||'current';if(!/^[a-z0-9-]+$/.test(suffix))throw new Error('Invalid output label');
 await writeFile(`test-results/db-performance-${suffix}.json`,JSON.stringify(result,null,2));
 console.log(JSON.stringify({schema,tables,identity,indexCount:indexes.length,versions}));
}catch(e){console.error('Read-only audit failed:',e.code||e.name);process.exitCode=1;}finally{await db.end();}

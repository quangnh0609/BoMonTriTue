import pg from 'pg';
import {readdir,readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const schema=process.env.MIGRATION_SCHEMA||'bmt_trial';if(!['bmt_trial','bmt'].includes(schema))throw new Error('Invalid target schema');
const u=new URL(process.env.DIRECT_DATABASE_URL||process.env.DATABASE_URL);if(u.hostname.includes('-pooler'))throw new Error('Use direct connection for migrations');u.searchParams.set('sslmode','verify-full');
const c=new pg.Client({connectionString:u.toString()});let transaction=false;
try{await c.connect();await c.query('BEGIN');transaction=true;await c.query("SELECT pg_advisory_xact_lock(hashtext('bmt_business_migration'))");
 const hasLedger=await c.query('SELECT to_regclass($1) ledger',[schema+'.schema_migration']);
 if(!hasLedger.rows[0].ledger)await c.query((await readFile('migration/neon/050-migration-ledger.sql','utf8')).replace(/\bbmt\b/g,schema));
 const imported=await c.query(`SELECT 1 FROM ${schema}.migration_import LIMIT 1`);if(!imported.rows.length)throw new Error('No verified import marker in target schema.');
 for(const file of (await readdir('migration/neon')).filter(f=>/^\d+.*\.sql$/.test(f)).sort()){
  const content=await readFile('migration/neon/'+file,'utf8'),hash=createHash('sha256').update(content.replace(/\r\n/g,'\n').replace(/^\uFEFF/,'')).digest('hex');
  const previous=await c.query(`SELECT sha256 FROM ${schema}.schema_migration WHERE version=$1`,[file]);
  if(previous.rows.length){if(previous.rows[0].sha256!==hash)throw new Error('Applied migration changed: '+file+'. Add a new numbered migration instead.');continue;}
  if(!['001-schema.sql','020-trigger.sql'].includes(file))await c.query(content.replace(/\bbmt\b/g,schema));
  await c.query(`INSERT INTO ${schema}.schema_migration(version,sha256) VALUES($1,$2)`,[file,hash]);console.log('Recorded '+file);
 }
 await c.query('COMMIT');transaction=false;
}catch(e){if(transaction)await c.query('ROLLBACK');console.error('Migration rolled back:',e.code||e.name,e.message);process.exitCode=1;}finally{await c.end();}

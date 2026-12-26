import pg from 'pg';
import {readdir,readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const onlyResults=process.argv.includes('--shared-results');
const matchNotes=process.argv.includes('--match-notes');
const noteProgress=process.argv.includes('--note-progress');
const lockCompletedNotes=process.argv.includes('--lock-completed-notes');
const noteCloud=process.argv.includes('--note-cloud');
const noteAccess=process.argv.includes('--note-progress-access');
const adminNotes=process.argv.includes('--admin-note-create');
if([onlyResults,matchNotes,noteProgress,lockCompletedNotes,noteCloud,noteAccess,adminNotes].filter(Boolean).length>1)throw new Error('Select one migration group.');
const selected=adminNotes?['090-admin-note-create.sql']:noteAccess?['089-note-progress-access.sql']:noteCloud?['088-note-cloud.sql']:lockCompletedNotes?['087-lock-completed-notes.sql']:noteProgress?['086-note-progress.sql']:onlyResults?['081-shared-results.sql','082-clear-results.sql']:matchNotes?
 ['083-football-odds.sql','084-champion-ticket-scope.sql','085-development-notes.sql']:null;
const schema=process.env.MIGRATION_SCHEMA||(selected?process.env.BMT_SCHEMA:'bmt_trial');
if((!selected&&!["bmt_trial","bmt"].includes(schema))||!schema||!/^bmt(?:_[a-z0-9_]{1,59})?$/.test(schema)||/^bmt_(archive_|fixture$)/.test(schema))throw new Error('Invalid target schema');
if(selected&&process.env.BMT_SCHEMA&&schema!==process.env.BMT_SCHEMA)throw new Error('Target differs from BMT_SCHEMA');
const u=new URL(process.env.DIRECT_DATABASE_URL||process.env.DATABASE_URL);if(u.hostname.includes('-pooler'))throw new Error('Use direct connection for migrations');u.searchParams.set('sslmode','verify-full');
const c=new pg.Client({connectionString:u.toString()});let transaction=false;
try{await c.connect();await c.query('BEGIN');transaction=true;await c.query("SELECT pg_advisory_xact_lock(hashtext('bmt_business_migration'))");
 const hasLedger=await c.query('SELECT to_regclass($1) ledger',[schema+'.schema_migration']);
 if(selected&&!hasLedger.rows[0].ledger)throw new Error('Missing migration ledger');
 if(!hasLedger.rows[0].ledger)await c.query((await readFile('migration/neon/050-migration-ledger.sql','utf8')).replace(/\bbmt\b/g,schema));
 const imported=await c.query(`SELECT 1 FROM ${schema}.migration_import LIMIT 1`);if(!imported.rows.length)throw new Error('No verified import marker in target schema.');
 const files=selected??(await readdir('migration/neon')).filter(f=>/^\d+.*\.sql$/.test(f)).sort();
 for(const file of files){
  const content=await readFile('migration/neon/'+file,'utf8'),hash=createHash('sha256').update(content.replace(/\r\n/g,'\n').replace(/^\uFEFF/,'')).digest('hex');
  const previous=await c.query(`SELECT sha256 FROM ${schema}.schema_migration WHERE version=$1`,[file]);
  if(previous.rows.length){if(previous.rows[0].sha256!==hash)throw new Error('Applied migration changed: '+file+'. Add a new numbered migration instead.');continue;}
  if(!['001-schema.sql','020-trigger.sql'].includes(file))await c.query(content.replace(/\bbmt\b/g,schema));
  await c.query(`INSERT INTO ${schema}.schema_migration(version,sha256) VALUES($1,$2)`,[file,hash]);console.log('Recorded '+file);
 }
 await c.query('COMMIT');transaction=false;
}catch(e){if(transaction)await c.query('ROLLBACK');console.error('Migration rolled back:',e.code||e.name,e.message);process.exitCode=1;}finally{await c.end();}

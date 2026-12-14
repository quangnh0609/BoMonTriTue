import pg from 'pg';
import {readFile,readdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import path from 'node:path';
// Replacement archives the previous schema inside the same transaction.
const schema=process.env.MIGRATION_SCHEMA||'bmt_trial';
if(!/^bmt(?:_[a-z0-9_]{1,59})?$/.test(schema)||/^bmt_(archive_|fixture$)/.test(schema))throw new Error('Unexpected migration schema.');
const connection=new URL(process.env.DIRECT_DATABASE_URL||process.env.DATABASE_URL);
if(connection.hostname.includes('-pooler'))throw new Error('Use a DIRECT Neon URL for migration.');
connection.searchParams.set('sslmode','verify-full');
const client=new pg.Client({connectionString:connection.toString()});
const bundle=process.env.EXPORT_BUNDLE_DIR;
const columns=JSON.parse(await readFile(bundle?path.join(bundle,'source-columns.json'):'database/source-columns.json','utf8'));
const metadata=JSON.parse(await readFile(bundle?path.join(bundle,'relational-metadata.json'):'migration/sqlserver/relational-metadata.json','utf8'));
const dir=bundle?path.join(bundle,'sqlserver-export'):'migration/private/sqlserver-export';
const manifest=JSON.parse(await readFile(`${dir}/manifest.json`,'utf8'));
for(const table of manifest.tables){if(table.schema&&table.schema!=='dbo')throw new Error('Non-dbo source schema requires an explicit mapping.');if(!/^[A-Za-z_][A-Za-z0-9_]*$/.test(table.name)||(table.file&&table.file!==table.name+'.jsonl'))throw new Error('Unexpected export table filename.');}
const tables=[...manifest.tables];
const done=new Set(),ordered=[];
while(tables.length){const index=tables.findIndex(t=>metadata.fks.filter(f=>f.table_name===t.name).every(f=>done.has(f.referenced_table)));if(index<0)throw new Error('Foreign-key cycle requires manual import ordering.');const [table]=tables.splice(index,1);ordered.push(table);done.add(table.name);}
const quote=s=>'"'+s.replaceAll('"','""')+'"';
const performanceMigration='080-load-performance.sql';
const sqlFiles=(await readdir('migration/neon')).filter(f=>/^\d+.*\.sql$/.test(f)&&f!=='001-schema.sql').sort();
if(!sqlFiles.includes(performanceMigration))throw new Error('Missing required load-performance migration: '+performanceMigration);
let transaction=false;
try{
 await client.connect();
 await client.query('BEGIN');transaction=true;
 await client.query("SET LOCAL lock_timeout='15s'");
 await client.query('SELECT pg_advisory_xact_lock(hashtext($1))',['bmt-import:'+schema]);
 const exists=await client.query('SELECT 1 FROM information_schema.schemata WHERE schema_name=$1',[schema]);
 let archive=null;
 if(process.env.REPLACE_SCHEMA===schema){
   if(!exists.rows.length)throw new Error('Replacement target no longer exists.');
   const owned=await client.query('SELECT 1 FROM information_schema.tables WHERE table_schema=$1 AND table_name=$2',[schema,'migration_import']);
   if(!owned.rows.length)throw new Error('Refusing to replace an unmanaged schema.');
   archive='bmt_archive_'+Date.now()+'_'+createHash('sha256').update(schema+Math.random()).digest('hex').slice(0,8);
   await client.query(`ALTER SCHEMA ${quote(schema)} RENAME TO ${quote(archive)}`);
 }else if(exists.rows.length)throw Object.assign(new Error('Target schema already exists; refusing overwrite.'),{code:'TARGET_EXISTS'});
 const schemaSql=await readFile('migration/neon/001-schema.sql','utf8');
 await client.query(schemaSql.replace(/\bbmt\b/g,schema));
 const versions=[{file:'001-schema.sql',content:schemaSql}];
 for(const file of sqlFiles.filter(f=>f.endsWith('.schema.sql'))){const content=await readFile('migration/neon/'+file,'utf8');await client.query(content.replace(/\bbmt\b/g,schema));versions.push({file,content});}
 for(const table of ordered){
   const raw=await readFile(`${dir}/${table.name}.jsonl`,'utf8');
   if(createHash('sha256').update(raw).digest('hex')!==table.sha256)throw new Error('Checksum mismatch: '+table.name);
   const rows=raw.trim()?raw.trim().split('\n').map(JSON.parse):[];
   if(rows.length!==table.rows)throw new Error('Manifest row count mismatch.');
   const names=columns.filter(c=>c.table_name===table.name).map(c=>quote(c.name)).join(',');
   for(let i=0;i<rows.length;i+=500)await client.query(`INSERT INTO ${schema}.${quote(table.name)} (${names}) SELECT ${names} FROM json_populate_recordset(NULL::${schema}.${quote(table.name)},$1::json)`,[JSON.stringify(rows.slice(i,i+500))]);
   const count=await client.query(`SELECT count(*)::integer n FROM ${schema}.${quote(table.name)}`);
   if(count.rows[0].n!==table.rows)throw new Error('Target count mismatch: '+table.name);
   console.log(`${table.name}: ${table.rows} rows verified`);
 }
 for(const identity of metadata.identities){const seq=await client.query('SELECT pg_get_serial_sequence($1,$2) seq',[`${schema}.${identity.table_name}`,identity.name]);const max=await client.query(`SELECT MAX(${quote(identity.name)})::text n FROM ${schema}.${quote(identity.table_name)}`);const value=BigInt(identity.last_value||'0')>BigInt(max.rows[0].n||'0')?identity.last_value:max.rows[0].n;if(value!=null&&BigInt(value)>=BigInt(identity.seed_value))await client.query('SELECT setval($1::regclass,$2::bigint,true)',[seq.rows[0].seq,value]);}
 for(const file of sqlFiles.filter(f=>!f.endsWith('.schema.sql'))){const content=await readFile('migration/neon/'+file,'utf8');await client.query(content.replace(/\bbmt\b/g,schema));versions.push({file,content});}
 for(const version of versions)await client.query(`INSERT INTO ${schema}.schema_migration(version,sha256) VALUES($1,$2)`,[version.file,createHash('sha256').update(version.content.replace(/\r\n/g,'\n').replace(/^\uFEFF/,'')).digest('hex')]);
 const reportSettings=await client.query('SELECT proconfig FROM pg_proc WHERE oid=$1::regprocedure',[`${schema}.bet_ticket_result(jsonb)`]);
 if(!reportSettings.rows[0]?.proconfig?.includes('plan_cache_mode=force_custom_plan'))throw new Error('Load-performance report configuration was not applied.');
 // Bulk imports need fresh planner statistics before the first website load.
 for(const table of ordered)await client.query(`ANALYZE ${quote(schema)}.${quote(table.name)}`);
 console.log(`Load optimizations applied (${performanceMigration}); imported table statistics refreshed.`);
 await client.query(`INSERT INTO ${schema}.migration_import(id,manifest) VALUES ($1,$2::jsonb)`,[createHash('sha256').update(JSON.stringify(manifest)).digest('hex'),JSON.stringify(manifest)]);
 await client.query('COMMIT');transaction=false;console.log(`Migration committed into schema ${schema}.`);
 if(archive)console.log(`Previous tables retained in ${archive} (data archive, not an independently runnable website schema).`);
}catch(e){if(transaction)await client.query('ROLLBACK');console.error('Import failed safely:',e.code||e.name,e.message?.includes('password')?'':e.message);process.exitCode=1;}finally{await client.end();}

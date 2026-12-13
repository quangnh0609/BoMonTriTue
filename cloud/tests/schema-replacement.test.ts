import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';

test('schema replacement retains old tables and failed replacement rolls back', {timeout:60000}, async()=>{
 const db=new PGlite();
 try {
  const files=(await readdir('migration/neon')).filter(f=>/^\d+.*\.sql$/.test(f)).sort();
  const migrate=async()=>{for(const file of files)await db.exec(await readFile('migration/neon/'+file,'utf8'));};
  await migrate();
  await db.exec("INSERT INTO bmt.bet_team(team,team_name,is_active) VALUES('OLD','Old data',true)");
  await db.exec('BEGIN; ALTER SCHEMA bmt RENAME TO bmt_archive_test;');
  await migrate();
  await db.exec("INSERT INTO bmt.bet_team(team,team_name,is_active) VALUES('NEW','New data',true); COMMIT;");
  assert.deepEqual((await db.query('SELECT team FROM bmt.bet_team')).rows,[{team:'NEW'}]);
  assert.deepEqual((await db.query('SELECT team FROM bmt_archive_test.bet_team')).rows,[{team:'OLD'}]);
  await db.exec('BEGIN; ALTER SCHEMA bmt RENAME TO bmt_archive_failed;');
  await migrate();
  await assert.rejects(()=>db.exec('SELECT nonexistent_import_function()'));
  await db.exec('ROLLBACK');
  assert.deepEqual((await db.query('SELECT team FROM bmt.bet_team')).rows,[{team:'NEW'}]);
  assert.equal((await db.query("SELECT 1 FROM pg_namespace WHERE nspname='bmt_archive_failed'")).rows.length,0);
 } finally {await db.close();}
});

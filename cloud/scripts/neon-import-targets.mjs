import pg from 'pg';
const url=new URL(process.env.DIRECT_DATABASE_URL||process.env.DATABASE_URL);
url.searchParams.set('sslmode','verify-full');
const client=new pg.Client({connectionString:url.toString()});
try {
 await client.connect();
 const result=await client.query(`SELECT current_database() AS database,
 n.nspname AS schema FROM pg_namespace n
 WHERE n.nspname ~ '^bmt(_[a-z0-9_]{1,59})?$'
 AND n.nspname !~ '^bmt_(archive_|fixture$)'
 AND EXISTS(SELECT 1 FROM pg_class c WHERE c.relnamespace=n.oid AND c.relname='migration_import')
 ORDER BY n.nspname`);
 console.log(JSON.stringify(result.rows));
} finally {await client.end();}

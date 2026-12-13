// Exports only the 14 application tables. Output contains private account/ticket
// data and must stay outside Git. Uses shared table locks for a consistent copy.
import sql from 'mssql';
import {mkdir,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
const columns=JSON.parse(await readFile('database/source-columns.json','utf8'));
const tables=[...new Set(columns.map(c=>c.table_name))].sort();
const dir='migration/private/sqlserver-export';await mkdir(dir,{recursive:true});
const pool=await sql.connect({server:process.env.AZURE_SQL_SERVER,port:Number(process.env.AZURE_SQL_PORT||1433),database:process.env.AZURE_SQL_DATABASE,user:process.env.AZURE_SQL_USER,password:process.env.AZURE_SQL_PASSWORD,options:{encrypt:true,trustServerCertificate:process.env.SQL_LOCAL_TRUST_CERTIFICATE==='true',useUTC:true},requestTimeout:60000});
const tx=new sql.Transaction(pool);await tx.begin(sql.ISOLATION_LEVEL.SERIALIZABLE);
const q=s=>'['+s.replaceAll(']',']]')+']';
try{
  // Acquire all locks before exporting so all files describe the same point.
  for(const table of tables)await new sql.Request(tx).query(`SELECT COUNT_BIG(*) n FROM dbo.${q(table)} WITH (TABLOCK,HOLDLOCK)`);
  const manifest={source:'SQL Server / BoMonTriTue',exportedAt:new Date().toISOString(),tables:[]};
  for(const table of tables){
    const defs=columns.filter(c=>c.table_name===table);
    const select=defs.map(c=>{
      const name=q(c.name);
      if(['numeric','decimal','money','smallmoney','bigint'].includes(c.type))return `CONVERT(varchar(100),${name}) AS ${name}`;
      if(['datetime','datetime2','smalldatetime','date','time'].includes(c.type))return `CONVERT(varchar(40),${name},126) AS ${name}`;
      if(['char','nchar'].includes(c.type))return `RTRIM(${name}) AS ${name}`;
      return name;
    }).join(',');
    const rows=(await new sql.Request(tx).query(`SELECT ${select} FROM dbo.${q(table)}`)).recordset;
    const content=rows.map(r=>JSON.stringify(r)).join('\n')+(rows.length?'\n':'');
    await writeFile(`${dir}/${table}.jsonl`,content);
    manifest.tables.push({name:table,rows:rows.length,sha256:createHash('sha256').update(content).digest('hex')});
    console.log(`${table}: ${rows.length} rows exported`);
  }
  const indexes=(await new sql.Request(tx).query(`SELECT t.name table_name,i.name,i.is_unique,i.is_primary_key,i.type_desc,c.name column_name,ic.key_ordinal,ic.is_descending_key,ic.is_included_column FROM sys.tables t JOIN sys.indexes i ON t.object_id=i.object_id JOIN sys.index_columns ic ON i.object_id=ic.object_id AND i.index_id=ic.index_id JOIN sys.columns c ON ic.object_id=c.object_id AND ic.column_id=c.column_id WHERE t.is_ms_shipped=0 AND i.index_id>0 ORDER BY t.name,i.index_id,ic.key_ordinal`)).recordset;
  const fks=(await new sql.Request(tx).query(`SELECT fk.name,OBJECT_NAME(fkc.parent_object_id) table_name,pc.name column_name,OBJECT_NAME(fkc.referenced_object_id) referenced_table,rc.name referenced_column,fk.delete_referential_action_desc,fk.update_referential_action_desc FROM sys.foreign_key_columns fkc JOIN sys.foreign_keys fk ON fkc.constraint_object_id=fk.object_id JOIN sys.columns pc ON pc.object_id=fkc.parent_object_id AND pc.column_id=fkc.parent_column_id JOIN sys.columns rc ON rc.object_id=fkc.referenced_object_id AND rc.column_id=fkc.referenced_column_id`)).recordset;
  const checks=(await new sql.Request(tx).query('SELECT name,OBJECT_NAME(parent_object_id) table_name,definition FROM sys.check_constraints')).recordset;
  const identities=(await new sql.Request(tx).query('SELECT OBJECT_NAME(object_id) table_name,name,CONVERT(varchar(64),seed_value) seed_value,CONVERT(varchar(64),increment_value) increment_value,CONVERT(varchar(64),last_value) last_value FROM sys.identity_columns')).recordset;
  await writeFile('migration/sqlserver/relational-metadata.json',JSON.stringify({indexes,fks:fks.filter(f=>tables.includes(f.table_name)),checks:checks.filter(c=>tables.includes(c.table_name)),identities:identities.filter(i=>tables.includes(i.table_name))},null,2));
  await writeFile(`${dir}/manifest.json`,JSON.stringify(manifest,null,2));await tx.commit();
  console.log('Consistent export complete. Private files are ignored by Git.');
}catch(e){await tx.rollback();throw e;}finally{await pool.close();}

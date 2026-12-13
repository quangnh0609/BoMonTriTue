import {readFile,writeFile} from 'node:fs/promises';
const columns=JSON.parse(await readFile('database/source-columns.json','utf8'));
const metadata=JSON.parse(await readFile('migration/sqlserver/relational-metadata.json','utf8'));
let sql='-- Preserve case-insensitive primary-key uniqueness from SQL_Latin1_General_CP1_CI_AS.\n';
for(const table of new Set(metadata.indexes.filter(i=>i.is_primary_key).map(i=>i.table_name))){
 const keys=metadata.indexes.filter(i=>i.table_name===table&&i.is_primary_key).sort((a,b)=>a.key_ordinal-b.key_ordinal);
 const expressions=keys.map(k=>{const col=columns.find(c=>c.table_name===table&&c.name===k.column_name);return ['char','nchar','varchar','nvarchar'].includes(col.type)?`lower("${k.column_name}")`:`"${k.column_name}"`;});
 if(expressions.some(e=>e.startsWith('lower(')))sql+=`CREATE UNIQUE INDEX IF NOT EXISTS "${table}_casefold_key" ON bmt."${table}" (${expressions.join(',')});\n`;
}
await writeFile('migration/neon/040-casefold-keys.sql',sql);

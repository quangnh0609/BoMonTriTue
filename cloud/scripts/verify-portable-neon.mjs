import pg from 'pg';
import {readFile,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
const bundle=process.env.EXPORT_BUNDLE_DIR;
if(!bundle)throw new Error('EXPORT_BUNDLE_DIR is required.');
const schema=process.env.MIGRATION_SCHEMA||'bmt';
if(!/^bmt(?:_[a-z0-9_]{1,59})?$/.test(schema)||/^bmt_(archive_|fixture$)/.test(schema))throw new Error('Invalid target schema.');
const readJson=async p=>JSON.parse((await readFile(path.join(bundle,p),'utf8')).replace(/^\uFEFF/,''));
const columns=await readJson('source-columns.json');
const manifest=await readJson('sqlserver-export/manifest.json');
const reports=await readJson('expected-reports/manifest.json');
const url=new URL(process.env.DIRECT_DATABASE_URL||process.env.DATABASE_URL);url.searchParams.set('sslmode','verify-full');
const client=new pg.Client({connectionString:url.toString()});
const quote=s=>'"'+s.replaceAll('"','""')+'"';
const canonicalValue=(value,column)=>{
 if(value==null)return null;
 if(['datetime','datetime2','smalldatetime','date','time'].includes(column.type))return String(value).replace(' ','T').replace(/Z$/,'').replace(/\.0+$/,'').replace(/(\.\d*?[1-9])0+$/,'$1');
 return value;
};
const rowHash=(rows,cols)=>createHash('sha256').update(rows.map(row=>JSON.stringify(cols.map(c=>canonicalValue(row[c.name],c)))).sort().join('\n')).digest('hex');
const fields=['money','money_win','balance','fee','rate_win','count_of_ticket','count_of_win','rate_of_win','result','result_dif','result_home','result_way'];
const identifiers=['systotal','user_id','match','code','ticket'];
const key=r=>identifiers.map(f=>String(r[f]??'').trim()).join('|');
const normalized=value=>{
 if(value==null)return null;
 const s=String(value).trim();
 if(!/^-?\d+(\.\d+)?$/.test(s))return s;
 const negative=s.startsWith('-');let [whole,fraction='']=s.replace(/^-/,'').split('.');whole=whole.replace(/^0+(?=\d)/,'');fraction=fraction.replace(/0+$/,'');const result=whole+(fraction?'.'+fraction:'');return negative&&result!=='0'?'-'+result:result;
};
const verification={bundle:path.basename(bundle),schema,checkedAt:new Date().toISOString(),tables:[],reportCases:[],failures:[]};
try{
 await client.connect();
 for(const table of manifest.tables){
  if(table.schema&&table.schema!=='dbo')throw new Error('Unmapped source schema.');
  const cols=columns.filter(c=>c.table_name===table.name);
  const expr=cols.map(c=>{
   const name=quote(c.name);
   if(['numeric','decimal','money','smallmoney','bigint'].includes(c.type))return `${name}::text AS ${name}`;
   if(['datetime','datetime2','smalldatetime'].includes(c.type))return `to_char(${name},'YYYY-MM-DD"T"HH24:MI:SS.MS') AS ${name}`;
   return name;
  }).join(',');
  const bytes=await readFile(path.join(bundle,'sqlserver-export',table.file||table.name+'.jsonl'));
  if(createHash('sha256').update(bytes).digest('hex')!==table.sha256)throw new Error('Source checksum mismatch: '+table.name);
  const original=bytes.toString('utf8').trim().split('\n').filter(Boolean).map(JSON.parse);
  const target=(await client.query(`SELECT ${expr} FROM ${schema}.${quote(table.name)}`)).rows;
  const matched=target.length===original.length&&rowHash(target,cols)===rowHash(original,cols);
  verification.tables.push({name:table.name,rows:target.length,contentsMatch:matched});
  console.log(`${table.name}: ${target.length} rows; full contents ${matched?'match':'DIFFER'}`);
  if(!matched)verification.failures.push({table:table.name,reason:'complete row contents or count mismatch'});
 }
 for(const report of reports){
  if(report.status!=='ok')throw new Error('Source package contains an unsuccessful report.');
  const bytes=await readFile(path.join(bundle,'expected-reports',report.file));
  if(createHash('sha256').update(bytes).digest('hex')!==report.sha256)throw new Error('Report checksum mismatch.');
  const expected=bytes.toString('utf8').trim().split('\n').filter(Boolean).map(JSON.parse);
  const params={user_id:report.user_id,type:report.type,match:'',season:'',clear:'2',result:'2',df:null,dt:null};
  // Extract NUMERIC values as text on the server, avoiding JS floating-point
  // conversion when comparing source and target financial values.
  const select=[...identifiers,...fields].map(f=>`r->>'${f}' AS ${quote(f)}`).join(',');
  const actual=(await client.query(`SELECT ${select} FROM ${schema}.bet_ticket_result($1::jsonb) r`,[JSON.stringify(params)])).rows;
  const actualByKey=new Map(actual.map(r=>[key(r),r]));const expectedByKey=new Map(expected.map(r=>[key(r),r]));const differences=[];
  if(actualByKey.size!==actual.length||expectedByKey.size!==expected.length)throw new Error('Report has ambiguous duplicate row identities.');
  for(const e of expected){const a=actualByKey.get(key(e));if(!a){differences.push({key:key(e),missing:true});continue;}for(const field of fields)if(normalized(a[field])!==normalized(e[field]))differences.push({key:key(e),field,expected:e[field],actual:a[field]});}
  for(const a of actual)if(!expectedByKey.has(key(a)))differences.push({key:key(a),extra:true});
  verification.reportCases.push({user_id:report.user_id,type:report.type,sourceRows:expected.length,targetRows:actual.length,differences:differences.length});
  if(differences.length)verification.failures.push({report:report.file,differences});
  console.log(`${report.file}: ${expected.length} source / ${actual.length} Neon rows; ${differences.length} differences`);
 }
 await writeFile(path.join(bundle,'neon-verification.json'),JSON.stringify(verification,null,2));
 if(verification.failures.length){process.exitCode=1;console.log('Verification failed. Website must remain on the old schema.');}
 else console.log('All source table contents and all exported financial reports match Neon.');
}finally{await client.end();}

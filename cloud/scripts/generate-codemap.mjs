// Static source inventory only: never loads application code, env files or databases.
import {readdir,readFile,mkdir,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';

const root=process.cwd();
const roots=['app','lib','scripts','tests','database','migration'];
const excluded=new Set(['private','node_modules','.git','.next','test-results']);
const paths=[];
async function walk(dir){
 for(const entry of (await readdir(path.join(root,dir),{withFileTypes:true})).sort((a,b)=>a.name.localeCompare(b.name,'en'))){
  if(excluded.has(entry.name))continue;
  const file=dir+'/'+entry.name;
  if(entry.isDirectory())await walk(file);
  else if(entry.isFile()&&/\.(?:tsx?|mjs|sql|ps1|css|json|md)$/.test(file))paths.push(file);
 }
}
for(const dir of roots)await walk(dir);
for(const file of ['AGENTS.md','README.md','UI-PARITY.md','package.json','next.config.ts','next-env.d.ts','tsconfig.json','vercel.json','.gitignore','.env.example'])paths.push(file);
const unique=values=>[...new Set(values)].sort();
const records=[];
for(const file of unique(paths)){
 const source=(await readFile(path.join(root,file),'utf8')).replace(/\r\n/g,'\n');
 const lines=source.split('\n');
 const imports=[];const symbols=[];const sqlObjects=[];const actions=[];
 for(const [index,line]of lines.entries()){
  for(const match of line.matchAll(/\bimport\s+(?:[^;]*?\s+from\s*)?['"]([^'"]+)['"]/g))imports.push({specifier:match[1],line:index+1});
  for(const match of line.matchAll(/(?:export\s+(?:default\s+)?)?(?:async\s+)?function\s+([\w$]+)(?:<[^>]*>)?\s*\(|\bfunction\s+([\w-]+)\s*\(/g))symbols.push({name:match[1]||match[2],line:index+1});
  if(file.endsWith('.sql'))for(const match of line.matchAll(/\bCREATE\s+(?:OR\s+(?:REPLACE|ALTER)\s+)?(?:UNIQUE\s+)?(FUNCTION|PROC(?:EDURE)?|VIEW|TABLE|TRIGGER|INDEX)\s+(?:IF\s+NOT\s+EXISTS\s+)?((?:\[[^\]]+\]|"[^"]+"|[\w]+)(?:\.(?:\[[^\]]+\]|"[^"]+"|[\w]+))?)/gi))sqlObjects.push({kind:match[1].toLowerCase(),name:match[2],line:index+1});
  if(['lib/operations.ts','lib/legacy-operations.ts','lib/web-import.ts'].includes(file))for(const match of line.matchAll(/case\s+'([^']+)'\s*:|action\s*===\s*'([^']+)'/g))actions.push({name:match[1]||match[2],line:index+1});
 }
 records.push({path:file,lines:lines.length-(lines.at(-1)===''?1:0),sha256:createHash('sha256').update(source).digest('hex'),imports,symbols,actions,sqlObjects,sqlReferences:unique([...source.matchAll(/\bbmt\.([a-z][a-z0-9_]*)/g)].map(m=>m[1]))});
}
const known=new Set(records.map(r=>r.path));
for(const record of records)for(const entry of record.imports){
 if(!entry.specifier.startsWith('.')&&!entry.specifier.startsWith('@/'))continue;
 const base=entry.specifier.startsWith('@/')?entry.specifier.slice(2):path.posix.normalize(path.posix.join(path.posix.dirname(record.path),entry.specifier));
 entry.target=[base,...['.ts','.tsx','.mjs','.css','/index.ts','/index.tsx'].map(ext=>base+ext)].find(p=>known.has(p))??null;
}
const result={format:'bmt-codemap-v1',scope:'Static first-party files in cloud; excludes dependencies, build outputs, secrets and private data. Regex inventory is a navigation aid, not a complete call graph.',files:records.length,totalLines:records.reduce((n,r)=>n+r.lines,0),records};
await mkdir('docs',{recursive:true});
await writeFile('docs/codemap-index.json',JSON.stringify(result,null,2)+'\n');
const md=['# Chỉ mục source code','', 'Sinh bằng `node scripts/generate-codemap.mjs`. Đường dẫn và số dòng là vị trí của snapshot; chạy lại sau khi sửa source. Chỉ mục dùng mẫu tĩnh, không thay thế phân tích luồng trong [CODEMAP](../CODEMAP.md).','',`Tổng: **${result.files} file**, **${result.totalLines} dòng**. Không gồm dependencies, build, secret hoặc dữ liệu private.`,''];
for(const dir of [...roots,'(root)']){
 md.push('## '+dir,'','| File | Dòng | Điểm vào / đối tượng |','|---|---:|---|');
 for(const r of records.filter(r=>dir==='(root)'?!r.path.includes('/'):r.path.startsWith(dir+'/'))){
  const items=[...r.symbols.map(s=>s.name+' L'+s.line),...r.sqlObjects.map(s=>s.kind+' '+s.name+' L'+s.line)];
  md.push(`| [${r.path}](../${r.path}) | ${r.lines} | ${items.join('; ').replaceAll('|','\\|')||'Cấu hình, metadata, style hoặc dữ liệu kiểm chứng'} |`);
 }
 md.push('');
}
md.push('## Quan hệ import nội bộ','','| File gọi | File được import |','|---|---|');
for(const r of records)for(const entry of r.imports.filter(i=>i.target))md.push(`| [${r.path}](../${r.path}) L${entry.line} | [${entry.target}](../${entry.target}) |`);
md.push('','## Action phía server','','| Action | Bộ xử lý |','|---|---|');
for(const r of records)for(const a of r.actions)md.push(`| \`${a.name}\` | [${r.path}](../${r.path}) L${a.line} |`);
await writeFile('docs/codemap-files.md',md.join('\n')+'\n');
console.log(JSON.stringify({files:result.files,totalLines:result.totalLines,unresolvedLocalImports:records.flatMap(r=>r.imports.filter(i=>(i.specifier.startsWith('.')||i.specifier.startsWith('@/'))&&!i.target).map(i=>({file:r.path,...i})))}));

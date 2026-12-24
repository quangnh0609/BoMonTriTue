// Only called in the disposable verification job. No credentials and no deploy step.
import {execFileSync} from 'node:child_process';
import {join} from 'node:path';

export function validateChanges(raw){
 const records=raw.split('\0');
 if(records.pop()!==''||!records.length||records.length%2)throw new Error('Empty or invalid patch');
 for(let i=0;i<records.length;i+=2){
  const header=records[i],file=records[i+1];
  const match=/^:(000000|100644) (000000|100644) [0-9a-f]+ [0-9a-f]+ ([AMD])$/.exec(header);
  const source=/^cloud\/(app|lib|tests)\/(?!(?:.*\/)?\.)[\w./-]+\.(?:ts|tsx|css)$/.test(file);
  const migration=match?.[3]==='A'&&/^cloud\/migration\/neon\/\d{3,}-[\w-]+\.sql$/.test(file);
  if(!match||(!source&&!migration))throw new Error('Change outside the permitted patch scope');
 }
}
export function verifyPatch(path,cwd=process.cwd()){
 const git=(...args)=>execFileSync('git',args,{encoding:'utf8',cwd});
 git('apply','--cached','--whitespace=error',path);
 validateChanges(git('diff','--cached','--no-renames','--raw','-z','HEAD'));
 git('apply','--whitespace=error',path);
 git('diff','--exit-code','--no-ext-diff');
}
if(import.meta.main)verifyPatch(join(process.env.RUNNER_TEMP,'bmt-result','changes.patch'));

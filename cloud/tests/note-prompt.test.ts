import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync,spawnSync} from 'node:child_process';
import {mkdtempSync,writeFileSync,readFileSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {notePrompt,syncNotes} from '../lib/note-prompt.ts';

test('copied prompt syncs before skill, keeps member text outside commands',()=>{
  const prompt=notePrompt({id:6,revision:4,content:'$(exit 1)'});
  assert.equal(prompt.split('\n')[1],syncNotes);
  assert.ok(prompt.indexOf(syncNotes)<prompt.indexOf('SKILL.md'));
  assert.match(prompt,/Phiên bản 4.*notes.mjs list 6.*chờ tôi chốt.*B4/s);
  assert.ok(prompt.endsWith('\n$(exit 1)'));
});

test('fresh session updates old work branch and refuses dirty, offline or divergent state',{skip:process.platform==='win32'},t=>{
  const dir=mkdtempSync(join(tmpdir(),'notes-sync-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const repo=join(dir,'repo'), remote=join(dir,'remote');
  const git=(cwd:string,...args:string[])=>execFileSync('git',['-c','user.name=Test','-c','user.email=test@example.invalid',...args],{cwd,encoding:'utf8'}).trim();
  const sync=()=>spawnSync('bash',['-c',syncNotes],{cwd:repo,encoding:'utf8'});
  git(dir,'init','-q','-b','cloud/vercel-neon',remote);
  const update=(cwd:string,value:string)=>{
    writeFileSync(join(cwd,'skill'),value);
    git(cwd,'add','skill');
    git(cwd,'commit','-qm',value);
  };
  update(remote,'old');
  git(dir,'clone','-q',remote,repo);
  git(repo,'switch','-qc','work');
  update(remote,'new');
  const old=git(repo,'rev-parse','HEAD');
  writeFileSync(join(repo,'skill'),'local');
  assert.notEqual(sync().status,0);
  assert.equal(readFileSync(join(repo,'skill'),'utf8'),'local');
  writeFileSync(join(repo,'skill'),'old');
  const result=sync();
  assert.equal(result.status,0,result.stderr);
  assert.equal(readFileSync(join(repo,'skill'),'utf8'),'new');
  assert.equal(sync().status,0);
  git(repo,'remote','set-url','origin',join(dir,'missing'));
  assert.notEqual(sync().status,0);
  git(repo,'remote','set-url','origin',remote);
  git(repo,'switch','-q','--detach',old);
  update(repo,'fork');
  assert.notEqual(sync().status,0);
  assert.equal(readFileSync(join(repo,'skill'),'utf8'),'fork');
});

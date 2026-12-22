import assert from 'node:assert/strict';
import {test} from 'node:test';
import {copyFile,truncate,mkdir,mkdtemp,rm,writeFile,access} from 'node:fs/promises';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {nonAudioLimit} from '../tools/offline-budget.mjs';

const run=promisify(execFile);
test('seal allows the exact 6.75 MiB non-audio cap and writes no worker if it is exceeded',async()=>{
 const isolated=await mkdtemp(join(tmpdir(),'kelp-cap-'));
 try{
  await Promise.all(['docs','tools'].map(f=>mkdir(join(isolated,f))));
  await Promise.all(['seal.mjs','offline-budget.mjs','worker.js'].map(f=>copyFile(new URL('../tools/'+f,import.meta.url),join(isolated,'tools',f))));
  const mock=join(isolated,'docs','budget-fixture.bin'),worker=join(isolated,'docs','sw.js');
  await writeFile(mock,'');await truncate(mock,nonAudioLimit+1);
  await assert.rejects(run(process.execPath,[join(isolated,'tools','seal.mjs')]),/6.75 MiB limit/);
  await assert.rejects(access(worker),{code:'ENOENT'});
  await truncate(mock,nonAudioLimit);
  const result=await run(process.execPath,[join(isolated,'tools','seal.mjs')]);
  assert.match(result.stdout,/1 offline files · 7077888 bytes/);
  await access(worker)
 }finally{
  await rm(isolated,{recursive:true,force:true})
 }
});

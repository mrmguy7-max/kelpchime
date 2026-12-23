import assert from 'node:assert/strict';
import {test} from 'node:test';
import {copyFile,truncate,mkdir,mkdtemp,rm,writeFile,access,readFile} from 'node:fs/promises';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {coreLimit,nonAudioLimit} from '../tools/offline-budget.mjs';

const run=promisify(execFile);
async function isolation(check){
 const isolated=await mkdtemp(join(tmpdir(),'kelp-cap-'));
 try{
  await Promise.all(['docs','tools'].map(f=>mkdir(join(isolated,f))));
  await Promise.all(['seal.mjs','offline-budget.mjs','worker.js'].map(f=>copyFile(new URL('../tools/'+f,import.meta.url),join(isolated,'tools',f))));
  const seal=()=>run(process.execPath,[join(isolated,'tools','seal.mjs')]);
  await check(join(isolated,'docs'),seal);
 }finally{await rm(isolated,{recursive:true,force:true})}
}
test('seal accepts 10.08 MiB of non-audio but rejects one extra byte',()=>isolation(async(docs,seal)=>{
 // Synthetic media payload: no decoding required for this boundary test.
 // Its extension ensures the independent core guard is not also exceeded.
 const mock=join(docs,'budget-fixture.webp'),worker=join(docs,'sw.js');
 await writeFile(mock,'');await truncate(mock,nonAudioLimit+1);
 await assert.rejects(seal(),/10\.08 MiB limit/);
 await assert.rejects(access(worker),{code:'ENOENT'});
 await truncate(mock,nonAudioLimit);
 assert.match((await seal()).stdout,/1 offline files · 10569646 bytes/);
 const before=await readFile(worker);
 await truncate(mock,nonAudioLimit+1);
 await assert.rejects(seal(),/10\.08 MiB limit/);
 assert.deepEqual(await readFile(worker),before,'over-cap build overwrote the prior worker');
}));
test('seal requires the core shell to stay strictly below 692 KiB',()=>isolation(async(docs,seal)=>{
 const mock=join(docs,'budget-fixture.js'),worker=join(docs,'sw.js');
 await writeFile(mock,'');await truncate(mock,coreLimit);
 await assert.rejects(seal(),/must be below 692 KiB/);
 await assert.rejects(access(worker),{code:'ENOENT'});
 await truncate(mock,coreLimit-1);
 assert.match((await seal()).stdout,new RegExp('1 offline files · '+(coreLimit-1)+' bytes'));
 const before=await readFile(worker);
 await truncate(mock,coreLimit);
 await assert.rejects(seal(),/must be below 692 KiB/);
 assert.deepEqual(await readFile(worker),before,'over-cap build overwrote the prior worker');
}));

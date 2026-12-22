// Evaluate all original clean-process browser checks and fail on any failure.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
const scripts=JSON.parse(readFileSync('package.json','utf8')).scripts;
const commands=scripts['test:browser'].split(' && ').map(command=>{
 if(!/^(?:npm run test:[a-z][a-z0-9-]*|node tests\/[a-z][a-z0-9-]*\.mjs(?: [a-z][a-z0-9-]*)*)$/.test(command))throw Error('Unexpected browser script syntax: '+command);
 return command.split(' ');
});
assert(commands.length>=1);
const failed=[];
for(const [program,...args] of commands){
 const command=[program,...args].join(' ');
 console.log('\n--- Browser check: '+command);
 const r=spawnSync(program,args,{stdio:'inherit',shell:false});
 if(r.status!==0||r.error)failed.push({command,status:r.status,signal:r.signal,error:r.error?.message});
}
for(const r of failed)console.error('FAILED independent browser check',JSON.stringify(r));
assert.equal(failed.length,0,'At least one original browser check failed.');
console.log(commands.length+' independent original browser checks passed.');

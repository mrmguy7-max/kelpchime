// The recorder is the native source; phone encoding is a delivery step,
// not a requirement for the hosted browser runner's installed media tools.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile,readdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
const release=process.env.KELP_TARGETING_RELEASE,expected=process.env.KELP_ROSTER_CANDIDATE_SHA256;
assert.match(release??'',/^[0-9a-f]{16}$/);assert.match(expected??'',/^[0-9a-f]{64}$/);
const root=join('test-results','targeting',release,'chromium'),sha=b=>createHash('sha256').update(b).digest('hex');
assert.equal(sha(await readFile('docs/sw.js')),expected);
const names={
 '390-auto-priorities':['tap-built-site','first','strong','hunt','last','weak','wrapped-first','paid-actions-available'],
 '390-ram-auto-fixed':['tap-built-site','automatic','direction-dial','fixed','restored-auto','paid-actions-available'],
 '320-loom-post-cycle':['tap-built-site','selected-','cycled-','paid-actions-available'],
 '320-urchin-bend-cycle':['tap-built-site','selected-','cycled-','paid-actions-available'],
 '320-kelp-passive-and-dismiss':['tap-built-site','read-only','paid-actions-available','tap-away']
};
const m=JSON.parse(await readFile(join(root,'clips.json'),'utf8'));
assert.equal(m.release,release);assert.equal(m.workerSha256,expected);assert.equal(m.engine,'chromium');
assert.deepEqual(m.cases.map(r=>r.name),Object.keys(names));
const leaves=await readdir(root);
assert.deepEqual(leaves.filter(x=>x.endsWith('.webm')).sort(),Object.keys(names).map(x=>x+'.webm').sort());
const proof=[];
for(const {name,viewport,actions,map} of m.cases){
 const width=Number(name.slice(0,3)),height=width===320?568:844;
 assert.deepEqual(viewport,{width,height});
 assert(map?.name&&Number.isInteger(map?.pad)&&map.pad>0);
 const tags=names[name];assert.equal(actions.length,tags.length,name);
 actions.forEach((a,i)=>assert(a.step.startsWith(tags[i])&&Number.isFinite(a.ms)&&a.ms>=(actions[i-1]?.ms??0),name+' '+tags[i]));
 const clip=await readFile(join(root,name+'.webm'));
 assert(clip.length>=20000&&clip.subarray(0,4).equals(Buffer.from('1a45dfa3','hex')),name+' native video');
 const list=actions.filter(a=>!['tap-built-site','paid-actions-available'].includes(a.step)).map(a=>name+'-'+a.step+'.png');
 for(const file of list){
  const b=await readFile(join(root,file));
  assert(b.subarray(0,8).equals(Buffer.from('89504e470d0a1a0a','hex')),file);
  assert.deepEqual([b.readUInt32BE(16),b.readUInt32BE(20)],[width,height],file);
 }
 proof.push({name,sha256:sha(clip),bytes:clip.length,viewport,map,stills:list});
}
await writeFile(join(root,'native-capture-verified.json'),JSON.stringify({release,workerSha256:expected,proof},null,2)+'\n');
console.log('Verified five exact native interaction chapters, ordered actions, and original stills.');

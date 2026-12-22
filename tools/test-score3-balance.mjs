import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const dispatch=(script,more={})=>{
 const out=execFileSync(process.execPath,[fileURLToPath(new URL(script,import.meta.url))],
   {env:{...process.env,...more},encoding:'utf8',maxBuffer:8*1024*1024});
 process.stdout.write(out);return out.trim().split('\n').map(line=>JSON.parse(line));
};
const shore=dispatch('./verify-score3-shore-surface.mjs',{SEARCH:'',MAP:undefined,TIER:undefined,SOLO:'1',ENCORE:'1',RESTORE:'1',WEAK:'1',STRICT:'1'});
const deep=dispatch('./reef-score-check.mjs');
const earned=dispatch('./reef-score-earn.mjs');
assert.equal(shore.length,36);assert.equal(deep.length,36);assert.equal(earned.length,12);
assert(earned.every(r=>r.shells>=825&&r.attempts.length&&r.attempts.every(x=>x.ready>=825)));
assert(shore.filter(r=>r.mode==='classic').every(r=>r.keel.sell>=825&&r.keel.full.length));
const totals={
 ranked:shore.length+deep.length,encores:shore.reduce((a,r)=>a+r.free.length,0)+deep.reduce((a,r)=>a+r.free.length,0),
 classicSolo:shore.filter(r=>r.mode==='classic'&&r.keel.full.length).length+earned.length,
 surgeSolo:shore.filter(r=>r.mode==='surge'&&r.keel.full.length).length+deep.filter(r=>r.mode==='surge'&&r.solo.length).length,
 tempestSolo:shore.filter(r=>r.mode==='tempest'&&r.keel.clears.length).length+deep.filter(r=>r.mode==='tempest'&&r.solo.length).length,
 supportedTempest:shore.filter(r=>r.mode==='tempest'&&r.keel.support.length).length+deep.filter(r=>r.mode==='tempest'&&r.assisted.length).length,
 rankedRestores:shore.reduce((a,r)=>a+r.restores,0)+deep.reduce((a,r)=>a+r.restores,0),
 peakRanked:Math.max(...shore.map(r=>r.peak),...deep.map(r=>r.peak)),
 peakEncore:Math.max(...shore.flatMap(r=>r.free.map(f=>f[3])),...deep.flatMap(r=>r.free.map(f=>f.peak)))
};
assert.equal(totals.ranked,72);assert.equal(totals.encores,216);assert.equal(totals.classicSolo,24);
assert(totals.surgeSolo>0&&totals.surgeSolo<24);assert.equal(totals.tempestSolo,0);assert.equal(totals.supportedTempest,24);
console.log(JSON.stringify(totals));

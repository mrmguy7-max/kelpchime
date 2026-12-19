import assert from 'node:assert/strict';
import {levels} from '../docs/levels.js';
import {LIFE,HZ} from '../docs/catalog.js';
import {scenario} from '../tests/scenario.mjs';
import {routes,alternatives} from '../tests/plans.mjs';
const out=[];
let time=0, waves=0;
for (const l of levels) {
  const {id}=l;
  const a=scenario(id,routes[id]), b=scenario(id,alternatives[id]);
  const bare=scenario(id), lone=scenario(id,'d1');
  assert.equal(a.s.mode,'won',l.name+' primary route failed');
  assert.equal(a.s.life,LIFE,l.name+' no longer has a perfect solution');
  assert.equal(b.s.mode,'won',l.name+' alternate route failed');
  assert.equal(bare.s.mode,'lost',l.name+' can be won without playing');
  assert.equal(lone.s.mode,'lost',l.name+' can be won with one unupgraded Dart on the first site');
  const sec=a.results.reduce((v,w)=>v+w.ticks,0)/HZ;
  waves+=l.waves.length;time+=sec;
  out.push({island:l.name,gates:l.routes.length,sites:l.pads.length,waves:l.waves.length,
    bank:l.bank,hearts:a.s.life,alternate:b.s.life,empty:bare.s.mode,lone:lone.s.mode,
    seconds:Math.round(sec),closest:a.results.map(w=>Math.round(100*w.pressure)+'%').join(' ')});
}
console.table(out);
console.log('The last column shows the fraction of the route left at the closest approach in each wave.');
console.log(waves,'waves. Primary path, combat time only:',Math.round(time),'seconds at 1× or',Math.round(time/3),'at 3×.');

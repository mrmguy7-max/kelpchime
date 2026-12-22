// Simulation only. Clock figures deliberately exclude all menu, reading,
// planning and pause time. The browser campaign checks real input separately.
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {types,HZ} from '../docs/catalog.js';
import {campaigns} from '../tests/plans.mjs';
import {notation} from './bench.mjs';
// These fixed openings are published historical certificates. The paired
// registered-campaign audit validates revised routes with paid live orders.
import {Game,levels,plan,run,trial} from '../tests/stock-geometry.mjs';
const table=[],losses=[],used=new Set();
for(const mode of Object.keys(campaigns)){
 for(const l of levels){
  const r=trial(l.id,mode);
  for(const [i,w]of r.order.entries()){
    assert.equal(w.receipt.wave,i+1);assert.equal(w.receipt.award,l.stipend);
    assert.equal(w.cash+w.receipt.award+w.receipt.interest+w.receipt.bounty,w.receipt.balance);
  }
  const final=r.game.s.money;
  assert.equal(r.game.start(),false);r.game.step();assert.equal(r.game.s.money,final);
  assert.ok(r.win&&r.game.s.uses===0&&r.hp===r.game.maxLife);
  const ranks=r.game.s.towers.filter(Boolean);
  for(const t of ranks)used.add(t.type);
  const choices=r.order.slice(r.master).filter(w=>w.acts.length>0);
  const last=choices.at(-1)?.w||r.master;
  const clears=r.order.filter(w=>w.receipt).length;assert.equal(clears,l.waves.length);
  const row={id:l.id,island:l.ordinal,name:l.name,mode,waves:r.n,firstMaster:r.master,
    wavesAfter:r.n-r.master,laterShopWaves:choices.length,lastBuy:last,seconds1x:+(r.total/HZ).toFixed(1),
    seconds3x:+(r.total/HZ/3).toFixed(1),stops:r.stops,bodies:r.highest,flights:r.maxShots,
    mastered:ranks.filter(t=>t.grade>=4).length,money:r.cash,spent:r.spent,
    types:[...new Set(ranks.map(t=>t.type))],orders:notation(r)};
  assert.ok(row.wavesAfter>=4 && row.firstMaster>=1);
  // These are mixed regression fixtures. Other formations may also win.
  assert.ok(row.types.length>=2);
  assert.ok(row.laterShopWaves>0,'additional decisions '+l.name);
  table.push(row);
  for(const [kind,q] of [['empty',[]],['base only',[['build',0,l.open[0]]]]]){
   const x=run(l.id,mode,q,{trace:true});assert.equal(x.win,false);
   const lost=Game.restore(x.game.s);assert.equal(lost.s.mode,'lost');assert.ok(lost.retry());
   losses.push({id:l.id,island:l.ordinal,mode,kind,wave:x.n})
  }
  if(mode==='classic')console.log(row.island,l.name,row.waves+' waves',row.seconds1x+'s',row.seconds3x+'s at 3x','first mastery',row.firstMaster,'later purchases on',choices.length,'waves','last',last,'left',r.cash)
 }
}
const branches=[['b2 k1 P4 a6 E9 r5',0],['H4 A2 Q1 P7 k3 b9 E6 s5 H8 A10',2]];
for(const [formation,count]of branches){
 const p=run(8,'classic',plan(8,formation,count),{trace:true});
 assert.equal(p.win,true);assert.equal(p.hp,6);assert.equal(p.stops,799);
 assert.ok(!p.game.s.towers.some(t=>t?.type==='dart'));
 console.log('Lace Reef',formation,'First mastery',p.master,'cleared',p.n,p.cash,'shells')
}
const solo=run(8,'classic',plan(8,'b4',0),{trace:true,bell:true});
assert.equal(solo.win,false);assert.equal(solo.n,8);
console.log('Caldera solo fell at wave',solo.n,'despite',solo.game.s.uses,'bells');
const range=k=>[Math.min(...table.map(t=>t[k])),Math.max(...table.map(t=>t[k]))];
const summary={wins:table.length,losses:losses.length,firstMaster:range('firstMaster'),wavesAfter:range('wavesAfter'),
 laterShopWaves:range('laterShopWaves'),peakBodies:range('bodies')[1],peakShots:range('flights')[1],
 seconds1x:range('seconds1x'),seconds3x:range('seconds3x'),unrepresented:types.filter(k=>!used.has(k))};
assert.equal(table.length,72);assert.equal(losses.length,144);console.log(summary);
mkdirSync('test-results',{recursive:true});
writeFileSync('test-results/audit.json',JSON.stringify({summary,table,losses},null,2));

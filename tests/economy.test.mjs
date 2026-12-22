import test from 'node:test';
import assert from 'node:assert/strict';
import {Game,invested,rank,branchOf,stats} from '../docs/game.js';
import {gear,types} from '../docs/catalog.js';
import {levels} from '../docs/levels.js';
import {quote,confirm} from '../docs/clock.js';
import {clone,sail,spend,checkpoint} from './scenario.mjs';
import {orders} from './plans.mjs';

const prices={
 dart:[45,50,80,110],bomb:[70,65,100,135],kelp:[55,50,80,115],
 lens:[85,80,105,145],arc:[65,60,95,125],ember:[75,65,95,130],
 buoy:[60,45,65,95],chorus:[65,50,70,95],hook:[70,60,90,125],
 urchin:[60,50,80,110],shoal:[75,55,80,125],loom:[80,55,90,120],
 kiln:[85,60,95,130],ram:[75,50,80,105],well:[80,65,85,120]
};
const sales={classic:[100,80],surge:[70,70],tempest:[50,50]};
test('all 30 ordinary masteries are affordable, immutable after selection and sold at the agreed rates in each mode',()=>{
 assert.deepEqual(new Set(types.filter(k=>k!=='keel')),new Set(Object.keys(prices)));
 for(const [mode,[planning,deployed]]of Object.entries(sales))for(const [key,list]of Object.entries(prices))for(const side of [0,1]){
   const g=new Game(17,undefined,mode);assert.equal(g.s.money,432);
   let total=0;assert.ok(g.build(0,key));const t=g.s.towers[0];
   for(let j=0;j<4;j++){
     if(j===0){assert.equal(g.upgrade(0,1),false);assert.equal(g.build(0,key),false)}
     if(j===1)assert.ok(g.upgrade(0));
     if(j===2){assert.equal(g.upgrade(0,-1),false);assert.ok(g.upgrade(0,side))}
     if(j===3){assert.equal(g.upgrade(0,1-side),false);assert.ok(g.upgrade(0))}
     total+=list[j];assert.equal(g.s.money,432-total);
     assert.equal(invested(t),total);assert.equal(rank(t),j+1);if(j>=2)assert.equal(branchOf(t),side);
     assert.equal(g.refund(0),Math.floor(total*planning/100));
     const saved=Game.restore(g.s);
     assert.ok(saved,key+' restore');assert.equal(saved.refund(0),g.refund(0));
     assert.ok(saved.sell(0));assert.equal(saved.s.money,432-total+Math.floor(total*planning/100));
     assert.equal(saved.sell(0),false);
     const sail=Game.restore(g.s);assert.ok(sail.start());
     assert.equal(sail.refund(0),Math.floor(total*deployed/100));
     const reloaded=Game.restore(sail.s);assert.ok(reloaded.paused);assert.equal(reloaded.sell(0),false);
     reloaded.paused=false;assert.ok(reloaded.sell(0));
     assert.equal(reloaded.s.money,432-total+Math.floor(total*deployed/100));
   }
   assert.ok(!g.upgrade(0,0)&&!g.upgrade(0,1)&&!g.upgrade(0));
   assert.equal(t.grade,4+side);assert.notDeepEqual(gear[key].levels[4],gear[key].levels[5])
 }
});
test('Classic planning credit only covers the new portion of an older tower',()=>{
 const g=new Game();assert(g.build(1,'dart'));sail(g);assert.equal(g.s.mode,'plan');
 assert.equal(g.refund(1),36);assert(g.upgrade(1));assert.equal(g.refund(1),86);
 assert.equal(g.s.towers[1].credit,50);const old=quote(g,1);
 g.start();assert.equal(g.refund(1),76);assert.equal(confirm(g,1,old),'quote');
 const second=quote(g,1);assert(g.upgrade(1));assert.equal(confirm(g,1,second),'quote');
 const next=quote(g,1);assert.equal(confirm(g,1,next),'sold');
 assert(g.build(1,'dart'));assert.equal(confirm(g,1,next),'stale');assert.ok(g.s.towers[1])
});
test('refit after loss cannot bank a live sale or a second copy of the watch',()=>{
 for(const [mode,[,deployed]]of Object.entries(sales)){
  let g=new Game(0,undefined,mode);
  assert(g.build(0,'bomb'));assert(g.upgrade(0));const funded=clone(g.s);
  assert(g.start());const normal=Math.floor(135*deployed/100);
  assert.equal(g.refund(0),normal);
  assert(g.sell(0));assert.equal(g.s.money,5+normal);
  while(g.s.mode==='sail')g.step();
  assert.equal(g.s.mode,'lost');
  g=Game.restore(g.s);assert(g.retry());assert.equal(g.s.money,funded.money);
  assert.deepEqual(g.s.towers,funded.towers);
  assert.equal(g.refund(0),135);assert(g.sell(0));assert.equal(g.s.money,140);
  assert(!g.retry());assert(g.build(1,'dart'));assert(g.upgrade(1));assert.equal(g.refund(1),95);
  assert(g.start());assert.equal(g.refund(1),Math.floor(95*deployed/100));
 }
});
test('a live Ferry Switch offer is requoted at rest before a newly free sale can be accepted',()=>{
 for(const mode of ['surge','tempest']){
  const g=checkpoint(4,1,mode).game;
  assert(g.freeRefit);const i=g.s.towers.findIndex(Boolean),t=g.s.towers[i];
  const value=invested(t);assert.equal(g.refund(i),value);
  assert(g.start());const old=quote(g,i);
  assert.equal(old.cash,Math.floor(value*(mode==='surge'?70:50)/100));
  while(g.s.mode==='sail')g.step();assert.equal(g.s.mode,'plan');
  const money=g.s.money;
  assert.equal(confirm(g,i,old),'quote');assert.equal(g.s.money,money);
  const fresh=quote(g,i);assert.equal(fresh.cash,value);assert.equal(fresh.free,true);
  assert.equal(confirm(g,i,fresh),'sold');assert.equal(g.s.money,money+value);
  assert.equal(confirm(g,i,fresh),'stale')
 }
});
test('Drydock twelve fixed 58-shell payments, final 68 to 126 once, including rewind and cold restore',()=>{
 const ordersLeft=orders(6),expected=[30,88,11,69,47,105,48,21,79,57,10,68];
 const notices=[],popCash=[];
 function event(e){
  if(e.kind==='rest'||e.kind==='won')notices.push(g.s.money);
  if(e.kind==='pop')popCash.push(e.reward)
 }
 let g=new Game(6,event);
 for(let w=0;w<12;w++){
  spend(g,ordersLeft);assert.equal(g.s.money,expected[w]);
  if(w===11){
    const snapshot=clone(g.s);
    assert(g.start());for(let j=0;j<7;j++)if(g.s.towers[j])assert(g.sell(j));
    while(g.s.mode==='sail')g.step();assert.equal(g.s.mode,'lost');
    g=Game.restore(g.s,event);assert(g.retry());assert.equal(g.s.money,68);
    assert.deepEqual(g.s.towers,snapshot.towers);assert.equal(g.s.kills,snapshot.kills)
  }
  assert(g.start());let ticks=0;
  while(g.s.mode==='sail'){
    g.step();ticks++;
    if(g.s.mode==='sail'){
      assert.equal(g.s.money,expected[w]);assert.equal(g.s.bounty,0);
      if(ticks%131===0){g=Game.restore(g.s,event);assert.ok(g&&g.paused);g.paused=false}
    }
  }
  assert.ok(ticks>0);assert.equal(g.s.money,expected[w]+58);
  assert.deepEqual(g.s.receipt,{wave:w+1,bounty:0,award:58,interest:0,balance:expected[w]+58})
 }
 assert.deepEqual(notices,[88,146,69,127,105,163,106,79,137,115,68,126]);
 assert.ok(popCash.length>=267&&popCash.every(v=>v===0));
 assert.equal(g.s.kills,267);assert.equal(g.s.mode,'won');assert.equal(g.s.uses,0);
 const restored=Game.restore(g.s,event);
 for(let i=0;i<100;i++)restored.step();
 assert.equal(restored.s.money,126);assert.equal(notices.length,12);
 assert.ok(!restored.retry()&&!restored.start()&&!restored.ring())
});
test('independent bounty table and launch-reserve interest, including a live purchase',()=>{
 const rewards={b:2,f:2,s:1,c:3,j:2,m:3,r:3,o:4,h:12,w:0};
 for(const l of levels){
   let bounty=0,kills=0;
   const g=new Game(l.id,e=>{if(e.kind==='pop'){
    const pay=l.contract?0:rewards[e.what];assert.equal(e.reward,pay);
    bounty+=pay;kills++
   }});
   const q=orders(l.id);
   while(g.s.mode==='plan'){
    const w=g.s.wave;spend(g,q);const before=g.s.money;const startKills=kills;bounty=0;
    sail(g);
    assert.equal(g.s.kills,kills);assert.ok(kills>=startKills);
    const award=l.id===6?58:l.id===14?92:l.stipend;
    const interest=l.id===14?Math.min(Math.floor(before*.2),40):0;
    const balance=before+award+bounty+interest;
    assert.deepEqual(g.s.receipt,{wave:w+1,bounty,award,interest,balance});
    assert.equal(g.s.money,balance)
   }
   assert.equal(g.s.mode,'won')
 }
 const g=checkpoint(14,1).game;assert.equal(g.s.money,35);assert(g.start());
 const i=g.s.towers.findIndex(Boolean);g.sell(i);
 while(g.s.mode==='sail')g.step();
 assert.equal(g.s.mode,'plan');assert.equal(g.s.receipt.interest,7);
 const later=checkpoint(14,3).game;assert.equal(later.s.money,96);
 later.start();assert(later.build(0,'dart'));while(later.s.mode==='sail')later.step();
 assert.deepEqual(later.s.receipt,{wave:3,bounty:0,award:92,interest:19,balance:162});
 assert.equal(g.interest(199),39);assert.equal(g.interest(9999),40)
});

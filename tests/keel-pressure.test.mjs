import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../docs/game.js';
import {gear} from '../docs/catalog.js';
import {levels} from '../docs/levels.js';
import {normalScore} from '../docs/scores.js';
import {orders} from './plans.mjs';
import {currentRecipe,spend,sail,clone} from './scenario.mjs';
import {paidLace,restore,keelSite,kilnSite,outlets} from './keel-pressure-scenario.mjs';
import {keelBuy,keelPressureBlock,keelOutlets,pressureQuote} from '../docs/keel.js';
import {controls} from '../docs/controls.js';
const modes=['classic','surge','tempest'];
const groups=(g,i=keelSite)=>keelOutlets(g,i,outlets(g,i)).map(x=>x.lanes);
const names=groups=>groups.map(l=>[...l].sort().map(n=>'ABC'[n]).join('+')).join(' / ');
const survives=(a,b)=>b.length>=a.length&&a.every(group=>group.every(lane=>b.flat().includes(lane)));
const play=(g,i=keelSite)=>{
 let crests=0,vents=0;
 const kills=g.s.kills;
 g.emit=e=>{if(e.kind==='crest'&&e.index===i)crests++;if(e.kind==='shot'&&e.type==='kiln')vents++};
 sail(g);return {hearts:g.s.life,crests,vents,stops:g.s.kills-kills}
};
const ui=(g,i=kilnSite,extra={})=>controls(g,{index:i,...extra},{}).panel;

test('ordinary earned Lace Reef W14 proves all-outlet loss, no forecast debit, both 825-shell paths and Retry/sale',()=>{
 for(const branch of [0,1]){
  const g=paidLace(14,branch),s=clone(g.s);
  assert.equal(g.s.money,133);
  const q=pressureQuote(g,kilnSite,1);
  assert.deepEqual(q,{stamp:q.stamp,branch:1,wave:14,before:'B / A',after:'',zero:true,live:false,price:95,safe:true,name:'Reservoir'});
  assert.equal(pressureQuote(g,kilnSite,0),undefined);
  assert.match(ui(g),/data-do="upgrade" data-price="95"[^>]*data-id="1"/);
  assert.match(ui(g),/Wave 14 Keel: B \/ A → no outlets/);
  const quote=ui(g,kilnSite,{pressure:q,autoCancelled:true});
  for(const re of [/Wave 14 Leviathan Keel: B \/ A → no outlets/,/Keep rank II/,/Buy Reservoir/,/data-do="confirmPressure" data-price="95"/,/Quick vent keeps coverage/,/Auto-start cancelled for this wave/])
   assert.match(quote,re);
  assert.deepEqual(g.s,s);
  const quick=restore(g),tank=restore(g);
  assert(quick.upgrade(kilnSite,0));assert(tank.upgrade(kilnSite,1));
  assert.equal(quick.s.money,38);assert.equal(tank.s.money,38);
  assert.deepEqual(groups(quick),[[1],[0]]);
  assert.deepEqual(groups(tank),[]);
  // The universal cadence leaves more swimmers to the paid Quick vent; both still clear every swimmer.
  assert.deepEqual(play(quick),{hearts:6,crests:14,vents:16,stops:55});
  assert.deepEqual(play(tank),{hearts:0,crests:0,vents:8,stops:9});
  const failed=restore(tank);assert(failed.retry());
  assert.equal(failed.s.money,38);
  assert(failed.sell(kilnSite));assert.equal(failed.s.money,278);
  assert.deepEqual(groups(failed),[[1],[0]]);
  assert.deepEqual(play(failed),{hearts:6,crests:14,vents:0,stops:55})
 }
});

test('current combat/checkpoint survives a sale, next forecast uses paid towers and stale wave changes stamp',()=>{
 const sailing=paidLace(13,0),first=pressureQuote(sailing,kilnSite,1);
 assert.equal(first.wave,13);assert(sailing.start());
 const before=groups(sailing);assert.equal(before.length,2);
 while(sailing.s.money<95){sailing.step();assert.equal(sailing.s.mode,'sail')}
 const q=pressureQuote(sailing,kilnSite,1);
 assert.equal(q.wave,14);assert.equal(q.live,true);assert.notEqual(q.stamp,first.stamp);
 assert.match(ui(sailing,kilnSite,{pressure:q}),/This wave is unchanged/);
 const rest=restore(sailing);
 while(rest.s.mode==='sail')rest.step();
 assert.equal(rest.s.wave,13);
 assert.notEqual(pressureQuote(rest,kilnSite,1).stamp,q.stamp);
 const cash=sailing.s.money;
 assert(sailing.upgrade(kilnSite,1));assert.equal(sailing.s.money,cash-95);
 assert.deepEqual(groups(sailing),before);
 const fresh=restore(sailing);assert.deepEqual(groups(fresh),before);
 assert(fresh.sell(kilnSite));assert.deepEqual(groups(fresh),before);
 while(sailing.s.mode==='sail')sailing.step();
 assert.equal(sailing.s.mode,'plan');assert.deepEqual(groups(sailing),[]);
 const latest=paidLace();
 assert(latest.upgrade(kilnSite,1));
 assert(latest.start());latest.step();assert(latest.sell(kilnSite));
 assert.deepEqual(groups(latest),[]);
 assert(restore(latest));
});

test('reverse order names proven responsible Kiln, never sells or enables a purchase',()=>{
 const g=paidLace();
 assert(g.sell(keelSite));assert(g.upgrade(kilnSite,1));
 assert(!keelBuy(g,keelSite));
 const record=clone(g.s);
 assert.match(keelPressureBlock(g,keelSite),/Brine Kiln at site 4 blocks this wave/);
 const blocked=controls(g,{index:keelSite,type:'keel'},{}).action;
 assert.match(blocked,/Brine Kiln at site 4/);
 assert.doesNotMatch(blocked,/data-do="build"/);
 assert(!g.build(keelSite,'keel'));assert.deepEqual(g.s,record);
 assert(g.sell(kilnSite));assert(keelBuy(g,keelSite));assert.equal(keelPressureBlock(g,keelSite),'')
});

test('all eight Kiln islands and three difficulties: both Keel paths, matched paid forecasts including High tide and unchanged branches',()=>{
 const totals={staged:0,zero:0,partial:0,unchanged:0,highZero:0,sameCountGateLoss:0},all=[];
 for(const mode of modes)for(const l of levels){
  if(l.fixture||!l.open.includes('kiln'))continue;
  all.push(l.name);
  const source=new Game(l.id,undefined,mode,{revision:normalScore(mode)});
  const recipe=currentRecipe(l.id,mode),queue=orders(l.id,mode,recipe.slice(0,2),source.s.layout);
  while(source.s.wave<source.level.waves.length-1){spend(source,queue);sail(source,recipe[2]);assert.equal(source.s.mode,'plan',l.name+' '+mode)}
  for(const [i,t] of source.s.towers.entries())if(t)assert(source.sell(i));
  for(const k of source.s.towers.keys()){
   if(!keelBuy(source,k))continue;
   for(const branch of [0,1]){
    const keel=restore(source);
    assert(keel.build(k,'keel'));
    for(const b of [0,branch,branch])assert(keel.upgrade(k,b));
    for(const i of keel.s.towers.keys()){
     if(i===k||keel.s.money<240)continue;
     const g=restore(keel);assert(g.build(i,'kiln'));assert(g.upgrade(i));
     const before=groups(g,k),q=pressureQuote(g,i,1),purse=g.s.money;
     assert.deepEqual(groups(g,k),before);assert.equal(g.s.money,purse);
     assert.equal(pressureQuote(g,i,0),undefined);
     const fast=restore(g);assert(fast.upgrade(i,0));assert.deepEqual(groups(fast,k),before);
     assert.equal(pressureQuote(fast,i,0),undefined);
     assert(g.upgrade(i,1));
     const after=groups(g,k),loss=!survives(before,after);totals.staged++;
     if(loss){
      assert(q,l.name+' '+mode);
      assert.equal(q.before,names(before));assert.equal(q.after,names(after));assert.equal(q.zero,!after.length);assert(q.safe);
      if(after.length)totals.partial++;else totals.zero++;
      if(after.length===before.length)totals.sameCountGateLoss++
     }else{assert.equal(q,undefined);totals.unchanged++}
     if(g.s.money<130)continue;
     const hard=pressureQuote(g,i,1);assert(g.upgrade(i,1));
     const later=groups(g,k);
     if(!survives(after,later)){
      assert(hard);assert.equal(hard.name,'High tide');assert.equal(hard.price,130);assert.equal(hard.wave,source.level.waves.length);
      assert.equal(hard.before,names(after));assert.equal(hard.after,names(later));assert.equal(hard.zero,!later.length);assert(!hard.safe);
      if(hard.zero)totals.highZero++
     }else assert.equal(hard,undefined);
     assert(g.start());
     assert.equal(pressureQuote(g,i,1),undefined)
    }
   }
  }
 }
 assert.equal(new Set(all).size,8);
 for(const key of ['staged','zero','partial','unchanged','highZero'])assert(totals[key]>0,JSON.stringify(totals));
 console.log('A7 paid endgame decision counts',JSON.stringify(totals))
});

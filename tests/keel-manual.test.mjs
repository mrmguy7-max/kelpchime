import assert from 'node:assert/strict';
import {test} from 'node:test';
import {Game} from '../docs/game.js';
import {gear} from '../docs/catalog.js';
import {keelChoices,keelOutlets} from '../docs/keel.js';
import {normalScore} from '../docs/scores.js';
import {currentCheckpoint,clone} from './scenario.mjs';
const copy=()=>currentCheckpoint(0,12,'classic').game;
const pack=paths=>paths.map(q=>[q.lane,q.start,q.end,q.lanes]);
test('improved Auto intercepts early, Cycle reaches other stretches, and both policies restore an active crest',()=>{
 const g=copy();for(const [i,t]of g.s.towers.entries())if(t)assert(g.sell(i));
 assert(g.build(0,'keel'));assert(g.upgrade(0,0));assert(g.upgrade(0,1));assert(g.upgrade(0,1));const t=g.s.towers[0];
 const early=pack(keelOutlets(g,0,t));const legacy=Game.restore(clone(g.s));assert(legacy.start());
 delete legacy.s.towers[0].keelAutoV2;delete legacy.s.checkpoint.towers[0].keelAutoV2;
 const old=pack(keelOutlets(legacy,0,legacy.s.towers[0]));assert(early[0][2]<old[0][1]);
 assert(g.turn(0));assert.deepEqual(pack(keelOutlets(g,0,t)),old);assert(Game.restore(clone(g.s)));
 assert(g.turn(0));assert.deepEqual(pack(keelOutlets(g,0,t)),early);assert(g.turn(0));assert.equal(t.keelAim,undefined);assert.deepEqual(pack(keelOutlets(g,0,t)),early);
 assert(g.turn(0));assert.deepEqual(pack(keelOutlets(g,0,t)),old);assert(g.start());assert(!g.turn(0));
 for(const room of [legacy,g]){
  const owner=room.s.towers[0];let restored=false;
  for(let n=0;n<2000&&room.s.mode==='sail';n++){
   room.step();if(owner.crest?.some(p=>p.cursor!==null)){
    const snap=clone(room.s);const h=Game.restore(snap);assert(h);assert.deepEqual(h.s,snap);assert.deepEqual(pack(keelOutlets(h,0,h.s.towers[0])),old);
    if(room===g){const invalid=clone(snap);invalid.towers[0].keelAim.point+=100;assert.equal(Game.restore(invalid),null)}
    restored=true;break
   }
  }
  assert(restored,'No active crest observed')
 }
});

test('manual choices are distinct, inside legal range and gate, and avoid duplicated lane coverage',()=>{
 let samples=0,choices=0,multiples=0;
 for(let id=0;id<24;id++){
  const g=new Game(id,undefined,'classic',{revision:normalScore('classic')});const patterns=new Map();
  g.level.waves.forEach((w,i)=>patterns.set(w.lanes.join(),i));
  for(const wave of patterns.values()){
   g.s.wave=wave;
   for(let i=0;i<g.level.pads.length;i++)for(const grade of [0,2,3,4,5]){
    const t={type:'keel',grade},options=keelChoices(g,i,t),a=gear.keel.levels[grade],p=g.level.pads[i];samples++;
    assert.equal(new Set(options.map(x=>x.lane+':'+x.point)).size,options.length);
    for(const aim of options){
     t.keelAim=aim;const windows=keelOutlets(g,i,t),lanes=windows.flatMap(q=>q.lanes);choices++;
     assert(windows.length>0);assert.equal(windows[0].lane,aim.lane);assert(Math.abs((windows[0].start+windows[0].end)/2-aim.point)<=.5);
     assert.equal(new Set(lanes).size,lanes.length);if(windows.length===2)multiples++;
     for(const q of windows){assert(g.wave.lanes.includes(q.lane));assert(q.end-q.start>=67&&q.end-q.start<=a.span+.001);for(let d=Math.ceil(q.start);d<=Math.floor(q.end);d++){
      const z=g.level.routes[q.lane].samples[d];assert(Math.hypot(z.x-p.x,z.y-p.y)<=a.range+.0001)
     }}
    }
   }
  }
 }
 console.log(JSON.stringify({samples,choices,multiples}));assert(choices>samples&&multiples>0)
});
import {paidLace,keelSite,kilnSite} from './keel-pressure-scenario.mjs';
import {pressureQuote,keelChoiceIndex} from '../docs/keel.js';
import {controls} from '../docs/controls.js';
test('manual preference survives kiln pressure, forecasts the lost stretch, and restores when pressure clears',()=>{
 const g=paidLace(14),t=g.s.towers[keelSite];assert(g.turn(keelSite));const p=clone(t.keelAim);
 const before=pack(keelOutlets(g,keelSite,t));assert(before.length);const quote=pressureQuote(g,kilnSite,1);assert(quote.zero);assert.match(quote.before,/selected stretch/);
 assert(g.upgrade(kilnSite,1));assert.deepEqual(keelOutlets(g,keelSite,t),[]);assert.equal(keelChoiceIndex(g,keelSite,t),-1);assert.deepEqual(t.keelAim,p);
 assert.match(controls(g,{index:keelSite},{}).panel,/Unavailable; Auto this wave/);assert(Game.restore(clone(g.s)));
 assert(g.sell(kilnSite));assert.deepEqual(pack(keelOutlets(g,keelSite,t)),before);assert.deepEqual(t.keelAim,p)
});
test('changing active gates retains an inactive manual preference and restores it when gate returns',()=>{
 const g=new Game(4,()=>{},'classic',{revision:normalScore('classic')});g.s.wave=11;g.s.money=825;assert(g.build(1,'keel'));assert(g.turn(1));const t=g.s.towers[1],aim=clone(t.keelAim);assert.equal(aim.lane,1);
 const other=g.level.waves.findIndex((w,i)=>i>11&&!w.lanes.includes(aim.lane));assert(other>=0);g.s.wave=other;assert.equal(keelChoiceIndex(g,1,t),-1);assert.deepEqual(t.keelAim,aim);assert(keelOutlets(g,1,t).every(q=>g.wave.lanes.includes(q.lane)));assert.match(controls(g,{index:1},{}).panel,/Unavailable; Auto this wave/);
 g.s.wave=11;assert(keelChoiceIndex(g,1,t)>=0);assert.deepEqual(t.keelAim,aim);assert.equal(keelOutlets(g,1,t)[0].lane,aim.lane)
});

// The old same-count gate-loss case disappeared under disjoint Auto outlets.
// Explicitly retain the more subtle same-count manual stretch loss regression.
test('manual pressure warns even when the same number of outlets and gates remain',()=>{
 const g=currentCheckpoint(8,24,'classic').game;for(const [i,t]of g.s.towers.entries())if(t)assert(g.sell(i));
 assert(g.build(0,'keel'));for(const b of [0,0,0])assert(g.upgrade(0,b));assert(g.build(1,'kiln'));assert(g.upgrade(1,0));
 const t=g.s.towers[0];let x=0;while(!t.keelAim||t.keelAim.point!==200){assert(g.turn(0));assert(++x<10)}
 const before=keelOutlets(g,0,t);assert.deepEqual(before.map(q=>q.lanes),[[0]]);
 const quote=pressureQuote(g,1,1);assert.equal(quote.before,'A (selected stretch)');assert.equal(quote.after,'A (Auto stretch)');
 assert(g.upgrade(1,1));const after=keelOutlets(g,0,t);assert.deepEqual(after.map(q=>q.lanes),[[0]]);assert.notDeepEqual(pack(before),pack(after));assert.equal(keelChoiceIndex(g,0,t),-1);assert(Game.restore(clone(g.s)))
});

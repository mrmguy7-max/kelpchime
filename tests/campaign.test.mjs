import test from 'node:test';
import assert from 'node:assert/strict';
import {freeWaves} from '../docs/levels.js';
import {levels as registry,Game,orders,trial,plan,run,checkpoint} from './stock-geometry.mjs';
// The original line-up has its own exact geometry and balance controls.
// tests/passages.test.mjs covers the complete chart and every addition.
const levels=registry.filter(l=>l.id<18);
import {beasts,types,difficulties} from '../docs/catalog.js';
import {rank} from '../docs/game.js';
import {campaigns} from './plans.mjs';
import {clone,sail,spend} from './scenario.mjs';

test('opening, surface, Reef and the provisional deep have authored routes and a bounded seedable encore',()=>{
 assert.equal(levels.length,18);
 const expected=[12,12,12,12,12,12,12,12,20,20,20,20,25,25,25,25,25,25];
 assert.deepEqual(levels.map(l=>l.waves.length),expected);
 assert.equal(new Set(levels.map(l=>JSON.stringify(l.routes.map(r=>r.knots)))).size,levels.length);
 assert.equal(new Set(levels.map(l=>JSON.stringify(l.waves.map(w=>w.queue)))).size,levels.length);
 assert.equal(new Set(levels.flatMap(l=>l.open)).size,15);
 assert.equal(levels.reduce((v,l)=>v+l.routes.length,0),35);
 assert.deepEqual(levels.map(l=>l.region),[0,0,0,0,1,1,1,1,2,2,2,2,3,3,3,3,3,3]);
 let waves=0;
 for(const l of levels){
   assert.equal(new Set(l.open).size,l.open.length);
   assert.ok(l.open.every(k=>types.includes(k)));
   assert.ok(l.open.filter(k=>l.pads.some((_,i)=>new Game(l.id).build(i,k))).length===l.open.length);
   const extras=freeWaves(l.id,9);
   assert.deepEqual(extras,freeWaves(l.id,9));assert.equal(extras.length,6);
   const formations=seq=>seq.map(w=>w.queue.map(e=>e.kind+e.lane).join(''));
   assert.ok([0,1,4,9,32,827,1519,98102].some(s=>formations(freeWaves(l.id,s)).join()!==formations(extras).join()),'seed must vary formation on '+l.name);
   assert.notDeepEqual(formations(extras),formations(l.waves.slice(-6)));
   for(const w of [...l.waves,...extras]) {
     assert.ok(w.name&&w.cue&&w.queue.length&&w.scale>0);
     assert.deepEqual(w.lanes,[...new Set(w.queue.map(q=>q.lane))].sort());
     assert.ok(w.queue.every((q,i,a)=>beasts[q.kind]&&l.routes[q.lane]&&Number.isInteger(q.tick)&&q.tick>=0&&(!i||q.tick>=a[i-1].tick)));
     if(w.queue.some(q=>q.kind==='w'))assert.equal(l.id,17);
   }
   waves+=l.waves.length;
 }
 assert.equal(waves,326)
});
test('54 full-health wins from exact legal no-bell orders with repeated watch serialization, plus 108 negative runs',()=>{
 let wins=0,losses=0;
 for(const mode of Object.keys(difficulties))for(const l of levels){
   const name=l.name+' '+mode,queue=orders(l.id,mode);
   const r=run(l.id,mode,queue,{restore:true,trace:true});
   assert.ok(r.win,name+' defense failed on wave '+r.n);
   assert.equal(r.game.s.uses,0,name);assert.equal(r.hp,l.hearts||6,name);
   assert.ok(r.master>0&&r.master<=l.waves.length-4,name+' mastery runway');
   assert.ok(r.order.every(w=>w.hp>0&&w.receipt?.balance===w.cash+w.receipt.bounty+w.receipt.award+w.receipt.interest));
   const s=Game.restore(r.game.s)?.s;assert.ok(s&&s.mode==='won',name+' missing final restore');
   wins++;
   for(const q of [[],[['build',0,l.open[0]]]]){
    const loss=run(l.id,mode,q,{trace:true});
    assert.equal(loss.win,false,name+' should punish a missing defense');
    assert.ok(loss.game.s.mode==='lost'&&loss.game.s.life===0);
    if(q.length)assert.equal(loss.order[0].acts[0][0],'build');
    const watch=Game.restore(loss.game.s);assert.ok(watch);
    const cp=clone(watch.s.checkpoint);assert.ok(watch.retry());assert.equal(watch.s.money,cp.money);
    assert.equal(watch.retry(),false);assert.equal(watch.s.life,cp.life);
    assert.deepEqual(watch.s.towers,cp.towers);losses++
   }
 }
 assert.equal(wins,54);assert.equal(losses,108)
});
test('two affordable Harpoon-free Reef clears and the signaled solo Caldera failure',()=>{
 const a=trial(8),b=run(8,'classic',plan(8,'b2 k1 P4 a6 E9 r5',0),{trace:true});
 for(const r of [a,b]){
   assert.ok(r.win);assert.equal(r.hp,6);assert.equal(r.stops,799);
   assert.equal(r.game.s.uses,0);assert.ok(r.master<=5);
   assert.ok(r.game.s.towers.every(t=>t?.type!=='dart'));
   assert.ok(r.order.slice(r.master).filter(w=>w.acts.length).length>=8)
 }
 assert.equal(a.cash,373);assert.equal(b.cash,278);
 assert.deepEqual([a.master,b.master],[5,3]);
 const first=r=>r.order[0].acts.filter(q=>q[0]==='build').map(q=>q[2]);
 assert.deepEqual(first(a),['hook','arc']);assert.deepEqual(first(b),['bomb']);
 const one=run(8,'classic',plan(8,'b4',0),{trace:true,bell:true});
 assert.equal(one.win,false);assert.equal(one.n,8);
 assert.equal(one.master,3);assert.equal(one.order.at(-1).rings.length,1);
 assert.equal(one.game.s.towers.filter(Boolean).length,1);
 assert.match(one.game.wave.cue,/Mender/);
 assert.ok(one.game.wave.queue.some(q=>q.kind==='m'));
 // Spending stops after the first mastery. The scripted plan needs real
 // decisions later, even if the first crown is already strong.
 for(const r of [a,b]){
   const first=r.order.slice(0,r.master).flatMap(w=>w.acts);
   assert.ok(!run(8,'classic',first).win)
 }
});
test('the complete clip watch wins with Tide Ram on Urchin site 3 and seven live roles',()=>{
 const g=checkpoint(8,20,'classic',plan(8,'b4 k7 D8 P10 r3 S2 u1',0)).game;
 const events=[];g.emit=e=>events.push(e);
 assert.equal(g.s.money,42);assert.equal(g.s.towers[2].type,'ram');
 assert.equal(g.s.towers[0].type,'urchin');assert.equal(g.s.towers[3].type,'bomb');
 sail(g);
 assert.deepEqual([g.s.mode,g.s.kills,g.s.life,g.s.receipt.balance],['won',797,4,306]);
 assert.deepEqual(new Set(events.filter(e=>e.kind==='shot').map(e=>e.type)),new Set(['ram','bomb','urchin','lens','dart','shoal','kelp']));
 assert.ok(events.filter(e=>e.kind==='surge'&&e.changes.length).length>=10)
});
test('campaign checkpoints resume at the same tick on both sides of a turn',()=>{
 const {game:g}=checkpoint(8,20,'classic',plan(8,'b4 k7 D8 P10 r3 S2 u1',0));
 assert.ok(g.start());const arms=new Set();let other;
 for(let i=1;i<=822;i++){
   g.step();other?.step();
   if(i%17===0||[300,517,518].includes(i)){
    const copy=Game.restore(g.s);assert.ok(copy&&copy.paused);
    assert.deepEqual(copy.s,clone(g.s));copy.step();assert.deepEqual(copy.s,clone(g.s));
    for(const f of copy.s.flights)arms.add(f.type);
    if(other)assert.deepEqual(clone(other.s),clone(g.s));
    other=copy;copy.paused=false
   }
 }
 assert.deepEqual(arms,new Set(['bomb','ram']))
});

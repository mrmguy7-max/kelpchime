import test from 'node:test';
import assert from 'node:assert/strict';
import {Board} from '../docs/board.js';
// An exact historic W1 tick/shot fixture; do not retime it on the new route.
import {Game} from './stock-geometry.mjs';
import {WaveClock} from '../docs/clock.js';
import {footprint,defaultAim,contactOnly} from '../docs/rig.js';
import {enqueue} from '../docs/wake.js';

// Play The Last Peal using one legal purchase. Exercise the campaign
// renderer's real event and head queues, without requiring a DOM.
function start(type,site,grade,motion){
 const log=[],shots=[];
 const b=Object.assign(Object.create(Board.prototype),{effects:[],maxFX:0,motion,swim:{sync(){}}});
 const g=b.game=new Game(17,e=>{
   if(e.kind==='shot'||e.kind==='pop')log.push([g.s.tick,e.kind]);
   b.emit(e)
 });
 b.slots=g.level.pads.map((_,i)=>({foot:footprint(g.level,i),target:defaultAim(g.level,i)}));
 b.fire=e=>{
   log.push([g.s.tick,'release']);shots.push({tick:g.s.tick,e});
   enqueue(b.effects,e)
 };
 const i=site-1;
 assert(g.build(i,type));
 assert(g.upgrade(i));assert(g.upgrade(i,grade%2));
 if(grade>=4)assert(g.upgrade(i));
 assert.equal(g.s.towers[i].grade,grade);
 const control=Game.restore(g.s);
 assert(g.start());assert(control.start());
 return {b,g,control,log,shots,i}
}
function opening(type,site,grade,ticks,motion=true){
 const {b,g,control,log,shots,i}=start(type,site,grade,motion);
 for(let n=1;n<=ticks;n++){
   g.step();control.step();b.sync();
   // Include a frame longer than either effect on the decisive tick.
   b.advance(n===ticks ? .25 : 1/30)
 }
 assert.deepEqual(g.s,control.s);
 const events=log.filter(([n])=>n===ticks).map(([,kind])=>kind);
 const latest=shots.find(x=>x.tick===ticks)?.e;
 return {events,latest,shots,head:b.slots[i].head,fx:b.effects}
}

// Real 3× clock. At 60 Hz draw 34 reaches tick 51. Delay the next
// draw to tick 64, then step into the following salvo at tick 65.
function stalled(type,grade,motion,from,to){
 const {b,g,control,shots}=start(type,1,grade,motion);
 const clock=new WaveClock();
 const frame=n=>{
   const dt=clock.frame(n*1000/90,true,3,()=>{g.step();control.step();b.sync()});
   if(dt)b.advance(dt*3)
 };
 for(let n=0;n<=from;n+=1.5)frame(n);
 assert.equal(g.s.tick,from);frame(to);
 assert.equal(g.s.tick,to);
 assert.deepEqual(g.s,control.s);
 return {b,frame,shots:shots.filter(s=>s.tick>from)}
}
function assertPops(b,shot){
 for(const t of shot.targets){
   assert(!b.game.s.enemies.some(e=>e.id===t.id));
   const pops=b.effects.filter(e=>e.kind==='pop'&&e.x===t.x&&e.y===t.y);
   assert.equal(pops.length,1,'missing or duplicate pop for '+t.id);
   assert.equal(pops[0].age,shot.age)
 }
}
for(const motion of [true,false]){
 const mode=motion?'normal':'reduced';
 test('Broadside keeps both contacts through a missed 3× draw · '+mode,()=>{
   const {b,frame,shots}=stalled('dart',4,motion,51,64);
   assert.deepEqual(shots.map(s=>s.tick),[57]);
   const shot=b.effects.find(e=>e.kind==='shot');
   assert.deepEqual(shot.targets.map(t=>t.id),[4,3]);
   assert.equal(shot.age,0);assertPops(b,shot);
   frame(65);
   assert.deepEqual(b.effects.filter(e=>e.kind==='shot'&&!e.spent).map(e=>e.aim),[7]);
   assertPops(b,shot);
   frame(72);
   assert(!b.effects.includes(shot));
   assert(!b.effects.some(e=>e.kind==='pop'))
 });
 test('Crucible retains a terminal cue across a 100 ms draw · '+mode,()=>{
   const {b}=stalled('ember',5,motion,72,81);
   const shot=b.effects.find(e=>e.kind==='shot');
   assert.equal(shot.aim,4);assertPops(b,shot)
 });
 test('Only the last salvo uses a mount after a 3× catch-up · '+mode,()=>{
   const {b,shots}=stalled('dart',4,motion,51,73);
   assert.deepEqual(shots.map(s=>s.tick),[57,65,73]);
   const volleys=b.effects.filter(e=>e.kind==='shot');
   assert.equal(volleys.length,3);
   assert.deepEqual(volleys.map(e=>!!e.spent),[true,true,false]);
   assert.equal(volleys[2].rack,b.slots[0].head.rack);
   assertPops(b,volleys[0])
 });
 test('Crucible contacts Flick before removal · '+mode,()=>{
   const {events,latest,fx}=opening('ember',1,5,81,motion);
   assert.deepEqual(events,['shot','release','pop']);
   assert.equal(latest.aim,4);
   assert(fx.some(e=>e.kind==='shot'&&e.aim===4&&e.age===0))
 });
 test('Broadside latches both opposed rails before either pop · '+mode,()=>{
   const {events,latest,head,fx}=opening('dart',5,4,83,motion);
   assert.deepEqual(events,['shot','release','pop','pop']);
   assert.deepEqual(latest.targets.map(p=>p.id),[5,2]);
   assert(fx.some(e=>e.kind==='shot'&&e.rack===latest.rack&&e.age===0));
   assert.equal(head.rack,latest.rack);
   const [east,west]=latest.rack.from;
   assert(east.tip.x>east.p.x&&west.tip.x<west.p.x)
 })
}

test('A pop elsewhere still expires during catch-up',()=>{
 const {b,g}=start('dart',1,4,true);
 for(let n=0;n<57;n++){g.step();b.sync();if(n<56)b.advance(1/30)}
 b.emit({kind:'pop',x:200,y:250});
 b.advance(.3);
 const shot=b.effects.find(e=>e.kind==='shot');
 assertPops(b,shot);
 assert.equal(b.effects.filter(e=>e.kind==='pop').length,2)
});

test('Twinshot and Broadside point each used rail outward or resolve a close contact',()=>{
 let triple=false,close=false;
 for(const grade of [2,4]){
   const {shots}=opening('dart',1,grade,181);
   for(const {e} of shots){
     assert.equal(e.rack.parts.length,grade===2?2:3);
     assert.equal(new Set(e.rack.from).size,e.targets.length);
     triple||=e.targets.length===3;
     for(const [i,t] of e.targets.entries()){
       const rail=e.rack.from[i];
       assert(rail.active&&e.rack.parts.includes(rail));
       if(contactOnly(rail,t)){close=true;continue}
       const dx=t.x-rail.tip.x,dy=t.y-rail.tip.y;
       assert(Math.abs(dx*Math.sin(rail.yaw)-dy*Math.cos(rail.yaw))<1e-6);
       assert(dx*Math.cos(rail.yaw)+dy*Math.sin(rail.yaw)>3)
     }
   }
 }
 assert(triple&&close)
});

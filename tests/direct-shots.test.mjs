import test from 'node:test';
import assert from 'node:assert/strict';
import {Board} from '../docs/board.js';
import {Game} from '../docs/game.js';
import {footprint,defaultAim,contactOnly} from '../docs/rig.js';
import {enqueue} from '../docs/wake.js';

// Play The Last Peal using one legal purchase. Exercise the campaign
// renderer's real event and head queues, without requiring a DOM.
function opening(type,site,grade,ticks,motion=true){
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

for(const motion of [true,false]){
 const mode=motion?'normal':'reduced';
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

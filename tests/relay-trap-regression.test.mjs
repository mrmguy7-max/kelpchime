import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../docs/game.js';
import {gear} from '../docs/catalog.js';
import {reach} from '../docs/tactics.js';
import {KEY} from '../docs/storage.js';
import {masterWatch} from '../docs/master-watch.js';
import {currentCheckpoint} from './scenario.mjs';

const gap=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const buyGrade=(g,i,grade)=>{
 for(let n=0;n<(grade<2?grade:grade<4?2:3);n++)assert(g.upgrade(i,n?grade%2:0));
 assert.equal(g.s.towers[i].grade,grade);
};
function hook(g,hookPad,relayPad,grade=0,syntheticDistance){
 assert(g.start());g.step();assert(g.ring());
 const e=g.s.enemies[0],point=g.point(e),before=e.hp;
 const native=reach(g.level,gear.hook.levels[0]);
 const mult=relayPad===null?1:(gear.buoy.levels[grade].reach??1);
 if(syntheticDistance!==undefined){
  const pads=g.level.pads.slice();
  pads[hookPad]={x:point.x-(relayPad===null?syntheticDistance:230),y:point.y};
  if(relayPad!==null)pads[relayPad]={x:point.x-syntheticDistance,y:point.y};
  g.level={...g.level,pads};
 }
 assert(g.build(hookPad,'hook'));
 if(relayPad!==null){assert(g.build(relayPad,'buoy'));buyGrade(g,relayPad,grade);assert.equal(g.s.towers[relayPad].link,hookPad)}
 const radial=gap(point,g.level.pads[relayPad??hookPad]),d=e.d;
 g.step();
 const outward=g.s.flights.find(f=>f.type==='hook');
 const ext=outward?gap(outward.start,outward.end):null;
 const due=outward?.due??g.s.tick+gear.hook.levels[0].trip;
 while(g.s.tick<=due)g.step();
 const outbound=e.hp;
 while(g.s.tick<=due+gear.hook.levels[0].trip)g.step();
 assert.equal(e.d,d,'motionless boundary target drifted');
 return {radial,native,mult,ext,before,outbound,returning:e.hp,relay:outward?.relay,afterTick:g.s.tick};
}
test('real Last Peal Beacon chain hits both passes on a paused Blink outside native Ebbhook radius',()=>{
 const h=hook(new Game(17,undefined,'classic',{revision:3}),7,0,4);
 assert(h.radial>h.native+6&&h.radial<h.native*h.mult);
 assert.equal(h.relay,0);assert(Math.abs(h.ext-h.native*h.mult)<.001,JSON.stringify(h));
 assert(h.before>h.outbound&&h.outbound>h.returning,JSON.stringify(h));
});
test('ordinary Ebbhook and both Buoy branches preserve their acquisition boundary and line extent',()=>{
 for(const grade of [null,2,3,4,5])for(const delta of [-.15,.15]){
  const native=gear.hook.levels[0].range,mult=grade===null?1:(gear.buoy.levels[grade].reach??1);
  const h=hook(new Game(17,undefined,'classic',{revision:3}),7,grade===null?null:0,grade??0,native*mult+delta);
  if(delta>0){assert.equal(h.ext,null,JSON.stringify(h));assert.equal(h.returning,h.before)}
  else{
   assert(Math.abs(h.ext-native*mult)<.001,JSON.stringify(h));
   assert.equal(h.relay,grade===null?null:0);
   assert(h.before>h.outbound&&h.outbound>h.returning,JSON.stringify(h));
  }
 }
});
const stars=Object.fromEntries(['classic','surge','tempest'].map(m=>[m,{stars:Array(24).fill(3)}]));
const disk={getItem:k=>k===KEY?JSON.stringify({schema:3,charts:stars}):null};
const base=currentCheckpoint(8,9,'classic').game;
const pad=3;
const source=(effect)=>{
 const value=effect==='ranked'?new Game(8,undefined,'classic',{revision:3}):
  masterWatch({version:1,id:8,mode:'classic',waves:24,effects:effect==='map'?[]:[[pad,effect]]},undefined,disk);
 assert(value);value.s=structuredClone(base.s);
 for(const [i,t] of value.s.towers.entries())if(t)assert(value.sell(i));
 return value;
};
for(const effect of ['ranked','map','fast','neutral','slow'])test('Urchin '+effect+': all six grades use same initial and repeat refill, retaining armed planning',()=>{
 const scale={ranked:.8,map:.8,fast:.8,neutral:1,slow:1.25}[effect];
 const delay=grade=>Math.round(gear.urchin.levels[grade].delay*scale);
 const fresh=(grade,buildMid)=>{
  const g=source(effect);assert.equal(g.reloadScale(pad),scale);
  if(buildMid){assert(g.start());g.step()}
  assert(g.build(pad,'urchin'));buyGrade(g,pad,grade);
  return g;
 };
 const check=(g,grade,armed)=>{
  const t=g.s.towers[pad];assert.equal(t.reload,delay(grade),JSON.stringify({effect,grade,expected:delay(grade),actual:t.reload}));
  assert.equal(t.stock,armed?gear.urchin.levels[grade].stock:0);
  assert.equal(t.traps.every(x=>x.armed===armed),true);
 };
 for(let grade=0;grade<6;grade++){
  const planned=fresh(grade,false);check(planned,grade,true);assert(planned.start());check(planned,grade,true);
  const live=fresh(grade,true);check(live,grade,false);
  const t=live.s.towers[pad];assert(live.options(pad).some(o=>o.key!==t.link));
  assert(live.turn(pad));check(live,grade,false);
  // Empty mid-wave line: measured first deployment and refill clock each complete cycle.
  const at=live.s.tick;
  for(let j=1;j<=delay(grade)*2;j++){
   live.step();assert.equal(live.s.mode,'sail');
   if(j<delay(grade))assert.equal(t.traps.some(a=>a.armed),false);
   if(j===delay(grade)){assert(t.traps.some(a=>a.armed));assert.equal(live.s.tick-at,delay(grade))}
   if(j%delay(grade)===0)assert.equal(t.reload,delay(grade));
  }
  if(grade<4){
   const up=fresh(grade,false);assert(up.start());up.step();
   const branch=grade===3?1:0;assert(up.upgrade(pad,branch));
   check(up,up.s.towers[pad].grade,false);
  }
 }
});

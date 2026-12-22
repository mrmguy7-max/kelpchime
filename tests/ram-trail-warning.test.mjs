import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../docs/game.js';
import {levels} from '../docs/levels.js';
import {controls,placementNotice,ramDialNote} from '../docs/controls.js';
import {preview} from '../docs/board.js';
import {ramTrailMask,settle} from '../docs/tactics.js';

const watch=(name,site,emit)=>{
 const l=levels.find(x=>x.name===name),g=new Game(l.id,emit,'classic',{revision:3}),i=site-1,bank=g.s.money;
 assert(g.build(i,'ram'));assert.equal(g.s.money,bank-75);return {g,i,t:g.s.towers[i]}
};
const dial=(g,i,t=g.s.towers[i])=>ramDialNote(g,t,i);

test('real paid Twin Inlets stand has dry, A, B and shared bearings and allows all 360 directions',()=>{
 const {g,i,t}=watch('Twin Inlets',2);
 assert.equal(ramTrailMask(g,i),null);
 assert.match(dial(g,i).text,/Auto until you choose/);
 for(const [degrees,mask] of [[0,0],[26,2],[176,3],[189,1],[360,0]]){
  assert(g.turn(i,{degrees}));assert.equal(t.azimuth,degrees%360);
  assert.equal(ramTrailMask(g,i),mask);
  const note=dial(g,i),card=controls(g,{index:i},{}).panel;
  assert.equal(note.warning,!mask);
  assert.match(note.text,mask?/Fixed.*applies live/:/No trail in this direction/);
  assert.match(card,mask?/Holds its direction/:/No trail in this direction/);
  assert.equal(t.cooldown,0);assert.equal(g.s.enemies.length,0);
 }
 assert(g.turn(i,{tracking:true}));assert.equal(ramTrailMask(g,i),null);assert(!dial(g,i).warning);
});

test('Echo Strait warns only that Gate C is quiet, and clears at the very same heading when scheduled',()=>{
 const {g,i,t}=watch('Echo Strait',6);assert(g.turn(i,{degrees:154}));
 assert.deepEqual(g.wave.lanes,[0,1]);assert.equal(ramTrailMask(g,i),4);
 assert.deepEqual(dial(g,i),{warning:true,text:'Gate C is quiet this wave.'});
 assert.match(controls(g,{index:i},{}).panel,/Gate C is quiet this wave/);
 // Inspect the actual third-wave forecast; the same geometry and saved
 // bearing do not change, and no live swimmers are needed for a clear cue.
 g.s.wave=2;assert(g.wave.lanes.includes(2));assert.equal(t.azimuth,154);
 assert.equal(ramTrailMask(g,i),4);assert(!dial(g,i).warning);
});

test('finite width, endpoints, and segment crossing agree at all relevant Ram grades',()=>{
 const lane=(x,y,a,b)=>({samples:[{x,y},{x:a,y:b}]}),t={type:'ram',grade:0,azimuth:90,uid:1};
 const probe={level:{id:0,pads:[{x:0,y:0}],routes:[
  lane(90,-75,90,75),lane(130,-1,130,1),lane(-5,-1,-5,1),lane(95,50,105,50)
 ]},s:{towers:[t]}};
 assert.equal(ramTrailMask(probe,0),1,'crossing lies between two outside path points; beyond range is excluded');
 t.grade=2;assert.equal(ramTrailMask(probe,0),11,'wide upgrade changes width and reaches farther');
 t.grade=3;assert.equal(ramTrailMask(probe,0),3,'narrow branch is not as wide even with longer reach');
 t.grade=0;assert.equal(ramTrailMask(probe,0),1,'no stale rank cache');
});

test('off-trail preview still permits a real build; warning is pure and does not redirect or start combat',()=>{
 const events=[],{g,i,t}=watch('Twin Inlets',2,e=>events.push(e));
 const open=new Game(g.s.id,undefined,'classic',{revision:3}),before=JSON.stringify(open.s),draft=preview(open,{index:i,type:'ram',azimuth:0});
 assert(draft.legal);assert.equal(placementNotice(open,draft),'No trail in this direction.');
 assert.equal(JSON.stringify(open.s),before);assert(open.build(i,'ram')&&open.turn(i,{degrees:0}));
 assert(g.turn(i,{degrees:0}));assert(g.start());
 const e=g.spawn('b',0,139);g.fire(t,i,g.s.enemies);
 assert.equal(t.cooldown,0);assert.equal(g.s.flights.length,0);assert(dial(g,i).warning);
 assert(g.turn(i,{degrees:189}));
 const p=g.level.pads[i],r=g.level.routes[0];
 const a=(189-90)*Math.PI/180;
 e.d=r.samples.findIndex(q=>{const x=q.x-p.x,y=q.y-p.y;return x*Math.cos(a)+y*Math.sin(a)>15&&
   x*Math.cos(a)+y*Math.sin(a)<109&&Math.abs(x*Math.sin(a)-y*Math.cos(a))<38});
 assert(e.d>=0);const hp=e.hp;g.fire(t,i,g.s.enemies);assert.equal(g.s.flights[0].due,10);
 assert(g.turn(i,{degrees:26}));g.s.tick=10;settle(g);
 assert(e.hp<hp);assert.equal(events.find(x=>x.kind==='surge').targets[0].id,e.id);
});

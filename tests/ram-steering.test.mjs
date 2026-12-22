// Public commands on normal campaign routes. The optional Lace study
// must stay disabled for these checks.
import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../docs/game.js';
import {gear} from '../docs/catalog.js';
import {levels} from '../docs/levels.js';
import {footprint,project} from '../docs/rig.js';
import {ramKit} from '../docs/ramkit.js';
const clone=o=>JSON.parse(JSON.stringify(o));
test('campaign Ram leads an active gate without opening a bearing control',()=>{
 const g=new Game(8,undefined,'classic',{layout:null});assert(!g.level.reefTrial);assert(g.build(3,'ram'));
 const t=g.s.towers[3];
 assert.equal(t.tracking,t.link);
 assert.equal(g.options(3)[0].lane,1);
 assert.deepEqual(g.wave.lanes,[0]);assert(g.start());
 while(!g.s.flights.length&&g.s.mode==='sail')g.step();
 const f=clone(g.s.flights[0]);
 assert(f.meet);assert.equal(f.due-g.s.tick,10);assert.equal(g.s.enemies.find(e=>e.id===f.victim).lane,0);
 const copy=clone(g.s),old=Game.restore(copy);assert(old.paused);old.paused=false;
 assert(old.turn(3,{degrees:217}));
 assert.equal(old.s.towers[3].tracking,undefined);
 let hit;old.emit=e=>{if(e.kind==='surge')hit=e};
 while(old.s.tick<f.due)old.step();
 assert.equal(hit.victim,f.victim);assert.deepEqual(hit.meet,f.meet);assert.deepEqual(hit.end,f.end);
 assert(hit.changes.length>0);assert.deepEqual(copy,clone(g.s));
 assert(old.turn(3,{tracking:true}));assert.equal(old.s.towers[3].azimuth,undefined);
 const retry=Game.restore(g.s);retry.paused=false;
 while(g.s.mode==='sail'){g.step();retry.step()}
 assert.deepEqual(clone(retry.s),clone(g.s));
 assert.deepEqual([g.s.money,g.s.wave,g.s.life],[252,1,1]);
});
test('earlier fixed defaults, compass overrides and both branches survive a round trip',()=>{
 for(const free of [false,true])for(const b of [0,1]){
  const g=new Game(17,undefined,'tempest',{free,seed:13});
  assert(g.build(0,'ram'));assert(g.upgrade(0));assert(g.upgrade(0,b));assert(g.upgrade(0,b));
  const t=g.s.towers[0];assert.equal(t.grade,4+b);assert.equal(t.tracking,t.link);
  // Pre-auto watches lack the marker even when placed at the nearest gate.
  const legacy=clone(g.s);delete legacy.towers[0].tracking;
  const fixed=Game.restore(legacy);assert.deepEqual(clone(fixed.s),legacy);
  assert(g.turn(0,g.s.towers[0].link));assert.deepEqual(clone(g.s),legacy);
  assert(g.turn(0,{degrees:212.4}));assert.equal(Game.restore(g.s).s.towers[0].azimuth,212.4);
  assert(g.turn(0,{tracking:true}));const edited=clone(g.s);
  edited.towers[0].azimuth=91;
  const r=Game.restore(edited);assert.equal(r.s.towers[0].azimuth,91);assert.equal(r.s.towers[0].tracking,undefined);
  assert.equal(edited.towers[0].tracking,t.link);
  const broken=clone(g.s);broken.towers[0].tracking='true';assert.equal(Game.restore(broken),null)
 }
});
for(const layout of ['twin-cove-v2',undefined])test('both sides in '+(layout||'the current course')+' track targets and keep exact charge and reload intervals',()=>{
 const sites=[0,2],yaw=sites.map(()=>new Set()),last=[-500,-500];
 const g=new Game(3,e=>{
   const i=sites.indexOf(e.index);
   if(i<0||e.type!=='ram')return;
   if(e.charge){
    assert(g.s.tick-last[i]>=Math.round(gear.ram.levels[0].delay*(g.gold.includes(e.index)?.8:1)));
    assert.equal(e.until,g.s.tick+10);last[i]=g.s.tick
   }
   if(e.kind==='surge'){
     assert.equal(g.s.tick,last[i]+10);
     const p=g.level.pads[e.index];
     yaw[i].add(Math.round(Math.atan2(e.meet.y-p.y,e.meet.x-p.x)*180/Math.PI));
     for(const move of e.changes)assert(move.d>move.after&&move.d-move.after<=25.00001)
   }
 },'classic',{layout});
 for(const i of sites)assert(g.build(i,'ram'));assert(g.start());
 while(g.s.mode==='sail')g.step();
 assert(yaw.every(q=>q.size>=5));
 if(layout)assert.deepEqual([g.s.mode,g.s.life,g.s.kills,g.s.money],['plan',2,8,107]);
 else {assert.equal(g.s.uses,0);assert.ok(g.s.kills>0);assert(g.s.mode==='plan'||g.s.mode==='lost')}
});
test('the continuous port stays within the nearest authored view of each rank',()=>{
 const bounds=[[192,96],[1040,1598]];
 for(const [name,frames] of Object.entries(ramKit.rows)){
  if(name.startsWith('sluice'))assert.equal(frames.length,72);
  for(const [sheet,,,w,h,x,y,a,b] of frames){
   assert(x>=0&&y>=0&&x+a<=bounds[sheet][0]&&y+b<=bounds[sheet][1]);
   assert.equal(a,Math.ceil(w/(sheet?2:1)));assert.equal(b,Math.ceil(h/(sheet?2:1)));
  }
 }
 const foot=footprint(levels[8],1);assert(foot.ramKit);
 let maximum=0;
 for(const [rank,L]of [63,66,63,75,66,82].entries()){
  const poses=new Set();
  for(let d=0;d<3600;d++){
   const p=project(foot,'ram',d*Math.PI/1800,rank);
   poses.add(p.view);const a=Math.PI*p.view/36;
   const err=Math.hypot(p.p.x+L*foot.u*Math.cos(a)-p.tip.x,p.p.y+L*.58*foot.u*Math.sin(a)-p.tip.y);
   maximum=Math.max(maximum,err)
  }
  assert.equal(poses.size,72)
 }
 // Lace Reef is 420 world units wide. At 390px its width is limited by
 // height to a 0.80 scale. The physical art/port difference stays <2 px.
 assert(maximum<2.3);
 console.log('Maximum fixture mismatch',maximum,'world units')
});

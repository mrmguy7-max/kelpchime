// Small, deliberately constructed combat situations. They isolate rules.
// The unmodified campaign victories and negative controls live below.
import test from 'node:test';
import assert from 'node:assert/strict';
import {Game,stats} from '../docs/game.js';
import {gear} from '../docs/catalog.js';
import {prepare,settle,accrue,displace,maxShove} from '../docs/tactics.js';
import {distance} from '../docs/routes.js';
// These exact paid formations certify the original Watch mechanics.
import {run,plan} from './stock-geometry.mjs';
const field=()=>{
 const log=[],g=new Game(17,e=>log.push(e));
 const s=g.s;g.s.money=4000;
 const put=(i,key,branch,link)=>{
  assert.ok(g.build(i,key,link),key+' at '+i);
  if(branch!==undefined){assert(g.upgrade(i));assert(g.upgrade(i,branch));assert(g.upgrade(i))}
  return s.towers[i]
 };
 const near=(i,r=70,away,extra=0)=>{
  for(const [lane,route]of g.level.routes.entries())for(let d=20;d<route.length-20;d++){
   const p=route.samples[d];
   if(distance(p,g.level.pads[i])<=r&&(!away||distance(p,away)>extra))return [lane,d]
  }
  assert.fail('no point on this route '+i+' '+r)
 };
 const fire=i=>g.fire(s.towers[i],i,s.enemies);
 return {log,g,s,put,near,fire}
};
test('Buoy extends the source only during its active window and cannot target another support',()=>{
 const {log,g,s,put,near,fire}=field();const d=put(0,'dart'),b=put(1,'buoy',undefined,0);
 assert.equal(g.build(2,'chorus',1),false);assert.equal(g.build(2,'buoy',1),false);
 const e=g.spawn('b',...near(1,92,g.level.pads[0],111)),health=e.hp;
 fire(0);assert.equal(e.hp,health);assert.equal(d.cooldown,0);
 prepare(g);assert.equal(b.window,47);fire(0);assert.equal(e.hp,health-11);
 const last=log.at(-1);assert.equal(last.relay,1);assert.equal(last.aim,e.id);
 for(let n=0;n<47;n++)prepare(g);
 assert.ok(b.cooldown>0);assert.equal(b.window,0);d.cooldown=0;fire(0);assert.equal(e.hp,health-11);
 assert.ok(g.sell(0));assert.equal(b.link,null);assert.equal(g.relays.size,0)
});
test('Chorus replies once per primary contact, skips the first target and cannot chain',()=>{
 const {log,g,put,near,fire}=field();put(1,'dart');put(0,'chorus',0,1);put(2,'chorus',1,1);
 const [lane,d]=near(1),group=[0,1,2,3].map(j=>g.spawn('b',lane,d-j));
 prepare(g);fire(1);
 assert.deepEqual(group.map(e=>e.max-e.hp),[10,35,35,0]);
 const hits=log.filter(e=>e.type==='chorus');
 assert.equal(hits.length,1);assert.equal(hits[0].partner,1);assert.equal(hits[0].targets.length,2);
 assert.equal(log.filter(e=>e.kind==='shot').length,2)
});
test('missed and orphaned Mortars make no echo, genuine impact does even if the primary is gone',()=>{
 for(const type of ['miss','sale','hit']){
  const {log,g,s,put,near,fire}=field();put(0,'bomb');put(1,'chorus',undefined,0);
  const [lane,d]=near(0);
  const primary=g.spawn('c',lane,d);primary.stun=10;prepare(g);fire(0);
  assert.equal(s.flights.length,1);const f=s.flights[0];
  assert.equal(f.due,19);s.enemies=[];
  if(type!=='miss'){g.spawn('c',lane,d);g.spawn('c',lane,d+9)}
  else g.spawn('c',...near(1,101,g.level.pads[0],122));
  if(type==='sale'){g.sell(0);put(0,'bomb');assert.notEqual(s.towers[0].uid,f.uid)}
  s.tick=18;settle(g);assert.ok(!log.some(e=>e.kind==='impact'));
  s.tick=19;settle(g);settle(g);
  assert.equal(log.filter(e=>e.kind==='impact').length,1);
  assert.equal(log.filter(e=>e.type==='chorus').length,type==='hit'?1:0);
  assert.equal(s.flights.length,0)
 }
});
test('the hooked return keeps its first path after sale and slows on return only',()=>{
 const {g,s,put,near,fire}=field();put(0,'hook',1);const victim=g.spawn('h',...near(0));
 fire(0);const f=s.flights[0];assert.equal(f.due,10);
 g.sell(0);put(0,'dart');
 s.tick=10;settle(g);assert.equal(victim.max-victim.hp,49);assert.equal(victim.chill,0);
 assert.deepEqual(s.flights[0].end,f.end);assert.ok(s.flights[0].back);
 s.tick=20;settle(g);assert.equal(s.flights.length,0);assert.equal(victim.max-victim.hp,80);
 assert.equal(victim.chill,21);assert.equal(victim.slow,.34)
});
test('Urchin stocks and deployed sites are distinct, live rerouting cannot refill them',()=>{
 for(const fork of [0,1]){
  const {g,s,put,fire}=field();const bed=put(0,'urchin',fork);assert.ok(g.start());
  const [sites,stock]=fork?[4,8]:[3,5];assert.equal(bed.traps.length,sites);assert.equal(bed.stock,stock);
  const trap=bed.traps[0],e=g.spawn('h',trap.lane,trap.d);
  fire(0);assert.equal(e.max-e.hp,fork?86:167);assert.equal(e.strip,fork?0:38);
  assert.equal(bed.stock,stock);assert.equal(bed.traps.filter(m=>m.armed).length,sites-1);
  s.enemies=[];fire(0);assert.equal(bed.stock,stock-1);assert.equal(bed.traps.filter(m=>m.armed).length,sites);
  assert.ok(g.options(0).length>=2);assert.ok(g.turn(0));assert.equal(bed.stock,0);assert.equal(bed.traps.filter(m=>m.armed).length,0);
  assert.ok(Game.restore(g.s))
 }
});
test('a patrol visits new swimmers before repeating at reduced power, then comes home',()=>{
 const {g,log,s,put,near,fire}=field();const fish=put(1,'shoal',1);
 const [lane,d]=near(1),a=g.spawn('h',lane,d),b=g.spawn('h',lane,d-1);
 fire(1);for(let i=0;i<25;i++)fire(1);
 assert.deepEqual(fish.patrol.seen.slice(0,3),[a.id,b.id,b.id]);
 assert.equal(fish.patrol.seen.length,6);assert.equal(a.max-a.hp,62);assert.equal(b.max-b.hp,62+17*4);
 assert.ok(log.at(-1).homeAfter);for(let j=0;j<12;j++)fire(1);
 assert.equal(fish.patrol,null);assert.ok(fish.cooldown>0);assert.equal(s.flights.length,0)
});
test('Loom reads fresh crossings. A shove cannot sell an extra hit. The broad branch has a second seam',()=>{
 for(const fork of [0,1]){
  const {g,put,fire}=field();put(0,'loom',fork);
  const cut=g.bearing(0).crossings.find(c=>c.d>5);
  const e=g.spawn('h',cut.lane,cut.d-.25);e.high=e.d=cut.d+.35;fire(0);
  assert.equal(e.max-e.hp,fork?105:258);
  const after=e.hp;displace(e,19);e.lastHigh=e.high;e.d=e.high;accrue(e);fire(0);assert.equal(e.hp,after);
  e.lastHigh=e.high;e.d=e.high=cut.d+28.25;fire(0);
  assert.equal(after-e.hp,fork?83:0);
 }
});
test('Kiln vents immediately at full pressure. During recharge the reservoir waits for a pack',()=>{
 const {g,put,near,fire}=field();const kiln=put(0,'kiln',1);
 const [lane,d]=near(0),e=g.spawn('h',lane,d);fire(0);
 assert.equal(e.max-e.hp,389);assert.ok(e.stun>0);assert.equal(kiln.charge,0);
 kiln.cooldown=0;fire(0);assert.equal(kiln.charge,1);
 for(let j=1;j<=3;j++)g.spawn('c',lane,d+j);
 fire(0);assert.equal(kiln.charge,0);assert.equal(e.max-e.hp,389+56)
});
test('Ram only reports real displacement and never drags an in-flight surge with a new bearing',()=>{
 const {g,s,put,log,fire}=field();
 put(0,'ram',0);const {lane,d}=g.bearing(0);
 const light=g.spawn('f',lane,d),spent=g.spawn('b',lane,d),heavy=g.spawn('c',lane,d),boss=g.spawn('h',lane,d);
 spent.pushed=maxShove('b');fire(0);assert.equal(s.flights.length,1);
 const end=structuredClone(s.flights[0].end);g.turn(0,{degrees:188});
 s.tick=10;settle(g);const wake=log.at(-1);
 assert.equal(wake.kind,'surge');assert.deepEqual(wake.end,end);
 assert.deepEqual(wake.changes.map(m=>m.id),[light.id,heavy.id]);
 assert.equal(d-heavy.d,Math.min(d,18));assert.equal(spent.d,d);assert.equal(boss.d,d);
 assert.equal(g.s.flights.length,0)
});
test('Deepwell cannot stack its marker by reselling the same post or earn on repeated water',()=>{
 assert.match(gear.well.info,/pushing them back adds no damage/);
 const {g,s,put,near,fire}=field();put(0,'well',0);
 const e=g.spawn('h',...near(0)),hp=e.hp;fire(0);
 e.d+=10;accrue(e);assert.equal(hp-e.hp,13);
 displace(e,10);e.d+=10;accrue(e);assert.equal(hp-e.hp,13);
 for(let i=0;i<10;i++){assert.ok(g.sell(0));put(0,'well');fire(0)}
 assert.equal(e.traces.length,1);assert.equal(e.traces[0].site,0);
 e.d+=10;accrue(e);assert.equal(hp-e.hp,26);
 assert.equal(s.flights.length,0)
});

// Matched challenge controls. Removing a role refunds its entire budget up
// front and allows every remaining purchase as soon as affordable.
export const specialties=[
 [17,'classic','A5 y8 H7 P2 k4 b3 E1 s6',3,8,'buoy',24],
 [17,'classic','A5 c8 H7 P2 k4 b3 E1 s6',2,8,'chorus',24],
 [14,'surge','W8 k7 P5 b2 E4 Q6 P3 k1',4,8,'well',25],
 [10,'surge','t5 E2 A6 P7 k3 A9 k4 E8 A1',3,5,'loom',19]
];
test('a role-bearing win for each support, Deepwell and Tidal Loom with negative controls',()=>{
 for(const [id,mode,defense,opening,index,key,n]of specialties){
  const q=plan(id,defense,opening),live=run(id,mode,q,{restore:true,trace:true});
  const omitted=run(id,mode,q.filter(a=>a[1]!==index-1),{trace:true});
  assert.ok(live.win&&live.hp===6&&!live.game.s.uses,key);
  const t=live.game.s.towers[index-1];assert.equal(t.type,key);assert.ok(t.grade>=4);
  assert.equal(omitted.win,false,key+' omission stopped mattering');assert.equal(omitted.n,n);
 }
});

test('an airborne relay keeps its release grade and does not claim the replacement at that post',()=>{
 const {g,s,put,near,fire}=field();put(0,'bomb');const old=put(1,'buoy',0,0);
 assert.ok(g.start());g.spawn('b',...near(1,92,g.level.pads[0],111));
 prepare(g);fire(0);const f=s.flights[0];
 assert.equal(f.relay,1);assert.equal(f.relayUid,old.uid);assert.equal(f.relayGrade,4);
 assert(g.sell(1));const newer=put(1,'buoy',undefined,0);
 assert.notEqual(f.relayUid,newer.uid);
 const restored=Game.restore(s);assert.deepEqual(restored.s.flights[0],f);
 s.flights[0].relayGrade=88;assert.equal(Game.restore(s),null)
});
test('both supports can serve the same attacker without mutually firing or multiplying hits',()=>{
 const {log,g,s,put,near,fire}=field();put(1,'dart');put(0,'buoy',1,1);put(2,'chorus',0,1);
 const [lane,d]=near(0,96,g.level.pads[1],108);
 const e=g.spawn('b',lane,d),f=g.spawn('b',lane,d-4),h=g.spawn('b',lane,d-8);
 prepare(g);for(const i of [0,1,2])fire(i);
 assert.deepEqual(log.filter(e=>e.kind==='shot').map(e=>e.type),['buoy','dart','chorus']);
 assert.equal(e.max-e.hp,13);assert.equal(f.max-f.hp,37);assert.equal(h.max-h.hp,37);
 assert.equal(s.towers[2].link,1);assert.equal(s.towers[0].link,1);
 const both=run(7,'surge',plan(7,'a6 Y7 C4 K2 D3 P5 b1',2),{restore:true,trace:true});
 assert.ok(both.win&&both.hp===6&&both.game.s.uses===0);
 const towers=both.game.s.towers;
 assert.equal(towers[6].type,'buoy');assert.equal(towers[3].type,'chorus');
 assert.equal(towers[3].link,5);assert.equal(towers[6].link,5);
});

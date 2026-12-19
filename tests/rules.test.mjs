import test from 'node:test';
import assert from 'node:assert/strict';
import {Game,stats,rank,titleOf,invested,stars} from '../docs/game.js';
import {WaveClock} from '../docs/clock.js';
import {gear,beasts,types,HZ} from '../docs/catalog.js';

test('wallet debits exactly once and rejects invalid, locked, occupied and unaffordable choices',()=>{
  const g=new Game(),s=g.s;
  for(const i of [-1,2.5,'0',undefined,22])assert.equal(g.build(i,'dart'),false);
  for(const type of ['lens','kelp','bogus','constructor'])assert.equal(g.build(1,type),false);
  assert.equal(s.money,100);assert.ok(g.build(1,'dart'));assert.equal(s.money,55);
  assert.equal(g.build(1,'dart'),false);
  assert.equal(g.build(2,'bomb'),false);assert.equal(g.upgrade(1,1),false);
  assert.equal(g.upgrade(1,-1),false);
  assert.ok(g.upgrade(1));assert.equal(s.money,5);
  assert.equal(g.upgrade(1),false);
  assert.equal(g.refund(1),95);
  assert.ok(g.sell(1));assert.equal(g.sell(1),false);assert.equal(s.money,100);
  assert.ok(g.build(1,'dart'));assert.ok(g.start());assert.equal(g.start(),false);
  assert.equal(g.refund(1),36);
  assert.ok(g.upgrade(1));assert.equal(g.refund(1),76);
  assert.ok(g.sell(1));assert.equal(s.money,81);
});

test('each of eight specialties is mutually exclusive, correctly priced and reversible until launch',()=>{
  for (const type of types)for(const branch of [0,1]) {
    const g=new Game(6),s=g.s,start=s.money,k=gear[type];
    assert.ok(g.build(4,type));
    assert.ok(g.upgrade(4));assert.ok(g.upgrade(4,branch));
    const t=s.towers[4];
    assert.equal(rank(t),3);assert.equal(titleOf(t),k.branches[branch]);
    assert.equal(stats(t),k.levels[2+branch]);
    assert.equal(g.upgrade(4,1-branch),false);
    assert.equal(invested(t),k.cost+k.price[0]+k.price[1]);
    assert.equal(s.money,start-invested(t));
    assert.ok(g.sell(4));assert.equal(s.money,start);
  }
});
test('between waves only new spending is credited in full except on Ferry Switch',()=>{
  const g=new Game();g.build(1,'dart');g.start();
  while(g.s.mode==='sail')g.step();
  assert.equal(g.s.money,55+18+30);
  assert.ok(g.upgrade(1));
  assert.equal(g.refund(1),36+50);g.sell(1);assert.equal(g.s.money,139);
  const f=new Game(4);f.build(1,'dart');f.upgrade(1);f.upgrade(1);f.start();
  assert.equal(f.refund(1),140);
  while(f.s.mode==='sail')f.step();
  assert.equal(f.s.mode,'plan');assert.equal(f.refund(1),175);
});

test('Drydock contract pays the exact stipend and the bell moves each swimmer along its own route',()=>{
  const g=new Game(6);
  g.build(1,'bomb');g.build(5,'bomb');g.upgrade(5);g.upgrade(5);
  const start=g.s.money;
  assert.equal(g.ring(),false);g.start();assert.equal(g.ring(),false);
  for(let i=0;i<60;i++)g.step();
  const before=g.s.enemies.map(e=>e.d);assert.ok(before.length);
  assert.ok(g.ring());assert.equal(g.ring(),false);
  g.s.enemies.forEach((e,i)=>{assert.equal(e.d,Math.max(before[i]-57,0));assert.equal(e.stun,42)});
  while(g.s.mode==='sail')g.step();
  assert.ok(g.s.kills);assert.equal(g.s.money,start+58);
});
test('real frame cadence, pause, suspension, resumption and catch-up cap',()=>{
  for(const hz of [24,30,45,60,90,120,144])for(const speed of [1,2,3]){
    const clock=new WaveClock();
    let ticks=0;const advance=()=>++ticks;
    for(let i=0;i<=hz*2;i++)clock.frame(1000*i/hz,true,speed,advance);
    assert.equal(ticks,speed*HZ*2);
    clock.frame(4500,false,speed,advance);
    clock.frame(80000,true,speed,advance);
    assert.equal(ticks,speed*HZ*2);
    clock.frame(200000,true,speed,advance);
    assert.equal(ticks,speed*HZ*2+Math.floor(.25*speed*HZ));
    let ended=0;
    clock.frame(201000,true,speed,()=>{ended++;return false});
    assert.equal(ended,1);
  }
});
test('pause freezes combat, purchase, sale, targeting, launch and bell state',()=>{
  const g=new Game();
  g.build(2,'dart');g.start();
  for(let i=0;i<50;i++)g.step();
  const before=structuredClone(g.s);g.paused=true;
  for(let i=0;i<180;i++)g.step();
  for(const outcome of [g.build(0,'dart'),g.sell(2),g.upgrade(2),g.aim(2,'Hunt'),g.ring(),g.start()])assert.equal(outcome,false);
  assert.deepEqual(g.s,before);g.paused=false;g.step();
  assert.equal(g.s.tick,before.tick+1);
});

test('Hunt picks healers, Strong picks the larger shell, First follows remaining distance',()=>{
  const g=new Game(8);
  g.build(1,'lens');
  const t=g.s.towers[1];
  const near=g.spawn('b',0,158),large=g.spawn('c',0,120),healer=g.spawn('m',0,111);
  for(const [priority,wanted] of [['Strong',large],['Hunt',healer],['First',near]]) {
    assert.ok(g.aim(1,priority));t.cooldown=0;
    const before=wanted.hp;
    g.fire(t,1,g.s.enemies);
    assert.equal(before-wanted.hp,52);
    assert.equal(t.cooldown,Math.round(gear.lens.levels[0].delay*.8));
  }
  g.build(2,'kelp');assert.equal(g.aim(2,'Hunt'),false);
});
test('swimmer rules cover armor, slowing, vulnerability, healing, splitting and dashes',()=>{
  const g=new Game(6);g.build(1,'kelp');g.upgrade(1);g.upgrade(1,1);g.build(2,'dart');
  // Put stationary targets on the shared stretch across the two build sites.
  const d=g.level.routes[0].samples.findIndex(p=>Math.hypot(p.x-185,p.y-113)<95&&Math.hypot(p.x-296,p.y-110)<102);
  assert.ok(d>=0);
  const claw=g.spawn('c',0,d),r=g.spawn('r',0,d),m=g.spawn('m',0,d);
  r.age=54;g.move(r);assert.ok(r.dash);
  g.fire(g.s.towers[1],1,g.s.enemies);
  assert.equal(r.dash,0);assert.equal(r.slow,.4);assert.equal(claw.mark,43);
  assert.equal(claw.hp,claw.max-(15-beasts.c.armor));
  const hp=claw.hp;
  g.fire(g.s.towers[2],2,[claw]);assert.equal(hp-claw.hp,Math.round((10-beasts.c.armor)*1.4));
  m.age=59;g.move(m);assert.equal(claw.hp,claw.max);
  const j=g.spawn('j',0,d);
  j.hp=0;g.s.enemies=[];g.resolve(j);
  assert.deepEqual(g.s.enemies.map(e=>e.kind),['s','s','s']);
});
test('star cutoffs reward survival, at least three hearts and a full defense',()=>{
  assert.deepEqual([0,1,2,3,4,5,6].map(stars),[0,1,1,2,2,2,3]);
});

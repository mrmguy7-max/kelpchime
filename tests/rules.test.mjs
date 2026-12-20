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

test('each of twelve specializations stays on its chosen route through mastery',()=>{
  for (const type of types)for(const branch of [0,1]) {
    const g=new Game(16),s=g.s,start=s.money,k=gear[type];
    assert.ok(g.build(4,type));
    assert.ok(g.upgrade(4));assert.ok(g.upgrade(4,branch));
    const t=s.towers[4];
    assert.equal(rank(t),3);assert.equal(titleOf(t),k.branches[branch]);
    assert.equal(stats(t),k.levels[2+branch]);
    assert.equal(g.upgrade(4,1-branch),false);
    assert.equal(invested(t),k.cost+k.price[0]+k.price[1]);
    assert.equal(s.money,start-invested(t));
    const before=stats(t);
    assert.ok(g.upgrade(4,branch),'correct final route must be available');
    assert.equal(rank(t),4);assert.equal(t.grade,4+branch);
    assert.equal(titleOf(t),k.crowns[branch]);
    assert.equal(stats(t),k.levels[4+branch]);
    assert.ok(stats(t).power/stats(t).delay>before.power/before.delay);
    assert.ok(stats(t).range>=before.range);
    assert.equal(invested(t),k.cost+k.price[0]+k.price[1]+k.price[2]);
    assert.equal(s.money,start-invested(t));
    assert.equal(g.upgrade(4),false);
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
  assert.deepEqual([0,1,2,3,4,5,6].map(n=>stars(n)),[0,1,1,2,2,2,3]);
  assert.equal(stars(1,1),3);
});

test('all branches respect ordinary sale rates, including right after a free refit ends',()=>{
  for(const [mode,hp,charge] of [['classic',39,100],['surge',47,70],['tempest',55,50]]){
    const first=new Game(0,undefined,mode);
    assert.equal(first.health('b'),hp);
    const final=new Game(17,undefined,mode);
    assert.equal(final.health('w'),{classic:10800,surge:12960,tempest:15120}[mode]);
    const rate=mode==='classic'?80:charge;
    for(const type of types)for(const branch of [0,1])for(const level of [1,2,3,4]){
      const g=new Game(16,undefined,mode);
      assert.ok(g.build(0,type));
      for(let step=1;step<level;step++)assert.ok(g.upgrade(0,step===1?0:branch));
      const paid=450-g.s.money;
      assert.equal(g.refund(0),Math.floor(paid*charge/100));
      const stored=Game.restore(g.s);
      assert.equal(stored.refund(0),Math.floor(paid*charge/100));
      assert.ok(g.start());assert.equal(g.refund(0),Math.floor(paid*rate/100));
      assert.ok(g.sell(0));assert.equal(g.sell(0),false);
      assert.equal(g.s.money,450-paid+Math.floor(paid*rate/100));
      while(g.s.mode==='sail')g.step();
      assert.equal(g.s.mode,'lost');assert.ok(g.retry());
      assert.equal(g.s.money,450-paid);
      assert.ok(g.freeRefit);assert.equal(g.refund(0),paid,'free refit after rewind');
      const refit=Game.restore(g.s);
      assert.ok(refit.freeRefit);assert.equal(refit.refund(0),paid);
      assert.ok(g.sell(0));assert.equal(g.s.money,450);assert.equal(g.sell(0),false);
      assert.ok(refit.start());assert.equal(refit.freeRefit,false);
      assert.equal(refit.refund(0),Math.floor(paid*rate/100),'normal rate after relaunch');
    }
    const ferry=new Game(4,undefined,mode);
    assert.ok(ferry.build(1,'dart'));assert.ok(ferry.upgrade(1));assert.ok(ferry.upgrade(1));
    assert.equal(ferry.refund(1),175);
    ferry.start();assert.equal(ferry.refund(1),Math.floor(175*rate/100));
    while(ferry.s.mode==='sail')ferry.step();
    assert.equal(ferry.s.mode,'plan');assert.equal(ferry.refund(1),175);
    const before=ferry.s.money;
    assert.ok(ferry.sell(1));assert.equal(ferry.s.money,before+175);
    assert.ok(ferry.build(5,'dart'));assert.ok(ferry.upgrade(5));assert.ok(ferry.upgrade(5));
    assert.equal(ferry.s.money,before);
    ferry.start();assert.equal(ferry.refund(5),Math.floor(175*rate/100));
  }
  assert.throws(()=>new Game(0,undefined,'easy'),RangeError);
});

test('Wrecker pierces armor, stuns its direct hit and leaves a weaker blast',()=>{
  const g=new Game(16);
  g.build(4,'bomb');g.upgrade(4);g.upgrade(4,1);g.upgrade(4,1);
  const p=g.level.pads[4];
  const d=g.level.routes[0].samples.findIndex(q=>Math.hypot(q.x-p.x,q.y-p.y)<95);
  assert.ok(d>10);
  const first=g.spawn('c',0,d),second=g.spawn('c',0,d-10);
  g.fire(g.s.towers[4],4,[first,second]);
  assert.deepEqual([first.max-first.hp,second.max-second.hp],[139,92]);
  assert.deepEqual([first.stun,second.stun],[15,0]);
});

test('Arc jumps to nearest unseen swimmers beyond reach with stable ties and no repeats',()=>{
  const g=new Game(6);
  assert.ok(g.build(1,'arc'));
  const t=g.s.towers[1],p=g.level.pads[1];
  const r=g.level.routes[0].samples;
  const d=r.findIndex(q=>Math.hypot(q.x-p.x,q.y-p.y)<98);
  const a=g.spawn('c',0,d),b=g.spawn('b',0,d-44),c=g.spawn('r',0,d-98),far=g.spawn('b',0,d-186);
  assert.ok(Math.hypot(g.point(b).x-p.x,g.point(b).y-p.y)>100);
  assert.ok(Math.hypot(g.point(c).x-p.x,g.point(c).y-p.y)>100);
  g.fire(t,1,g.s.enemies);
  assert.deepEqual([a,b,c,far].map(e=>e.max-e.hp),[8,16,16,0]);
  assert.ok(g.upgrade(1));assert.ok(g.upgrade(1,1));assert.ok(g.upgrade(1,1));
  b.dash=15;t.cooldown=0;
  g.fire(t,1,g.s.enemies);
  assert.deepEqual([a,b,c].map(e=>e.stun),[12,12,12]);
  assert.equal(a.max-a.hp,62);assert.equal(b.dash,0);
  const solo=new Game(6);
  solo.build(1,'arc');const lone=solo.spawn('b',0,d);
  solo.fire(solo.s.towers[1],1,[lone]);assert.equal(lone.max-lone.hp,16);
});

test('Ember blocks both healers, strips plates and deals all six burn ticks',()=>{
  const g=new Game(16);
  g.build(4,'ember');g.upgrade(4);g.upgrade(4,1);g.upgrade(4,1);
  g.build(1,'dart');
  const pad=g.level.pads[4],route=g.level.routes[0];
  const d=route.samples.findIndex(q=>Math.hypot(q.x-pad.x,q.y-pad.y)<95);
  const pearl=g.spawn('o',0,d),m=g.spawn('m',0,d),normal=g.spawn('o',0,d);
  normal.hp-=120;normal.age=89;pearl.age=89;m.age=59;
  g.fire(g.s.towers[4],4,[pearl]);
  assert.equal(pearl.max-pearl.hp,80);assert.equal(pearl.burn,60);
  g.move(pearl);g.move(normal);g.move(m);
  assert.equal(pearl.max-pearl.hp,80);assert.equal(normal.hp,normal.max);
  for(let n=1;n<60;n++)g.move(pearl);
  assert.equal(pearl.max-pearl.hp,200);assert.equal(pearl.burn,0);assert.equal(pearl.strip,0);
  const claw=g.spawn('c',0,d);
  g.s.towers[4].cooldown=0;g.fire(g.s.towers[4],4,[claw]);
  const before=claw.hp;
  g.fire(g.s.towers[1],4,[claw]);assert.equal(before-claw.hp,10,'Dart benefits from stripped armor');
  claw.strip=0;g.s.towers[1].cooldown=0;
  g.fire(g.s.towers[1],4,[claw]);assert.equal(before-claw.hp,12);
});

test('moving gold sites, two charges and launch interest match their forecasts',()=>{
  const kiln=new Game(12);
  assert.deepEqual(kiln.gold,[0,1]);
  kiln.build(2,'kelp');kiln.upgrade(2);kiln.upgrade(2);kiln.upgrade(2);
  kiln.build(1,'kelp');kiln.start();while(kiln.s.mode==='sail')kiln.step();
  assert.equal(kiln.s.wave,1);assert.deepEqual(kiln.gold,[4,5]);
  const echo=new Game(15);
  echo.start();echo.step();assert.equal(echo.s.bell,2);
  assert.ok(echo.ring());assert.ok(echo.ring());assert.equal(echo.ring(),false);
  assert.equal(echo.s.uses,2);
  const market=new Game(14);
  assert.deepEqual([0,4,5,19,199,200,440].map(n=>market.interest(n)),[0,0,1,3,39,40,40]);
  assert.equal(kiln.interest(100),0);
});

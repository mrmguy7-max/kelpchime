import test from 'node:test';
import assert from 'node:assert/strict';
import {levels} from '../docs/levels.js';
import {Game,invested,stars} from '../docs/game.js';
import {gear,beasts,LIFE,HZ} from '../docs/catalog.js';
import {nearest,distance,WIDTH,HEIGHT} from '../docs/routes.js';
import {scenario,orders} from './scenario.mjs';
import {routes,alternatives} from './plans.mjs';

test('a dozen different maps with connected channels and usable build sites',()=>{
  assert.equal(levels.length,12);
  assert.equal(new Set(levels.map(l=>JSON.stringify(l.routes.map(r=>r.knots)))).size,12);
  assert.equal(levels.reduce((n,l)=>n+l.waves.length,0),48);
  assert.equal(new Set(levels.map(l=>l.name)).size,12);
  const kinds=new Set();
  for (const l of levels) {
    assert.ok(l.waves.length>=3&&l.waves.length<=5);
    assert.ok(l.routes.length>=1&&l.routes.length<=3);
    assert.ok(l.pads.length>=5&&l.pads.length<=9);
    for(const r of l.routes) {
      assert.deepEqual(r.knots.at(-1),l.routes[0].knots.at(-1));
      assert.ok(r.length>300);
      for(let i=1;i<r.samples.length;i++) {
        const p=r.samples[i];
        assert.ok(p.x>=0&&p.x<=WIDTH&&p.y>=0&&p.y<=HEIGHT,l.name);
        assert.ok(distance(r.samples[i-1],p)<=1.001,l.name+' teleports');
      }
    }
    l.pads.forEach((p,i)=>{
      const d=Math.min(...l.routes.map(r=>nearest(r,p)));
      assert.ok(d>=42&&d<gear.dart.levels[0].range,l.name+' site '+(i+1)+' nearest current '+d);
      assert.ok(p.x>=32&&p.y>=32&&p.x<=WIDTH-32&&p.y<=HEIGHT-32);
      for(const q of l.pads.slice(i+1))assert.ok(distance(p,q)>=74,l.name+' adjacent targets');
    });
    for(const w of l.waves) {
      assert.ok(w.queue.length>0);
      assert.equal(w.queue[0].tick,0);
      let prior=-1;
      for(const e of w.queue) {
        assert.ok(l.routes[e.lane]&&beasts[e.kind]&&Number.isInteger(e.tick)&&e.tick>=prior);
        assert.ok(e.tick-prior<5*HZ,l.name+' empty spawn interval');
        kinds.add(e.kind);prior=e.tick;
      }
    }
  }
  assert.deepEqual(kinds,new Set(Object.keys(beasts)));
});
test('any opening tower at any site can defend the first wave',()=>{
  for(const type of levels[0].open)for(const i of levels[0].pads.keys()) {
    const g=new Game(0);assert.ok(g.build(i,type));assert.ok(g.start());
    for(let n=0;g.s.mode==='sail'&&n<60*HZ;n++)g.step();
    assert.equal(g.s.wave,1);assert.equal(g.s.life,LIFE);
  }
});

for(const l of levels) {
  test(`${l.name} · perfect route, alternate win, two losses and a clean rewind`,()=>{
    const i=l.id;
    const a=scenario(i,routes[i]), b=scenario(i,alternatives[i]);
    assert.equal(a.s.mode,'won','perfect route failed');
    assert.equal(a.s.life,LIFE,'perfect route leaked');
    assert.equal(a.s.uses,0,'solution cannot rely on frame-perfect peals');
    assert.equal(b.s.mode,'won','alternative route failed');
    assert.notEqual(routes[i].split('|')[0],alternatives[i].split('|')[0]);
    for(const run of [a,b]) {
      assert.equal(run.results.length,l.waves.length);
      assert.ok(run.results.every(w=>w.ticks<=60*HZ&&w.reserve>=0));
      assert.ok(run.s.life>0&&run.s.life<=LIFE);
      assert.equal(run.s.enemies.length,0);
    }
    assert.equal(scenario(i,'d1').s.mode,'lost','a single idle Dart should lose');
    const none=scenario(i);
    assert.equal(none.s.mode,'lost','no towers must lose');
    assert.equal(none.s.wave,0);
    assert.equal(none.s.life,0);assert.equal(stars(none.s.life),0);
    const restored=Game.restore(none.s);
    assert.ok(restored);
    assert.ok(restored.retry());assert.equal(restored.retry(),false);
    assert.deepEqual(restored.s,new Game(i).s);
    for(const row of routes[i].split('|')) {
      for(const [op,site,arg] of orders(row))assert.ok(restored[op](site,arg));
      assert.ok(restored.start());
      while(restored.s.mode==='sail')restored.step();
    }
    assert.deepEqual(restored.s,a.s,'retry must produce the same outcome');
  });
}

test('final shell cracks open both gates and create two genuine opportunities to ring again',()=>{
  const weak=routes[11].replace('y1','x1');
  const unassisted=scenario(11,weak);
  assert.equal(unassisted.s.mode,'lost');
  assert.equal(unassisted.s.wave,4);
  assert.ok(unassisted.s.leaks.includes('w'));
  const g=Game.restore(unassisted.s);
  assert.ok(g.retry());
  assert.equal(g.s.wave,4);
  for(let i=0;i<g.s.towers.length;i++)if(g.s.towers[i])assert.equal(g.refund(i),invested(g.s.towers[i]));
  const cracks=[];
  g.emit=e=>{
    if(e.kind!=='crack')return;
    assert.equal(g.s.bell,1);
    assert.ok(g.s.enemies.some(q=>q.lane===1)&&g.s.enemies.some(q=>q.lane===2));
    cracks.push(e.phase);
  };
  g.start();
  while(g.s.mode==='sail') {
    if([180,390,720].includes(g.s.tick)) {
      assert.equal(g.ring(),true);assert.equal(g.ring(),false);
    }
    g.step();
  }
  assert.deepEqual(cracks,[1,2]);assert.equal(g.s.uses,3);
  assert.equal(g.s.mode,'won');assert.equal(g.s.life,LIFE);
});

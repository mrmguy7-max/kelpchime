import test from 'node:test';
import assert from 'node:assert/strict';
import {levels} from '../docs/levels.js';
import {Game,invested,rank,stars} from '../docs/game.js';
import {gear,beasts,LIFE,HZ} from '../docs/catalog.js';
import {nearest,distance,WIDTH,HEIGHT} from '../docs/routes.js';
import {scenario,orders} from './scenario.mjs';
import {routes,alternatives,campaigns} from './plans.mjs';

test('eighteen different maps with connected channels and usable build sites',()=>{
  assert.equal(levels.length,18);
  assert.equal(new Set(levels.map(l=>JSON.stringify(l.routes.map(r=>r.knots)))).size,18);
  assert.equal(levels.reduce((n,l)=>n+l.waves.length,0),113);
  assert.equal(new Set(levels.map(l=>l.name)).size,18);
  const kinds=new Set();
  for (const l of levels) {
    assert.ok(l.waves.length>=5&&l.waves.length<=8);
    assert.ok(l.region>=0&&l.region<4);
    if(l.lights) {
      assert.equal(l.lights.length,l.waves.length);
      assert.ok(l.lights.every(row=>row.length===2&&row.every(i=>l.pads[i])));
    }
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
  test(`${l.name} · all difficulties, alternate win, deliberate losses and clean rewinds`,()=>{
    const i=l.id;
    for(const [mode,plans] of Object.entries(campaigns)){
      const script=plans[i],full=l.hearts||LIFE;
      assert.equal(script.split('|').length,l.waves.length);
      const a=scenario(i,script,[],true,mode);
      assert.equal(a.s.mode,'won','perfect route failed on '+mode);
      assert.equal(a.s.life,full,'perfect route leaked on '+mode);
      assert.equal(a.s.uses,0,'solution must not rely on frame-perfect peals');
      assert.equal(a.results.length,l.waves.length);
      assert.ok(a.results.every(w=>w.ticks<=75*HZ&&w.reserve>=0));
      assert.equal(a.s.enemies.length,0);
      const weak=scenario(i,'d1',[],true,mode);
      assert.equal(weak.s.mode,'lost','a single idle Dart should lose');
      const none=scenario(i,'',[],true,mode);
      assert.equal(none.s.mode,'lost','no towers must lose');
      assert.equal(none.s.wave,0);
      assert.equal(none.s.life,0);assert.equal(stars(none.s.life),0);
      const restored=Game.restore(none.s,undefined,mode);
      assert.ok(restored);
      assert.ok(restored.retry());assert.equal(restored.retry(),false);
      assert.deepEqual(restored.s,{...new Game(i,undefined,mode).s,rewound:true});
      for(const row of script.split('|')) {
        for(const [op,site,arg] of orders(row))assert.ok(restored[op](site,arg));
        assert.ok(restored.start());
        while(restored.s.mode==='sail')restored.step();
      }
      assert.deepEqual(restored.s,a.s,'retry must produce the same outcome on '+mode);
    }
    const b=scenario(i,alternatives[i]);
    assert.equal(b.s.mode,'won','alternative route failed');
    assert.equal(b.s.life,l.hearts||LIFE);
    assert.notEqual(routes[i].split('|')[0],alternatives[i].split('|')[0]);
  });
}

test('the finale supports all six mastered towers for the last two waves',()=>{
  const g=new Game(17);
  for(const row of routes[17].split('|')){
    for(const [op,i,arg] of orders(row))assert.ok(g[op](i,arg));
    if(g.s.wave>=6){
      const towers=g.s.towers.filter(Boolean);
      assert.equal(towers.length,6);
      assert.deepEqual(new Set(towers.map(t=>t.type)),new Set(Object.keys(gear)));
      assert.ok(towers.every(t=>rank(t)===4));
      assert.equal(towers.reduce((a,t)=>a+invested(t),0),2080);
    }
    g.start();while(g.s.mode==='sail')g.step();
  }
  assert.equal(g.s.mode,'won');
});

test('a late boss loss can be saved with three peals, one after each crack',()=>{
  // Withhold Daybreak. The regular Sunspire needs the extra firing time.
  const weak=routes[17].replace(' z2','');
  const unassisted=scenario(17,weak);
  assert.equal(unassisted.s.mode,'lost');
  assert.equal(unassisted.s.wave,7);
  assert.ok(unassisted.s.leaks.includes('w'));
  const g=Game.restore(unassisted.s);
  assert.ok(g.retry());
  assert.equal(g.s.wave,7);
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
    if(g.s.tick>=92&&g.s.bell) {
      assert.equal(g.ring(),true);assert.equal(g.ring(),false);
    }
    g.step();
  }
  assert.deepEqual(cracks,[1,2]);assert.equal(g.s.uses,3);
  assert.equal(g.s.mode,'won');assert.equal(g.s.life,LIFE);
});

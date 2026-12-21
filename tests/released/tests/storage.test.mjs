import assert from 'node:assert/strict';
import test from 'node:test';
import {Game} from '../docs/game.js';
import {KEY,runKey,LEGACY,LogBook} from '../docs/storage.js';
import {levels} from '../docs/levels.js';
import {orders} from './scenario.mjs';
import {campaigns} from './plans.mjs';

class Store {
  map=new Map();
  getItem(k){return this.map.get(k)??null}
  setItem(k,v){this.map.set(k,String(v))}
  removeItem(k){this.map.delete(k)}
  json(k){return JSON.parse(this.getItem(k))}
  put(k,s){this.setItem(k,JSON.stringify(s))}
}

function victory(id=0,mode='classic'){
  const g=new Game(id,undefined,mode);
  for(const wave of campaigns[mode][id].split('|')) {
    for(const [action,i,arg] of orders(wave))assert.ok(g[action](i,arg));
    assert.ok(g.start());
    while(g.s.mode==='sail')g.step();
  }
  assert.equal(g.s.mode,'won');return g;
}
test('stable keys, independent island slots and end-of-watch score persistence',()=>{
  const store=new Store(),b=new LogBook(store,true);
  assert.equal(KEY,'kelpchime.v2.keeper');
  assert.equal(LEGACY,'kelpchime.keeper');
  assert.equal(runKey(0),'kelpchime.v2.classic.watch.0');
  assert.equal(runKey(2,'surge'),'kelpchime.v2.surge.watch.2');
  assert.equal(b.current,0);assert.equal(b.prefs.reduced,true);
  assert.equal(b.finish(new Game()),false);
  const cleared=victory();
  assert.ok(b.finish(cleared));assert.ok(b.finish(cleared));
  assert.equal(b.unlocked,1);assert.equal(b.total,3);
  assert.equal(b.checkpoint(cleared),false);
  assert.equal(b.chart.receipt.balance,167);
  const a=new Game(),g=new Game(1);
  a.build(1,'dart');g.build(0,'kelp');
  b.checkpoint(a);b.checkpoint(g);b.last=0;
  b.prefs.muted=true;b.prefs.speed=2;b.prefs.reduced=false;b.save();
  const c=new LogBook(store,true);
  assert.equal(c.current,0);assert.equal(c.total,3);
  assert.deepEqual(c.prefs,b.prefs);
  assert.deepEqual(c.runs.get(1),g.s);
  assert.ok(c.finish(victory()));
  assert.equal(store.getItem(runKey(0)),null);assert.equal(c.current,1);
  for(const l of levels)assert.ok(c.finish(victory(l.id)));
  assert.equal(c.completed,true);assert.equal(c.unlocked,17);assert.equal(c.total,54);
  const loaded=new LogBook(store);
  assert.equal(loaded.total,54);
  assert.equal(loaded.chart.receipt.id,17);
  assert.equal(loaded.runs.size,0);
});

test('saving preferences in an older tab leaves the most recent win receipt intact',()=>{
  const s=new Store(),a=new LogBook(s),b=new LogBook(s);
  assert.ok(a.finish(victory()));
  b.prefs.muted=true;b.save();
  assert.deepEqual(new LogBook(s).chart.receipt,a.chart.receipt);
  assert.ok(a.finish(victory(1)));b.prefs.speed=2;b.save();
  assert.equal(new LogBook(s).chart.receipt.id,1);
  assert.equal(new LogBook(s).total,6);
});

test('the new edition starts once, preserves legacy bytes and ignores old unlocks after a rollback',()=>{
  const s=new Store();
  const prefs={muted:true,speed:3,music:false,reduced:true,contrast:true};
  s.put('kelpchime.keeper',{schema:1,prefs,stars:Array(12).fill(3),last:9,unknown:51});
  s.setItem('kelpchime.watch.9','  {"schema":1, "state":{"wave":3}}');
  s.setItem('unrelated','Leave alone');
  const before=[...s.map.entries()];
  const b=new LogBook(s);
  assert.equal(b.fresh,true);assert.equal(b.total,0);assert.equal(b.current,0);
  assert.equal(b.runs.size,0);assert.deepEqual(b.prefs,prefs);
  assert.equal(s.json(KEY).schema,2);
  assert.ok(b.finish(victory()));b.last=1;b.prefs.speed=2;b.save();
  const g=new Game(1);g.build(0,'dart');g.start();g.step();
  b.checkpoint(g);
  for(const [k,v] of before)assert.equal(s.getItem(k),v);
  const edition=s.getItem(KEY);
  // Old edition writes its own scores and settings during a rollback.
  s.put(LEGACY,{schema:1,prefs:{speed:1},stars:[3,1]});
  for(let i=0;i<4;i++){
    const c=new LogBook(s);
    assert.equal(c.fresh,false);assert.equal(c.unlocked,1);assert.equal(c.total,3);
    assert.equal(c.prefs.speed,2);assert.equal(c.prefs.muted,true);
    assert.deepEqual(c.runs.get(1),g.s);
    assert.equal(s.getItem(KEY),edition);
  }
  assert.equal(s.getItem('unrelated'),'Leave alone');
});

test('a different difficulty cannot load the old watch, improve refunds or inherit stars',()=>{
  const s=new Store(),b=new LogBook(s);
  assert.ok(b.finish(victory()));
  const classic=new Game(1);classic.build(0,'kelp');
  b.last=1;b.checkpoint(classic);b.save();
  assert.equal(classic.refund(0),55);
  assert.equal(b.select('__proto__'),false);
  assert.ok(b.select('tempest'));assert.equal(b.current,0);assert.equal(b.total,0);
  assert.equal(b.checkpoint(classic),false);assert.equal(b.finish(victory()),false);
  assert.equal(Game.restore(classic.s,undefined,'tempest'),null);
  const temp=new Game(0,undefined,'tempest');temp.build(0,'dart');temp.upgrade(0);
  assert.equal(temp.refund(0),47);b.checkpoint(temp);
  assert.ok(b.select('surge'));assert.equal(b.total,0);assert.equal(b.runs.size,0);
  assert.equal(b.finish(victory(1,'surge')),false,'locked island is ineligible');
  assert.ok(b.finish(victory(0,'surge')));assert.equal(b.total,3);
  assert.ok(b.select('classic'));assert.equal(b.total,3);assert.equal(b.current,1);
  assert.deepEqual(b.runs.get(1),classic.s);
  assert.equal(b.checkpoint(temp),false);
  assert.ok(b.select('tempest'));
  const loaded=new LogBook(s);
  assert.equal(loaded.difficulty,'tempest');assert.equal(loaded.total,0);
  const resumed=Game.restore(loaded.runs.get(0),undefined,'tempest');
  assert.ok(resumed);assert.equal(resumed.refund(0),47);
  assert.ok(resumed.sell(0));assert.equal(resumed.s.money,52);
  s.put(runKey(0,'tempest'),{schema:2,state:new Game().s});
  assert.equal(new LogBook(s).runs.size,0,'mismatched mode in a valid slot must be rejected');
});

test('two open clients merge high scores, unknown fields survive and future schemas stay untouched',()=>{
  const s=new Store();
  s.put(KEY,{schema:2,charts:{classic:{stars:[1],future:6}},prefs:{future:17},foil:'sea'});
  const a=new LogBook(s),b=new LogBook(s);
  assert.ok(a.finish(victory()));assert.ok(b.finish(victory(1)));a.save();
  assert.deepEqual(s.json(KEY).charts.classic.stars.slice(0,2),[3,3]);
  assert.equal(s.json(KEY).charts.classic.future,6);assert.equal(s.json(KEY).prefs.future,17);
  assert.equal(s.json(KEY).foil,'sea');
  s.put(runKey(1),{schema:8,state:{future:true}});
  const saved=s.getItem(runKey(1));
  assert.ok(b.checkpoint(new Game(1)));assert.ok(b.bad.has(1));
  assert.ok(b.finish(victory(1)));assert.equal(s.getItem(runKey(1)),saved);
  s.put(KEY,{...s.json(KEY),schema:77,more:'future'});
  const before=[...s.map.entries()];
  const rollback=new LogBook(s);
  assert.ok(rollback.newer);assert.ok(rollback.bad.has(1));
  rollback.prefs.speed=1;rollback.save();rollback.checkpoint(new Game());rollback.finish(victory());
  rollback.select('surge');rollback.checkpoint(new Game(0,undefined,'surge'));
  a.checkpoint(new Game());a.save();
  assert.deepEqual([...s.map.entries()],before);
});

test('recover from invalid local data, wrong slots, unwritable storage and partial snapshots',()=>{
  const s=new Store();
  s.setItem(KEY,'not-json');s.setItem(runKey(0),'[');s.put(runKey(1),{schema:2,state:new Game(0).s});
  const b=new LogBook(s);assert.equal(b.total,0);assert.equal(b.runs.size,0);
  s.put(KEY,{schema:2,selected:'fake',charts:{classic:{stars:[4,-1,'2',null]}},prefs:{muted:'false',speed:20}});
  const c=new LogBook(s);assert.equal(c.total,0);assert.equal(c.prefs.muted,false);assert.equal(c.prefs.speed,1);
  const blocked=new LogBook({getItem(){throw Error('private')},setItem(){throw Error('quota')}});
  blocked.checkpoint(new Game());blocked.save();assert.equal(blocked.writable,false);
  blocked.select('surge');blocked.select('classic');
  assert.ok(blocked.runs.has(0));assert.equal(new LogBook(null).writable,false);
  const g=new Game();g.build(0,'dart');g.start();g.step();
  for(const data of [null,undefined,{},'',[],{...g.s,id:20},{...g.s,mode:'won'},{...g.s,money:-100},
    {...g.s,difficulty:'__proto__'},{...g.s,bounty:-1},{...g.s,receipt:{}},{...g.s,rewound:true},
    {...g.s,enemies:[{...g.s.enemies[0],max:500}]},
    {...g.s,towers:[{type:'foo'}]},{...g.s,enemies:[{...g.s.enemies[0],lane:-1}]},
    {...g.s,enemies:[{...g.s.enemies[0],kind:'constructor'}]},
    {...g.s,enemies:[{...g.s.enemies[0],burn:21,pulse:0}]},
    {...g.s,next:200},{...g.s,checkpoint:null},{...g.s,life:0}])assert.equal(Game.restore(data),null);
});

test('serialized combat resumes paused, then repeats every outcome across all three campaigns',()=>{
  let waves=0;
  for(const [mode,plans] of Object.entries(campaigns))for(const l of levels) {
    const g=new Game(l.id,undefined,mode);
    for(const wave of plans[l.id].split('|')) {
      for(const [action,i,arg] of orders(wave))assert.ok(g[action](i,arg));
      assert.ok(g.start());
      for(let n=0;n<151;n++)g.step();
      const resumed=Game.restore(JSON.parse(JSON.stringify(g.s)),undefined,mode);
      assert.ok(resumed?.paused);
      resumed.step();assert.deepEqual(resumed.s,g.s);
      resumed.paused=false;
      while(g.s.mode==='sail'){g.step();resumed.step()}
      assert.deepEqual(resumed.s,g.s);
      waves++;
    }
    assert.equal(g.s.mode,'won');
  }
  assert.equal(waves,339);
});

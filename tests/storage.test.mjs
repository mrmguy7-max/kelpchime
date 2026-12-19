import assert from 'node:assert/strict';
import test from 'node:test';
import {Game} from '../docs/game.js';
import {KEY,runKey,LogBook} from '../docs/storage.js';
import {levels} from '../docs/levels.js';
import {orders} from './scenario.mjs';
import {routes} from './plans.mjs';

class Store {
  map=new Map();
  getItem(k){return this.map.get(k)??null}
  setItem(k,v){this.map.set(k,String(v))}
  removeItem(k){this.map.delete(k)}
  json(k){return JSON.parse(this.getItem(k))}
  put(k,s){this.setItem(k,JSON.stringify(s))}
}
test('stable keys, independent island slots and end-of-watch score persistence',()=>{
  const store=new Store(),b=new LogBook(store,true);
  assert.equal(KEY,'kelpchime.keeper');
  assert.equal(runKey(0),'kelpchime.watch.0');
  assert.equal(b.current,0);assert.equal(b.prefs.reduced,true);
  b.finish(0,3);b.finish(0,1);
  assert.equal(b.unlocked,1);
  const a=new Game(),g=new Game(1);
  a.build(1,'dart');g.build(0,'kelp');
  b.checkpoint(a);b.checkpoint(g);b.last=0;
  b.prefs.muted=true;b.prefs.speed=2;b.prefs.reduced=false;b.save();
  const c=new LogBook(store,true);
  assert.equal(c.current,0);assert.equal(c.total,3);
  assert.deepEqual(c.prefs,b.prefs);
  assert.deepEqual(c.runs.get(1),g.s);
  c.finish(0,2);
  assert.equal(store.getItem(runKey(0)),null);assert.equal(c.current,1);
  for(const l of levels)c.finish(l.id,3);
  assert.equal(c.completed,true);assert.equal(c.unlocked,11);assert.equal(c.total,36);
  assert.equal(new LogBook(store).total,36);
});

test('legacy data migrates, additive fields survive and newer schema remains byte-for-byte untouched',()=>{
  const s=new Store();
  s.put(KEY,{settings:{muted:true,speed:3},stars:[2,1,0],foil:'sea'});
  s.put(runKey(1),new Game(1).s);
  const reader=new LogBook(s);
  assert.equal(reader.prefs.muted,true);assert.equal(reader.prefs.speed,3);
  assert.equal(reader.total,3);assert.equal(reader.current,2);assert.ok(reader.runs.has(1));
  reader.save();assert.equal(s.json(KEY).foil,'sea');assert.equal(s.json(KEY).schema,1);
  const old=s.json(KEY);old.prefs.future=17;old.stars[15]=2;
  s.put(KEY,old);reader.save();
  assert.equal(s.json(KEY).prefs.future,17);assert.equal(s.json(KEY).stars[15],2);
  s.put(KEY,{...old,schema:2,more:'keep'});s.put(runKey(1),{schema:8,state:new Game(1).s});
  const before=[...s.map.entries()];
  const rollback=new LogBook(s);
  assert.ok(rollback.newer);assert.ok(rollback.bad.has(1));
  rollback.prefs.speed=1;rollback.save();rollback.checkpoint(new Game(1));rollback.finish(1,3);
  assert.deepEqual([...s.map.entries()],before);
});
test('two open clients merge best stars and do not overwrite a newly written future save',()=>{
  const s=new Store(),a=new LogBook(s),b=new LogBook(s);
  a.finish(0,3);b.finish(0,1);b.finish(1,2);a.save();
  assert.deepEqual(s.json(KEY).stars.slice(0,2),[3,2]);
  s.put(KEY,{schema:77,stars:[1]});s.put(runKey(1),{schema:77,keep:1});
  b.checkpoint(new Game(1));a.finish(1,3);
  assert.deepEqual(s.json(KEY),{schema:77,stars:[1]});
  assert.deepEqual(s.json(runKey(1)),{schema:77,keep:1});
});
test('recover from invalid local data, wrong slot, unwritable storage and partial snapshots',()=>{
  const s=new Store();
  s.setItem(KEY,'not-json');s.setItem(runKey(0),'[');s.put(runKey(1),{state:new Game(0).s});
  const b=new LogBook(s);assert.equal(b.total,0);assert.equal(b.runs.size,0);
  s.put(KEY,{stars:[4,-1,'2',null],prefs:{muted:'false',speed:20}});
  const c=new LogBook(s);assert.equal(c.total,0);assert.equal(c.prefs.muted,false);assert.equal(c.prefs.speed,1);
  const blocked=new LogBook({getItem(){throw Error('private')},setItem(){throw Error('quota')}});
  blocked.checkpoint(new Game());blocked.save();assert.equal(blocked.writable,false);
  assert.ok(blocked.runs.has(0));assert.equal(new LogBook(null).writable,false);
  const g=new Game();g.build(0,'dart');g.start();g.step();
  for(const data of [null,undefined,{},'',[],{...g.s,id:20},{...g.s,mode:'won'},{...g.s,money:-100},
    {...g.s,towers:[{type:'foo'}]},{...g.s,enemies:[{...g.s.enemies[0],lane:-1}]},
    {...g.s,enemies:[{...g.s.enemies[0],kind:'constructor'}]},
    {...g.s,next:200},{...g.s,checkpoint:null},{...g.s,life:0}])assert.equal(Game.restore(data),null);
});
test('serialized combat resumes paused, then repeats every outcome across the full campaign',()=>{
  let waves=0;
  for(const l of levels) {
    const g=new Game(l.id);
    for(const wave of routes[l.id].split('|')) {
      for(const [action,i,arg] of orders(wave))assert.ok(g[action](i,arg));
      assert.ok(g.start());
      for(let n=0;n<151;n++)g.step();
      const resumed=Game.restore(JSON.parse(JSON.stringify(g.s)));
      assert.ok(resumed?.paused);
      resumed.step();assert.deepEqual(resumed.s,g.s);
      resumed.paused=false;
      while(g.s.mode==='sail'){g.step();resumed.step()}
      assert.deepEqual(resumed.s,g.s);
      waves++;
    }
    assert.equal(g.s.mode,'won');
  }
  assert.equal(waves,48);
});

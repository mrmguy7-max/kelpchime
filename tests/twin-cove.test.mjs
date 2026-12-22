import assert from 'node:assert/strict';
import test from 'node:test';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {readFileSync} from 'node:fs';
import {levels,levelFor} from '../docs/levels.js';
import {nearest} from '../docs/routes.js';
import {portFor} from '../docs/ports.js';
import {Game} from '../docs/game.js';
import {LogBook,KEY,runKey} from '../docs/storage.js';
import {twinId as id,twinCove as layout} from '../docs/twin-cove.js';
import {orders,campaigns,trial,covePlan,coveAlt} from './plans.mjs';

const oldGame=process.env.COVE_LEGACY_APP?
 (await import(pathToFileURL(resolve(process.env.COVE_LEGACY_APP,'docs/game.js')).href)).Game:Game;
const OldBook=process.env.COVE_LEGACY_APP?
 (await import(pathToFileURL(resolve(process.env.COVE_LEGACY_APP,'docs/storage.js')).href)).LogBook:null;
const difficulty=(mode,revision)=>({layout:null,revision});
const stars=levels.map(l=>l.ordinal<levels[id].ordinal?3:0);
const modes=[['classic',1],['surge',1],['tempest',1],['surge',2],['tempest',2]];
function memory(mode,revision){
 const shelf={stars,last:id,passage:{version:1,through:null}};
 const m=new Map([[KEY,JSON.stringify({schema:3,selected:mode,scoreRevision:revision,prefs:{muted:true},
   charts:{[mode]:revision===2?{extended:shelf}:shelf}})]]);
 return {m,fail:false,getItem(k){return m.get(k)??null},
   setItem(k,v){if(this.fail&&k.endsWith('.cove2'))throw Error('quota');m.set(k,v)},removeItem(k){m.delete(k)}};
}
function win(ctor,mode,revision,version){
 const g=new ctor(id,undefined,mode,{revision,layout:version}),q=orders(id,mode,version===null?campaigns[mode][id]:undefined).slice();
 while(g.s.mode==='plan'){
  while(q.length){const [f,i,k]=q[0];if(!g[f](i,k))break;q.shift()}
  assert(g.start());while(g.s.mode==='sail'){assert(g.s.tick<7500);g.step()}
 }
 assert.equal(g.s.mode,'won');return g;
}
test('both wet lanes end at one physical Bell; painted pads give a base tower real reach',()=>{
 const a=levelFor(id,'classic',1,false,1,null),b=levelFor(id,'classic',1,false,1,layout);
 assert.deepEqual(a.routes.map(q=>q.length),[770,769]);
 assert.deepEqual(b.routes.map(q=>q.length),[838,839]);
 assert.equal(b.height,532);assert.equal(b.bellTowers,1);assert.equal(b.pads.length,8);
 assert.deepEqual(a.pads[7],{x:347,y:344});
 assert.deepEqual(b.pads[7],{x:231,y:405});
 assert.ok(b.pads.every(p=>Math.min(...b.routes.map(q=>nearest(q,p)))<90));
 assert.deepEqual(b.routes.map(r=>[r.samples.at(-1).x,r.samples.at(-1).y]),[[313,464],[313,464]]);
 assert.equal(portFor(a,0).y,422);assert.equal(portFor(b,0).y,471);
 assert.equal(a.scene.painting,'assets/boards/3.webp');
 assert.equal(b.scene.painting,'assets/boards/twin-inlets-cove.webp');
 assert.deepEqual(a.waves,b.waves);
});
for(const [mode,revision] of modes)test(mode+'/'+revision+' original live swimmer and far-right stand keep exact coordinates, new retry uses separate storage',()=>{
 const d=memory(mode,revision),old=new oldGame(id,undefined,mode,difficulty(mode,revision));
 assert(old.build(7,'dart'));old.s.runId='old-active-'+mode+revision;assert(old.start());
 for(let i=0;i<90;i++)old.step();assert(old.s.enemies.length>0);
 const legacy=runKey(id,mode,false,revision),tall=runKey(id,mode,false,revision,layout);
 const bytes=JSON.stringify({schema:3,state:old.s});
 d.setItem(legacy,bytes);
 const book=new LogBook(d),lag=new LogBook(d);
 assert.deepEqual(book.runs.get(id),old.s);
 const exact=Game.restore(book.runs.get(id));
 assert.equal(exact.level.layout,undefined);assert.deepEqual(exact.level.pads[7],old.level.pads[7]);
 assert.deepEqual(exact.point(exact.s.enemies[0]),old.point(old.s.enemies[0]));
 assert.equal(d.getItem(legacy),bytes);
 d.fail=true;const replacement=new Game(id,undefined,mode,{revision,layout});assert(!book.checkpoint(replacement,true));
 assert.equal(book.runs.get(id).runId,old.s.runId);assert.equal(d.getItem(legacy),bytes);assert.equal(d.getItem(tall),null);
 d.fail=false;assert(book.checkpoint(replacement,true));assert(book.watchSaved(replacement));
 assert.equal(d.getItem(legacy),bytes);
 assert.equal(new LogBook(d).runs.get(id).layout,layout);
 assert.equal(Game.restore(JSON.parse(d.getItem(tall)).state).level.pads[7].y,405);
 assert(lag.checkpoint(exact));assert(!lag.conflict(id,false,null));
 assert.equal(d.getItem(legacy),bytes); // identical resumed state is not rewritten
 const both=new LogBook(d);
 assert.deepEqual(both.choices(id,'runs').map(s=>s.layout),[layout,undefined]);
 const advanced=Game.restore(both.state(id,'runs',null)),stale=Game.restore(lag.state(id,'runs',null));
 advanced.paused=false;advanced.step();assert(both.checkpoint(advanced));
 assert.equal(new LogBook(d).runs.get(id).layout,undefined);
 stale.paused=false;stale.step();assert(!lag.checkpoint(stale));assert(lag.conflict(id,false,null));
 assert.equal(Game.restore(JSON.parse(d.getItem(tall)).state).level.layout,layout);
 assert.equal(Game.restore({...replacement.s,layout:99}),null);
});
test('legacy ranked paid win and active Freeplay survive a cove win without remapping or overwriting their slot',()=>{
 const d=memory('classic',1),legacy=win(oldGame,'classic',1,null);
 legacy.s.runId='authentic-old-win';
 const keep=JSON.parse(d.getItem(KEY));
 keep.charts.classic.stars[id]=3;
 keep.charts.classic.wins={[id]:legacy.s};
 keep.charts.classic.receipt={id,runId:legacy.s.runId,...legacy.s.receipt};
 d.setItem(KEY,JSON.stringify(keep));
 const book=new LogBook(d),oldEncore=book.freeWatch(id);
 assert(oldEncore);assert.equal(oldEncore.level.layout,undefined);
 assert.equal(oldEncore.level.routes[0].length,770);assert(oldEncore.start());
 for(let i=0;i<75;i++)oldEncore.step();assert(book.checkpoint(oldEncore));
 const key=runKey(id,'classic',true,1),bytes=d.getItem(key);
 const fresh=win(Game,'classic',1,layout);
 fresh.s.runId='new-cove-win';assert(book.finish(fresh));
 assert.deepEqual(JSON.parse(d.getItem(KEY)).charts.classic.wins[id],legacy.s);
 assert.equal(JSON.parse(d.getItem(KEY)).charts.classic.coveWins[id].runId,fresh.s.runId);
 assert.equal(d.getItem(key),bytes);
 const reload=new LogBook(d),newEncore=reload.freeWatch(id,undefined,false,layout);
 assert(newEncore);assert.equal(newEncore.level.layout,layout);
 assert.equal(newEncore.level.routes[0].length,838);
 assert.equal(d.getItem(key),bytes);
 assert.equal(JSON.parse(d.getItem(runKey(id,'classic',true,1,layout))).campaignRunId,fresh.s.runId);
 const again=new LogBook(d);
 assert.equal(again.choices(id,'wins').length,2);assert.equal(again.choices(id,'freeRuns').length,2);
 assert.deepEqual(again.freeWatch(id,undefined,false,null).s,oldEncore.s);
 assert.deepEqual(again.freeWatch(id,undefined,false,layout).s,newEncore.s);
 assert.deepEqual(JSON.parse(d.getItem(KEY)).charts.classic.receipt,keep.charts.classic.receipt);
 assert.equal(again.chart.receipt.runId,fresh.s.runId);
});
test('cove-only payout does not leak into the main ledger receipt during another save',()=>{
 const d=memory('classic',1),book=new LogBook(d);
 const g=win(Game,'classic',1,layout);g.s.runId='cove-only-win';
 assert(book.finish(g));
 assert(book.save());
 const ledger=JSON.parse(d.getItem(KEY)).charts.classic;
 assert.equal(ledger.receipt,undefined);
 assert.equal(ledger.coveReceipt.runId,g.s.runId);
 assert.equal(new LogBook(d).chart.receipt.runId,g.s.runId);
});
if(OldBook)test('newer paid win while rolled back is shown without damaging either receipt',()=>{
 const d=memory('classic',1),cove=new LogBook(d),first=win(Game,'classic',1,layout);
 first.s.runId='cove-first';assert(cove.finish(first));
 const old=new OldBook(d),second=win(oldGame,'classic',1,null);
 second.s.runId='stock-later';assert(old.finish(second));
 const fresh=new LogBook(d);
 assert.equal(fresh.chart.receipt.runId,second.s.runId);
 assert.equal(fresh.choices(id,'wins').length,2);
 const shelf=JSON.parse(d.getItem(KEY)).charts.classic;
 assert.equal(shelf.coveReceipt.runId,first.s.runId);assert.equal(shelf.receipt.runId,second.s.runId);
});
const exactFixture=process.env.COVE_LEGACY_FIXTURE;
if(exactFixture)test('five stock campaigns plus active paid Freeplay exactly advance 48 original ticks each',()=>{
 const frozen=JSON.parse(readFileSync(exactFixture,'utf8'));
 for(const row of [...frozen.campaign,frozen.legacyFreeplay]){
  const g=Game.restore(row.original);assert.ok(g);assert.equal(g.paused,true);
  assert.deepEqual(g.s,row.original);assert.equal(g.level.scene.painting,row.before.scene);
  assert.deepEqual(g.level.routes.map(r=>r.length),row.before.lengths);
  assert.deepEqual(g.level.pads,row.before.pads);
  assert.deepEqual(g.s.enemies.map(e=>({id:e.id,d:e.d,lane:e.lane,...g.point(e)})),row.port.swimmers);
  g.paused=false;for(let i=0;i<48;i++)g.step();
  assert.deepEqual(g.s,row.after48);
 }
});

test('two paid openings clear all five revised ranked scores at full hearts, without Bell',()=>{
 for(const [mode,revision] of modes)for(const details of [covePlan,coveAlt]){
  const result=trial(id,mode,details,{revision,layout,restore:true});
  assert.equal(result.win,true,mode+'/'+revision);assert.equal(result.hp,6);
  assert.equal(result.game.s.uses,0);assert.equal(result.game.level.layout,layout);
 }
});

test('all authored queues, including Gate A Crown and seeded Freeplay, come from the original score',()=>{
 for(const [mode,revision] of modes){
  const original=levelFor(id,mode,revision,false,1,null),revised=levelFor(id,mode,revision);
  assert.deepEqual(revised.waves,original.waves);
  for(const seed of [1,13,42,6789,97021])
   assert.deepEqual(levelFor(id,mode,revision,true,seed).waves,
     levelFor(id,mode,revision,true,seed,null).waves);
  if(revision===2){
   const finale=revised.waves.at(-1);
   assert.equal(finale.queue.find(x=>x.kind==='crownB')?.lane,0);
  }
 }
});

import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {Game} from '../docs/game.js';
import {KEY,LogBook,runKey} from '../docs/storage.js';
import {initial,id,mode,keelPost,earlierId} from './score-keel-fixture.mjs';

test('expanded Keel purchase, dual launch and credited win leave the former save shelf intact',async()=>{
 const {disk,book,g,receipt}=initial();
 const olderRaw=disk.getItem(runKey(earlierId,mode,true));
 const p=keelPost,oldWallet=g.s.money,normal=g.refund(p);
 assert(g.sell(p));assert(g.build(p,'keel'));assert(g.upgrade(p,0));assert(g.upgrade(p,1));assert(g.upgrade(p,1));
 assert.equal(g.s.money,oldWallet+normal-825);
 assert(book.checkpoint(g));
 const liveKey=runKey(id,mode,false,2);
 assert.equal(JSON.parse(disk.getItem(liveKey)).schema,5);
 assert.equal(disk.getItem(runKey(id,mode,false)),null);
 const shots=[];g.emit=e=>{if(e.kind==='crest')shots.push(e.outlet)};
 assert(g.start());
 let snapshot;
 while(g.s.mode==='sail'){
  g.step();
  if(!snapshot&&g.s.towers[p].crest.some(f=>f.cursor!==null))snapshot=JSON.parse(JSON.stringify(g.s));
 }
 assert.deepEqual(new Set(shots),new Set([0,1]));assert(snapshot);
 const restored=Game.restore(snapshot);assert(restored);assert.deepEqual(restored.s,snapshot);
 assert.equal(g.s.mode,'won');assert(book.finish(g));
 assert.equal(g.s.receipt.wave,32);
 const kept=JSON.parse(disk.getItem(KEY));
 assert.equal(kept.schema,3);
 assert.equal(kept.charts[mode].extended.keelSchema,1);
 assert.deepEqual(kept.charts[mode].receipt,receipt);
 assert.equal(kept.charts[mode].extended.receipt.wave,32);
 assert.equal(disk.getItem(runKey(earlierId,mode,true)),olderRaw);
 const free=book.freeWatch(id,()=>{});
 assert(free?.start());for(let i=0;i<90;i++)free.step();
 assert(book.checkpoint(free));
 const fresh=disk.getItem(runKey(id,mode,true,2));
 const file=process.env.KEEL_BASELINE?resolve(process.env.KEEL_BASELINE,'docs/storage.js'):null;
 if(file){
  const oldWorker=await readFile(resolve(process.env.KEEL_BASELINE,'docs/sw.js'),'utf8');
  assert.equal(oldWorker.match(/const RELEASE="([^"]+)"/)?.[1],process.env.KEEL_LEGACY_WORKER||"4cbc8978f12e09e2");
  const {LogBook:LegacyBook}=await import(pathToFileURL(file).href);
  const earlier=new LegacyBook(disk);
  assert.equal(earlier.newer,false);
  assert.deepEqual(earlier.chart.receipt,receipt);
  assert(earlier.freeRuns.has(earlierId));
  earlier.prefs.contrast=true;assert(earlier.save());
 }
 const expanded=new LogBook(disk);
 assert.equal(expanded.revision,2);
 assert.deepEqual(expanded.freeRuns.get(id),free.s);
 assert.equal(disk.getItem(runKey(id,mode,true,2)),fresh);
 assert.equal(disk.getItem(runKey(earlierId,mode,true)),olderRaw);
});

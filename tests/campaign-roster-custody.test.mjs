import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {Game} from '../docs/game.js';
import {gear} from '../docs/catalog.js';
import {KEY} from '../docs/storage.js';
import {id,mode,layout,revision,rankedKey,freeKey,start,bookFor,watch,disk,inWater,regionalWin} from './campaign-roster-custody-fixture.mjs';

const parse=(d,k=rankedKey)=>JSON.parse(d.getItem(k));
const prior=process.env.KELP_ROSTER_OLD_DOCS;
async function previous(){
 const hash=createHash('sha256').update(readFileSync(resolve(prior,'sw.js'))).digest('hex');
 assert.equal(hash,'d6a878f1219f00bad6f4c4eb8741b94e5c00925ad3d8af214fe30c676f07f5e6');
 const read=f=>import(pathToFileURL(resolve(prior,f+'.js')));
 return {OldGame:(await read('game')).Game,OldBook:(await read('storage')).LogBook};
}
function paidOpening(type='kiln'){
 const d=disk(),b=bookFor(d),g=start();const wallet=g.s.money;
 assert(g.open.includes(type)&&g.build(0,type));assert.equal(g.s.money,wallet-gear[type].cost);
 inWater(g);assert(b.checkpoint(g));return {d,b,g}
}

test('only a real expanded roster watch advances the active save envelope, not normal towers',()=>{
 for(const type of ['dart','kiln']){
  const {d,g}=paidOpening(type),saved=d.getItem(rankedKey);
  assert.equal(parse(d).schema,type==='kiln'?6:4);
  const cold=bookFor(d),resumed=Game.restore(watch(cold));assert(resumed.paused);
  assert.deepEqual(resumed.s,g.s);assert(cold.checkpoint(resumed));assert.equal(d.getItem(rankedKey),saved);
 }
 // Historic candidate-only shape is readable; a legitimate cold checkpoint
 // stamps the newer protection before the next older reader can start it.
 const {d,g}=paidOpening();d.setItem(rankedKey,JSON.stringify({...parse(d),schema:4}));
 const cold=bookFor(d),resumed=Game.restore(watch(cold));assert.deepEqual(resumed.s,g.s);
 assert(cold.checkpoint(resumed));assert.equal(parse(d).schema,6);
});

test('Rewind-only roster is protected until that actual formation is gone; positive Keel stamp still works',()=>{
 const {d,g,b}=paidOpening();assert(g.sell(0));assert(!g.s.towers[0]);assert.equal(g.s.checkpoint.towers[0].type,'kiln');
 assert(b.checkpoint(g));assert.equal(parse(d).schema,6);
 const h=Game.restore(watch(bookFor(d)));assert.equal(h.s.checkpoint.towers[0].type,'kiln');h.paused=false;
 while(h.s.mode==='sail'){h.step();assert(h.s.tick<6500)}
 assert.equal(h.s.mode,'lost');assert(h.retry());assert.equal(h.s.towers[0].type,'kiln');
 assert(bookFor(d).checkpoint(h));assert.equal(parse(d).schema,6);
 const {g:paid}=regionalWin();assert(paid.s.money>=0);
 const {book,d:freeDisk}=regionalWin(),free=book.freeWatch(id);assert(free);
 const open=free.s.towers.findIndex((t,i)=>t&&free.level.pads[i]);assert(open>=0);assert(free.sell(open));
 // Normal paid wallet plus an ordinary sale is enough; no fixture money is added.
 assert(free.build(open,'keel'));assert(book.checkpoint(free));assert.equal(parse(freeDisk,freeKey).schema,5);
 assert(free.sell(open)&&free.build(open,'kiln'));assert(book.checkpoint(free));assert.equal(parse(freeDisk,freeKey).schema,6);
});

test('unrecognized newer envelope stays guarded, explicit confirmed reset still clears owned slots',()=>{
 const {d}=paidOpening('dart');d.setItem(rankedKey,JSON.stringify({...parse(d),schema:6}));
 const cold=bookFor(d),raw=d.getItem(rankedKey);
 assert(cold.protected(id,false,layout));assert(!watch(cold));assert(!cold.checkpoint(start(),true));assert.equal(d.getItem(rankedKey),raw);
 const {d:paid,book}=regionalWin(),f=book.freeWatch(id);assert(f);
 const i=f.s.towers.findIndex(t=>t?.type==='kelp');assert(i>=0&&f.sell(i)&&f.build(i,'kiln'));
 assert(book.checkpoint(f));assert.equal(parse(paid,freeKey).schema,6);
 assert(book.resetProgress());assert.equal(paid.getItem(freeKey),null);assert.equal(bookFor(paid).stars[id],0);
 assert.equal(paid.getItem('qa.roster-other-project'),'unaltered');assert.equal(bookFor(paid).prefs.muted,true);
});

test('published rollback cannot silently replace ranked, rewind-only, or old-compatible paid Freeplay', {skip:!prior},async()=>{
 const {OldGame,OldBook}=await previous();
 for(const rewind of [false,true]){
  const {d,b,g}=paidOpening();if(rewind){assert(g.sell(0));assert(b.checkpoint(g))}
  const before=d.getItem(rankedKey),old=bookFor(d,OldBook);
  assert.equal(OldGame.restore(g.s),null);assert.equal(old.current,id);assert(!watch(old));assert(old.protected(id,false,layout));
  const proposed=new OldGame(id,undefined,mode,{revision,layout});
  assert(!old.checkpoint(proposed));assert(!old.checkpoint(proposed,true));
  old.prefs.contrast=true;assert(old.save());assert.equal(d.getItem(rankedKey),before);assert.deepEqual(watch(bookFor(d)),g.s);
 }
 for(const type of ['dart','kiln']){
  const {d,book,g,stand}=regionalWin(type),f=book.freeWatch(id);assert(f);
  if(type==='dart'){
   const i=f.s.towers.findIndex(t=>t?.type==='kelp');assert(i>=0&&f.sell(i)&&f.build(i,'kiln'));
  }else assert.equal(f.s.towers[stand].type,'kiln');
  inWater(f,87);assert(book.checkpoint(f));const saved=d.getItem(freeKey),historical=bookFor(d,OldBook);
  assert.equal(historical.stars[id],3);
  if(type==='dart')assert.deepEqual(historical.state(id,'wins',layout).receipt,g.s.receipt);
  assert(historical.protected(id,true,layout));assert(!historical.freeWatch(id));assert(!historical.freeWatch(id,undefined,true));
  assert.equal(d.getItem(freeKey),saved);const upgraded=bookFor(d);
  assert.deepEqual(watch(upgraded,true),f.s);assert.deepEqual(upgraded.state(id,'wins',layout).receipt,g.s.receipt);
  assert.equal(parse(d,freeKey).campaignRunId,g.s.runId);assert.equal(parse(d,KEY).charts.classic.coastScore.coastWins[id].runId,g.s.runId);
 }
 const {d,g}=paidOpening('dart'),raw=d.getItem(rankedKey),old=bookFor(d,OldBook);
 assert(!old.protected(id,false,layout));assert.deepEqual(watch(old),g.s);
 assert(old.checkpoint(OldGame.restore(g.s)));assert.equal(d.getItem(rankedKey),raw);
});

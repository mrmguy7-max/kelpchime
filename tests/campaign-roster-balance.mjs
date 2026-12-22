import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {Game,invested,rank} from '../docs/game.js';
import {gear,beasts} from '../docs/catalog.js';
import {journey} from '../docs/navigation.js';
import {levels} from '../docs/levels.js';
import {LogBook} from '../docs/storage.js';
import {normalScore} from '../docs/scores.js';
import {orders} from './plans.mjs';
import {currentRecipe} from './scenario.mjs';
import {Memory} from './score3-custody-fixture.mjs';

// Pure simulation: no browser, network, child processes, save repair, RNG
// patch, artificial income or shortcuts through a ranked wave. Compare all
// exact W1-to-final receipts to the same earned plan on the pinned product.
const baseline=process.env.KELP_ROSTER_BASE_DOCS,pin='5e85a75695709bbfe813554573c9994b985060d0c9d9796b485a391064a8604e';
assert(baseline&&resolve(baseline)!==resolve('docs'),'Supply separate sealed 1ab baseline docs');
const sw=await readFile(join(baseline,'sw.js'));
assert.equal(createHash('sha256').update(sw).digest('hex'),pin,'exact immutable before worker');
const [{Game:Prior},{LogBook:OldBook}]=await Promise.all(['game','storage'].map(name=>import(pathToFileURL(join(resolve(baseline),name+'.js')))));
const state=g=>structuredClone(g.s);
const bellDue=g=>g.s.bell&&g.s.enemies.some(e=>g.left(e)<(beasts[e.kind].boss?120:57));
function actions(g,h,queue){
 while(queue.length){
  const [fn,i,key]=queue[0],t=g.s.towers[i];
  if(fn==='build'&&t||fn==='upgrade'&&t&&rank(t)===4){queue.shift();continue}
  const ok=g[fn](i,key);assert.equal(h[fn](i,key),ok,[g.level.name,g.s.wave,fn,i,key].join('/'));
  if(!ok)break;queue.shift()
 }
}
function sail(g,h,chime,peek){
 assert(g.start()&&h.start());
 let peak=0,resumed=false;
 while(g.s.mode==='sail'){
  if(chime&&bellDue(g))assert(g.ring()&&h.ring());
  g.step();h.step();peak=Math.max(peak,g.s.enemies.length);
  if(peek&&g.s.tick===187&&g.s.mode==='sail'){
   const a=Game.restore(g.s),b=Prior.restore(h.s);
   assert(a&&b&&a.paused&&b.paused);assert.deepEqual(a.s,b.s);resumed=true;
  }
  assert(g.s.tick<10000);assert.equal(g.s.mode,h.s.mode)
 }
 assert.deepEqual(g.s,h.s,g.level.name+' result at wave '+g.s.receipt?.wave);return {peak,resumed}
}
function checkKeel(g,h,row){
 // Try every geometrically legal pad at the normal final, sustained entirely
 // by earlier earned cash and actual sell/refit rates.
 const result={solo:0,supported:0,probed:0};
 for(let i=0;i<g.level.pads.length;i++)for(const support of [false,true]){
  const a=Game.restore(g.s),b=Prior.restore(h.s);
  assert(a&&b);a.paused=b.paused=false;
  for(const [j,t] of a.s.towers.entries())if(t&&(!support||i===j))assert(a.sell(j)&&b.sell(j));
  const price=gear.keel.cost+gear.keel.price.reduce((n,m)=>n+m,0);
  if(support&&a.s.money<price){
   const sales=a.s.towers.map((t,j)=>[t,j]).filter(([t])=>t).sort((x,y)=>invested(x[0])-invested(y[0]));
   while(a.s.money<price&&sales.length>1){const [,j]=sales.shift();assert(a.sell(j)&&b.sell(j))}
  }
  if(a.s.money<price)continue;
  const stocked=a.build(i,'keel');assert.equal(b.build(i,'keel'),stocked);if(!stocked)continue;
  for(const j of [0,0,0])assert(a.upgrade(i,j)&&b.upgrade(i,j));
  assert(a.s.towers.every(t=>!t||t.type==='keel')===!support||support);
  assert(a.level.pads.every((_,j)=>!a.build(j,'keel')));
  sail(a,b,false,false);result.probed++;
  if(a.s.mode==='won'&&a.s.life===a.maxLife)result[support?'supported':'solo']++;
 }
 assert(result.probed>0,row+' no genuine paid maxed Keel configurations');
 return result
}
const modes=['classic','surge','tempest'],report=[];
const deepSamples=new Set([8,16,17]),shoreSamples=new Set([0,3,4]);
for(const mode of modes){
 const revision=normalScore(mode),disk=new Memory(),oldDisk=new Memory(),book=new LogBook(disk,false,true),oldBook=new OldBook(oldDisk,false,true);
 assert(book.select(mode,true,revision)&&oldBook.select(mode,true,revision));
 for(const id of journey) {
  const [notation,open,useChime]=currentRecipe(id,mode),q=orders(id,mode,[notation,open],levels[id].layout);
  const g=new Game(id,undefined,mode,{revision}),h=new Prior(id,undefined,mode,{revision});
  g.s.runId=h.s.runId='roster-equivalence-'+mode+'-'+id;
  assert(book.canPlay(id)&&oldBook.canPlay(id));
  const reportRow={id,ordinal:g.level.ordinal,mode,waves:0,peak:0,restores:0};
  while(g.s.mode==='plan'){
   actions(g,h,q);assert.deepEqual(g.s,h.s);
   if((deepSamples.has(id)||shoreSamples.has(id))&&g.s.wave===g.level.waves.length-1)
    reportRow.keel=checkKeel(g,h,[g.level.name,mode].join('/'));
   const {peak,resumed}=sail(g,h,useChime,g.s.wave===0||g.s.wave===g.level.waves.length-1);
   reportRow.waves++;reportRow.peak=Math.max(reportRow.peak,peak);reportRow.restores+=+resumed;
  }
  assert.equal(g.s.mode,'won',g.level.name+' '+mode+' did not finish');
  assert.equal(g.s.life,g.maxLife,g.level.name+' '+mode+' lost hearts');
  assert.equal(reportRow.waves,g.level.waves.length);assert(book.finish(g)&&oldBook.finish(h));
  assert.equal(book.stars[id],3);assert.deepEqual(book.stars,oldBook.stars);
  for(const k of ['towers','uid','money','life','receipt','layout','seed'])assert.deepEqual(book.wins.get(id)[k],oldBook.wins.get(id)[k]);
  const free=book.freeWatch(id),oldFree=oldBook.freeWatch(id);
  assert(free&&oldFree&&free.s.free&&oldFree.s.free);assert.equal(free.s.seed,oldFree.s.seed);
  assert.deepEqual(free.s.towers,g.s.towers);
  for(const k of ['towers','uid','money','life','layout','seed'])assert.deepEqual(free.s[k],oldFree.s[k]);
  assert.deepEqual(Game.restore(state(free))?.s,free.s);
  // Proof of actual earned lineage and six-wave equivalence uses a common
  // local identity only after the canonical Freeplay receipts were minted.
  // Play only the first wave here; the external release suite covers all six.
  const a=Game.restore(free.s),b=Prior.restore(oldFree.s);
  assert(a&&b);a.paused=b.paused=false;b.s.runId=a.s.runId;
  assert.equal(a.level.waves.length,6);assert.deepEqual(a.level.waves,b.level.waves);
  sail(a,b,useChime,true);reportRow.freeStart={seed:free.s.seed,towers:free.s.towers.filter(Boolean).length};
  report.push(reportRow);
  console.log(JSON.stringify(reportRow));
 }
}
assert.equal(report.length,72);
const rows=report.filter(r=>r.keel);
assert.equal(rows.length,18);
assert(rows.filter(r=>r.mode==='classic').every(r=>r.keel.solo>0));
assert(rows.filter(r=>r.mode==='tempest').every(r=>r.keel.solo===0&&r.keel.supported>0));
console.log(JSON.stringify({rankedFullHeart:72,waves:report.reduce((n,r)=>n+r.waves,0),
 earnedFreeplay:72,playedEarnedFreeplayWave1:72,keelScenarios:rows.length,
 keelPaidFinalProbes:rows.reduce((n,r)=>n+r.keel.probed,0),restores:report.reduce((n,r)=>n+r.restores,0)}));

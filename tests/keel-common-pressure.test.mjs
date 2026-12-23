import assert from'node:assert/strict';
import test from'node:test';
import{readFileSync}from'node:fs';
import{createHash}from'node:crypto';
import{Game}from'../docs/game.js';
import{beasts}from'../docs/catalog.js';
import{levels}from'../docs/levels.js';
import{keelDelay,keelPower}from'../docs/keel.js';
import{paidKeelAttempts}from'./keel-paid-aim-fixture.mjs';
import{currentRecipe,spend,sail,clone,currentCheckpoint}from'./scenario.mjs';
import{orders}from'./plans.mjs';
import{LogBook,KEY,runKey}from'../docs/storage.js';
import{Memory}from'./score3-custody-fixture.mjs';
import{pathToFileURL}from'node:url';import{resolve}from'node:path';
const table=JSON.parse(readFileSync(new URL('./keel-common-pressure-queues.json',import.meta.url),'utf8'));
const prior=JSON.parse(readFileSync(new URL('./keel-common-pressure-prior.json',import.meta.url),'utf8'));
const hash=s=>createHash('sha256').update(JSON.stringify(s)).digest('hex');
const modes=['classic','surge','tempest'],ids=table.map(x=>x.id);
const paid=id=>{
 const g=new Game(id,undefined,'tempest',{revision:3}),r=currentRecipe(id,'tempest'),q=orders(id,'tempest',r.slice(0,2),g.level.layout);
 while(g.s.wave<g.level.waves.length-1){spend(g,q);sail(g,r[2]);assert.equal(g.s.mode,'plan','earned '+id)}
 return {g,r};
};
test('exact reviewed twelve fresh Tempest finales; no other mode, Freeplay, prior wave, bounty, cap or historical queue changes',()=>{
 for(const mode of modes)for(let id=0;id<24;id++)for(const free of [false,true]){
  const a=new Game(id,undefined,mode,{revision:3,free,pressureV2:false}),b=new Game(id,undefined,mode,{revision:3,free}),proof=!free&&mode==='tempest'&&table.find(x=>x.id===id);
  if(!proof){assert.deepEqual(a.level.waves,b.level.waves);assert.equal(b.s.pressureV2,undefined);continue}
  assert.equal(b.s.pressureV2,1);assert.deepEqual(a.level.waves.slice(0,-1),b.level.waves.slice(0,-1));
  const old=a.level.waves.at(-1),fresh=b.level.waves.at(-1);
  assert.deepEqual(fresh.queue,proof.queue);assert.deepEqual(fresh.lanes,proof.lanes);assert.equal(fresh.scale,proof.newScale);assert.equal(fresh.swimmerSpeed,1.2);
  assert.equal(old.queue.length,proof.oldQueue);assert.equal(fresh.queue.length,proof.newQueue);
  const reward=w=>w.queue.reduce((n,q)=>n+beasts[q.kind].reward,0);assert.equal(reward(old),reward(fresh));assert.equal(reward(fresh),proof.newReward);
  assert.equal(old.pay,fresh.pay);assert.equal(a.level.waves.length,b.level.waves.length);
  assert.deepEqual(old.queue.filter(x=>beasts[x.kind].boss).map(x=>x.kind),fresh.queue.filter(x=>beasts[x.kind].boss).map(x=>x.kind));
  b.s.wave=b.level.waves.length-1;assert.equal(b.swimmerSpeed('f'),beasts.f.speed*1.2);assert.equal(b.swimmerSpeed('w'),beasts.w.speed);
  assert.equal(a.swimmerSpeed('f'),beasts.f.speed);assert.deepEqual(new Game(id,undefined,mode,{revision:3,free,pressureV2:false}).level.waves,a.level.waves);
 }
});
test('12 exact previous paid in-flight finals remain unmarked and reproduce state hashes through settlement',()=>{
 for(const row of prior.rows){const g=Game.restore(row.snapshot);assert(g);g.paused=false;assert.equal(g.s.pressureV2,undefined);assert.equal(g.swimmerSpeed('f'),beasts.f.speed);
  for(let j=0;j<40;j++)g.step();assert.equal(hash(g.s),row.after40);
  while(g.s.mode==='sail')g.step();assert.equal(hash(g.s),row.settled);assert.equal(g.s.mode,row.result);assert.equal(g.s.life,row.life)
 }
});
test('every affected paid no-Keel final has an unchanged legal full-heart plan and fresh movement survives exact cold snapshots',()=>{
 const baseSpeeds=Object.fromEntries(Object.entries(beasts).map(([k,b])=>[k,b.speed]));
 for(const id of ids){
  const {g,r}=paid(id);assert.equal(g.s.life,6);assert(g.start());let restores=0;
  while(g.s.mode==='sail'){
   if(r[2]&&g.s.bell&&g.s.enemies.some(e=>g.left(e)<(e.kind==='w'?150:62)))g.ring();
   g.step();
   if(g.s.mode==='sail'&&g.s.tick%90===0){const h=Game.restore(clone(g.s));assert(h);assert.deepEqual(h.s,g.s);restores++}
  }
  assert(restores>0);assert.equal(g.s.mode,'won','no-Keel '+id);assert.equal(g.s.life,6);assert(Game.restore(g.s));
 }
 assert.deepEqual(Object.fromEntries(Object.entries(beasts).map(([k,b])=>[k,b.speed])),baseSpeeds)
});
test('Tempest common apex pressure: every paid legal Auto/manual placement and both branches, rare solo clears not broad dominance',()=>{
 const counts={auto:{n:0,win:0,perfect:0},manual:{n:0,win:0,perfect:0}},ferry={n:0,win:0,perfect:0,best:0};
 for(let id=0;id<24;id++){
  const {g}=paid(id);for(const[i,t]of g.s.towers.entries())if(t)assert(g.sell(i));assert(g.s.money>=825);
  for(const i of g.s.towers.keys())for(const b of [0,1]){
   const a=Game.restore(g.s);a.paused=false;if(!a.build(i,'keel'))continue;for(const n of [0,b,b])assert(a.upgrade(i,n));
   assert.equal(keelDelay(a,a.s.towers[i]),54);assert.equal(keelPower(a,a.s.towers[i]),600);
   for(const {trial:z,manual} of paidKeelAttempts(a,i)){
    sail(z);
    const r=manual?counts.manual:counts.auto;r.n++;if(z.s.mode==='won'){r.win++;if(z.s.life===z.maxLife)r.perfect++}
    if(id===4){ferry.n++;if(z.s.mode==='won'){ferry.win++;if(z.s.life===z.maxLife)ferry.perfect++;ferry.best=Math.max(ferry.best,z.s.life)}}
   }
  }
 }
 console.log('common pursuit',JSON.stringify({counts,ferry}));
 assert.deepEqual(counts,{auto:{n:410,win:74,perfect:26},manual:{n:1608,win:232,perfect:98}});
 assert.deepEqual(ferry,{n:86,win:20,perfect:2,best:6});
});
test('fresh pursuit envelope is protected on rollback, prior runs remain exact and forward settled stars survive',async()=>{
 const row=prior.rows.find(x=>x.id===4),old=clone(row.snapshot),mode='tempest',id=4;
 const store=new Memory();store.setItem(KEY,JSON.stringify({schema:3,selected:mode,scoreRevision:3,charts:{[mode]:{coastScore:{stars:levels.map(l=>l.ordinal<levels[id].ordinal?3:0),last:id}}}}));
 const key=runKey(id,mode,false,3,old.layout);store.setItem(key,JSON.stringify({schema:4,state:old}));
 const b=new LogBook(store,false,true);assert(b.select(mode,true,3));assert.deepEqual(b.runs.get(id),old);
 const {g}=paid(id);assert(b.checkpoint(g,true));let bytes=store.getItem(key);assert.equal(JSON.parse(bytes).schema,7);
 const current=new LogBook(store,false,true);assert(current.select(mode,true,3));assert.deepEqual(current.runs.get(id),g.s);
 if(process.env.KELP_CADENCE_PRIOR_DOCS){
  const {LogBook:Old}=await import(pathToFileURL(resolve(process.env.KELP_CADENCE_PRIOR_DOCS,'storage.js')).href);const previous=new Old(store,false,true);assert(previous.select(mode,true,3));assert(previous.bad.has(key));assert.equal(previous.runs.has(id),false);assert.equal(store.getItem(key),bytes);
 }
 sail(g);assert.equal(g.s.mode,'won');assert(current.finish(g));const after=new LogBook(store,false,true);assert(after.select(mode,true,3));assert.equal(after.stars[id],3);assert.deepEqual(after.wins.get(id),g.s);const free=after.freeWatch(id);assert(free);assert.equal(free.s.pressureV2,undefined);assert.equal(free.level.waves.length,6)
});
test('Ferry legitimate marginal one-heart formation: both gates visible before all actual choices, five distinct paid clears still work',()=>{
 const base=currentCheckpoint(4,38,'tempest').game;assert.equal(base.s.life,1);assert.deepEqual(base.wave.lanes,[0,1]);
 const sold=Game.restore(base.s);sold.paused=false;for(const[i,t]of sold.s.towers.entries())if(t)assert(sold.sell(i));let n=0,win=0,auto=0;
 for(const i of sold.s.towers.keys())for(const b of [0,1]){
  const g=Game.restore(sold.s);g.paused=false;if(!g.build(i,'keel'))continue;for(const n of [0,b,b])assert(g.upgrade(i,n));
  for(const {trial:a,manual} of paidKeelAttempts(g,i)){
   sail(a);n++;if(a.s.mode==='won'){win++;if(!manual)auto++;assert.equal(a.s.life,1)}
  }
 }
 assert.deepEqual([n,win,auto],[86,2,0]);
 const plans=[[],
 [['build',7,'dart'],['upgrade',7,0],['upgrade',7,1],['upgrade',7,1],['build',8,'dart'],['upgrade',8,0],['upgrade',8,0],['upgrade',8,0]],
 [['sell',5],['build',5,'keel'],['upgrade',5,0],['upgrade',5,1],['upgrade',5,1],['build',7,'lens'],['upgrade',7,0],['upgrade',7,1],['upgrade',7,1]],
 [['sell',6],['build',6,'keel'],['upgrade',6,0],['upgrade',6,0],['upgrade',6,0],['sell',2],['build',2,'loom'],['upgrade',2,0],['upgrade',2,1],['upgrade',2,1],['build',7,'ram'],['upgrade',7,0],['upgrade',7,0],['upgrade',7,0],['build',8,'bomb']],
 [['sell',1],['build',1,'urchin'],['upgrade',1,0],['upgrade',1,1],['upgrade',1,1],['sell',2],['build',2,'dart'],['upgrade',2,0],['upgrade',2,0],['upgrade',2,0],['build',7,'dart'],['upgrade',7,0],['upgrade',7,1],['upgrade',7,1],['build',8,'urchin']]];
 for(const commands of plans){const g=Game.restore(base.s);g.paused=false;for(const [f,i,k]of commands)assert(g[f](i,k),[f,i,k]);sail(g);assert.equal(g.s.mode,'won');assert.equal(g.s.life,1);assert.equal(g.s.uses,base.s.uses)}
});
test('all affected paid Tempest finales retain varied practical defenses including Keel support and no-Keel tower combinations',()=>{
 let mixed=0,mixedWin=0,diverse=0,diverseWin=0,diversePerfect=0;const cases=[];
 for(const id of ids){const {g}=paid(id),families=new Set();assert.equal(g.s.life,g.maxLife);let m=0,mw=0,d=0,dw=0,dp=0;
  for(const i of g.s.towers.keys())for(const type of ['keel','dart','urchin','arc','kiln','shoal','bomb','lens','hook','kelp']){
   const a=Game.restore(g.s);a.paused=false;if(a.s.towers[i]&&!a.sell(i))continue;
   if(!a.build(i,type))continue;
   const up=[0,0,0].every(n=>a.upgrade(i,n));
   if(type==='keel'&&!up)continue;
   sail(a);if(type==='keel'){m++;if(a.s.mode==='won')mw++}
   else{d++;if(a.s.mode==='won'){dw++;if(a.s.life===a.maxLife){dp++;families.add(type)}}}
  }
  // Drydock's earned 196-shell reserve cannot fund a mastered Keel by
  // replacing only one tower. Exhibit an actual four-sale refit that
  // leaves three supporting towers and still wins the current finale.
  if(id===6){
   const a=Game.restore(g.s);a.paused=false;assert.equal(a.s.money,196);
   for(const i of [0,1,2,3])assert(a.sell(i));
   assert(a.build(0,'keel'));for(const b of [0,0,0])assert(a.upgrade(0,b));
   assert.equal(a.s.money,55);assert.equal(a.s.towers.filter(t=>t&&t.type!=='keel').length,3);
   let crests=0;a.emit=e=>{if(e.kind==='crest'&&e.index===0)crests++};
   sail(a);m++;assert.equal(a.s.mode,'won');assert.equal(a.s.life,a.maxLife);
   assert(crests>0&&a.s.towers[0].kills>0,'Keel must contribute to the paid defense');mw++;
  }
  assert(m>0,id+' must have a paid Keel support attempt');assert(mw>0,id+' must have a winning paid Keel support case');assert(families.size>=3,id+' diverse full-heart families');cases.push({id,m,mw,d,dw,dp,families:[...families]});mixed+=m;mixedWin+=mw;diverse+=d;diverseWin+=dw;diversePerfect+=dp;
 }
 console.log('paid pressure strategies',JSON.stringify({mixed,mixedWin,diverse,diverseWin,diversePerfect,cases}));
 assert.deepEqual({mixed,mixedWin,diverse,diverseWin,diversePerfect},{mixed:99,mixedWin:99,diverse:730,diverseWin:718,diversePerfect:701});
});

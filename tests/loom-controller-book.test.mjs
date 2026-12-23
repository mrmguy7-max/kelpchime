import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {Game} from '../docs/game.js';
import {LogBook,KEY,runKey} from '../docs/storage.js';
import {loomSide} from '../docs/loom-custody.js';
import {registeredLoomAtlas} from '../docs/loom-atlas.js';
import {openLoomDraft,loomDraftView} from '../docs/loom-controller.js';
import {COAST_SCORE} from '../docs/scores.js';
import {levels} from '../docs/levels.js';
const load=async f=>JSON.parse(await readFile(new URL(f,import.meta.url),'utf8'));
const census=await load('./loom-witnesses.json');
const ID=2,site=1,mode='classic',layout=levels[ID].layout,key=runKey(ID,mode,false,COAST_SCORE,layout);
const watchKey=runKey(ID,mode,true,COAST_SCORE,layout);
const copy=v=>JSON.parse(JSON.stringify(v));
class Memory{
 constructor(seed={}){this.values=new Map(Object.entries(seed))}
 get length(){return this.values.size}
 key(i){return [...this.values.keys()][i]??null}
 getItem(k){return this.values.get(k)??null}
 setItem(k,v){if(this.fail===k)throw Error('QuotaExceededError');this.values.set(k,String(v))}
 removeItem(k){if(this.keep!==k)this.values.delete(k)}
}
const ranks=(m=ID,p=site,n=0)=>census.evidence.find(x=>x.id===m).actions[1].pads[p].grades[n].anchors.map(q=>q.point);
const newGame=(m=ID)=>{
 const g=new Game(m,undefined,mode,{revision:COAST_SCORE});
 g.loomExperiment=registeredLoomAtlas(g.level);return g
};
const before=()=>{
 const stars=levels.map(l=>l.ordinal<levels[ID].ordinal?3:0);
 return new Memory({[KEY]:JSON.stringify({schema:3,selected:mode,scoreRevision:COAST_SCORE,
 charts:{classic:{coastScore:{last:ID,stars,passage:{version:1,through:null}}}},prefs:{muted:true}}),'qa-unrelated':'untouched'});
};
const open=(r,loom=true)=>new LogBook(r,false,true,loom);
test('24 exact registered maps decode and archived layout cannot silently adopt current bank',()=>{
 assert.equal(levels.filter(registeredLoomAtlas).length,24);
 for(const l of levels){
  const a=registeredLoomAtlas(l);
  assert(a.bank.length||a.moorings.length);
  assert.equal(a.id,l.id);
  assert.equal(registeredLoomAtlas({...l,routes:l.routes.slice()}),null);
 }
});
test('real Practice controller panel commits free exact anchor with legacy Cycle still present for unchanged old tower',()=>{
 const g=newGame(6);g.side={sandbox:true};g.s.money=0;
 const d=openLoomDraft(g,{index:7,type:'loom'},'build');
 assert.ok(d);
 assert.match(loomDraftView(g,d),/Cycle legal anchors/);
 assert.equal(d.apply().code,'incomplete');
 d.choose(ranks(6,7)[0]);assert.match(loomDraftView(g,d),/solid bank|mooring/);
 assert.equal(d.apply().code,'legal');
 assert.equal(g.s.money,0);assert.equal(g.s.towers[7].link,null);
 assert.equal(g.s.towers[7].loomV1.points.length,1);
 const q=newGame();assert.equal(q.build(site,'loom'),true);
 const prior=q.s.towers[site].link;assert.ok(Number.isSafeInteger(prior));
 const moved=openLoomDraft(q,{index:site},'move');moved.choose(ranks()[0]);moved.abort();
 assert.equal(q.s.towers[site].link,prior);assert.equal(q.s.towers[site].loomV1,undefined);
 assert(q.turn(site));assert.notEqual(q.s.towers[site].link,prior);
});
test('actual Book writes anchored side slot without rewriting exact legacy; old writer same run invalidates newer stale fork',()=>{
 const raw=before(),newer=open(raw),g=newGame();
 g.s.runId='qa-loom-predecessor-same-watch';
 assert(g.build(site,'loom'));assert(newer.checkpoint(g,true));
 const oldRaw=raw.getItem(key);assert(oldRaw);
 const original=JSON.parse(oldRaw).state;
 assert(Number.isSafeInteger(original.towers[site].link)&&!original.towers[site].loomV1);
 assert(g.setLoomAnchors(site,ranks()));
 assert(newer.checkpoint(g));
 assert.equal(raw.getItem(key),oldRaw);
 assert.equal(open(raw).state(ID,'runs',layout).towers[site].loomV1.points.length,1);
 assert.equal(open(raw,false).state(ID,'runs',layout).towers[site].loomV1,undefined);
 const prior=open(raw,false),change=Game.restore(original);
 assert(change.turn(site));assert(prior.checkpoint(change));
 assert.notEqual(raw.getItem(key),oldRaw);
 assert.equal(newer.checkpoint(g),false);assert(newer.conflicts.has(key));
 const recovered=open(raw);assert.equal(recovered.state(ID,'runs',layout).towers[site].link,change.s.towers[site].link);
 assert.equal(recovered.state(ID,'runs',layout).towers[site].loomV1,undefined);
 assert(raw.getItem(loomSide(key)),'invalidated fork remains physically preserved');
});
test('quota refusal keeps old bytes, no false saved report; progress reset clears all paid and experimental receipts',()=>{
 const raw=before(),book=open(raw),g=newGame();
 g.s.runId='qa-loom-quota';
 assert(g.build(site,'loom'));assert(book.checkpoint(g,true));const first=raw.getItem(key);
 assert(g.setLoomAnchors(site,ranks()));
 raw.fail=loomSide(key);
 assert.equal(book.checkpoint(g),false);assert.equal(raw.getItem(key),first);
 assert.equal(raw.getItem(loomSide(key)),null);
 assert.equal(book.watchSaved(g),false);delete raw.fail;
 assert(book.checkpoint(g));assert.equal(book.watchSaved(g),true);
 assert(book.resetProgress());assert.equal(raw.getItem(loomSide(key)),null);assert.equal(raw.getItem(key),null);
 assert.equal(raw.getItem('qa-unrelated'),'untouched');
});
function finishReal(g){
 assert(g.start());
 for(let n=0;n<12000&&g.s.mode==='sail';n++){
  if(g.s.enemies.some(e=>g.left(e)<70))g.ring();
  g.step()
 }
 return g.s.mode==='won'
}
function finale(name,custom,beforeStart=null){
 const g=newGame();g.s.runId=name;g.s.money=9000; // synthetic finale budget, provision all placements; actual fees and score still apply
 g.s.wave=g.level.waves.length-1; // seeded at actual final wave; no claim earlier paid wins
 const after=g.s.wave;
 g.s.receipt={wave:after,bounty:0,award:g.clearPay(after-1),interest:0,balance:g.s.money};
 for(let i=0;i<g.level.pads.length;i++){
  const type=i===site?'loom':g.open.includes('lens')?'lens':'bomb';
  assert(g.build(i,type,i===site&&custom?{anchors:ranks()}:undefined));
  assert(g.upgrade(i,0));assert(g.upgrade(i,1,i===site&&custom?ranks(ID,site,3):undefined));
  assert(g.upgrade(i,1,i===site&&custom?ranks(ID,site,5):undefined));
 }
 beforeStart?.(g);
 assert(finishReal(g),name+' must actually win the final wave');
 return g
}
test('actual paid final result credits once, preserves older physical victory and follows correct new Freeplay parent',()=>{
 const r=before(),baseline=open(r,false),old=finale('qa-loom-original-paid',false);
 assert(baseline.finish(old));
 const saved=JSON.parse(r.getItem(KEY)).charts.classic.coastScore.coastWins[ID];
 const stage=open(r),custom=finale('qa-loom-new-paid',true);
 assert(stage.finish(custom));assert(stage.credited(custom));
 const phys=JSON.parse(r.getItem(KEY)).charts.classic.coastScore;
 assert.deepEqual(phys.coastWins[ID],saved);assert.equal(phys.loomWinsV1[ID].win.runId,custom.s.runId);
 assert.equal(open(r,false).state(ID,'wins',layout).runId,old.s.runId);
 const resumed=open(r);
 assert.equal(resumed.state(ID,'wins',layout).runId,custom.s.runId);
 const f=resumed.freeWatch(ID,undefined,false,layout);
 assert(f?.s.free&&f.s.towers[site].loomV1&&f.loomExperiment);
 assert.equal(JSON.parse(JSON.parse(r.getItem(loomSide(watchKey))).slot).campaignRunId,custom.s.runId);
 assert.equal(open(r).state(ID,'freeRuns',layout).runId,f.s.runId);
 assert.equal(open(r,false).state(ID,'freeRuns',layout),undefined);
});

test('old-edition same-island paid replay never erases earned credit or stalls a cold returning reader',()=>{
 const r=before(),old=finale('qa-loom-old-before-newer',false);
 const oldBook=open(r,false);assert(oldBook.finish(old));
 const treated=open(r),custom=finale('qa-loom-new-warmed',true);
 assert(treated.finish(custom));const stars=treated.stars[ID];
 const stableRoot=r.getItem(KEY);
 assert(treated.finish(custom));assert.equal(r.getItem(KEY),stableRoot,'confirmation retry cannot award twice or mutate receipt');
 const olderReplay=finale('qa-loom-old-replay',false),predecessor=open(r,false);
 assert(predecessor.finish(olderReplay));
 const reopened=open(r),data=JSON.parse(r.getItem(KEY)).charts.classic.coastScore;
 assert.equal(data.loomWinsV1[ID].win.runId,custom.s.runId,'kept experimental result still exists, it is not silently erased');
 assert.equal(reopened.stars[ID],stars);
 assert.equal(reopened.state(ID,'wins',layout).runId,olderReplay.s.runId,'uses actual latest valid, not stale Loom overlay');
 assert.equal(reopened.conflict(ID,false,layout),false);
 const free=reopened.freeWatch(ID,undefined,false,layout);
 assert(free?.s.free);assert.equal(free.s.towers[site].loomV1,undefined,'never resurrects older Loom setup into the new legacy victory');
});

test('failed Loom housekeeping after a durable win neither reopens the final wave nor creates a false conflict',()=>{
 const r=before(),old=finale('qa-old-cleanup-before',false),ob=open(r,false);
 assert(ob.finish(old));
 const g=finale('qa-custom-failed-cleanup',true),b=open(r);
 r.keep=loomSide(key);
 assert(b.finish(g));assert(b.credited(g));assert(r.getItem(loomSide(key)));
 assert.equal(open(r).state(ID,'runs',layout),undefined);
 const raw=r.getItem(KEY);
 assert(b.finish(g));assert.equal(r.getItem(KEY),raw);
 assert.equal(b.conflict(ID,false,layout),false);
 delete r.keep;
 assert(b.finish(g));assert.equal(r.getItem(loomSide(key)),null);
});

test('all three difficulties own separate Loom watch keys; sandbox writes nothing into ranked Book',()=>{
 const r=before();
 const root=JSON.parse(r.getItem(KEY)),classic=root.charts.classic;
 root.charts.surge=copy(classic);root.charts.tempest=copy(classic);r.setItem(KEY,JSON.stringify(root));
 const alt=open(r);
 for(const m of ['classic','surge','tempest']){
  assert(alt.select(m,false,COAST_SCORE));
  const g=new Game(ID,undefined,m,{revision:COAST_SCORE});g.loomExperiment=registeredLoomAtlas(g.level);
  g.s.runId='qa-mode-'+m;assert(g.build(site,'loom',{anchors:ranks()}));
  assert(alt.checkpoint(g,true));assert(alt.watchSaved(g));
  const key=runKey(ID,m,false,COAST_SCORE,g.s.layout);
  assert.equal(r.getItem(key),null);
  const hold=JSON.parse(r.getItem(loomSide(key)));
  assert.equal(JSON.parse(hold.slot).state.difficulty,m);
 }
 for(const m of ['classic','surge','tempest']){
  const book=open(r);assert(book.select(m,false,COAST_SCORE));
  assert.equal(book.state(ID,'runs',layout).runId,'qa-mode-'+m);
  assert.equal(book.state(ID,'wins',layout),undefined);
 }
 const sandbox=newGame(6),money=sandbox.s.money;sandbox.side={sandbox:true};
 assert(sandbox.build(7,'loom',{anchors:ranks(6,7)}));assert.equal(sandbox.s.money,money);
 const last=r.length;assert.equal(alt.checkpoint(sandbox),false);assert.equal(r.length,last)
});

// Custody regressions adapted from an independent b859 review. Observe closed
// generation bytes, not the former collision-prone run-ID naming convention.
const migrateKeys=(raw,base=key)=>[...raw.values.keys()].filter(k=>k.startsWith(loomSide(base)+'.saved.'));
const cycleLegacy=(raw)=>{
 const predecessor=open(raw,false),change=Game.restore(predecessor.state(ID,'runs',layout));
 assert(change.turn(site));assert(predecessor.checkpoint(change));return raw.getItem(key)
};
const reAnchor=(raw)=>{
 const current=open(raw),s=current.state(ID,'runs',layout);
 const g=Game.restore(s); assert(g);
 g.loomExperiment=registeredLoomAtlas(g.level);assert(g.setLoomAnchors(site,ranks()));
 return [current,g]
};
function setupFork(){
 const raw=before(),first=open(raw),g=newGame();
 g.s.runId='qa-loom-repeat-archive';assert(g.build(site,'loom'));assert(first.checkpoint(g,true));
 assert(g.setLoomAnchors(site,ranks()));assert(first.checkpoint(g));
 return raw
}
test('twice cycling an old same-run watch allows fresh reanchors without mutating either archived version',()=>{
 const raw=setupFork(),firstFork=raw.getItem(loomSide(key));
 const older1=cycleLegacy(raw),[b1,g1]=reAnchor(raw);assert(b1.checkpoint(g1));
 assert.equal(raw.getItem(key),older1);
 const keys=migrateKeys(raw);assert.equal(keys.length,1);assert.equal(raw.getItem(keys[0]),firstFork);
 const secondFork=raw.getItem(loomSide(key));assert.notEqual(secondFork,firstFork);
 const older2=cycleLegacy(raw),[b2,g2]=reAnchor(raw);assert(b2.checkpoint(g2));assert(b2.watchSaved(g2));
 assert.equal(raw.getItem(key),older2);
 assert.equal(open(raw,false).state(ID,'runs',layout).towers[site].loomV1,undefined);
 assert(open(raw).state(ID,'runs',layout).towers[site].loomV1);
 assert.deepEqual(migrateKeys(raw).map(k=>raw.getItem(k)),[firstFork,secondFork]);
 assert.equal(b2.conflict(ID,false,layout),false)
});
test('closed generations deduplicate across gaps; at the archive bound no old bytes or ordinary progress are removed',()=>{
 const raw=setupFork(),side=loomSide(key),prior=raw.getItem(side),older=cycleLegacy(raw);
 raw.setItem(side+'.saved.v2-61',prior);
 const [b1,g1]=reAnchor(raw);assert(b1.checkpoint(g1));assert.deepEqual(migrateKeys(raw),[side+'.saved.v2-61']);
 assert.equal(raw.getItem(key),older);
 const physical=cycleLegacy(raw),replaced=raw.getItem(side);
 for(let i=0;i<64;i++)if(i!==61)raw.setItem(side+'.saved.v2-'+i,'distinct immutable generation '+i);
 const snapshot=[...raw.values.entries()];
 const [b2,g2]=reAnchor(raw);assert.equal(b2.checkpoint(g2),false);assert.equal(b2.watchSaved(g2),false);
 assert.deepEqual([...raw.values.entries()],snapshot);assert.equal(raw.getItem(side),replaced);assert.equal(raw.getItem(key),physical);
 const fallback=open(raw);assert.equal(fallback.readFailure,false);
 assert.equal(fallback.state(ID,'runs',layout).towers[site].loomV1,undefined);
 assert(fallback.resetProgress());assert.equal(raw.getItem('qa-unrelated'),'untouched');
 assert.equal(raw.getItem(side),null);assert.equal(migrateKeys(raw).length,0)
});
test('archive quota failure preserves the last closed generation until a verified retry writes the new one',()=>{
 const raw=setupFork(),side=loomSide(key),prior=raw.getItem(side),old=cycleLegacy(raw);
 raw.fail=side+'.saved.v2-0';
 const [book,g]=reAnchor(raw);assert.equal(book.checkpoint(g),false);assert.equal(book.watchSaved(g),false);
 assert.equal(raw.getItem(side),prior);assert.equal(raw.getItem(key),old);
 delete raw.fail;assert(book.checkpoint(g));assert.equal(raw.getItem(side+'.saved.v2-0'),prior);
 assert.equal(raw.getItem(key),old)
});
test('after selling the only custom Freeplay Loom two saves and a cold reopen retain the real paid parent and untouched predecessor',()=>{
 const raw=before(),prev=open(raw,false),old=finale('qa-old-free-parent',false);assert(prev.finish(old));
 const oldFree=prev.freeWatch(ID,undefined,false,layout),physical=raw.getItem(watchKey),root=JSON.parse(raw.getItem(KEY));
 assert(oldFree&&physical);
 const b=open(raw),custom=finale('qa-modern-free-parent',true);assert(b.finish(custom));
 const f=b.freeWatch(ID,undefined,false,layout);assert(f?.s.towers[site].loomV1);
 assert(f.sell(site));assert(b.checkpoint(f));assert(b.watchSaved(f));
 assert.equal(raw.getItem(watchKey),physical);
 const c=open(raw),f2=c.freeWatch(ID,undefined,false,layout);assert.equal(f2?.s.runId,f.s.runId);
 assert.equal(f2.s.towers[site],null);assert(c.checkpoint(f2));
 const watch=JSON.parse(JSON.parse(raw.getItem(loomSide(watchKey))).slot);
 assert.equal(watch.campaignRunId,custom.s.runId);assert.equal(raw.getItem(watchKey),physical);
 assert.equal(open(raw,false).state(ID,'freeRuns',layout).runId,oldFree.s.runId);
 assert.deepEqual(JSON.parse(raw.getItem(KEY)).charts.classic.coastScore.coastWins[ID],root.charts.classic.coastScore.coastWins[ID])
});
test('selling before a paid result still settles the owned campaign fork without retiring the physical predecessor',()=>{
 const raw=before(),prev=open(raw,false),old=finale('qa-before-sold-parent',false);assert(prev.finish(old));
 const book=open(raw),purchased=finale('qa-awarded-sold-parent',true,(g)=>{
  assert(book.checkpoint(g,true));assert(g.sell(site));assert(book.checkpoint(g))
 });
 const keeperBefore=JSON.parse(raw.getItem(KEY)),pre=keeperBefore.charts.classic.coastScore.coastWins[ID];
 assert(book.finish(purchased));assert(book.credited(purchased));
 const keeper=JSON.parse(raw.getItem(KEY));assert.deepEqual(keeper.charts.classic.coastScore.coastWins[ID],pre);
 const cold=open(raw);assert.equal(cold.state(ID,'wins',layout).runId,purchased.s.runId);
 const f=cold.freeWatch(ID,undefined,false,layout);assert(f?.s.free);assert.equal(f.s.towers[site],null);
 assert.equal(JSON.parse(JSON.parse(raw.getItem(loomSide(watchKey))).slot).campaignRunId,purchased.s.runId)
});
test('malformed v1 and v2 side payloads cannot hide valid exact ordinary state or reset its bytes',()=>{
 for(const version of [1,2]){
  const raw=before(),book=open(raw),g=newGame();g.s.runId='qa-fallback';
  assert(g.build(site,'loom'));assert(book.checkpoint(g,true));const physical=raw.getItem(key);
  const bad=JSON.parse(physical);bad.state.towers={unexpected:true};
  const malformed=JSON.stringify({v:version,before:physical,paid:null,slot:JSON.stringify(bad)});
  raw.setItem(loomSide(key),malformed);const cold=open(raw);
  assert.equal(cold.readFailure,false);assert.equal(cold.state(ID,'runs',layout).runId,g.s.runId);
  assert.equal(raw.getItem(key),physical);assert.equal(raw.getItem(loomSide(key)),malformed);
 }
});
test('a compatible old v1 side still reopens exactly; malformed paid overlay records do not hide legitimate wins',()=>{
 const raw=setupFork(),side=loomSide(key),record=JSON.parse(raw.getItem(side));record.v=1;
 raw.setItem(side,JSON.stringify(record));
 assert(open(raw).state(ID,'runs',layout).towers[site].loomV1);
 const other=before(),ordinary=finale('qa-valid-ordinary-win',false);assert(open(other,false).finish(ordinary));
 const snapshot=JSON.parse(other.getItem(KEY)),c=snapshot.charts.classic.coastScore;
 c.loomWinsV1={[ID]:null};other.setItem(KEY,JSON.stringify(snapshot));
 const cold=open(other);assert.equal(cold.readFailure,false);
 assert.equal(cold.state(ID,'wins',layout).runId,ordinary.s.runId);
 assert.deepEqual(JSON.parse(other.getItem(KEY)).charts.classic.coastScore.loomWinsV1,c.loomWinsV1)
});

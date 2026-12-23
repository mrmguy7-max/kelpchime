import test from 'node:test';
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {Game as LiveGame,rank} from '../docs/game.js';
import {Game,levels,checkpoint,orders} from './stock-geometry.mjs';
import {gear,beasts} from '../docs/catalog.js';
import {levels as latest} from '../docs/levels.js';
import {fireKeel,keelBuy,keelDelay,keelOutlets,keelPosition} from '../docs/keel.js';
import {LogBook,KEY,runKey} from '../docs/storage.js';
import {oldKeelKey} from '../docs/keel-custody.js';
import {pathToFileURL} from 'node:url';
const baseline=process.env.KEEL_BASELINE;
const LegacyBook=baseline?(await import(pathToFileURL(baseline+'/docs/storage.js'))).LogBook:null;
import {clone,sail,spend} from './scenario.mjs';

const modes=['classic','surge','tempest'],cost=825;
const regionEnds=new Set([3,7,11,17]);
const depth=(g,i,b=0)=>{
 assert(g.build(i,'keel'));
 [0,b,b].forEach(n=>assert(g.upgrade(i,n)));
 assert.equal(rank(g.s.towers[i]),4)
};
function earned(id,mode='classic'){
 const {game:g}=checkpoint(id,levels[id].waves.length,mode);
 for(const [i,t]of g.s.towers.entries())if(t)assert(g.sell(i));
 assert(g.s.money>=cost,'legitimate wallet at '+g.level.name+' was '+g.s.money);
 return g
}
class Store {
 m=new Map();
 getItem(k){return this.m.get(k)??null}
 setItem(k,v){this.m.set(k,v)}
 removeItem(k){this.m.delete(k)}
}
function prepareBook(g){
 const disk=new Store(),id=g.s.id;
 disk.setItem(KEY,JSON.stringify({schema:3,prefs:{muted:true},selected:g.s.difficulty,charts:{
  [g.s.difficulty]:{last:id,stars:levels.map(l=>l.ordinal<g.level.ordinal?3:0)}}}));
 return {disk,book:new LogBook(disk)}
}

test('wave, one-per-watch, reachable and paid gates; four earned ranks',()=>{
 const {game:early}=checkpoint(0,6);
 assert(!early.open.includes('keel'));
 assert(!early.build(0,'keel'));
 const g=earned(4),a=g.s.money;
 assert(g.open.includes('keel'));
 assert(!keelBuy(g,0));assert(!g.build(0,'keel'));
 assert(g.build(1,'keel'));assert.equal(g.s.money,a-235);
 assert(!g.build(2,'keel'));assert.equal(g.s.money,a-235);
 assert(g.upgrade(1,0));assert.equal(g.s.money,a-320);
 assert(g.upgrade(1,1));assert.equal(g.s.money,a-440);
 assert(g.upgrade(1,1));assert.equal(g.s.money,a-825);
 assert(!g.upgrade(1,1));
 const short=new Game(4);short.s.wave=11;short.s.money=234;
 assert(!short.build(1,'keel'));
 const {game:start}=checkpoint(0,12);
 for(const [i,t]of start.s.towers.entries())if(t)assert(start.sell(i));
 const available=start.s.money;
 assert(available<825,'documented no subsidy');
 const i=start.s.towers.findIndex((_,p)=>keelBuy(start,p));
 assert(start.build(i,'keel'));assert(start.upgrade(i,0));assert(start.upgrade(i,0));
 assert(!start.upgrade(i,0));assert.equal(start.s.money,available-440);
 assert(start.start());assert(!start.upgrade(i,0));assert(!start.sell(i));assert(!start.build(i,'keel'));
});

test('a tick-level snapshot preserves active outlet progress and retry reloads its paid plan',()=>{
 const g=earned(22,'tempest'),i=g.s.towers.findIndex((_,i)=>keelBuy(g,i)&&keelOutlets(g,i,{grade:4}).length===2);
 assert(i>=0);depth(g,i,1);
 const {disk,book}=prepareBook(g),key=runKey(g.s.id,g.s.difficulty);
 assert(book.checkpoint(g));
 const paid=g.s.money;
 assert(g.start());
 while(!g.s.towers[i].crest?.some(p=>p.cursor!==null&&p.seen.length)){g.step();assert(g.s.mode==='sail'&&g.s.tick<3000)}
 assert(book.checkpoint(g));
 const snapshot=clone(g.s);
 const raw=disk.getItem(oldKeelKey(key)),side=JSON.parse(raw);
 assert.equal(JSON.parse(side.text).schema,5);
 assert.equal(disk.getItem(key),null);
 if(LegacyBook)assert.equal(new LegacyBook(disk).runs.has(g.s.id),false,'prior release cannot misplay an incompatible watch');
 assert.equal(disk.getItem(oldKeelKey(key)),raw);
 const resumed=Game.restore(new LogBook(disk).runs.get(g.s.id));
 assert(resumed?.paused);assert.deepEqual(resumed.s,snapshot);
 resumed.paused=false;
 for(let n=0;n<40;n++){g.step();resumed.step();assert.deepEqual(resumed.s,g.s)}
 while(g.s.mode==='sail'){g.step();resumed.step()}
 assert.deepEqual(resumed.s,g.s);assert.equal(g.s.mode,'lost');assert(book.checkpoint(g));
 const wreck=Game.restore(new LogBook(disk).runs.get(g.s.id));
 assert(wreck.retry());assert.equal(wreck.s.money,paid);
 assert.equal(wreck.s.towers[i].grade,5);assert.equal(wreck.s.towers[i].crest,undefined);
 assert(book.checkpoint(wreck));assert.equal(new LogBook(disk).runs.get(g.s.id).mode,'plan');
 const corrupt=clone(snapshot);
 corrupt.towers[i].crest[0].cursor=100000;
 assert.equal(Game.restore(corrupt),null);
 const debt=clone(snapshot);
 debt.towers[i].crest[0].seen=[1023,1023];
 assert.equal(Game.restore(debt),null);
 const phantom=clone(snapshot);
 phantom.towers[i].grade=4;
 assert.equal(Game.restore(phantom),null);
});

test('a legitimate campaign win with Keel keeps its slot across older readers and starts a fresh encore',()=>{
 const g=earned(4),i=1;depth(g,i);
 const {disk,book}=prepareBook(g);
 assert(book.checkpoint(g));sail(g);assert.equal(g.s.mode,'won');
 assert(book.finish(g));
 const keeper=disk.getItem(KEY);
 assert.equal(JSON.parse(keeper).schema,3);
 assert.equal(JSON.parse(keeper).charts.classic.keelWins[g.s.id].win.runId,g.s.runId);
 assert.equal(JSON.parse(keeper).charts.classic.wins?.[g.s.id],undefined);
 if(LegacyBook){
   const previous=new LegacyBook(disk);
   assert.equal(previous.wins.has(g.s.id),false);assert(previous.save());
 }
 assert.equal(JSON.parse(disk.getItem(KEY)).charts.classic.keelWins[g.s.id].win.runId,g.s.runId);
 const fresh=new LogBook(disk),encore=fresh.freeWatch(g.s.id);
 assert(encore?.s.free&&encore.open.includes('keel'));
 assert.equal(encore.s.towers[i].grade,4);assert.equal(encore.s.towers[i].crest,undefined);
 assert.equal(encore.s.money,g.s.money);assert.equal(encore.s.life,g.s.life);
 assert.equal(fresh.wins.get(g.s.id).runId,g.s.runId)
});

test('single crest cannot hit the same swimmer twice, cross a dry lane, or displace a swimmer',()=>{
 const g=earned(20),i=g.s.towers.findIndex((_,i)=>keelBuy(g,i)&&keelOutlets(g,i,{grade:4}).length===2);
 assert(i>=0);depth(g,i);
 const t=g.s.towers[i],out=keelOutlets(g,i,t);
 assert.equal(out.length,2);
 for(const q of out)for(let d=Math.ceil(q.start);d<q.end;d++){
  const p=g.level.routes[q.lane].samples[d],a=g.level.pads[i];
  assert(Math.hypot(p.x-a.x,p.y-a.y)<=175+1e-8)
 }
 const touched=[],original=[];
 const units=[];
 for(const q of out)for(let j=0;j<45;j++){
  const p=g.spawn('h',q.lane,q.start+15+(j%5)/4);
  p.hp=p.max=100000;
  units.push(p);original.push(clone(p))
 }
 assert(settled());
 function settled(){
  // Inspect just the crest pass: no other towers, movement or spawn queue.
  assert(g.start());
  for(let n=1;n<20;n++){
   g.s.tick=n;
   fireKeel(g,t,i,units,p=>touched.push(p.id));
  }
  return true
 }
 assert.equal(touched.length,28);
 assert.equal(new Set(touched).size,28);
 assert.deepEqual(units,original);
 assert.deepEqual(t.crest.map(p=>p.next),[31,31]);
 // Tempest pressure delay is deliberate. No fast-site multiplier.
 assert.deepEqual(modes.map(mode=>keelDelay(new Game(20,undefined,mode),t)),[30,64,108]);
});

test('reservoir pressure is protected by downstream planning, frozen until the next wave',()=>{
 const {game:g}=checkpoint(11,20,'surge');
 for(const [i,t]of g.s.towers.entries())if(t)g.sell(i);
 assert(g.level.open.includes('kiln'));
 let i,j,paths,trail;
 for(i=0;i<g.s.towers.length;i++){
   if(!g.build(i,'kiln'))continue;
   [0,1,1].forEach(b=>assert(g.upgrade(i,b)));
   for(j=0;j<g.s.towers.length;j++){
    if(i===j||!keelBuy(g,j))continue;
    trail=g.level.routes.map(r=>r.samples.findLastIndex(p=>Math.hypot(p.x-g.level.pads[i].x,p.y-g.level.pads[i].y)<=gear.kiln.levels[5].range)+17);
    paths=keelOutlets(g,j,{grade:4});if(paths.some(q=>q.start>=trail[q.lane]&&trail[q.lane]>30))break
   }
   if(j<g.s.towers.length)break;
   g.sell(i)
 }
 assert(i<g.s.towers.length&&j<g.s.towers.length);
 depth(g,j);const t=g.s.towers[j],before=keelOutlets(g,j,t);
 for(const q of before){
  assert(q.start>=trail[q.lane], 'native crest cannot dry out the pressure tank upstream');
  for(let lane=0;lane<g.level.routes.length;lane++)if(lane!==q.lane)
    for(const d of q.shared[lane]?.keys()||[])assert(d>=trail[lane]);
 }
 assert(g.start());assert(g.sell(i)); // no re-aiming a charged stroke mid-wave
 assert.deepEqual(keelOutlets(g,j,t),before);
 g.step();
 assert(Game.restore(clone(g.s)));
});

test('rank progression spans earned waves without a subsidy or mandatory Keel',()=>{
 const {game:g}=checkpoint(11,12,'classic',orders(11).slice(0,8));
 const base=Game.restore(g.s),i=2;
 assert.equal(g.s.money,375);
 assert(g.build(i,'keel'));assert.equal(g.s.money,140);
 const ranks=[12],receipts=[];
 while(g.s.mode==='plan'){
  if(g.s.wave!==11&&rank(g.s.towers[i])<4&&g.upgrade(i,0))ranks.push(g.s.wave+1);
  assert(Game.restore(g.s));sail(g);receipts.push(g.s.receipt.wave)
 }
 assert.deepEqual(ranks,[12,13,14,16]);assert.equal(g.s.life,6);
 assert.deepEqual(receipts,Array.from({length:9},(_,i)=>12+i));
 // The rest of the same legitimate watch also works without the new tower.
 const standard=orders(11).slice(8);
 while(base.s.mode==='plan'){spend(base,standard);sail(base)}
 assert.equal(base.s.mode,'won');assert.equal(base.s.life,6)
});

test('a pressured mixed defense retains its actual vent cadence and charges',()=>{
 const g=earned(11,'surge');
 const buy=(i,k,branch,top=false)=>{assert(g.build(i,k));assert(g.upgrade(i,0));assert(g.upgrade(i,branch));if(top)assert(g.upgrade(i,branch))};
 buy(2,'dart',0);buy(3,'kelp',1);buy(0,'kiln',1,true);
 const a=Game.restore(g.s),control=[],added=[];
 const vents=(room,rows)=>e=>{
  if(e.kind==='shot'&&e.type==='kiln')rows.push([room.s.tick,e.targets.length,room.s.towers[0].charge]);
 };
 a.emit=vents(a,control);sail(a);
 depth(g,6);let crests=0;
 g.emit=e=>{if(e.kind==='crest')crests++;vents(g,added)(e)};
 sail(g);
 assert(control.length>8&&crests>0);
 assert.deepEqual(added,control);
 assert.equal(g.s.life,a.s.life);
});

test('two outlets have bounded per-tick work and sustain the hard recharge limit in a crowd',()=>{
 const g=earned(22),i=g.s.towers.findIndex((_,p)=>keelBuy(g,p)&&keelOutlets(g,p,{grade:4}).length===2);
 assert(i>=0);depth(g,i);
 const proof=keelOutlets(g,i,g.s.towers[i]);
 for(const [c,q]of proof.entries())for(let n=0;n<100;n++)g.spawn('h',q.lane,q.start+6+n*(0.035+c*.009));
 const t=g.s.towers[i],units=g.s.enemies;
 let calls=0,hits=0;const left=g.left.bind(g);
 g.left=e=>{calls++;return left(e)};
 assert(g.start());
 for(let n=1;n<=40;n++){
   calls=0;hits=0;g.s.tick=n;
   fireKeel(g,t,i,units,()=>hits++);
   assert(calls<=400,'checks bounded by 2 × crowd');
   assert(hits<=28,'contacts bounded by 2 × live-crest cap')
 }
});

for(const [source,games,Class] of [['stock',levels,Game],['latest',latest,LiveGame]])test(source+' true whole-wave balance: equal mechanics on all 24 finales, no other tower or bell',()=>{
 const budgetStart=performance.now(),found=[[],[],[]],wins=[0,0,0],known=[0,0,0],counts=[0,0,0],exempt=[0,0,0],bossFree=[0,0,0],bossFreeWins=[0,0,0],bossFreePads=[0,0,0],noOutlet=[0,0,0],bossFreeNoOutlet=[0,0,0];
 for(const l of games){
  if(l.fixture)continue;
  const results=[];
  for(const [modeIndex,mode]of modes.entries()){
   let win=false,pads=0,won=0;
   for(const i of l.pads.keys()){
    // Separate power measurement from earning; the independent test above
    // uses the real opening economy and does not invent this counter.
    const g=new Class(l.id,undefined,mode);
    g.s.wave=g.level.waves.length-1;
    g.s.money=cost;
    if(!keelBuy(g,i)){
     assert.deepEqual(keelOutlets(g,i,{grade:0}),[],'otherwise-eligible stand must have a physical outlet');
     if(!regionEnds.has(l.id))noOutlet[modeIndex]++;
     if(!g.level.waves.at(-1).queue.some(q=>beasts[q.kind].boss))bossFreeNoOutlet[modeIndex]++;
     continue
    }
    depth(g,i);pads++;
    assert.equal(g.s.money,0);
    sail(g);
    assert(g.s.towers.filter(Boolean).length===1&&g.s.uses===0);
    if(g.s.mode==='won'){win=true;won++}
   }
   if(regionEnds.has(l.id)){if(win)exempt[modeIndex]++}
   else{
    known[modeIndex]+=pads;wins[modeIndex]+=won;
    if(win)counts[modeIndex]++;
   }
   if(!l.waves.at(-1).queue.some(q=>beasts[q.kind].boss)){
    bossFreePads[modeIndex]+=pads;bossFreeWins[modeIndex]+=won;if(win)bossFree[modeIndex]++
   }
   if(win)found[modeIndex].push(l.name);
   results.push(won+'/'+pads);
  }
  // The new Breakwater creates a few genuinely strong outlets on its
  // deeper routes, not a global power change or a free purchase.
  if(source==='latest'&&l.id===19&&l.layout==='portrait-coast-v1')
   assert.deepEqual(results,['5/13','3/13','0/13']);
  console.log(l.name.padEnd(20),...results);
 }
 // Keep the exact archived proof, but count the actual authored current
 // sites (Gullhook and Drydock added legal pads). This still requires all of
 // those sites to have been exercised, as well as the win mix below.
 const byMode=fn=>modes.map(mode=>games.filter(l=>!l.fixture&&fn(l,mode)).reduce((n,l)=>n+l.pads.length,0));
 if(source==='stock')assert.deepEqual(known,[163,163,163]);
 else {
  assert.deepEqual(known.map((n,i)=>n+noOutlet[i]),byMode(l=>!regionEnds.has(l.id)));
  assert(known.every((n,i)=>n>Math.floor((n+noOutlet[i])*.9)),'qualified outlets must retain coverage across the campaign')
 }
 if(source==='stock')assert.deepEqual(wins,[112,54,0]);
 const nativeBreakwater=source==='latest'&&games[19].layout==='portrait-coast-v1';
 assert.deepEqual(counts,[20,nativeBreakwater?11:10,0]);
 assert.deepEqual(exempt,[3,2,0]);
 assert.deepEqual(bossFree,[4,4,0]);
 if(source==='stock')assert.deepEqual(bossFreePads,[29,29,29]);
 else assert.deepEqual(bossFreePads.map((n,i)=>n+bossFreeNoOutlet[i]),byMode((l,mode)=>
   !new Class(l.id,undefined,mode).level.waves.at(-1).queue.some(q=>beasts[q.kind].boss)));
 if(source==='stock')assert.deepEqual(bossFreeWins,[27,19,0]);
 console.log(JSON.stringify({ordinary:counts,placementWins:wins,examined:known,noOutlet,regional:exempt,bossFree,bossFreeWins,bossFreePads,elapsedMs:Math.round(performance.now()-budgetStart)}))
});

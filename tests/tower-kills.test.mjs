import assert from 'node:assert/strict';
import {test} from 'node:test';
import {Game} from '../docs/game.js';
import {gear} from '../docs/catalog.js';
import {levels} from '../docs/levels.js';
import {normalScore} from '../docs/scores.js';
import {placedFixture} from './placed-target-fixture.mjs';
import {clone} from './scenario.mjs';
const tally=t=>t?.kills||0;
function max(g,i,branch=0){[0,branch,branch].forEach(b=>assert(g.upgrade(i,b)))}
function run(g,limit=3600){assert(g.start());while(g.s.mode==='sail'&&g.s.tick<limit)g.step();assert(g.s.tick<limit)}
for(const type of Object.keys(gear))test('actual terminal damage credited once: '+type,()=>{
 const {g,i}=placedFixture(type,{prefer:23});
 for(let j=0;j<g.s.towers.length;j++)if(j!==i&&g.s.towers[j]&&!['buoy','chorus'].includes(type))g.sell(j);
 const initial=g.s.kills,base=tally(g.s.towers[i]);max(g,i,type==='ember'?1:0);
 run(g);
 const gained=g.s.kills-initial;
 const sum=g.s.towers.reduce((n,t)=>n+tally(t),0);
 assert.equal(sum,gained+base,'every actual kill among remaining towers is credited');
 if(type==='buoy')assert.equal(tally(g.s.towers[i]),0,'relay should never steal attacker kills');
 else assert(tally(g.s.towers[i])>base,'expected at least one tower kill');
});
test('legacy saves, accurate new tally, upgrade, persisted and sold identity',()=>{
 const g=new Game(0,undefined,'classic',{revision:normalScore('classic')});g.s.money=10000;
 assert(g.build(0,'dart'));const t=g.s.towers[0];max(g,0);assert.equal(tally(t),0);
 const old=Game.restore(clone(g.s));assert(old);assert.equal(tally(old.s.towers[0]),0);
 run(g);assert(tally(t)>0);
 const saved=Game.restore(clone(g.s));assert(saved);assert.equal(tally(saved.s.towers[0]),tally(t));
 assert(g.sell(0));assert(g.build(0,'dart'));assert.equal(tally(g.s.towers[0]),0);assert.notEqual(g.s.towers[0].uid,t.uid);
 const bad=clone(g.s);bad.towers[0].kills=-1;assert.equal(tally(Game.restore(bad).s.towers[0]),0)
});
test('delayed burn and Deepwell owners, sold source cannot credit a replacement; old burns remain unattributed',()=>{
 const {g,i}=placedFixture('ember',{prefer:23});g.s.money=10000;max(g,i,1);assert(g.start());
 const e=g.spawn('b',0,20);e.hp=1;e.burn=12;e.pulse=1;e.heat=20;e.burnBy=g.s.towers[i].uid;
 g.move(e);const start=g.s.kills;g.resolve(e);assert.equal(g.s.kills,start+1);assert.equal(tally(g.s.towers[i]),1);
 const old=g.s.towers[i].uid;assert(g.sell(i));assert(g.build(i,'ember'));
 const sold=g.spawn('b',0,20);sold.hp=1;sold.burn=12;sold.pulse=1;sold.heat=20;sold.burnBy=old;
 g.move(sold);g.resolve(sold);assert.equal(tally(g.s.towers[i]),0);
 const legacy=g.spawn('b',0,20);legacy.hp=1;legacy.burn=12;legacy.pulse=1;legacy.heat=20;
 g.move(legacy);g.resolve(legacy);assert.equal(tally(g.s.towers[i]),0);
 const {g:w,i:wi}=placedFixture('well',{prefer:23});assert(w.start());
 const mark=w.spawn('b',0,20);mark.hp=1;mark.traces=[{by:w.s.towers[wi].uid,site:wi,end:20,rate:100,left:10,debt:.99}];w.move(mark);w.resolve(mark);assert.equal(tally(w.s.towers[wi]),1);
});
test('rewind restores the pre-wave tally instead of duplicating kills',()=>{
 const {g,i}=placedFixture('dart',{prefer:23});max(g,i);
 assert(g.start());for(let k=0;k<900&&!tally(g.s.towers[i]);k++)g.step();
 assert(tally(g.s.towers[i])>0);const earned=tally(g.s.towers[i]);
 const loaded=Game.restore(clone(g.s));assert(loaded);assert.equal(tally(loaded.s.towers[i]),earned);
 // Trigger existing paid rewind through a lost wave, retaining the pre-wave snapshot.
 g.s.mode='lost';g.s.life=0;assert(g.retry());assert.equal(tally(g.s.towers[i]),0);
 run(g);assert(tally(g.s.towers[i])>=earned)
});
test('real burn retains owner on cold restore, and optional stale rollback metadata is stripped safely',()=>{
 const {g,i}=placedFixture('ember',{prefer:23});max(g,i,1);assert(g.start());
 for(let k=0;k<1000&&!g.s.enemies.some(e=>e.burnBy===g.s.towers[i].uid);k++)g.step();
 const victim=g.s.enemies.find(e=>e.burnBy===g.s.towers[i].uid);assert(victim);
 const saved=clone(g.s),restored=Game.restore(saved);assert(restored);assert.deepEqual(restored.s,g.s);restored.paused=false;
 for(let k=0;k<400&&g.s.mode==='sail';k++){g.step();restored.step();assert.deepEqual(restored.s,g.s)}
 saved.enemies.forEach(e=>{if(e.burnBy){e.burn=0;e.heat=0;e.pulse=0}});
 const old=Game.restore(saved);assert(old);assert(old.s.enemies.every(e=>e.burnBy===undefined))
});
test('new Freeplay inherits the lifetime tally for the same paid tower, reset/replay fresh towers start at zero',()=>{
 const {g,i}=placedFixture('dart',{prefer:23});max(g,i);run(g);
 assert(tally(g.s.towers[i])>0);
 const free=new Game(g.s.id,undefined,g.s.difficulty,{revision:g.s.scoreRevision,layout:g.s.layout,free:true});
 for(const k of ['life','money','uid','towers'])free.s[k]=clone(g.s[k]);
 const restored=Game.restore(free.s);assert(restored);assert.equal(restored.s.towers[i].uid,g.s.towers[i].uid);assert.equal(tally(restored.s.towers[i]),tally(g.s.towers[i]));
 const fresh=new Game(g.s.id,undefined,g.s.difficulty,{revision:g.s.scoreRevision,layout:g.s.layout});
 fresh.s.money=10000;assert(fresh.build(i,'dart'));assert.equal(tally(fresh.s.towers[i]),0)
});
test('two real custom Loom anchors credit the same placed tower, without double credit',async()=>{
 const {registeredLoomAtlas}=await import('../docs/loom-atlas.js');
 const {readFileSync}=await import('node:fs');
 const census=JSON.parse(readFileSync(new URL('./loom-witnesses.json',import.meta.url),'utf8'));
 const id=2,i=1,g=new Game(id,undefined,'classic',{revision:normalScore('classic')});g.s.money=10000;
 g.loomExperiment=registeredLoomAtlas(g.level);
 const points=grade=>census.evidence.find(x=>x.id===id).actions[1].pads[i].grades[grade].anchors.map(q=>q.point);
 assert(g.build(i,'loom',{anchors:points(0)}));
 assert(g.upgrade(i,0,points(1)));assert(g.upgrade(i,1,points(3)));assert(g.upgrade(i,1,points(5)));
 assert.equal(g.s.towers[i].loomV1.points.length,2);
 run(g);assert(tally(g.s.towers[i])>0);assert.equal(tally(g.s.towers[i]),g.s.kills);
});
test('Practice Sandbox and Master Watch start clean and tally individual kills without progression writes',async()=>{
 const {sandboxPractice}=await import('../docs/practice.js');
 const {masterWatch}=await import('../docs/master-watch.js');
 const {KEY}=await import('../docs/storage.js');
 const raw=JSON.stringify({schema:3,charts:Object.fromEntries(['classic','surge','tempest'].map(k=>[k,{stars:Array(24).fill(3)}]))});
 const disk={getItem:key=>key===KEY?raw:null,setItem(){throw Error('side tally cannot write ranked progress')}};
 for(const make of [()=>sandboxPractice({id:0,difficulty:'classic',wave:1,free:false},undefined,disk),()=>masterWatch({version:1,id:0,mode:'classic',waves:1},undefined,disk)]){
  const g=make();assert(g);assert(g.build(1,'dart'));assert.equal(tally(g.s.towers[1]),0);
  run(g);assert(tally(g.s.towers[1])>0);assert.equal(tally(g.s.towers[1]),g.s.kills);
  const fresh=make();assert(fresh.build(1,'dart'));assert.equal(tally(fresh.s.towers[1]),0)
 }
});

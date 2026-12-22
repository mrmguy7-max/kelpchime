import test from 'node:test';
import assert from 'node:assert/strict';
import {levels} from '../docs/levels.js';
import {Game,stats} from '../docs/game.js';
import {autoRam,prepare} from '../docs/tactics.js';
import {distance} from '../docs/routes.js';
import {keelDelay} from '../docs/keel.js';
import {KEY,progressResetKey} from '../docs/storage.js';
import {masterConfig,masterMap,masterWatch} from '../docs/master-watch.js';
import {masterSlots,slotKey,slotLimit,slotName,commitMasterSlot} from '../docs/master-slots.js';
import {MasterEditor} from '../docs/master-editor.js';

const ranked=(stars=3)=>({schema:3,charts:Object.fromEntries(['classic','surge','tempest'].map(mode=>[mode,{stars:Array(24).fill(stars)}]))});
const disk=(stars=3)=>{
 const map=new Map([[KEY,JSON.stringify(ranked(stars))],['unrelated','remain   ']]);
 return {map,getItem:key=>map.get(key)??null,setItem:(key,value)=>map.set(key,value),removeItem:key=>map.delete(key)}
};
const config=(over={})=>masterConfig({version:1,id:8,mode:'classic',waves:1,...over});
function transact(store,i,operation,fields={}){
 const snapshot=masterSlots(store),prior=snapshot.rows[i-1];
 return commitMasterSlot(store,{i,operation,epoch:snapshot.epoch,raw:prior?.raw,name:'Lace Watch '+i,config:config(),...fields})
}
const outcome=(i,effect)=>{
 const notes=[],store=disk(),g=masterWatch(config({effects:effect?[[i,effect]]:[]}),e=>{
  if(e.kind==='shot'&&g.s.towers[i])notes.push([g.s.tick,g.s.towers[i].cooldown])
 },store),before=[...store.map];
 assert(g.build(i,'dart'));assert(g.start());
 for(let t=0;t<6000&&g.s.mode==='sail';t++)g.step();
 assert.notEqual(g.s.mode,'sail');assert.deepEqual([...store.map],before);
 return {notes,life:g.s.life,stops:g.s.kills,gold:g.gold,level:g.level}
};
test('actual native Lace Harpoon changes its measured reload on only the selected site',()=>{
 const normal=outcome(0),fast=outcome(0,'fast'),gold=outcome(3),neutral=outcome(3,'neutral'),slow=outcome(0,'slow'),slowerGold=outcome(3,'slow');
 assert.deepEqual(normal.notes.slice(0,3),[[1,12],[13,12],[25,12]]);
 assert.deepEqual(fast.notes.slice(0,3),[[1,10],[11,10],[21,10]]);
 assert.deepEqual(gold.notes.slice(0,3),[[61,10],[71,10],[81,10]]);
 assert.deepEqual(neutral.notes.slice(0,3),[[61,12],[73,12],[85,12]]);
 assert.deepEqual(slow.notes.slice(0,3),[[1,15],[16,15],[31,15]]);
 assert.deepEqual(slowerGold.notes.slice(0,3),[[61,15],[76,15],[91,15]]);
 assert.deepEqual(slowerGold.gold,[6]);
 assert.deepEqual([normal.stops,fast.stops,normal.life,fast.life],[4,7,0,1]);
 assert.deepEqual(fast.gold,[0,3,6]);assert.deepEqual(neutral.gold,[6]);
 assert.equal(normal.level,fast.level);assert.equal(fast.level,neutral.level);
});
test('all canonical maps retain identical pads, waves and art; Sunken Kiln honors moving defaults',()=>{
 for(const l of levels){
  const stock=masterMap(l.id,'classic');
  if(l.fixture){assert.equal(stock,null);continue}
  const effects=l.pads.map((_,i)=>[i,['neutral','fast','slow'][i%3]]);
  const watch=masterWatch(config({id:l.id,effects}),undefined,disk());
  assert.equal(watch.level,stock);
  assert.deepEqual(watch.gold,effects.filter(([,tag])=>tag==='fast').map(([i])=>i));
  assert.deepEqual(stock.pads,l.pads);
  assert.deepEqual(effects.map(([i])=>watch.reloadScale(i)),effects.map(([,tag])=>({neutral:1,fast:.8,slow:1.25})[tag]));
  const ranked=new Game(l.id,undefined,'classic',{revision:stock.scoreRevision,layout:stock.layout});
  for(const [i] of effects)assert.equal(ranked.reloadScale(i),ranked.gold.includes(i)?.8:1);
 }
 const g=masterWatch(config({id:12,waves:3,effects:[[0,'neutral'],[2,'fast']]}),undefined,disk());
 assert.deepEqual(g.gold,[1,2]);
 assert.equal(g.gold,g.gold,'memoized for the same authored wave, not rebuilt inside reload');
 g.s.wave=1;assert.deepEqual(g.gold,[2,4,5]);
 g.s.wave=2;assert.notDeepEqual(g.gold,g.level.gold);
 for(const effects of [[[0,'mystery']],[[0,'fast'],[0,'neutral']],[[100,'fast']],[[2,'fast'],[1,'neutral']]])assert.equal(config({effects}),null);
});
test('the editor names every real course and reports zero, one, multiple and all site changes',()=>{
 for(const l of levels){
  if(l.fixture)continue;
  const editor=new MasterEditor(l.id,'classic',{});
  for(const n of [0,1,2,l.pads.length]){
   editor.setEffects(l.pads.slice(0,n).map((_,i)=>[i,'slow']));
   const heading=editor.sites().match(/<p class="masterMeta"><b>([^<]+)<[/]b><span>([^<]+)<[/]span><[/]p>/);
   assert.deepEqual(heading?.slice(1),[l.name+' · '+l.pads.length+' sites','Sites changed: '+n]);
   const summary=n?n+' of '+l.pads.length+' sites customized':'Map defaults on all sites';
   assert(editor.setup().includes('<small>'+summary+'</small>'),'setup retains the full map-defaults / customized summary');
  }
 }
});

test('five physical slots allow actual named save/open/replace/delete but not a sixth, stale replace or fake reserved state',()=>{
 const store=disk(),before=store.getItem(KEY);
 for(let i=1;i<=slotLimit;i++)assert.equal(transact(store,i,'save'),'ok');
 assert.equal(transact(store,6,'save'),'full');
 assert.deepEqual(masterSlots(store).rows.map(r=>r.name),Array.from({length:5},(_,i)=>'Lace Watch '+(i+1)));
 const old=masterSlots(store).rows[0].raw;
 assert.equal(transact(store,1,'replace',{name:'Coral sprint',config:config({waves:2,effects:[[3,'neutral']]})}),'ok');
 assert.equal(transact(store,1,'replace',{raw:old}),'changed');
 assert.equal(transact(store,2,'replace',{name:'coral SPRINT'}),'duplicate');
 assert.equal(masterSlots(store).rows[0].config.effects[0][1],'neutral');
 assert.equal(transact(store,3,'delete'),'ok');
 assert.equal(transact(store,3,'save',{name:'Reef nights'}),'ok');
 assert.equal(store.getItem(KEY),before);assert.equal(store.getItem('unrelated'),'remain   ');
 assert.equal(slotName('a'.repeat(29)),null);assert.equal(slotName('Reef\u202eX'),null);
});
test('old epoch, imported stale maps/waves and unsupported effects do not overwrite or start',()=>{
 const store=disk();assert.equal(transact(store,1,'save'),'ok');
 const good=JSON.parse(store.getItem(slotKey(1)));
 const stale=(changes)=>JSON.stringify({...good,config:{...good.config,...changes}});
 const bad=stale({layout:'new-generation',effects:[[3,'neutral']]});
 store.setItem(slotKey(1),bad);
 let payload=masterSlots(store).rows[0];
 assert.equal(payload.state,'review');assert.equal(payload.config.layout,levels[8].layout);
 assert.deepEqual(payload.config.effects,[]);
 assert.match(payload.reason,/island’s sites changed/);assert.equal(store.getItem(slotKey(1)),bad);
 store.setItem(slotKey(1),stale({score:42,effects:[[3,'neutral']] }));
 payload=masterSlots(store).rows[0];
 assert.equal(payload.state,'review');assert.deepEqual(payload.config.effects,[[3,'neutral']]);
 store.setItem(slotKey(1),stale({waves:999}));
 payload=masterSlots(store).rows[0];
 assert.match(payload.reason,/now allows/);assert.equal(payload.config.waves,masterMap(8,'classic').waves.length);
 store.setItem(slotKey(1),stale({effects:[[3,'mystery']]}));
 assert.equal(masterSlots(store).rows[0].state,'review');
 assert.deepEqual(masterSlots(store).rows[0].config.effects,[]);
 store.setItem(slotKey(2),'{"version":0}');assert.equal(masterSlots(store).rows[1].state,'invalid');
 const liveStore=disk(2);assert.equal(masterSlots(liveStore).why,'locked');assert.equal(transact(liveStore,1,'save'),'locked');
 store.setItem(progressResetKey,JSON.stringify({version:1,id:'reset-old-edition',pending:true,prefs:{muted:true}}));
 assert.equal(masterSlots(store).why,'changed');
 store.setItem(progressResetKey,JSON.stringify({version:1,id:'reset-old-edition',pending:false}));
 assert.equal(masterSlots(store).rows[0].state,'empty','older worker Reset leaves unknown bytes but they never become playable');
 assert.equal(transact(store,1,'save',{epoch:null}),'changed');
 assert.equal(transact(store,1,'save'),'ok');
 assert.equal(JSON.parse(store.getItem(slotKey(1))).epoch,'reset-old-edition');
});
test('the Slow interval affects native Ram cooldown and trap stock, not Keel or trip cuts',()=>{
 const id=17,mode='tempest',i=0,store=disk();
 const create=effect=>masterWatch(config({id,mode,effects:[[i,effect]]}),undefined,store);
 function ram(effect,fixed){
  const g=create(effect);g.s.money=5000;
  const preview=g.options(i,{type:'ram',grade:0})[0];
  assert(preview&&g.build(i,'ram',fixed?preview.key:undefined));
  const t=g.s.towers[i],a=stats(t),bearing=g.bearing(i,t);
  assert.equal(autoRam(g,t),!fixed);
  g.spawn('h',(bearing.lane??preview.lane),Math.max(29,bearing.d??preview.d));
  g.fire(t,i,g.s.enemies);
  assert.equal(g.s.flights.length,1);assert.equal(g.s.flights[0].due,10);
  return {delay:t.cooldown,baseline:a.delay}
 }
 for(const fixed of [false,true]){
  const control=ram('neutral',fixed),slower=ram('slow',fixed);
  assert.equal(control.delay,control.baseline);
  assert.equal(slower.delay,Math.round(control.baseline*1.25));
 }
 for(const effect of ['neutral','slow']){
  const g=create(effect);g.s.money=5000;assert(g.build(i,'urchin'));
  const t=g.s.towers[i],a=stats(t),initial=effect==='slow'?Math.round(a.delay*1.25):a.delay;
  assert.equal(t.reload,initial);
  assert(g.start());
  // Controlled empty magazine, then exercise actual stock clock while staying
  // away from swimmers and testing this mechanism in isolation.
  t.stock=0;for(const trap of t.traps)trap.armed=true;
  for(let k=1;k<initial;k++){g.fire(t,i,[]);assert.equal(t.stock,0)}
  g.fire(t,i,[]);assert.equal(t.stock,1);assert.equal(t.reload,initial);
 }
 const damage=effect=>{
  const g=create(effect);g.s.money=5000;assert(g.build(i,'loom'));
  const cut=g.bearing(i).crossings.find(c=>c.d>1);
  const e=g.spawn('h',cut.lane,cut.d-.25);e.high=e.d=cut.d+.35;
  g.fire(g.s.towers[i],i,g.s.enemies);return e.max-e.hp
 };
 assert(damage('neutral')>0);assert.equal(damage('slow'),damage('neutral'));
 const keel={type:'keel',grade:4};
 assert.equal(keelDelay(create('slow'),keel),keelDelay(create('neutral'),keel));
});
test('all ordinary attack and linked families share the same Slow reload without changing immediate attacks',()=>{
 const ordinary=['dart','bomb','kelp','lens','arc','ember','hook','shoal','kiln','well'],linked=['buoy','chorus'];
 for(const type of [...ordinary,...linked]){
  function fire(effect){
   const logs=[],g=masterWatch(config({id:17,mode:'tempest',effects:[[0,effect]]}),e=>logs.push(e),disk());
   const s=g.s;s.money=5000;
   if(linked.includes(type)){assert(g.build(1,'dart'));assert(g.build(0,type,1),type)}
   else assert(g.build(0,type),type);
   const t=s.towers[0],stat=stats(t);
   const anchor=type==='chorus'?1:0;
   let best;
   for(const [lane,r] of g.level.routes.entries())for(let d=25;d<r.length-25;d++){
    const point=r.samples[d],delta=distance(g.level.pads[anchor],point);
    if(!best||delta<best.delta)best={lane,d,delta}
   }
   const a=g.spawn('h',best.lane,best.d),b=g.spawn('c',best.lane,best.d+.2);
   if(type==='buoy')prepare(g);
   else if(type==='chorus')g.fire(s.towers[1],1,s.enemies);
   else g.fire(t,0,s.enemies);
   assert(logs.some(m=>m.kind==='shot'&&m.type===type),type);
   assert(t.cooldown>0,type);
   return {ready:t.cooldown,base:stat.delay,damage:[a.max-a.hp,b.max-b.hp],window:t.window,flight:s.flights.map(x=>x.due),patrol:t.patrol?.wait}
  }
  const plain=fire('neutral'),slow=fire('slow');
  assert.equal(plain.ready,plain.base,type);assert.equal(slow.ready,Math.round(plain.base*1.25),type);
  assert.deepEqual({...slow,ready:plain.ready},plain,type+' immediate damage, windows, projectile and patrol spans remain unchanged');
 }
});
test('a named Slow setup retains the valid effect with no write to rank or other slots',()=>{
 const store=disk(),before=[...store.map];
 assert.equal(transact(store,1,'save',{name:'Deliberate drawback',config:config({effects:[[3,'slow']]})}),'ok');
 const row=masterSlots(store).rows[0];
 assert.equal(row.state,'ready');assert.deepEqual(row.config.effects,[[3,'slow']]);
 assert.equal(masterWatch(row.config,undefined,store).reloadScale(3),1.25);
 assert.deepEqual([...store.map].filter(([key])=>key!==slotKey(1)),before);
});
test('a refused or silently dropped slot update is a failure, not a success message',()=>{
 const store=disk();
 const refuse={...store,setItem(){throw new Error('quota')}};
 const drop={...store,setItem(){}};
 assert.equal(transact(refuse,1,'save'),'storage');assert.equal(transact(drop,1,'save'),'storage');
 assert.equal(transact(store,1,'save'),'ok');
 assert.equal(transact({...store,removeItem(){}},1,'delete'),'storage');
 assert.equal(masterSlots(store).rows[0].state,'ready');
});

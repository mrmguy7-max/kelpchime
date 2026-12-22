import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {Game} from '../docs/game.js';
import {gear,beasts} from '../docs/catalog.js';
import {levels} from '../docs/levels.js';
import {journey} from '../docs/navigation.js';
import {preview} from '../docs/board.js';
import {placementNotice} from '../docs/controls.js';
import {normalScore} from '../docs/scores.js';
import {KEY,LogBook} from '../docs/storage.js';
import {serve} from '../tools/serve.mjs';
import {launch,options,watchPage} from './ui.mjs';
import {openWatch,currentCheckpoint,currentRecipe,clone} from './scenario.mjs';
import {orders} from './plans.mjs';
import {Memory} from './score3-custody-fixture.mjs';
import {assertWorker,releaseOf} from './release-origin.mjs';

// Approved hosted browser lane only. Runs the shipped sealed candidate,
// through native Home/Sea Chart, real controls and fresh private contexts.
assert.equal(process.env.KELP_HOSTED_VISUAL_QA,'1','Use an approved hosted browser environment');
const signature=createHash('sha256').update(await readFile('docs/sw.js')).digest('hex');
assert.equal(signature,process.env.KELP_ROSTER_CANDIDATE_SHA256?.toLowerCase(),'sealed candidate physical worker');
const release=await releaseOf('docs'),output=resolve(process.env.KELP_ROSTER_OUT||'test-results/campaign-roster');
await mkdir(output,{recursive:true});
const engines=(process.env.KELP_SCORE3_ENGINES||'chromium,webkit').split(',');
const first={1:['dart','bomb','kelp','urchin'],2:['shoal'],4:['lens','loom'],
 5:['arc'],6:['ram'],8:['ember','hook'],10:['well'],11:['buoy','chorus'],13:['kiln']};
const list=(id,keel=false)=>Object.entries(first).filter(([n])=>Number(n)<=levels[id].ordinal)
 .flatMap(([,a])=>a).concat(keel?['keel']:[]);
const shots=[];
const scenario=[
 {ordinal:1,mode:'classic',wave:11,size:[320,568],absent:'keel'},
 {ordinal:1,mode:'classic',wave:12,size:[320,568],keel:true},
 {ordinal:2,mode:'classic',size:[390,844],newly:'shoal'},
 {ordinal:4,mode:'surge',size:[390,844],newly:'loom',absent:'arc'},
 {ordinal:5,mode:'surge',size:[390,844],newly:'loom',absent:'ram'},
 {ordinal:6,mode:'tempest',size:[568,320],newly:'shoal'},
 {ordinal:8,mode:'tempest',size:[568,320],newly:'ember',absent:'well'},
 {ordinal:11,mode:'surge',size:[390,844],newly:'chorus',absent:'kiln'},
 {ordinal:14,mode:'tempest',size:[320,568],newly:'ram'},
 {ordinal:19,mode:'classic',size:[1366,768],newly:'kelp',reopen:true,checkScout:true,keys:true},
 {ordinal:24,mode:'tempest',wave:50,size:[390,844],keel:true}
];
const chromeKeys='1234567890QWERTY';
async function capture(t,label){
 const path=join(output,t.label+'-'+label+'.png');
 await t.p.screenshot({path,animations:'disabled'});shots.push(path)
}
async function roster(t,expected){
 if(await t.button('trayOpen').count())await t.act('trayOpen');
 const cards=t.p.locator('#battle .towerStrip button[data-do="pick"]');
 await cards.first().waitFor();
 const actual=await cards.evaluateAll(nodes=>nodes.map(n=>[n.dataset.type,n.querySelector('.tier b').textContent,n.getAttribute('aria-keyshortcuts')]));
 assert.deepEqual(actual,expected.map((k,i)=>[k,gear[k].name,chromeKeys[i]]));
 return cards
}
function usefulPad(g,type){
 const sample=g.level.pads.map((_,i)=>[i,preview(g,{index:i,type})]).filter(([,p])=>p?.legal);
 assert(sample.length);
 const pad=sample.find(([,p])=>!placementNotice(g,p))??sample[0];
 assert(pad);return pad[0]
}
async function ranked(t,spec){
 const id=journey[spec.ordinal-1],rev=normalScore(spec.mode),g=spec.wave?
  currentCheckpoint(id,spec.wave,spec.mode).game:new Game(id,undefined,spec.mode,{revision:rev});
 g.s.runId='browser-roster-'+spec.ordinal+'-'+(spec.wave||1);
 await openWatch(t,g.s,{speed:1,pauseEdit:false,autoNext:false});
 const expected=list(id,spec.keel);
 const cards=await roster(t,expected);
 if(spec.absent)assert.equal(await cards.filter({hasText:gear[spec.absent].name}).count(),0);
 if(spec.keel){
  const pick=cards.filter({hasText:gear.keel.name});
  assert.equal(await pick.count(),1);assert.match(await pick.locator('.newTower').innerText(),/New/);
  for(let i=0;i<16&&await t.button('browse','[data-id="1"]').getAttribute('aria-disabled')!=='true';i++)await t.act('browse','[data-id="1"]');
  await capture(t,'keel-w12-visible')
 }
 if(spec.keys){
  await cards.first().focus();await cards.first().press('End');
  assert.equal(await cards.last().evaluate(n=>n===document.activeElement),true);
  assert.equal(await cards.last().getAttribute('data-type'),expected.at(-1));
  await cards.last().press('Home');
  assert.equal(await cards.first().evaluate(n=>n===document.activeElement),true);
 }
 if(spec.checkScout){
  await t.act('forecast');assert.match((await t.panel('forecast').locator('.entry').allTextContents()).join(' '),/Try a Kelp tower/);
  await t.act('dismiss')
 }
 if(spec.newly){
  const pad=usefulPad(g,spec.newly),s0=await t.state(id,spec.mode,false,rev);
  assert(await t.money()>=gear[spec.newly].cost);
  await t.issue(['build',pad,spec.newly]);
  const s1=await t.state(id,spec.mode,false,rev);
  assert.equal(s1.towers[pad].type,spec.newly);
  assert.equal(s1.money,s0.money-gear[spec.newly].cost);
  await capture(t,'legal-'+spec.newly);
  if(spec.reopen){
   await t.p.reload();await t.ready();await t.offlineReady();await assertWorker(t,release);
   await t.act('go');await t.p.locator('#seabed').waitFor({state:'hidden'});
   const ended=await t.state(id,spec.mode,false,rev);
   assert.deepEqual(ended,s1);await roster(t,expected)
  }
 }else await capture(t,'roster');
 await assertWorker(t,release);t.noErrors()
}
function earned(intent=12){
 const mode='classic',revision=normalScore(mode),disk=new Memory(),book=new LogBook(disk,false,true);
 assert(book.select(mode,true,revision));book.prefs.muted=true;
 let winner;
 for(const id of journey){
  assert(book.canPlay(id));const g=new Game(id,undefined,mode,{revision});
  g.s.runId='browser-roster-earned-'+id;
  const [plan,places,chime]=currentRecipe(id,mode),q=orders(id,mode,[plan,places],g.level.layout);
  while(g.s.mode==='plan'){
   while(q.length){
    const [f,i,k]=q[0],t=g.s.towers[i];
    if(f==='build'&&t||f==='upgrade'&&t?.grade>=4){q.shift();continue}
    if(!g[f](i,k))break;q.shift()
   }
   assert(g.start());
   while(g.s.mode==='sail'){
    if(chime&&g.s.bell&&g.s.enemies.some(e=>g.left(e)<(beasts[e.kind].boss?120:57)))assert(g.ring());
    g.step();assert(g.s.tick<10000)
   }
  }
  assert.equal(g.s.mode,'won');assert.equal(g.s.life,g.maxLife);assert(book.finish(g));
  if(id===intent){winner=clone(g.s);break}
 }
 assert(winner);return {winner,entries:[...disk.data],mode,revision}
}
async function earnedFreeplay(t,fixture){
 const {winner,entries,mode,revision}=fixture,id=winner.id;
 assert(entries.some(([k])=>k===KEY));
 await t.p.evaluate(items=>{for(const [k,v] of items)localStorage.setItem(k,v)},entries);
 await t.p.reload();await t.ready();await t.offlineReady();await assertWorker(t,release);
 await t.act('chart');await t.act('island','[data-id="'+id+'"]');await t.act('free');
 await t.p.locator('#seabed').waitFor({state:'hidden'});await roster(t,list(id,true));
 const free=await t.state(id,mode,true,revision);
 assert(free?.free&&free.wave===0);assert.equal(free.life,winner.life);
 assert.equal(free.money,winner.money);assert.deepEqual(free.towers,winner.towers);
 const empty=free.towers.findIndex((tower,i)=>!tower&&preview(Game.restore(free),{index:i,type:'kelp'})?.legal);
 if(empty>=0&&free.money>=gear.kelp.cost){
  await t.issue(['build',empty,'kelp']);assert.equal((await t.state(id,mode,true,revision)).towers[empty].type,'kelp')
 }
 await capture(t,'earned-freeplay');t.noErrors()
}
const harness=await serve(),origin=new URL(harness.url).origin;
const witness=[];
try{
 const fixture=earned();
 for(const engine of engines){
  assert(['webkit','chromium'].includes(engine));
  const browser=await launch(engine);
  try{
   for(const spec of [...scenario,{ordinal:19,mode:'classic',size:[390,844],free:true}]){
    const [width,height]=spec.size,context=await browser.newContext(options({width,height}));
    const outside=[];
    context.on('request',r=>{if(/^https?:/.test(r.url())&&new URL(r.url()).origin!==origin)outside.push(r.url())});
    try{
     const player=await watchPage(context,harness.url,engine+'-'+spec.ordinal+'-'+(spec.free?'earned':(spec.wave||1))+'-'+width);
     await player.offlineReady();await assertWorker(player,release);await context.setOffline(true);
     if(spec.free)await earnedFreeplay(player,fixture);else await ranked(player,spec);
     assert.deepEqual(outside,[]);witness.push({engine,...spec});
     await writeFile(join(output,'witness.json'),JSON.stringify({release,signature,witness,shots},null,2))
    }finally{await context.close()}
   }
  }finally{await browser.close()}
 }
}finally{
 harness.server.closeAllConnections();await new Promise(done=>harness.server.close(done))
}

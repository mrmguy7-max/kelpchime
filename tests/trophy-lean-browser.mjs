import assert from 'node:assert/strict';
import {mkdtemp,mkdir,rename,symlink,readFile,rm} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {tmpdir} from 'node:os';
import {serve} from '../tools/serve.mjs';
import {launch,contextFor,watchPage} from './ui.mjs';
import {accessibility} from './controls.mjs';
import {chapters} from '../docs/navigation.js';
import {KEY,runKey} from '../docs/storage.js';
import {bonusKey} from '../docs/trophy-projection.private.js';
import {Game} from '../docs/game.js';
import {orders} from './plans.mjs';
const base=process.env.KELP_TROPHY_BASE;
if(!base)throw Error('Set KELP_TROPHY_BASE to the corrected af8d9599 Trophy docs directory');
const original=resolve(base),candidate=resolve('docs'),tmp=await mkdtemp(join(tmpdir(),'trophy-lean-')),mount=join(tmp,'live');
const worker=root=>readFile(join(root,'sw.js'),'utf8').then(text=>text.match(/const RELEASE="([^"]+)"/)[1]);
const prior=await worker(original),next=await worker(candidate);
assert.equal(prior,'af8d9599b5d22ee8');
assert.notEqual(prior,next);
await symlink(original,mount);
const {server,url}=await serve(0,mount);
const browser=await launch();
const skin='kelpchime.v3.appearance.bell';
const sampled=new Game(0,()=>{},'surge');
sampled.s.runId='preserve-real-fleet';assert.ok(sampled.build(1,'dart'));sampled.start();
for(let i=0;i<40;i++)sampled.step();
assert.ok(Game.restore(sampled.s,()=>{},'surge'));
const surge=Array(24).fill(0),tempest=Array(24).fill(0);
for(const map of chapters[0].ids)surge[map]=tempest[map]=1;
for(const map of chapters.at(-1).ids)tempest[map]=3;
 for(let i=0;i<tempest.length;i++)if(!tempest[i])tempest[i]=1;
const old={version:1,through:null};
const ledger={schema:3,selected:'classic',prefs:{muted:true,reduced:true,still:true,speed:3},charts:{
 classic:{stars:Array(24).fill(0),last:0,passage:old},surge:{stars:surge,last:0,passage:old},tempest:{stars:tempest,last:17,passage:old}
}};
function realFinal(){
 const g=new Game(0,()=>{},'classic'),queue=orders(0,'classic');
 for(let n=0;n<g.level.waves.length;n++){
  while(queue.length){const [fn,i,k]=queue[0];if(!g[fn](i,k))break;queue.shift()}
  assert.ok(g.start());
  if(n===g.level.waves.length-1){for(let i=0;i<30;i++)g.step();break}
  for(let steps=0;steps<5000&&g.s.mode==='sail';steps++)g.step();
  assert.equal(g.s.mode,'plan');
 }
 assert.equal(g.s.mode,'sail');
 g.s.runId='real-final-ranked-positive-control';
 assert.ok(Game.restore(g.s,()=>{},'classic'));
 return g.s
}
const seed={[KEY]:JSON.stringify(ledger),[skin]:'abyss-crown',[runKey(0,'surge')]:JSON.stringify({schema:3,state:sampled.s}),
 [runKey(12,'tempest',true)]:JSON.stringify({slotMarker:'retain bytes'}),'unrelated-local':'  original  '};
const snapshot=p=>p.evaluate(()=>Object.entries(localStorage).sort());
const noWrites=p=>p.evaluate(()=>window.leanWrites).then(writes=>assert.deepEqual(writes,[]));
const opener=p=>p.locator('#home:not([hidden]) [data-trophy-open="home"]');
const dlg=p=>p.getByRole('dialog',{name:'Trophy Chart'});
const lean=p=>dlg(p).getByRole('button',{name:/Lean Budget Watch/});
const seal=p=>p.evaluate(async()=>{
 const controller=navigator.serviceWorker.controller;
 return new Promise(resolve=>{
  const channel=new MessageChannel();
  const timer=setTimeout(()=>resolve(null),4000);
  channel.port1.onmessage=e=>{clearTimeout(timer);channel.port1.close();resolve(e.data)};
  controller.postMessage('KELPCHIME_CHECK',[channel.port2]);
 });
});
async function seedContext(width){
 const c=await contextFor(browser,{width,height:width===320?568:844},true);
 await c.addInitScript(({seed,key})=>{
  if(!localStorage.getItem(key))for(const [k,v] of Object.entries(seed))localStorage.setItem(k,v);
  window.leanWrites=[];
  for(const method of ['setItem','removeItem','clear']){
   const call=Storage.prototype[method];
   Storage.prototype[method]=function(...args){
    if(this===localStorage)window.leanWrites.push([method,args[0]]);
    return call.apply(this,args)
   };
  }
 },{seed,key:KEY});
 return c
}
async function attempt(t,kind,budget,win){
 const p=t.p;await opener(p).tap();
 const watch=kind==='Lean'?lean(p):dlg(p).getByRole('button',{name:/Tempest No Bell/});
 await watch.tap();
 await p.locator('#battle:not([hidden]) #board').waitFor();
 await p.locator('#seabed').waitFor({state:'hidden'});
 assert.equal(await p.evaluate(()=>document.activeElement.id),'board');
 assert.equal(await t.money(),budget);
 assert.match(await t.button('start').innerText(),kind==='Lean'?/wave 4/i:/wave 2/i);
 if(win){
  for(const id of [0,1]){
   await t.act('site','[data-id="'+id+'"]');
   await t.act('pick','[data-type="dart"]');await t.act('build');
   const cancel='#battle [data-do="cancel"]:visible';
   if(await p.locator(cancel).count())await p.locator(cancel).tap();
  }
  assert.equal(await t.money(),budget-90);
 }
 await t.act('start');
 const confirm=p.locator('#sheet[open] [data-do="launch"]');
 if(await confirm.isVisible())await confirm.tap();
 if(kind==='Lean')await p.locator('#battle button[data-do="ring"]:enabled').waitFor();
 else{
  await p.locator('#battle [data-bell-off]').waitFor();
  assert.equal(await p.locator('#battle button[data-do="ring"]').count(),0);
 }
 await t.panel('result').waitFor({timeout:40000});
 if(win)assert.match(await t.panel('result').innerText(),/Unranked watch cleared/);
 assert.match(await t.panel('result').innerText(),/Completion badges save separately\. No campaign stars or progress change\./);
 await t.act('home');
 await opener(p).waitFor();
 assert.equal(await p.evaluate(()=>document.activeElement.dataset.trophyOpen),'home');
}
try{
 const c=await seedContext(390);
 let t=await watchPage(c,url,'old Trophy'),p=t.p;await t.offlineReady();
 assert.deepEqual(await seal(p),{complete:true,release:prior});
 await p.evaluate(async()=>{await(await caches.open('unrelated-qacheck')).put('keep',new Response('yes'))});
 const before=await snapshot(p);assert.deepEqual(before,Object.entries(seed).sort());
 await opener(p).tap();assert.match(await dlg(p).locator('[data-crown="earned"]').innerText(),/Custom Watch is planned/);
 assert.equal(await lean(p).count(),0);
 await symlink(candidate,join(tmp,'next'));await rename(join(tmp,'next'),mount);
 await p.evaluate(async()=>{await(await navigator.serviceWorker.getRegistration()).update()});
 await p.waitForFunction(()=>window.harbor.status().update,null,{timeout:25000});
 assert.deepEqual(await seal(p),{complete:true,release:prior});
 assert.equal(await lean(p).count(),0);
 assert.deepEqual(await snapshot(p),before);await p.close();
 t=await watchPage(c,url,'updated exact Trophy');p=t.p;await t.offlineReady();
 await p.waitForFunction(async expected=>(await caches.keys()).some(k=>k.endsWith('#'+expected)),next);
 await c.setOffline(true);await p.reload();await t.ready();
 assert.deepEqual(await seal(p),{complete:true,release:next});
 assert.equal(await p.evaluate(async()=>await(await caches.match('keep')).text()),'yes');
 assert.deepEqual(await snapshot(p),before);
 await opener(p).tap();await lean(p).waitFor();
 assert.match(await lean(p).innerText(),/25% fewer opening shells/);
 await p.keyboard.press('Escape');
 await p.evaluate(()=>window.leanWrites.length=0);
 await attempt(t,'Lean',156,true);
 const extra=bonusKey('lean','shore');
 assert.deepEqual(await p.evaluate(()=>window.leanWrites),[['setItem',extra]]);
 const award=async()=>assert.deepEqual(await snapshot(p),[...before,[extra,'1']].sort());
 await award();await p.reload();await t.ready();await award();
 await opener(p).tap();
 await dlg(p).getByRole('button',{name:'Abyss',exact:true}).tap();
 assert.equal(await dlg(p).getByRole('button',{name:'Crown Bell',exact:true}).getAttribute('aria-pressed'),'true');
 console.log('390 exact old→new worker waits for close, preserves separate cache/saves/Crown, newly earned Lean cleared offline with two real purchased Harpoons, cold reload intact.');
 // Positive control in the same exact offline profile: play an actually
 // earned final-wave campaign checkpoint to victory through the real UI.
 await p.keyboard.press('Escape');
 await p.evaluate(([key,state])=>localStorage.setItem(key,JSON.stringify({schema:3,state})),[runKey(0,'classic'),realFinal()]);
 await p.reload();await t.ready();
 assert.equal((await t.log()).stars[0],0);
 await t.act('go');await t.panel('pause').waitFor();await t.act('resume');
 await p.waitForFunction(key=>JSON.parse(localStorage.getItem(key)).charts.classic.stars[0]===3,KEY,{timeout:50000});
 const grade=await t.log();
 assert.equal(grade.stars[0],3);
 assert.ok(grade.wins[0]?.receipt);
 assert.equal(await p.evaluate(k=>localStorage.getItem(k),skin),'abyss-crown');
 console.log('Positive control: same offline profile, real Classic final resumed through UI, earned 3 ranked stars and a win receipt as intended.');
 await c.close();

 const s=await seedContext(320);
 const tiny=await watchPage(s,url,'compact Chrome');await tiny.offlineReady();
 const q=tiny.p;await opener(q).tap();
 const dd=dlg(q);await lean(q).waitFor();
 await dd.locator('.trophy-watches').scrollIntoViewIfNeeded();
 assert.equal(await dd.locator('.trophy-watches button').count(),3);
 await accessibility({p:q,label:'320 Chrome'},'Earned Watches');
 const boxes=await dd.locator('.trophy-watches button').evaluateAll(el=>el.map(e=>[e.offsetWidth,e.offsetHeight,e.scrollWidth,e.scrollHeight]));
 assert.ok(boxes.every(([w,h,sw,sh])=>w>=44&&h>=44&&sw<=w+2&&sh<=h+2),JSON.stringify(boxes));
 await mkdir('test-results',{recursive:true});
 await q.screenshot({path:'test-results/trophy-lean-compact.png',animations:'disabled'});
 const tinyBefore=await snapshot(q);
 await q.evaluate(()=>window.leanWrites.length=0);
 await dd.getByRole('button',{name:/Surge Trial/}).tap();
 await q.locator('#seabed').waitFor({state:'hidden'});
 assert.equal(await tiny.money(),208);
 assert.match(await tiny.button('start').innerText(),/wave 2/i);
 await tiny.act('pause');await tiny.act('home');await opener(q).waitFor();
 await attempt(tiny,'Tempest',208,false);
 await noWrites(q);assert.deepEqual(await snapshot(q),tinyBefore);
 await s.close();
 console.log('320 compact Chrome: three differentiated readable actions; full axe, Tempest No Bell real terminal result, no writes to ranked or cosmetic storage.');
}finally{await browser.close();server.close();await rm(tmp,{force:true,recursive:true})}

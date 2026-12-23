import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium} from 'playwright';
import {serve} from '../tools/serve.mjs';
import {normalScore} from '../docs/scores.js';
import {levelFor} from '../docs/levels.js';
import {runKey} from '../docs/storage.js';
import {keelBuy,keelOutlets} from '../docs/keel.js';
import {currentCheckpoint,clone,openWatch} from './scenario.mjs';
import {contextFor,watchPage,compact,phone} from './ui.mjs';

const result='test-results/keel';
await mkdir(result,{recursive:true});
const web=await serve(),browser=await chromium.launch({executablePath:process.env.KELP_CHROME,args:['--no-sandbox','--disable-dev-shm-usage']});
const log=[];
const keelState=(t,s)=>t.p.evaluate(async key=>{
 const {KeelCustody}=await import('./keel-custody.js'),{KEY}=await import('./storage.js');
 return JSON.parse(new KeelCustody(localStorage,KEY).getItem(key))?.state;
},runKey(s.id,s.difficulty,s.free,s.scoreRevision,s.layout));
const post=i=>'[data-id="'+i+'"]';
function earned(id,difficulty='classic'){
 const level=levelFor(id,difficulty,normalScore(difficulty));
 const g=currentCheckpoint(id,level.waves.length,difficulty).game;
 for(const [i,t]of g.s.towers.entries())if(t)assert(g.sell(i));
 assert(g.s.money>=825);
 return g
}
async function snap(t,name){
 await t.p.screenshot({path:result+'/'+name+'.png',animations:'disabled'});
 const page=await t.p.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth}));
 assert.equal(page.width,page.scroll,name+' overflow');
}
async function pick(t){await t.act('pick','[data-type="keel"]')}
async function buy(t,i,a){
 await t.act('site',post(i));
 if(!await t.button('build').count())await pick(t); // Pad-first choice requires an explicit tower selection.
 assert.match(await t.button('build').innerText(),/Build Leviathan Keel/);
 await t.act('build');assert.equal(await t.money(),a-235);
 await t.act('site',post(i));
 await t.act('upgrade','[data-id="0"]');assert.equal(await t.money(),a-320);
 await t.act('upgrade','[data-id="1"]');assert.equal(await t.money(),a-440);
 await t.act('upgrade','[data-id="1"]');assert.equal(await t.money(),a-825);
 assert.match(await t.p.locator('.inspectRow').innerText(),/Dual Breakwater/);
}
async function measure(p){
 await p.evaluate(async()=>{
   const {Board}=await import('./board.js');
   const paint=Board.prototype.draw,lastDraw=Board.prototype.emit;
   const trace=window.keelQA={frames:[],events:[],live:[],canvas:[],prev:0};
   Board.prototype.draw=function(dt,...args){
     const start=performance.now(),result=Reflect.apply(paint,this,[dt,...args]);
     const s=this.game?.s;
     if(s?.mode!=='sail'||!dt)return result;
     const states=s.towers.find(t=>t?.type==='keel')?.crest;
     if(trace.prev)trace.frames.push([performance.now()-trace.prev,performance.now()-start]);
     trace.prev=performance.now();
     if(states?.some(p=>p.cursor!==null)){
       trace.live.push({tick:s.tick,states:structuredClone(states),units:s.enemies.length});
       states.forEach((state,j)=>{if(state.cursor!==null&&!trace.canvas[j])trace.canvas[j]=this.canvas.toDataURL()});
     }
     return result;
   };
   Board.prototype.emit=function(e){
     if(e.kind==='crest')trace.events.push({tick:this.game.s.tick,index:e.index,outlet:e.outlet});
     return Reflect.apply(lastDraw,this,[e])
   }
 })
}
try{
 const small=await contextFor(browser,compact,true);
 const ferry=await watchPage(small,web.url,'keel-compact');
 const e=earned(4);
 await openWatch(ferry,clone(e.s),{pauseEdit:false,speed:1});
 assert(ferry.touch);
 await pick(ferry);await ferry.act('site',post(0));
 assert.match(await ferry.p.locator('#commands').innerText(),/No reachable outlet/);
 assert.equal(await ferry.button('build').count(),0);
 assert.match(await ferry.button('site',post(0)).getAttribute('aria-label'),/cannot build/);
 await snap(ferry,'compact-invalid-post');
 await buy(ferry,1,e.s.money);
 assert.match(await ferry.p.locator('#keelCoverage').innerText(),/1.80s recovery/);
 await snap(ferry,'compact-single-outlet');
 await ferry.act('cancel');await pick(ferry);await ferry.act('site',post(2));
 assert.match(await ferry.p.locator('#commands').innerText(),/One Leviathan Keel per watch/);
 assert.equal(await ferry.button('build').count(),0);
 await ferry.act('cancel');await ferry.act('pause');await ferry.act('guide');await ferry.act('chapter','[data-id="1"]');
 await ferry.p.locator('#guideFind').selectOption('keel');
 assert.equal(await ferry.p.locator('button.plate[data-type="keel"]:focus').count(),1);
 ferry.noErrors();
 log.push({screen:'320×568 touch',checks:['invalid post with no buy','sole tower cap','all four paid ranks','full-field painting guide entry']});
 await small.close();

 // Use an actual earned late watch at a two-outlet map; no battle-state
 // simulation hooks beyond reading rendered frames and launch callbacks.
 const android=await contextFor(browser,phone,true);
 const run=await watchPage(android,web.url,'keel-phone');
 const g=earned(22,'tempest'),i=g.s.towers.findIndex((_,j)=>keelBuy(g,j)&&keelOutlets(g,j,{grade:4}).length===2);
 assert(i>=0);
 await openWatch(run,clone(g.s),{pauseEdit:false,speed:2,reduced:false});
 await pick(run);await buy(run,i,g.s.money);
 assert.match(await run.p.locator('#keelCoverage').innerText(),/1 · Gate [AB].+2 · Gate [AB]/s);
 assert.match(await run.p.locator('#keelCoverage').innerText(),/14 hits per crest · 1.80s recovery/);
 await snap(run,'phone-dual-preview');
 await run.act('cancel');await measure(run.p);await run.act('start');
 await run.p.waitForFunction(()=>window.keelQA?.canvas[0]&&window.keelQA?.canvas[1],null,{timeout:50000});
 await run.act('pause');
 const saved=await keelState(run,g.s);
 assert.equal(saved.mode,'sail');
 assert(saved.towers[i].crest.some(x=>x.next>0));
 const proof=await run.p.evaluate(()=>window.keelQA);
 for(const [j,canvas]of proof.canvas.entries())await writeFile(result+'/phone-active-canvas-'+(j+1)+'.png',Buffer.from(canvas.split(',')[1],'base64'));
 assert.equal(new Set(proof.events.map(e=>e.outlet)).size,2);
 const durations=proof.frames.map(x=>x[1]).sort((a,b)=>a-b);
 const frameP95=+(durations[Math.floor(.95*durations.length)]||0).toFixed(2);
 log.push({screen:'390×844 touch',tick:saved.tick,slots:saved.towers[i].crest,
  frameDrawP95Ms:frameP95,frames:durations.length,outletLaunches:proof.events.length, distinctOutlets:2});
 await android.setOffline(true);
 await run.p.reload({waitUntil:'domcontentloaded',timeout:45000});await run.ready();await run.offlineReady();await run.act('go');
 await run.panel('pause').waitFor();
 const restarted=await keelState(run,g.s);
 assert.deepEqual(restarted,saved,'offline reload changed the active or recharging outlet state');
 await run.act('resume');await run.act('site',post(i));
 assert.match(await run.p.locator('#commands').innerText(),/Refit Keel between waves/);
 assert.equal(await run.button('sell').count(),0);assert.equal(await run.button('upgrade').count(),0);
 run.noErrors();
 log.at(-1).checks=['two real outlets before sailing','captured both genuine outlets firing','exact offline restore','no live sell/upgrade'];
 await android.close();
 const large=await contextFor(browser,{width:1280,height:720},false);
 const key=await watchPage(large,web.url,'keel-desktop');
 const last=earned(17);
 await openWatch(key,clone(last.s),{pauseEdit:true});
 assert.equal(await key.button('pick','[data-type="keel"]').getAttribute('aria-keyshortcuts'),'Y');
 await key.p.keyboard.press('Y');
 assert.equal(await key.button('pick','[data-type="keel"]').getAttribute('aria-pressed'),'true');
 const j=last.s.towers.findIndex((_,n)=>keelBuy(last,n));
 await key.button('site',post(j)).focus();
 await key.p.keyboard.press('Enter');
 await key.button('build').focus();await key.p.keyboard.press('Enter');
 assert.equal(await key.money(),last.s.money-235);
 await snap(key,'desktop-keyboard');
 key.noErrors();
 log.push({screen:'1280×720 keyboard',checks:['16th tower accessible via Y and Enter','paid from earned final wave balance']});
 await large.close();
} finally{
 await writeFile(result+'/browser.json',JSON.stringify(log,null,2));
 console.log(JSON.stringify(log));
 await browser.close();await new Promise(ok=>web.server.close(ok));
}

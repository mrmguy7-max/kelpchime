import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {Game} from '../docs/game.js';
import {levels} from '../docs/levels.js';
import {normalScore} from '../docs/scores.js';
import {beasts} from '../docs/catalog.js';
import {serve} from '../tools/serve.mjs';
import {launch,contextFor,watchPage} from './ui.mjs';
import {openWatch,clone,currentRecipe,spend,sail} from './scenario.mjs';
import {orders} from './plans.mjs';

const engine=process.argv[2]||'chromium',dir=resolve('test-results/tactical-'+engine),report=[];
const sizes=[{width:320,height:568},{width:390,height:844},{width:568,height:320}];
const opening=levels.filter(l=>!l.fixture).sort((a,b)=>a.ordinal-b.ordinal);
const portraits=new Set([0,3,8,12,14,15,17,19]);
const bosses=[
 [3,'crownB','crownCrack','Hatchlings released','Hatchlings released'],
 [7,'skiffB','skiffSignal','Skiff signals Gate B','Gate B escorts'],
 [11,'mantisB','mantisPulse','Choir pulse speeds nearby escorts','Escorts sped up'],
 [17,'unmooredB','undertowTell','The Unmoored is about to surge','Undertow incoming']
];
const id=n=>'[data-id="'+n+'"]';
const forecast=t=>t.button('forecast');
const shot=(t,name)=>t.p.screenshot({path:resolve(dir,name+'.png'),animations:'disabled'});
async function geometry(node,button=false){
 const r=await node.evaluate((node,button)=>{
  const r=node.getBoundingClientRect();
  let L=0,T=0,R=innerWidth,B=innerHeight;
  for(let p=node.parentElement;p;p=p.parentElement){
   const css=getComputedStyle(p),q=p.getBoundingClientRect();
   if(/auto|hidden|scroll|clip/.test(css.overflowX)){L=Math.max(L,q.left);R=Math.min(R,q.right)}
   if(/auto|hidden|scroll|clip/.test(css.overflowY)){T=Math.max(T,q.top);B=Math.min(B,q.bottom)}
  }
  const range=document.createRange();range.selectNodeContents(node);
  const text=[...range.getClientRects()].filter(x=>x.width>1&&x.height>1);
  const fits=x=>x.left>=L-1&&x.right<=R+1&&x.top>=T-1&&x.bottom<=B+1;
  const target=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
  return {text:node.innerText.trim(),w:r.width,h:r.height,rows:text.length,
   fits:r.width>1&&r.height>1&&fits(r)&&text.length>0&&text.every(fits),
   hit:!button||node.contains(target)}
 },button);
 assert(r.fits&&r.hit,JSON.stringify(r));
 if(button)assert(r.w>=43.9&&r.h>=43.9,JSON.stringify(r));
 return r
}
async function fullTip(t,g){
 assert.equal(await forecast(t).count(),1);
 const kind=await forecast(t).evaluate(n=>n.classList.contains('hudForecast')?'hud':'dock');
 const button=await geometry(forecast(t),true);
 await t.act('forecast');
 const sheet=t.panel('forecast');
 await sheet.waitFor();
 const intro=sheet.locator('[data-island-tip]');
 if(g.s.wave===0){
  assert.match(await intro.innerText(),/Island tip\./);
  assert((await intro.innerText()).includes(g.level.intro))
 }
 await sheet.locator('[data-wave-tip]').waitFor();
 if(g.s.id===12){
  assert.doesNotMatch(await sheet.locator('.entry').allTextContents().then(x=>x.join(' ')),/Try a Kelp|Kelp clear/);
  assert.match(await sheet.locator('[data-island-tip]').innerText(),/gold/i)
 }
 await t.act('dismiss');
 assert.equal(await forecast(t).evaluate((n)=>n===document.activeElement),true);
 return {kind,button}
}
async function first(t,size,level){
 const g=new Game(level.id,undefined,'classic',{revision:normalScore('classic')});
 g.s.runId='qa-first-tip-'+level.id;
 await openWatch(t,clone(g.s),{pauseEdit:false,autoNext:false});
 if(await t.button('trayClose').count())await t.act('trayClose');
 const box=t.p.locator('#watchForecast .forecast'),notice=box.locator('.inlineTip');
 await notice.waitFor();
 const headline=await geometry(box.locator('.forecastKey')),brief=await geometry(notice);
 assert.equal(headline.text,'Forecast');
 assert(brief.rows<=2,JSON.stringify(brief));
 if(level.id===0)assert.equal(brief.text,'Tap + to defend the Bell.');
 if(portraits.has(level.id))await shot(t,'first-'+size.width+'-'+level.id+'-closed');
 const closed=await fullTip(t,g);assert.equal(closed.kind,'dock');
 await t.act('trayOpen');
 const stage=t.p.locator('#board');
 const dimensions=await stage.boundingBox();
 const open=await fullTip(t,g);assert.equal(open.kind,'hud');
 assert.deepEqual(await stage.boundingBox(),dimensions);
 if(portraits.has(level.id))await shot(t,'first-'+size.width+'-'+level.id+'-open');
 const run=await t.state(g.s.id,g.s.difficulty,false,g.s.scoreRevision);
 assert.deepEqual(run,g.s);
 report.push({kind:'opening',size,id:level.id,headline,brief,closed,open});
 t.noErrors()
}
const race=(id,kind,event)=>{
 const g=new Game(id,undefined,'surge',{revision:normalScore('surge')});
 g.s.runId='qa-forecast-phase-'+id;
 const recipe=currentRecipe(id,'surge'),q=orders(id,'surge',recipe.slice(0,2),g.s.layout);
 while(g.s.wave<g.level.waves.length-1){
  spend(g,q);sail(g,recipe[2]);assert.equal(g.s.mode,'plan')
 }
 spend(g,q);
 const before=clone(g.s);
 let at=0;
 const probe=Game.restore(before,e=>{if(e.kind===event&&(!e.recipients||e.recipients.length))at||=probe.s.tick});
 assert(probe.start());
 while(!at&&probe.s.mode==='sail')probe.step();
 assert(at>40,kind);
 const phase=Game.restore(before);assert(phase.start());
 while(phase.s.tick<at-30)phase.step();
 assert(phase.s.enemies.some(e=>e.kind===kind));
 return {before,sail:clone(phase.s),at}
};
const scenarios=bosses.map(b=>[b,race(...b)]);
async function battle(t,size,[map,kind,event,fullCue,hudCue],{sail:state,at},open){
 await openWatch(t,state,{pauseEdit:false,autoNext:false,speed:1});
 await t.panel('pause').waitFor();await t.act('resume');
 if(open&&!await t.button('trayClose').count())await t.act('trayOpen');
 if(!open&&await t.button('trayClose').count())await t.act('trayClose');
 const isOpen=await t.button('trayClose').count()>0;
 assert.equal(isOpen,open);
 const tname=open?t.p.locator('#hud .bossReadout b'):t.p.locator('#watchForecast .waveName');
 await tname.waitFor();
 const cue=t.p.locator(open?'#hud .bossTell':'#watchForecast .inlineTip,#banner')
  .filter({hasText:open?hudCue:fullCue}).filter({visible:true});
 await cue.waitFor({timeout:6500});
 const boss=await geometry(tname),phase=await geometry(cue),access=await geometry(forecast(t),true);
 assert.match(boss.text,new RegExp('^'+beasts[kind].name+' \\d+%$'));
 await shot(t,'phase-'+size.width+'-'+kind+'-'+(open?'open':'closed'));
 await t.act('forecast');
 assert.match(await t.panel('forecast').locator('article').allTextContents().then(x=>x.join(' ')),new RegExp(beasts[kind].name));
 await t.act('dismiss');
 assert.equal(await forecast(t).evaluate(n=>n===document.activeElement),true);
 report.push({kind:'paid-boss-phase',size,event,at,open,boss,phase,access});
 t.noErrors()
}
await mkdir(dir,{recursive:true});
let h,b;
try{
 h=await serve();b=await launch(engine);
 for(const size of sizes){
  const c=await contextFor(b,size,true),outside=[];
  try{
   const origin=new URL(h.url).origin;
   await c.route(/^https?:/,route=>{
    const source=new URL(route.request().url()).origin;
    if(source===origin)return route.continue();
    outside.push(source);return route.abort()
   });
   const t=await watchPage(c,h.url,'tactical-'+engine+'-'+size.width);
   for(const l of opening)if(size.width===568||portraits.has(l.id))await first(t,size,l);
   for(const [caseBoss,s] of scenarios){
    await battle(t,size,caseBoss,s,false);
    await battle(t,size,caseBoss,s,true)
   }
   assert.deepEqual(outside,[]);
  }finally{await c.close()}
 }
 console.log('All 24 landscape intros, eight opening controls per portrait, and four paid phase warnings with either tray state: '+engine);
}finally{
 await writeFile(resolve(dir,'report.json'),JSON.stringify(report,null,2)+'\n');
 await b?.close();h?.server.close()
}

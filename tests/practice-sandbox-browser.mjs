import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {mkdir,writeFile} from 'node:fs/promises';
import {serve} from '../tools/serve.mjs';
import {revealWorkshop,workshopGlyphs} from './workshop-native.mjs';
import {launch,contextFor,watchPage} from './ui.mjs';
import {installEarnedActivities} from './earned-activities.mjs';
import {types} from '../docs/catalog.js';
import {journey} from '../docs/navigation.js';
import {KEY} from '../docs/storage.js';
const engine=process.argv[2]||'chromium',sizes=[{width:320,height:568},{width:390,height:844},{width:568,height:320}];
const dest=resolve('test-results/practice-sandbox-'+engine),results=[];
let host,browser;await mkdir(dest,{recursive:true});
const id=n=>'[data-id="'+n+'"]';
const pick=k=>'[data-type="'+k+'"]';
const settled=t=>t.p.locator('#seabed').waitFor({state:'hidden'});
const shot=(t,name)=>t.p.screenshot({path:resolve(dest,name+'.png'),animations:'disabled'});
const ledger=t=>t.p.evaluate(()=>Object.entries(localStorage).sort());
const phase=t=>t.p.locator('#hud .kicker').innerText();
async function touchTarget(loc){
 const reveal=await revealWorkshop(loc);
 if(reveal)await workshopGlyphs(loc);else await loc.scrollIntoViewIfNeeded();
 const b=await loc.boundingBox();
 const report=await loc.evaluate(node=>{
  const rect=r=>[r.x,r.y,r.width,r.height];
  const who=n=>n?{tag:n.tagName,id:n.id||null,classes:n.getAttribute('class'),
    action:n.dataset?.do||null}:null;
  const q=node.getBoundingClientRect(),v=[0,0,innerWidth,innerHeight],chain=[];
  for(let p=node.parentElement;p;p=p.parentElement){
   const r=p.getBoundingClientRect(),css=getComputedStyle(p),clip=s=>/auto|scroll|hidden|clip/.test(s);
   if(clip(css.overflowX)){v[0]=Math.max(v[0],r.left+p.clientLeft);v[2]=Math.min(v[2],r.left+p.clientLeft+p.clientWidth)}
   if(clip(css.overflowY)){v[1]=Math.max(v[1],r.top+p.clientTop);v[3]=Math.min(v[3],r.top+p.clientTop+p.clientHeight)}
   chain.push({...who(p),rect:rect(r),overflow:[css.overflowX,css.overflowY],
    rows:css.gridTemplateRows,columns:css.gridTemplateColumns,
    scroll:[p.scrollLeft,p.scrollTop,p.scrollWidth,p.scrollHeight,p.clientWidth,p.clientHeight]})
  }
  const x=q.x+q.width/2,y=q.y+q.height/2,hit=document.elementFromPoint(x,y);
  return {target:who(node),label:node.innerText,dataset:{...node.dataset},q:rect(q),atCenter:who(hit),
   hit:node.contains(hit),center:[x,y],availableRect:v,
   visible:[Math.max(0,Math.min(v[2],q.right)-Math.max(v[0],q.left)),
    Math.max(0,Math.min(v[3],q.bottom)-Math.max(v[1],q.top))],chain}
 });
 const usable=b&&b.height>=43.9&&b.width>=43.9&&report.visible.every(n=>n>=43.9)&&report.hit;
 if(!usable){
  await loc.page().screenshot({path:resolve(dest,'touch-target-failure.png'),animations:'disabled'}).catch(()=>{});
  await writeFile(resolve(dest,'touch-target-failure.json'),JSON.stringify(report,null,2)+'\n');
 }
 assert(usable,'Practice 44px visible tap target '+JSON.stringify(report));
 return b
}
async function menu(t,size){
 await t.act('activities');await t.act('practice');
 const p=t.panel('practice');await p.waitFor();
 const text=await p.innerText();
 assert.match(text,/Sandbox[\s\S]*all 16 towers, including Leviathan Keel/);
 assert.match(text,/without earning stars or changing campaign saves/);
 assert.match(text,/Guided Lace Reef drills/);
 const options=await p.locator('#sandboxIsland option').evaluateAll(nodes=>nodes.map(x=>+x.value));
 assert.deepEqual(options,journey);
 for(const input of ['#sandboxIsland','#sandboxDifficulty','#sandboxWave'])await touchTarget(p.locator(input));
 await shot(t,'setup-'+size.width);
 return p
}
async function configure(t,{id,difficulty,wave,free}){
 const p=t.panel('practice');
 await p.locator('#sandboxIsland').selectOption(String(id));
 await p.locator('#sandboxDifficulty').selectOption(difficulty);
 const opts=p.locator('#sandboxWave optgroup');
 assert.deepEqual(await opts.evaluateAll(l=>l.map(n=>[n.label,n.children.length])),
   [['Campaign',12+Math.floor((journey.indexOf(id))/6)*6+['classic','surge','tempest'].indexOf(difficulty)*10],['Freeplay',6]]);
 await p.locator('#sandboxWave').selectOption((free?'f':'')+wave);
 await touchTarget(t.button('sandboxStart'));
 await t.act('sandboxStart');await settled(t);
 assert.match(await phase(t),new RegExp('Sandbox'+(free?' Freeplay':'')+' · W'+wave+'$','i'));
 assert.match(await t.p.locator('#hud .wallet').innerText(),/Free builds/);
 const roster=await t.p.locator('#towerKit button.pick').evaluateAll(ns=>ns.map(n=>n.dataset.type));
 assert.deepEqual(roster,[...types]);
 assert.match(await t.button('start').innerText(),new RegExp('wave '+wave,'i'));
 assert.equal(await t.autoChoice().count(),0);
}
async function buy(t,i,type){
 await t.act('site',id(i));await t.act('pick',pick(type));
 const b=t.button('build');await touchTarget(b);
 assert.equal(await b.getAttribute('data-price'),'0');
 assert.match(await b.innerText(),/Free/);
 await t.act('build');
 assert.match(await t.p.locator('#posts button'+id(i)).getAttribute('aria-label'),new RegExp('rank 1'));
}
async function refit(t,b){
 const action=t.button('upgrade',id(b));
 await touchTarget(action);assert.equal(await action.getAttribute('data-price'),'0');
 assert.match(await action.innerText(),/Free/);
 await t.act('upgrade',id(b));
}
async function shore(t,size){
 await configure(t,{id:0,difficulty:'classic',wave:1,free:false});
 await buy(t,0,'keel');
 await t.act('site',id(0));
 assert.match(await t.p.locator('#towerWorkshop .keelDuty').innerText(),/Targeting · Auto[\s\S]*Gates A[\s\S]*Updates each wave/i);
 assert.match(await t.p.locator('#keelCoverage .keelNote').innerText(),/Arrows show crest travel, not swimmer push/);
 for(const b of [0,1,1])await refit(t,b);
 assert.match(await t.p.locator('#posts button'+id(0)).getAttribute('aria-label'),/Dual Breakwater, rank 4/);
 await shot(t,'keel-rankedIV-wave1-'+size.width);
 await t.act('cancel');await t.act('speed');await t.act('speed');await t.act('start');
 const end=t.panel('result');await end.waitFor({timeout:55000});
 assert.match(await end.innerText(),/Practice wave cleared|Bell tower breached/);
 assert.match(await end.innerText(),/No campaign rewards or changes to campaign saves/);
 assert.equal(await t.button('start').count(),0);
 await t.act('reset');await settled(t);
 assert.match(await phase(t),/Sandbox · W1$/i);
 assert.doesNotMatch(await t.p.locator('#posts button'+id(0)).getAttribute('aria-label'),/rank \d/);
 await buy(t,1,'lens'); // not in the normal Shore 1 roster, same 0 cost
 await t.act('site',id(1));assert.match(await t.button('sell').innerText(),/Remove/);await t.act('sell');
 assert.equal(await t.button('confirmSell').count(),0);
 results.push({case:'Wave 1 Keel IV and normal-locked Prism, manual clear/reset',size});
}
async function pressure(t,size){
 await configure(t,{id:8,difficulty:'classic',wave:14,free:false});
 await buy(t,1,'keel');await t.act('site',id(1));
 for(const b of [0,0,0])await refit(t,b);
 await t.act('cancel');
 await buy(t,3,'kiln');await t.act('site',id(3));await refit(t,0);
 const reservoir=t.button('upgrade',id(1));assert.match(await reservoir.innerText(),/Keel: B \/ A → no outlets/);
 await t.act('upgrade',id(1));
 assert.match(await t.p.locator('#pressureTerms').innerText(),/Quick vent keeps coverage/);
 assert.match(await t.button('confirmPressure').innerText(),/Choose Reservoir[\s\S]*Free/);
 assert.equal(await t.button('confirmPressure').getAttribute('data-price'),'0');
 await shot(t,'pressure-quote-'+size.width);
 await t.act('keepPressure');
 assert.match(await t.p.locator('#posts button'+id(3)).getAttribute('aria-label'),/rank 2/);
 await t.act('upgrade',id(1));await t.act('confirmPressure');
 await t.act('site',id(1));
 assert.match(await t.p.locator('#towerWorkshop .keelDuty').innerText(),/No active outlet/);
 assert.match(await t.p.locator('#keelCoverage .keelNote').innerText(),/No reachable channel this wave/);
 await shot(t,'keel-quiet-'+size.width);
 results.push({case:'paid-game pressure behavior persists in zero-cost Sandbox',size});
}
async function encore(t,size){
 await configure(t,{id:17,difficulty:'tempest',wave:6,free:true});
 await buy(t,0,'dart');await t.act('site',id(0));await refit(t,0);
 assert.match(await t.p.locator('#posts button'+id(0)).getAttribute('aria-label'),/Harpoon, rank 2/);
 await t.act('cancel');await t.act('pause');
 assert.match(await t.panel('pause').innerText(),/Freeplay wave 6[\s\S]*Free builds/);
 await t.act('exercises');
 await t.panel('practice').waitFor();
 assert.equal(await t.p.locator('#sandboxWave').inputValue(),'f6');
 await configure(t,{id:17,difficulty:'tempest',wave:50,free:false});
 assert.match(await phase(t),/Sandbox · W50$/i);
 await shot(t,'last-ordinary-'+size.width);
 results.push({case:'Tempest Freeplay 6 and Abyss ordinary 50 without unlocks inside Practice',size});
}
async function home(t){
 await t.act('pause');await t.act('home');await t.ready()
}
try {
 host=await serve();browser=await launch(engine);
 const origin=new URL(host.url).origin;
 async function context(size,earned){
  const c=await contextFor(browser,size,true),outside=[];
  await c.route(/^https?:/,route=>{
   const domain=new URL(route.request().url()).origin;
   if(domain===origin)return route.continue();
   outside.push(domain);return route.abort()
  });
  if(earned)await installEarnedActivities(c);
  return {c,outside}
 }
 const locked=await context(sizes[0],false);
 try{
  const t=await watchPage(locked.c,host.url,'sandbox-locked-'+engine);
  await t.act('activities');assert.equal(await t.button('practice').isEnabled(),false);
  assert.equal(await t.button('sandboxStart').count(),0);
  assert.deepEqual(locked.outside,[]);
 }finally{await locked.c.close()}
 for(const [i,size] of sizes.entries()){
  const {c,outside}=await context(size,true);
  try{
   const t=await watchPage(c,host.url,'sandbox-'+engine+'-'+size.width);
   const before=await ledger(t);assert(before.some(([key])=>key===KEY));
   await menu(t,size);
   await [shore,pressure,encore][i](t,size);
   await home(t);
   assert.deepEqual(await ledger(t),before,'no campaign, Freeplay, difficulty or trophy progress can leak from Practice');
   assert.deepEqual(outside,[]);t.noErrors();
  }finally{await c.close()}
 }
 console.log('Practice sandbox trusted taps: Wave 1 Keel IV, A7 pressure, Freeplay 6, Tempest 50, unchanged ranked state · '+engine);
}finally{
 await writeFile(resolve(dest,'report.json'),JSON.stringify(results,null,2)+'\n');
 await browser?.close();host?.server.close()
}

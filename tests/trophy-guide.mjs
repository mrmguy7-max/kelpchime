import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {serve} from '../tools/serve.mjs';
import {launch,contextFor,watchPage} from './ui.mjs';
import {accessibility} from './controls.mjs';
import {chapters} from '../docs/navigation.js';
import {difficulties} from '../docs/catalog.js';
import {KEY,runKey} from '../docs/storage.js';

const before=await serve(0), {server,url}=before, browser=await launch();
const skin='kelpchime.v3.appearance.bell', dir='test-results/trophy-guide';
await mkdir(dir,{recursive:true});
function fixture(earned){
 const classic=Array(24).fill(0),surge=classic.slice(),tempest=classic.slice();
 for(const m of chapters[0].ids.slice(0,earned?6:5))surge[m]=tempest[m]=1;
 for(const m of chapters.at(-1).ids)tempest[m]=3;
 if(earned)for(let i=0;i<tempest.length;i++)if(!tempest[i])tempest[i]=1;
 if(!earned)tempest[17]=2;
 const passage={version:1,through:null};
 return { [KEY]:JSON.stringify({schema:3,selected:'classic',prefs:{muted:true,reduced:true,still:true,speed:1,pauseEdit:true},charts:{
  classic:{stars:classic,last:0,passage},surge:{stars:surge,last:0,passage},tempest:{stars:tempest,last:17,passage}
 }}),[skin]:earned?'abyss-crown':'original',[runKey(12,'tempest',true)]:JSON.stringify({slotMarker:'keep bytes'}),'unrelated-local':'  keep  '};
}
async function context(viewport,earned=true){
 const c=await contextFor(browser,viewport,true);
 await c.addInitScript(({data,key})=>{
  if(!localStorage.getItem(key))for(const [k,v] of Object.entries(data))localStorage.setItem(k,v);
  window.guideWrites=[];
  for(const method of ['setItem','removeItem','clear']){
   const call=Storage.prototype[method];
   Storage.prototype[method]=function(...args){
    if(this===localStorage)window.guideWrites.push([method,args[0]]);
    return call.apply(this,args)
   };
  }
 },{data:fixture(earned),key:KEY});
 return c;
}
const snap=p=>p.evaluate(()=>Object.entries(localStorage).sort());
const opener=p=>p.locator('#home:not([hidden]) [data-trophy-open="home"]');
const trophy=p=>p.getByRole('dialog',{name:'Trophy Chart'});
const scene=p=>p.locator('#battle:not([hidden])');
const allText=p=>scene(p).innerText();
const checks={
 'Surge Trial':[/standard budget.*wave 2/i,false],
 'Tempest No Bell':[/bell disabled.*tower placement and upgrades/i,true],
 'Lean Budget Watch':[/wave 4.*25% fewer opening shells/i,false]
};
const phone={width:320,height:568};
try {
 const lc=await context(phone,false), ltd=await watchPage(lc,url,'Locked compact');
 const p=ltd.p, prior=await snap(p);
 await opener(p).tap();const modal=trophy(p);
 await modal.locator('.trophy-watches').scrollIntoViewIfNeeded();
 assert.match(await modal.locator('.trophy-watches').innerText(),/Surge Trial: clear all six islands here on Surge or Tempest\./i);
 assert.match(await modal.locator('.trophy-watches').innerText(),/Tempest No Bell: clear all six islands here on Tempest\./i);
 assert.equal(await modal.locator('[data-reward-run]').count(),0);
 assert.equal(await modal.locator('[data-crown]').getAttribute('data-crown'),'locked');
 await accessibility(ltd,'Locked watch requirements');
 assert.equal(await modal.locator('.trophy-watches').evaluate(n=>n.scrollWidth<=n.clientWidth+1),true);
 assert.deepEqual(await snap(p),prior);
 await p.screenshot({path:dir+'/locked-compact.png',animations:'disabled'});
 await lc.close();
 console.log('320 compact with 5/6 regional clears and 17/18 Abyss: both requirements readable without enabled actions; no storage changes.');

 for(const viewport of [phone,{width:390,height:844},{width:768,height:1024},{width:1024,height:768}]){
  const c=await context(viewport),t=await watchPage(c,url,viewport.width+'×'+viewport.height),p=t.p;
  await t.offlineReady();await c.setOffline(true);await p.reload();await t.ready();
  const prior=await snap(p);await p.evaluate(()=>guideWrites.length=0);
  for(const [mode,[hint,noBell]] of Object.entries(checks)){
   await opener(p).tap();
   await trophy(p).getByRole('button',{name:new RegExp('^'+mode)}).tap();
   await scene(p).locator('#board').waitFor();
   await p.locator('#seabed').waitFor({state:'hidden'});
   const situation=p.locator('#situation');
   const heading=scene(p).locator('#hud .kicker');
   assert.match(await heading.innerText(),new RegExp('^'+mode+' · W','i'));
   assert.equal(await heading.evaluate(n=>n.scrollWidth<=n.clientWidth+1),true);
   assert.match(await situation.textContent(),hint,mode+' planning hint');
   const forecast=scene(p).locator('button[data-do=forecast]');
   const access=forecast.filter({visible:true}),alternate=forecast.filter({visible:false});
   assert.equal(await access.count(),1,mode+' one visible rules action');
   assert(await access.isEnabled(),mode+' actionable rules');
   assert.equal(await alternate.count(),1,mode+' alternate rules control is hidden');
   assert(await alternate.evaluate(b=>{b.focus();return document.activeElement!==b}),mode+' hidden alternate cannot get focus');
   if(await access.evaluate(b=>b.classList.contains('briefForecast'))){
    assert.match(await access.innerText(),/^Rules\s+[A-C](?:\+[A-C])*$/i,mode+' compact Rules label and gates');
    assert.match(await access.getAttribute('title'),/^Watch rules · Wave \d+ · /);
   }else if(await access.evaluate(b=>b.classList.contains('hudForecast'))){
    assert.match(await access.innerText(),/^Forecast$/i);
    assert.equal(await access.getAttribute('aria-label'),'Wave forecast and tactical tips');
   }else assert.match(await access.innerText(),noBell?/Bell disabled|Watch rules/i:/Watch rules/i);
   await t.act('forecast');assert.match(await t.panel('forecast').locator('[data-watch-rules]').innerText(),hint);
   await t.act('dismiss');
   assert(await access.evaluate(b=>b===document.activeElement),mode+' rules focus returned');
   await t.act('forecast');await t.act('guide');
   const {name,hp}=difficulties[noBell?'tempest':'surge'],basics=await t.panel('guide').innerText();
   assert.match(basics,new RegExp(name+' · '+hp+'% enemy health'));
   if(noBell){assert.match(basics,/Ring Bell is disabled in this Watch/);assert.doesNotMatch(basics,/Space starts a wave or uses Ring Bell/)}
   else assert.match(basics,/Ring Bell pushes swimmers back/);
   await t.act('dismiss');await t.act('dismiss');
   assert.doesNotMatch(await allText(p),/\bundefined\b/i,mode+' initial guidance');
   const label=await p.locator('#board').getAttribute('aria-label');
   if(noBell){
    assert.match(label,/Space starts a wave\. The Bell is disabled in this watch\./);
    assert.doesNotMatch(label,/uses Ring Bell/);
   }else assert.match(label,/Space starts a wave or uses Ring Bell to push swimmers back\./);
   await accessibility(t,mode+' planning');
   if(viewport.width>320)await p.screenshot({path:dir+'/'+viewport.width+'-'+mode.replaceAll(' ','-')+'-plan.png',animations:'disabled'});
   await t.act('start');
   const confirm=p.locator('#sheet[open] [data-do="launch"]');
   if(await confirm.isVisible())await confirm.tap();
   if(noBell){
    await scene(p).locator('[data-bell-off]').waitFor();
    assert.match(await situation.textContent(),/Bell disabled\. Tap a site to pause and build\./);
    assert.doesNotMatch(await situation.textContent(),/Ring Bell/);
    assert.equal(await scene(p).getByRole('button',{name:/^Ring Bell/}).count(),0);
    await p.screenshot({path:dir+'/'+viewport.width+'-'+mode.replaceAll(' ','-')+'-combat.png',animations:'disabled'});
   } else {
    await scene(p).getByRole('button',{name:/^Ring Bell/}).waitFor();
    assert.match(await situation.textContent(),/Use Ring Bell (once|twice) this wave/);
    assert.equal(await scene(p).locator('[data-bell-off]').count(),0);
   }
   assert.doesNotMatch(await allText(p),/\bundefined\b/i,mode+' combat guidance');
   await accessibility(t,mode+' combat');
   await t.act('pause');
   await t.act('forecast');assert.match(await t.panel('forecast').locator('[data-watch-rules]').innerText(),hint);
   await t.act('dismiss');await t.act('home');await opener(p).waitFor();
   assert.deepEqual(await snap(p),prior);
   assert.deepEqual(await p.evaluate(()=>guideWrites),[]);
  }
  console.log(t.label+': all three planning/combat variants on installed offline Chrome; correct advice, label and control, full WCAG axe, zero save/cosmetic writes.');
  await c.close();
 }
}finally{await browser.close();server.close()}

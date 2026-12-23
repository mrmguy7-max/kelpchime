import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {serve} from '../tools/serve.mjs';
import {launch,options,watchPage} from './ui.mjs';
import {KEY} from '../docs/storage.js';
import {slotKey} from '../docs/master-slots.js';
import {levels} from '../docs/levels.js';
import {accessibility,fits} from './controls.mjs';

const engine=process.argv.includes('webkit')?'webkit':'chromium';
const draft=process.argv.includes('unsealed');
const {server,url}=await serve(),browser=await launch(engine),dir='test-results/masters-'+engine;
await mkdir(dir,{recursive:true});
const seed={schema:3,selected:'classic',prefs:{muted:true,still:true,reduced:true},
 charts:Object.fromEntries(['classic','surge','tempest'].map(m=>[m,{stars:Array(24).fill(3),last:0}]))};
const layouts=[{width:390,height:844},{width:320,height:568},{width:740,height:360},{width:568,height:320},{width:390,height:700}];
async function run(size,extended){
 const ctx=await browser.newContext({...options(size,true),...(draft?{serviceWorkers:'block'}:{})});
 await ctx.addInitScript(([key,value])=>{
  if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(value))
 },[KEY,seed]);
 try{
  const t=await watchPage(ctx,url,'masters-'+size.width+'x'+size.height),p=t.p;
  if(!draft){await t.offlineReady();await ctx.setOffline(true);await p.reload();await t.ready()}
  t.touch=true;
  const trophy=p.getByRole('dialog',{name:'Trophy Chart'});
  const state=()=>p.evaluate(()=>Object.entries(localStorage).sort());
  const snapshot=await state();
  const setup=async()=>{
   await p.locator('[data-trophy-open=home]').tap();await trophy.locator('[data-master-open]').tap();
   await t.panel('masters').waitFor();return t.panel('masters')
  };
  const shot=n=>p.screenshot({path:dir+'/'+size.width+'x'+size.height+'-'+n+'.png',animations:'disabled'});
  const slot=async(name,i)=>t.act(name,'[data-id="'+i+'"]');
  const commit=async()=>{await t.act('masterCommit');await t.panel('masterSlots').waitFor()};
  await setup();
  await t.panel('masters').getByLabel('Island').selectOption('8');
  await t.panel('masters').getByLabel('Difficulty').selectOption('surge');
  if(extended)await accessibility(t,'Watch setup');
  await t.act('masterSites');
  const editor=t.panel('masterSites');
  await editor.locator('.masterPlate img').evaluate(img=>img.decode());
  const coords=async()=>editor.evaluate(e=>{
   const plate=e.querySelector('.masterPlate').getBoundingClientRect();
   const pool=e.querySelector('.masterPool').getBoundingClientRect();
   const sites=[...e.querySelectorAll('.masterPad')].map(p=>{
    const r=p.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;
    return {x,y,ok:p.contains(document.elementFromPoint(x,y))};
   });
   return {w:plate.width,h:plate.height,sites,bounds:[plate.top,pool.top,plate.bottom,pool.bottom]};
  });
  const all=await coords();
  assert.equal(all.sites.length,levels[8].pads.length);
  assert(all.sites.every(s=>s.ok),JSON.stringify(all));
  assert(Math.abs(all.w/all.h-420/levels[8].height)<.01,JSON.stringify(all));
  assert(all.bounds[0]>=all.bounds[1]-.6&&all.bounds[2]<=all.bounds[3]+.6,JSON.stringify(all));
  // Real touch on the actual fourth stand, independent of Playwright auto-scroll.
  await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  await p.evaluate(()=>{
   window.masterUITest=[];
   for(const name of ['touchstart','touchend','pointerdown','pointerup','click'])document.addEventListener(name,e=>{
    const target=e.target.closest('button');window.masterUITest.push([name,target?.dataset.do,target?.dataset.id,e.target.tagName,e.target.className,e.isTrusted])
   },true)
  });
  await p.touchscreen.tap(all.sites[3].x,all.sites[3].y);
  try{await editor.locator('.masterSiteInfo[data-open=true]').waitFor({timeout:4000})}
  catch(e){console.log('Native touch diagnosis',engine,size,await p.evaluate(()=>window.masterUITest));await shot('raw-touch-failure');throw e;}
  assert.match(await editor.locator('.masterSiteInfo').innerText(),/Map default: Fast site/);
  await t.act('masterEffect','[data-key="neutral"]');
  await t.act('masterBackMap');
  await p.touchscreen.tap(all.sites[4].x,all.sites[4].y);
  await editor.locator('.masterSiteInfo[data-open=true]').waitFor();
  assert.match(await editor.locator('.masterSiteInfo').innerText(),/Map default: Neutral/);
  await t.act('masterEffect','[data-key="fast"]');
  assert.equal(await editor.locator('.masterPad[data-id="4"]').getAttribute('data-effect'),'fast');
  await t.act('masterBackMap');
  await p.touchscreen.tap(all.sites[5].x,all.sites[5].y);
  await editor.locator('.masterSiteInfo[data-open=true]').waitFor();
  const effects=editor.getByRole('group',{name:'Effect for Site 6'});
  const labels=['Map default','Neutral','Fast site','Slow site'];
  assert.equal(await effects.getByRole('button').count(),labels.length);
  for(const label of labels){
   const option=effects.getByRole('button',{name:new RegExp('^'+label)});
   const r=await option.boundingBox();
   assert(r.width>=43.9&&r.height>=43.9&&r.x>=-.5&&r.x+r.width<=size.width+.5,JSON.stringify({size,label,r}));
  }
  await t.act('masterEffect','[data-key="slow"]');
  await effects.getByRole('button',{name:/^Slow site/}).waitFor();
  assert.match(await effects.innerText(),/\+25% reload time/);
  assert.equal(await effects.getByRole('button',{name:/^Slow site/}).getAttribute('aria-pressed'),'true');
  assert.equal(await editor.locator('.masterPad[data-id="5"] small').innerText(),'▼');
  if(extended){
   await t.act('masterAll');
   assert.equal(await editor.locator('.masterPad[data-effect=slow]').count(),10);
   await t.act('masterEffect','[data-key="map"]');
   assert.equal(await editor.locator('.masterPad[data-effect="slow"]').count(),9);
   await t.act('masterDefaults');
   assert.equal(await editor.locator('.masterPad[data-effect=map]').count(),10);
   for(const [i,mode] of [[3,'neutral'],[4,'fast'],[5,'slow']]){
    await t.act('masterBackMap');await p.touchscreen.tap(all.sites[i].x,all.sites[i].y);
    await editor.locator('.masterSiteInfo[data-open=true]').waitFor();
    await t.act('masterEffect','[data-key="'+mode+'"]');
   }
  }
  if(size.height<=360&&size.width>size.height){
   const safe=await editor.locator('.masterSiteInfo').evaluate(panel=>{
    const pr=panel.getBoundingClientRect();
    return [...panel.querySelectorAll('button')].map(n=>{
     const r=n.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;
     const target=document.elementFromPoint(x,y),check=document.createRange();
     check.selectNodeContents(n);
     const glyphs=[...check.getClientRects()].every(q=>q.x>=r.x-.6&&q.right<=r.right+.6&&q.y>=r.y-.6&&q.bottom<=r.bottom+.6);
     return {action:n.dataset.do,label:n.innerText,rect:[r.x,r.y,r.width,r.height],panel:[pr.x,pr.y,pr.width,pr.height],glyphs,full:r.width>=43.9&&r.height>=43.9&&r.x>=pr.x-.6&&r.right<=pr.right+.6&&r.y>=pr.y-.6&&r.bottom<=pr.bottom+.6,
      visible:n.contains(target)}
    })
   });
   assert.equal(safe.length,8);
   if(safe.some(({glyphs,full,visible})=>!glyphs||!full||!visible))await shot('short-overflow');
   assert(safe.every(({glyphs,full,visible})=>glyphs&&full&&visible),JSON.stringify({size,safe}));
  }
  if(size.width<size.height&&size.height<=680){
   const sight=await editor.evaluate(e=>{
    const select=e.querySelector('.masterPad[aria-pressed="true"]');
    const panel=e.querySelector('.masterSiteInfo').getBoundingClientRect();
    const map=e.querySelector('.masterPool').getBoundingClientRect();
    const visible=n=>{const q=n.getBoundingClientRect();return q.top>=map.top-.6&&q.bottom<=panel.top+.6;};
    return select&&visible(select.querySelector('span'))&&visible(select.querySelector('small'));
   });
   assert(sight,'Selected stand and its effect badge must remain visible above the compact editor');
  }
  await shot('sites');
  await p.keyboard.press('Escape');
  await editor.locator('.masterSiteInfo[data-open=false]').waitFor();
  assert.deepEqual(await coords(),all,'Opening the edit controls must not move the board or pad hit areas');
  if(size.width===320||size.width===740){
   for(const [i,site] of all.sites.entries()){
    await p.touchscreen.tap(site.x,site.y);
    await editor.locator('.masterSiteInfo[data-open=true]').waitFor();
    assert.equal(await editor.locator('select[name=masterSite]').inputValue(),String(i));
    if(size.width===320)assert.equal(await editor.locator('.masterPlate').evaluate(n=>n.inert),true,'Covered pads leave keyboard tab order while compact sheet is open');
    await t.act('masterBackMap');
    assert.equal(await editor.locator('.masterPlate').evaluate(n=>n.inert),false);
    assert.deepEqual(await coords(),all);
    assert.equal(await editor.locator('[data-do=masterSite][data-id="'+i+'"]').evaluate(n=>n===document.activeElement),true,'Back to map restores focus to the same real site');
   }
   const lower=editor.locator('[data-do=masterSite][data-id="8"]');
   await lower.press('Enter');await editor.locator('.masterSiteInfo[data-open=true]').waitFor();
   assert.equal(await editor.locator('select[name=masterSite]').inputValue(),'8');
   await p.keyboard.press('Escape');await editor.locator('.masterSiteInfo[data-open=false]').waitFor();
   assert.equal(await lower.evaluate(n=>n===document.activeElement),true);
  }
  await t.act('masterDone');
  const master=t.panel('masters');await master.waitFor();
  assert.match(await master.locator('[data-do=masterSites] small').innerText(),/3 of 10/);
  await shot('setup');
  if(!extended){
   await t.act('takeMaster');await p.locator('#seabed').waitFor({state:'hidden'});
   assert.equal(await p.locator('#hud h2').innerText(),'Lace Reef');
   await t.act('forecast');
   const details=await t.panel('forecast').innerText();
   assert.match(details,/Your site changes: Fast sites: 5\. Neutral sites: 4\. Slow sites: 6\. \+25% reload time\./);
   assert.match(details,/Fast sites this wave · 5 and 7/);
   assert.doesNotMatch(details,/Fast sites · /);
   assert.match(details,/No changes to campaign saves/);
   await t.act('dismiss');await t.act('pause');await t.act('home');await t.ready();
   assert.deepEqual(await state(),snapshot);
   t.noErrors();console.log(engine,size,'four choices, trusted pad, keyboard, no shift, three effects launched on real Lace chart; no writes');return
  }
  if(draft&&!await p.evaluate(()=>!!navigator.locks?.request)){
   console.log(engine,size,'real board verified; unsealed context has neither Locks nor an active worker -- named writes intentionally not attempted');
   return
  }
  await t.act('masterSlots');
  const shelf=t.panel('masterSlots');
  for(let i=1;i<=5;i++){
   await slot('masterSave',i);
   await t.panel('masterSlotAction').getByLabel('Challenge name').fill(i===1?'Coral sprint':'Watch '+i);
   await commit()
  }
  assert.match(await shelf.innerText(),/All five slots are full/);
  await shot('slots');await fits(t,'all five filled slots');
  const filled=await state();
  const persisted=JSON.parse(filled.find(([key])=>key===slotKey(1))[1]);
  assert.deepEqual(persisted.config.effects,[[3,'neutral'],[4,'fast'],[5,'slow']]);
  if(!draft){
   await p.reload();await t.ready();t.touch=true;await t.offlineReady();
   await setup();await t.act('masterSlots');await slot('masterSelect',1);
   await slot('masterLoad',1);await master.waitFor();
   assert.match(await master.innerText(),/3 of 10/);
   await t.act('masterSites');
   assert.equal(await editor.locator('.masterPad[data-id="5"]').getAttribute('data-effect'),'slow');
   await t.act('masterDone');await master.waitFor();await t.act('masterSlots');await shelf.waitFor();
   assert.deepEqual(await state(),filled);
  }
  assert.equal(filled.filter(([k])=>k.startsWith('kelpchime.v3.side.masters.')).length,5);
  assert.deepEqual(filled.filter(([k])=>!k.startsWith('kelpchime.v3.side.masters.')),snapshot);
  await t.act('dismiss');
  const range=master.getByRole('slider');
  await range.press('ArrowRight');await range.press('ArrowRight');
  assert.equal(await range.inputValue(),'8');
  await t.act('masterSlots');
  await slot('masterSelect',1);await slot('masterReplace',1);
  assert.match(await t.panel('masterSlotAction').innerText(),/Saved[^]*6 waves[^]*Replace[^]*8 waves/);
  await shot('replace');
  await t.panel('masterSlotAction').getByRole('button',{name:'Cancel',exact:true}).tap();
  await shelf.waitFor();assert.deepEqual(await state(),filled);
  await slot('masterReplace',1);
  const stale=await p.evaluate(k=>{
   const r=JSON.parse(localStorage.getItem(k));r.name='Another tab changed this';
   const value=JSON.stringify(r);localStorage.setItem(k,value);return value;
  },slotKey(1));
  await t.act('masterCommit');
  assert.match(await t.panel('masterSlotAction').getByRole('status').innerText(),/changed/i);
  assert.equal(await p.evaluate(k=>localStorage.getItem(k),slotKey(1)),stale);
  await t.panel('masterSlotAction').getByRole('button',{name:'Cancel',exact:true}).tap();
  await slot('masterReplace',1);await t.panel('masterSlotAction').getByLabel('Challenge name').fill('Coral sprint revised');await commit();
  await slot('masterLoad',1);await master.waitFor();
  assert.match(await master.innerText(),/3 of 10/);
  await t.act('masterSlots');
  await slot('masterSelect',2);await slot('masterDelete',2);
  await t.panel('masterSlotAction').getByRole('button',{name:'Cancel',exact:true}).tap();
  assert.equal(await shelf.locator('[data-slot="2"]').getAttribute('data-state'),'ready');
  await slot('masterDelete',2);await commit();
  assert.equal(await shelf.locator('[data-slot="2"]').getAttribute('data-state'),'empty');
  // A changed geometry is offered for review without writing the older slot.
  const legacy=await p.evaluate(k=>{
   const r=JSON.parse(localStorage.getItem(k));r.config.layout='old-layout';
   const value=JSON.stringify(r);localStorage.setItem(k,value);return value
  },slotKey(1));
  await t.act('dismiss');await t.act('masterSlots');await slot('masterSelect',1);
  assert.equal(await shelf.locator('[data-slot="1"]').getAttribute('data-state'),'review');
  await slot('masterLoad',1);assert.match(await master.locator('.masterStatus').innerText(),/sites changed/);
  assert.equal(await p.evaluate(k=>localStorage.getItem(k),slotKey(1)),legacy);
  assert.match(await master.innerText(),/Map defaults/);
  await t.act('dismiss');await t.ready();
  const beforeReset=await state();
  await t.act('settings');await t.act('resetProgress');
  assert.match(await t.panel('resetProgress').innerText(),/saved Master['’]s Watch setups/);
  await t.act('cancelProgressReset');assert.deepEqual(await state(),beforeReset);
  await t.act('resetProgress');
  if(draft){
   await t.act('confirmProgressReset');
   await t.p.getByText(/Reload Kelpchime, then try resetting/).waitFor();
   assert.deepEqual(await state(),beforeReset);
   console.log(engine,size,'real slot writes/stale guard/cancel passed; unsealed worker correctly refuses Reset');
  }else{
   await t.act('confirmProgressReset');await t.ready();await t.p.getByText(/Progress reset/).waitFor();
   assert(!(await state()).some(([k])=>k.startsWith('kelpchime.v3.side.masters.')));
   await p.reload();await t.ready();await t.offlineReady();
   await p.locator('[data-trophy-open=home]').tap();assert.equal(await trophy.locator('[data-master-open]').count(),0);
   console.log(engine,size,'real slot writes/stale guard/cancel, confirmed scoped Reset and offline reload passed');
  }
  t.noErrors()
 }finally{await ctx.close()}
}
try{for(const [i,size] of layouts.entries())if((!process.argv.includes('short')||size.width===568)&&(!process.argv.includes('compact')||size.width===320)&&(!process.argv.includes('slots')||i===0))await run(size,i===0)}
finally{await browser.close();server.close()}

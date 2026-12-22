import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {serve} from '../tools/serve.mjs';
import {launch,contextFor,watchPage,phone,compact,options} from './ui.mjs';
import {accessibility,fits} from './controls.mjs';
import {chapters} from '../docs/navigation.js';
import {levels} from '../docs/levels.js';
import {KEY,runKey} from '../docs/storage.js';
import {bonusKey} from '../docs/trophy-projection.private.js';
import {currentCheckpoint,clone} from './scenario.mjs';

const {server,url}=await serve(),browser=await launch();
const dir='test-results/progression-rewards';
await mkdir(dir,{recursive:true});
const chart=value=>({stars:Array(24).fill(value),last:0,passage:{version:1,through:null}});
const keeper=value=>({schema:3,selected:'classic',charts:{classic:chart(value),surge:chart(value),tempest:chart(value)},
 prefs:{muted:true,reduced:true,still:true,speed:3}});
const snap=p=>p.evaluate(()=>Object.entries(localStorage).sort());
const trophy=p=>p.getByRole('dialog',{name:'Trophy Chart'});
const activities=t=>t.panel('activities');
const open=t=>t.p.locator('[data-trophy-open=home]:visible').tap();
const settled=t=>t.p.locator('#seabed').waitFor({state:'hidden'});
const abort=async t=>{await t.act('pause');await t.act('home');await t.ready()};
const screenshot=(p,name)=>p.screenshot({path:dir+'/'+name+'.png',animations:'disabled'});

async function setup(size,ledger,extras={}){
 const c=await contextFor(browser,size,true);
 await c.addInitScript(([k,v,extra])=>{
  if(!localStorage.getItem(k)){
   localStorage.setItem(k,JSON.stringify(v));
   for(const [key,data] of Object.entries(extra))localStorage.setItem(key,data)
  }
 },[KEY,ledger,extras]);
 const t=await watchPage(c,url,'progress '+size.width);
 await t.offlineReady();await c.setOffline(true);await t.p.reload();await t.ready();
 return {c,t}
}

async function locked(){
 const k=keeper(1),missing=chapters[0].ids.at(-1);
 for(const chart of Object.values(k.charts))chart.stars[missing]=0;
 const {c,t}=await setup(compact,k),p=t.p;
 try {
  const before=await snap(p);await t.act('activities');
  const menu=activities(t);
  for(const name of ['Practice','Rescue Watch']){
   const tile=menu.getByRole('button',{name:new RegExp('^'+name+'\\b')});
   assert(await tile.isDisabled());assert.match(await tile.innerText(),/Locked · 23\/24/);
  }
  assert.match(await menu.innerText(),/23\/24 Tempest/);
  await fits(t,'locked Activities');await accessibility(t,'locked Activities');
  await screenshot(p,'01-compact-activities-locked');
  await t.act('dismiss');await open(t);
  const d=trophy(p);
  assert.equal(await d.getByRole('button',{name:/^Lean Budget Watch/}).count(),0);
  const unlocks=d.getByRole('region',{name:'Campaign unlocks'});
  for(const key of ['practice','rescue','lean'])assert.match(await unlocks.locator('[data-unlock='+key+']').innerText(),/Locked · 23\/24/);
  await unlocks.scrollIntoViewIfNeeded();
  await screenshot(p,'02-compact-trophy-locked');
  const forged=await p.evaluate(()=>document.dispatchEvent(new CustomEvent('trophy-watch',{cancelable:true,detail:'reward:lean:shore'})));
  assert(forged,'a still-locked reward cannot enter by signal');
  assert(await d.isVisible());
  await p.keyboard.press('Escape');await d.waitFor({state:'hidden'});
  assert.deepEqual(await snap(p),before);
  t.noErrors();
 }finally{await c.close()}
}

async function watch(t,region,label){
 const p=t.p,d=trophy(p);
 await open(t);await d.getByRole('button',{name:region.name,exact:true}).tap();
 await d.getByRole('button',{name:new RegExp('^'+label)}).tap();
 await settled(t);
 assert.equal(await p.locator('#hud h2').innerText(),levels[region.ids[0]].name);
 if(levels[region.ids[0]].layout==='portrait-coast-v1'){
  assert(await p.locator('#stage').evaluate(n=>n.classList.contains('portraitBoard')),'actual challenge uses a portrait map');
 }
 assert.match(await t.button('start').innerText(),label.startsWith('Lean')?/wave 4/i:/wave 2/i);
}
async function earnedWatches(){
 const {c,t}=await setup(phone,keeper(1),{'another-app':'keep'}),p=t.p;
 try{
  const before=await snap(p);
  await t.act('activities');
  for(const name of ['Practice','Rescue Watch'])assert(await activities(t).getByRole('button',{name:new RegExp('^'+name+'\\b')}).isEnabled());
  await screenshot(p,'03-phone-activities-unlocked');
  await t.act('dismiss');
  for(const region of chapters)for(const label of ['Surge Trial','Tempest No Bell','Lean Budget Watch']){
   await watch(t,region,label);
   if(label==='Tempest No Bell'){
    await t.act('forecast');
    assert.match(await t.panel('forecast').locator('[data-watch-rules]').innerText(),/Bell disabled/);
    await t.act('dismiss');
   }
   await abort(t);
  }
  assert.deepEqual(await snap(p),before,'launch, inspect, quit must leave every save unchanged');

  const second=await watchPage(c,url,'second local trophy window');
  const shore=chapters[0];
  // An unarmed genuine loss cannot earn the badge.
  await watch(t,shore,'Tempest No Bell');await t.act('start');await t.act('launch');
  await t.panel('result').waitFor({timeout:55_000});
  assert.match(await t.panel('result').innerText(),/Bell tower breached/);
  assert.doesNotMatch(await t.panel('result').innerText(),/badge earned/i);
  await t.act('home');await t.ready();
  assert.deepEqual(await snap(p),before);
  const paid=[[t,shore,'surge','Surge Trial',0,'bomb'],[second,shore,'tempest','Tempest No Bell',0,'bomb']];
  // The native Ferry paths are longer and curved lower. Check a legal
  // real formation at an ordinary price through the same touch controls.
  if(levels[chapters[1].ids[0]].layout==='portrait-coast-v1')paid.push([t,chapters[1],'surge','Surge Trial',4,'shoal']);
  for(const [tab,region,kind,label,site,tower] of paid){
   await watch(tab,region,label);
   const before=await tab.money();
   await tab.issue(['build',site,tower]);
   if(region!==shore)assert.equal(before-await tab.money(),75,'native Surface Surge paid the normal Shoalkeeper price');
   await tab.act('start');
   const result=tab.panel('result');await result.waitFor({timeout:55_000});
   assert.match(await result.innerText(),/Unranked watch cleared/);
   assert.match(await result.innerText(),new RegExp(label+' completion badge earned'));
   assert.match(await result.innerText(),/Completion badges save separately\. No campaign stars or progress change\./);
   assert.equal(await tab.life(),6);
   assert.equal(await tab.p.evaluate(k=>localStorage.getItem(k),bonusKey(kind,region.key)),'1');
   await tab.act('home');await tab.ready()
  }
  const keys=paid.map(([,region,kind])=>[bonusKey(kind,region.key),'1']);
  const withBadges=[...before,...keys].sort();
  assert.deepEqual(await snap(p),withBadges,'separate wins merge without ranked/appearance writes');
  await p.reload();await t.ready();await t.offlineReady();assert.deepEqual(await snap(p),withBadges);
  await open(t);
  const d=trophy(p);
  const track=d.getByRole('region',{name:'Shore regional rewards'});
  assert.equal(await track.locator('[data-badge=completed]').count(),2);
  await screenshot(p,'04-phone-completed-region');
  await d.getByRole('button',{name:'Bonus Watches'}).tap();
  assert.match(await d.getByRole('button',{name:/^Surge Trial/}).innerText(),/Badge earned/);
  await accessibility(t,'earned side badges');await screenshot(p,'05-phone-bonus-completed');
  await p.keyboard.press('Escape');await second.p.close();
  // Real owner confirmation only, in this synthetic disposable profile.
  await t.act('settings');await t.act('resetProgress');await t.act('confirmProgressReset');
  await p.getByText('Progress reset. Your settings are unchanged.',{exact:true}).waitFor();
  assert.deepEqual((await snap(p)).filter(([k])=>k.startsWith('kelpchime.v3.side.bonus')),[]);
  assert.equal(await p.evaluate(()=>localStorage.getItem('another-app')),'keep');
  await open(t);assert.equal(await trophy(p).locator('[data-badge=completed]').count(),0);
  assert.equal(await trophy(p).locator('[data-crown]').getAttribute('data-crown'),'locked');
  t.noErrors();
 }finally{await c.close()}
}

async function cascadeInPlayer(){
 for(const mode of ['surge','tempest']){
  const k=keeper(0),label=mode==='surge'?'Surge':'Tempest';
  k.charts[mode].stars.fill(1);
  const {c,t}=await setup(mode==='surge'?compact:phone,k,{'cascade-test-unrelated':'keep'}),p=t.p;
  try {
   const before=await snap(p);
   await t.act('activities');
   const menu=activities(t);
   for(const name of ['Practice','Rescue Watch']){
    const tile=menu.getByRole('button',{name:new RegExp('^'+name+'\\b')});
    assert(await tile.isEnabled());
    assert.match(await tile.innerText(),new RegExp('Unlocked via '+label));
    assert.match(await tile.innerText(),/on one difficulty/);
   }
   await accessibility(t,'Activities via '+label);
   await screenshot(p,'07-activities-via-'+mode);
   await t.act('practice');await t.act('drill','[data-key="opening"]');await settled(t);
   assert.match(await t.button('start').innerText(),/wave 1/i);
   await abort(t);
   await t.act('activities');await t.act('rescue');await t.act('takeWatch');await settled(t);
   assert.equal(await t.life(),3);assert.equal(await t.money(),130);
   assert.match(await t.button('start').innerText(),/wave 5/i);await abort(t);

   const shore=chapters[0];
   await open(t);const d=trophy(p);
   const track=d.getByRole('region',{name:'Shore regional rewards'});
   assert.equal(await d.locator('[data-trophy-total=classic]').innerText(),'0');
   assert.equal(await d.locator('[data-region-badge=classic]').getAttribute('data-badge'),'locked');
   const all=d.getByRole('region',{name:'Campaign unlocks'});
   assert.match(await all.innerText(),/Stars stay with the difficulty you played/);
   await all.scrollIntoViewIfNeeded();
   await screenshot(p,'08-campaign-unlocks-via-'+mode);
   const lean=d.getByRole('button',{name:/^Lean Budget Watch/});
   assert.equal(await lean.count(),mode==='tempest'?1:0);
   if(mode==='tempest'){
    assert.equal(await d.locator('[data-trophy-total=surge]').innerText(),'0');
    assert.equal(await track.locator('[data-region-badge=surge]').getAttribute('data-badge'),'locked');
    assert.equal(await track.locator('[data-region-badge=surge]').getAttribute('data-watch-access'),'tempest');
    assert.match(await track.locator('[data-region-badge=surge]').innerText(),/Unlocked via Tempest/);
    await track.scrollIntoViewIfNeeded();
    await screenshot(p,'09-eligible-surge-no-surge-medal');
   }
   await p.keyboard.press('Escape');
   await watch(t,shore,'Surge Trial');await abort(t);
   if(mode==='tempest'){await watch(t,shore,'Lean Budget Watch');await abort(t)}
   assert.deepEqual(await snap(p),before,'eligibility and side starts do not change any ranked/side bytes');

   // Portable browser snapshot uses the actual keeper and side cutoffs;
   // unlocks recompute after restoring into a fresh profile, not from flags.
   const replica=await browser.newContext({...options(phone,true),storageState:await c.storageState()});
   try{
    const copy=await watchPage(replica,url,'migrated '+label);
    await copy.offlineReady();await replica.setOffline(true);await copy.p.reload();await copy.ready();
    await copy.act('activities');
    assert.match(await activities(copy).innerText(),new RegExp('Unlocked via '+label));
    assert.deepEqual(await snap(copy.p),before);
    if(mode==='tempest'){
     await copy.act('dismiss');await copy.act('settings');await copy.act('resetProgress');
     await copy.act('confirmProgressReset');
     await copy.p.getByText('Progress reset. Your settings are unchanged.',{exact:true}).waitFor();
     await copy.act('activities');
     assert.match(await activities(copy).innerText(),/Locked · 0\/24 on Classic/);
     assert.match(await activities(copy).innerText(),/Locked · 0\/24 on Surge/);
     assert.equal(await copy.p.evaluate(()=>localStorage.getItem('cascade-test-unrelated')),'keep');
    }
   }finally{await replica.close()}
  }finally{await c.close()}
 }
}
async function finalRankedCredit(){
 const k=keeper(0);k.charts.classic.stars.fill(1);k.charts.classic.stars[0]=0;
 const {game:g}=currentCheckpoint(0,levels[0].waves.length);
 g.s.runId='real-last-missing-classic-clear';
 assert(g.start());
 const trail=[];
 while(g.s.mode==='sail'){trail.push(clone(g.s));g.step()}
 assert.equal(g.s.mode,'won');
 const s=trail.at(-13);
 const raw=JSON.stringify({schema:s.layout?4:3,state:s}),key=runKey(0,'classic',false,s.scoreRevision,s.layout);
 const {c,t}=await setup(phone,k,{[key]:raw});
 try{
  await t.act('go');await t.panel('pause').waitFor();await t.act('resume');
  const report=t.panel('report');await report.waitFor();
  assert.match(await report.innerText(),/Practice unlocked\./);
  await screenshot(t.p,'06-phone-practice-earned-at-result');
  await t.act('chart');await t.act('home');await t.act('activities');
  assert(await activities(t).getByRole('button',{name:/^Practice\b/}).isEnabled());
  t.noErrors()
 }finally{await c.close()}
}

try{
 if(process.argv.includes('cascade')){await cascadeInPlayer();console.log('Single-tier higher access, no lower medals, trusted activity launches, portable profile and Reset all pass.')}
 else if(!process.argv.includes('ranked')){
  await cascadeInPlayer();console.log('Single-tier higher access, no lower medals, trusted activity launches, portable profile and Reset all pass.');
  await locked();console.log('23/24 has usable requirements, no launch, no writes; compact offline and axe checked.');
  await earnedWatches();console.log('All 12 entries launch exact canonical coast and rules; loss/quit are inert, real two-tab wins preserve independent badges through offline reopen and reset.');
 }
 if(!process.argv.includes('cascade')){await finalRankedCredit();console.log('Actual last ranked wave grants missing 24th Classic credit and announces Practice, then exposes it in Activities.')}
}finally{await browser.close();server.close()}

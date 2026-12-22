// Genuine recorded Wave 11 settlement, real pointer controls, offline
// reload and a fresh browser profile that receives only durable storage.
import assert from 'node:assert/strict';
import {serve} from '../tools/serve.mjs';
import {launch,contextFor,watchPage,compact,phone,options} from './ui.mjs';
import {currentCheckpoint,currentRecipe,clone,loadWatch,openWatch} from './scenario.mjs';
import {KEY,LogBook,runKey} from '../docs/storage.js';
import {normalScore} from '../docs/scores.js';
import {levels} from '../docs/levels.js';
import {gear} from '../docs/catalog.js';
import {trial} from './plans.mjs';
import {KEEL_WAVE} from '../docs/keel.js';
import {trackFor} from '../docs/map-layout.js';

const {server,url}=await serve(),browser=await launch(process.env.KELP_ENGINE||'chromium');
const seen='kelpchime.drawer.keel',id=3;
const keyFor=s=>runKey(s.id,s.difficulty,s.free,s.scoreRevision,s.layout);
const raw=(t,k)=>t.p.evaluate(key=>localStorage.getItem(key),k);
const thumb=t=>t.p.locator('#towerLauncher');
const card=t=>t.button('pick','[data-type="keel"]');
const badge=t=>thumb(t).locator('.newTower:visible');
const cardBadge=t=>card(t).locator('.newTower:visible');
const ready=t=>t.p.locator('#seabed').waitFor({state:'hidden'});
const open=async t=>{await t.act('trayOpen');await t.button('trayClose').waitFor()};
const previous=()=>{
 const {game}=currentCheckpoint(id,KEEL_WAVE);
 assert(game.start());let frames=[];
 while(game.s.mode==='sail'){frames.push(clone(game.s));game.step()}
 assert.equal(game.s.wave,KEEL_WAVE);
 assert(game.s.money<gear.keel.cost,'badge scenario cannot afford Keel after payment');
 return frames.at(-56)
};

async function campaign(){
 const c=await contextFor(browser,compact);
 let t;
 try{
  t=await watchPage(c,url,'keel-new-campaign');
  const s=previous(),key=keyFor(s);await loadWatch(t,s,{autoNext:false,speed:1});
  await t.act('go');await t.panel('pause').waitFor();
  await t.act('resume');await thumb(t).focus();
  assert.equal(await badge(t).count(),0,'last moments of Wave 11 are not yet eligible');
  assert.equal(await card(t).count(),0);
  await badge(t).waitFor();
  assert.equal(await t.p.evaluate(()=>document.activeElement.id),'towerLauncher','eligibility disclosure does not seize focus');
  assert.equal(await t.button('trayClose').count(),0,'eligibility does not auto-open');
  assert.equal(await t.panel('pause').count(),0,'eligibility does not open a panel');
  const done=await raw(t,key);
  assert.equal(JSON.parse(done).state.wave,KEEL_WAVE);
  assert.equal(JSON.parse(done).state.mode,'plan');
  assert.equal(await raw(t,seen),null,'visibility alone does not mark it read');
  assert.equal(await t.p.getByRole('button',{name:/Towers.*New tower: Leviathan Keel/}).count(),1);
  await t.screenshot('new-thumb',true);
  await open(t);
  await cardBadge(t).waitFor();
  const next=t.button('browse','[data-id="1"]');
  for(let i=0;i<16&&await next.getAttribute('aria-disabled')!=='true';i++)await t.act('browse','[data-id="1"]');
  await t.screenshot('new-card',true);
  assert.match(await card(t).getAttribute('class'),/\bdim\b/);
  assert.equal(await t.p.getByRole('button',{name:/New.*Leviathan Keel/}).count(),1,'card announces the new availability without calling it affordable');
  await t.act('trayClose');await badge(t).waitFor();await open(t);
  await t.act('pick','[data-type="keel"]');
  assert.equal(await cardBadge(t).count(),0);
  assert.equal(await raw(t,key),done,'acknowledgment does not alter combat/payout');
  await t.act('trayClose');
  assert.equal(await badge(t).count(),0);
  await c.setOffline(true);
  await t.p.reload();await t.ready();await t.offlineReady();
  await t.act('go');await ready(t);
  assert.equal(await badge(t).count(),0);
  assert.equal(await raw(t,key),done);
  await open(t);assert.equal(await cardBadge(t).count(),0);
  const copy=await browser.newContext({...options(compact),storageState:await c.storageState()});
  try{
   const restored=await watchPage(copy,url,'keel-new-after-reopen');
   await restored.offlineReady();await restored.act('go');await ready(restored);
   assert.equal(await badge(restored).count(),0,'only durable storage was copied, not session storage');
   assert.equal(await raw(restored,key),done);await open(restored);
   assert.equal(await cardBadge(restored).count(),0);
   restored.noErrors()
  }finally{await copy.close()}
  t.noErrors();console.log('Real W11→W12 activates the collapsed/carded marker at low shells, without focus/pause/open/write; acknowledgment survives offline reload and a fresh profile.')
 }catch(e){await t?.screenshot('failure',true);throw e}
 finally{await c.close()}
}
async function autoplay(){
 const c=await contextFor(browser,phone);
 try{
  const t=await watchPage(c,url,'keel-new-instant');
  const s=previous(),key=keyFor(s);await loadWatch(t,s,{autoNext:true,autoDelay:0,speed:1});
  await t.act('go');await t.panel('pause').waitFor();await t.act('resume');
  await badge(t).waitFor();
  await t.p.waitForFunction(([k,w])=>{
   const s=JSON.parse(localStorage.getItem(k)).state;
   return s.mode==='sail'&&s.wave===w&&s.tick>0
  },[key,KEEL_WAVE],{timeout:9000});
  assert.equal(await t.button('trayClose').count(),0);
  assert.equal(await t.panel('pause').count(),0);
  assert.equal(await raw(t,seen),null);
  t.noErrors();console.log('The badge neither pauses nor disarms instant autoplay across the real Wave 12 gate.')
 }finally{await c.close()}
}
async function freeAndSide(){
 const c=await contextFor(browser,phone);
 try{
  const revision=normalScore('classic'),win=trial(0,'classic',currentRecipe(0).slice(0,2),{revision}).game.s;assert.equal(win.mode,'won');win.runId='guide-approved-example';
  const track=trackFor(0,win.layout);
  const chart={stars:levels.map(l=>l.id===0?3:0),[track?track+'Wins':'wins']:{0:win},last:0};
  const data=new Map([[KEY,JSON.stringify({schema:3,selected:'classic',scoreRevision:revision,charts:{classic:{coastScore:chart}},prefs:{muted:true}})]]);
  const disk={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
  const encore=new LogBook(disk).freeWatch(0);
  assert.equal(encore.s.wave,0);assert.ok(encore.s.free);
  const t=await watchPage(c,url,'keel-new-free');
  await openWatch(t,encore.s,{},{0:win});
  await badge(t).waitFor();await open(t);await cardBadge(t).waitFor();
  // Closing/reopening without ever choosing Keel leaves the discrete badge.
  await t.act('trayClose');await badge(t).waitFor();
  await t.act('pause');await t.act('home');
  // The focused side fixture supplies the recognized Classic credits, not
  // a sold or cleared ranking in the old compatibility shelf.
  await t.p.evaluate(({key,revision})=>{
   const v=JSON.parse(localStorage.getItem(key)),active=v.charts.classic.coastScore;
   if(v.scoreRevision!==revision||!Array.isArray(active?.stars)||active.stars.length!==24)throw Error('Expected current Classic star vector');
   active.stars=Array.from(active.stars,n=>Math.max(n||0,1));
   localStorage.setItem(key,JSON.stringify(v));
  },{key:KEY,revision});
  // Reopen the profile so the application reads the changed fixture credit.
  await t.p.reload({waitUntil:'domcontentloaded'});await t.ready();await t.offlineReady();
  const saved=await raw(t,KEY),free=await raw(t,keyFor(encore.s));assert(free);
  await t.act('activities');
  assert.equal(await t.button('practice').isDisabled(),false);
  await t.act('practice');await t.act('drill','[data-key="armor"]');await ready(t);
  assert.match(await t.button('start').innerText(),/wave 12/i);
  assert.equal(await badge(t).count(),0);await open(t);
  assert.equal(await card(t).count(),0);
  assert.equal(await raw(t,KEY),saved);assert.equal(await raw(t,keyFor(encore.s)),free);
  t.noErrors();console.log('Genuine Freeplay W1 shows the marker immediately; side Practice W12 does not disclose Keel at all.')
 }finally{await c.close()}
}
try{await campaign();await autoplay();await freeAndSide()}
finally{await browser.close();server.close()}

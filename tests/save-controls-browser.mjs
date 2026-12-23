// Hosted browser gate. Uses real local tabs and normal game controls; no
// game globals, time acceleration, remote pages, or existing player data.
import assert from 'node:assert/strict';
import {serve} from '../tools/serve.mjs';
import {launch,contextFor,watchPage,compact,phone,desktop,iphone} from './ui.mjs';
import {KEY,LEGACY,PREVIOUS,progressResetKey} from '../docs/storage.js';
import {freeKey,key,prefs,seedWatch} from './save-controls-fixture.mjs';

const engine=process.argv.includes('webkit')?'webkit':'chromium';
const {server,url}=await serve();
let browser;
const raw=(t,k)=>t.p.evaluate(key=>localStorage.getItem(key),k);
const bytes=t=>t.p.evaluate(()=>Object.entries(localStorage).filter(([k])=>k!=='qa.save-fill').sort());
const cache=t=>t.p.evaluate(async()=>await caches.keys());
const win=t=>t.p.evaluate(k=>JSON.parse(localStorage.getItem(k))?.charts?.classic?.coastScore?.coastWins?.[0],KEY);
const board=t=>t.p.locator('#seabed').waitFor({state:'hidden'});
async function profile(size,kind,options={}){
  const context=await contextFor(browser,size,size.width<900);
  await context.addInitScript(({initial,reset,previous})=>{
    if(!localStorage.getItem('qa.other-project')){
      for(const [k,v] of Object.entries(initial))localStorage.setItem(k,v);
    }
    const original=Storage.prototype.setItem;
    Storage.prototype.setItem=function(k,v){
      if(this===localStorage){
        const fault=sessionStorage.getItem('qa.reset-fault');
        if(fault==='marker'&&k===reset||fault==='ledger'&&k===previous)
          throw new DOMException('Disposable test storage limit','QuotaExceededError');
      }
      return original.call(this,k,v)
    };
    // Delay the real controller's client count only on explicit test opt-in.
    // This preserves real worker semantics while forcing a reliable Cancel race.
    if(typeof ServiceWorker!=='undefined'){
      const post=ServiceWorker.prototype.postMessage;
      ServiceWorker.prototype.postMessage=function(message,transfer){
        if(message==='KELPCHIME_RESET_WINDOW'&&sessionStorage.getItem('qa.delayed-count')){
          const worker=this;setTimeout(()=>post.call(worker,message,transfer),1100);return
        }
        return post.call(this,message,transfer)
      }
    }
  },{initial:seedWatch(kind,options),reset:progressResetKey,previous:PREVIOUS});
  const tab=await watchPage(context,url,engine+'-'+kind+'-'+size.width);await tab.offlineReady();
  return {context,tab}
}
async function play(t,free=false){
  if(free){
    await t.act('chart');await t.act('sea','[data-id="0"]');await t.act('island','[data-id="0"]');
    assert.match(await t.p.locator('#destination h2').innerText(),/Kitewater Reach/);
    await t.act('free','[data-id="0"]')
  }
  else await t.act('go');
  await board(t)
}
async function blocked(t){
  const pane=t.panel('saveBlocked'),msg=pane.getByRole('alert');
  await msg.waitFor();assert.match(await msg.innerText(),/Another tab changed this game.*not saved/);
  assert.equal(await t.button('retrySave').count(),0);assert.equal(await t.button('free').count(),0);
  const reload=t.button('reloadProgress');
  assert.equal(await reload.innerText(),'Reload saved game');
  assert.equal(await t.p.evaluate(()=>document.activeElement.dataset.do),'reloadProgress');
  await msg.evaluate(p=>{p.tabIndex=-1;p.focus()});
  // Repeated Escape can otherwise exhaust the browser's cancelable native
  // CloseWatcher events. The recovery action must remain available.
  for(let i=0;i<6;i++)await t.p.keyboard.press('Escape');
  await t.p.keyboard.down('Escape');await t.p.keyboard.down('Escape');await t.p.keyboard.up('Escape');
  await t.p.keyboard.press('Space');
  assert(await pane.isVisible());assert.equal(await t.panel('report').count(),0);
  await t.p.keyboard.press('Tab');
  assert(await reload.evaluate(b=>b===document.activeElement),'Reload remains keyboard reachable');
  // Model the native dialog having already closed (e.g. a noncancelable
  // platform close request), without changing the saved watch or UI state.
  await pane.evaluate(dialog=>dialog.close());
  await reload.waitFor();
  assert(await pane.isVisible(),'a native close cannot strand the frozen watch without a reload choice');
  await t.screenshot('protected-reload');
  t.noErrors()
}
async function reload(t){
  await Promise.all([t.p.waitForEvent('domcontentloaded'),t.act('reloadProgress')])
}
async function twoTabs(size,free=false){
  const {context,tab:a}=await profile(size,free?'free':'ranked');
  try{
    await context.setOffline(true);
    const b=await watchPage(context,url,engine+'-other-disposable-tab');await b.offlineReady();
    await play(a,free);await play(b,free);
    const k=free?freeKey:key,first=JSON.parse(await raw(a,k)).state;
    await a.act('pause');await a.act('settings');await a.act('toggle','[data-key="contrast"]');
    await a.act('dismiss');await a.act('resume');
    assert.equal(await b.panel('saveBlocked').count(),0,'settings-only change does not pause the other tab');
    const oldLedger=await raw(a,KEY);
    await a.issue(['build',0,'dart']);
    await b.p.bringToFront();await blocked(b);
    const owner=await raw(a,k),s=JSON.parse(owner).state;
    assert.equal(s.runId,first.runId);assert.equal(s.wave,first.wave);
    assert.equal(s.towers[0].type,'dart');assert.equal(s.towers[2],null);
    assert.equal(await raw(a,KEY),oldLedger);assert.equal(await raw(b,k),owner);
    await reload(b);await b.ready();await b.offlineReady();await play(b,free);
    await b.p.locator('[data-do="site"][data-id="0"][aria-label*="Harpoon"]').waitFor();
    assert.equal((await b.state(0,'classic',free)).runId,s.runId);
    assert.equal(await raw(b,k),owner);await b.p.close();
    if(!free){
      await a.p.bringToFront();await a.act('start');await a.finishWave(true);
      const credit=await win(a);assert.equal(credit.runId,s.runId);
      assert.deepEqual(credit.receipt,{wave:12,bounty:79,award:34,interest:0,balance:520});
      assert.equal(credit.life,6);assert.equal(credit.kills,340);assert(await a.button('free').isVisible())
    }else assert.equal(await raw(a,KEY),oldLedger);
    a.noErrors();console.log(engine,free?'Freeplay conflict and real reload':'ranked conflict before launch, protected writer and real final payout')
  }finally{await context.close()}
}
async function activeTab(size){
  const {context,tab:b}=await profile(size,'ranked',{pauseEdit:true});
  try{
    await play(b);await b.act('start');await b.site(2);
    assert.match(await b.p.locator('#hud .kicker').innerText(),/^Wave on hold\s*·\s*12\/12$/i);
    const seen=await b.state();
    assert.equal(seen.mode,'sail');
    const a=await watchPage(context,url,engine+'-new-active-tab');
    await play(a);await a.panel('pause').waitFor();await a.act('resume');
    await a.issue(['build',0,'dart']);
    await b.p.bringToFront();await blocked(b);
    const owner=await a.state();
    assert.equal(owner.runId,seen.runId);assert.equal(owner.towers[0].type,'dart');
    assert.equal(await win(b),undefined);
    console.log(engine,'active auto-enabled battle blocked after first divergent checkpoint')
  }finally{await context.close()}
}
async function actualQuota(size){
  const {context,tab:t}=await profile(size,'quota');
  try{
    await play(t);
    const before=await bytes(t),state=await t.state();
    const capacity=await t.p.evaluate(()=>{
      const k='qa.save-fill';
      const attempt=n=>{try{localStorage.setItem(k,'x'.repeat(n));return true}
        catch(e){if(e.name!=='QuotaExceededError')throw e;return false}};
      let lo=0,hi=1024*1024;
      while(hi<=32*1024*1024&&attempt(hi)){lo=hi;hi*=2}
      if(hi>32*1024*1024)throw Error('No local quota boundary within the test maximum');
      while(lo+1<hi){const n=Math.floor((lo+hi)/2);if(attempt(n))lo=n;else hi=n}
      if(!attempt(lo)||attempt(lo+1))throw Error('Failed to establish repeatable real quota boundary');
      return lo
    });
    assert(capacity>0);await t.act('start');
    const cue=t.p.locator('#watch-save');await cue.waitFor();assert.equal(await cue.innerText(),'Not saved');
    const pause=t.button('pause'),box=await pause.boundingBox();
    assert(box.width>=43.5&&box.height>=43.5);assert.equal(await pause.getAttribute('aria-describedby'),'watch-save');
    await t.finishWave(true);
    assert.equal(await t.button('reloadProgress').count(),0);
    assert.equal(await t.button('free').count(),0);assert.equal(await win(t),undefined);
    assert.deepEqual(await bytes(t),before);
    await t.act('retrySave');assert.equal(await win(t),undefined);
    await t.p.evaluate(()=>localStorage.removeItem('qa.save-fill'));
    await t.act('retrySave');assert(await t.button('free').isVisible());
    const credited=await win(t);
    assert.equal(credited.runId,state.runId);assert.equal(credited.receipt.wave,12);assert.equal(credited.life,6);
    assert.equal(await t.button('retrySave').count(),0);
    const saved=await raw(t,KEY);
    await t.p.reload();await t.ready();await t.offlineReady();assert.deepEqual(await win(t),credited);
    assert.equal(await raw(t,KEY),saved);
    console.log(engine,'real quota boundary, temporary save cue, no premature payout and one real paid retry')
  }finally{await context.close()}
}
const resetPanel=t=>t.panel('resetProgress');
async function openReset(t){await t.act('settings');await t.act('resetProgress');await resetPanel(t).waitFor()}
async function resetFaults(size){
  const {context,tab:t}=await profile(size,'paid');
  try{
    const initial=await bytes(t),cached=await cache(t);
    await openReset(t);
    await t.p.evaluate(()=>sessionStorage.setItem('qa.reset-fault','marker'));
    await t.act('confirmProgressReset');
    await resetPanel(t).getByRole('alert').filter({hasText:'Reset did not start'}).waitFor();
    assert(await t.button('cancelProgressReset').isVisible());assert.deepEqual(await bytes(t),initial);
    await t.act('cancelProgressReset');await t.act('dismiss');
    await t.p.evaluate(()=>sessionStorage.setItem('qa.reset-fault','ledger'));await openReset(t);await t.act('confirmProgressReset');
    const pending=resetPanel(t).getByRole('alert').filter({hasText:'Reset confirmed'});
    await pending.waitFor();const marker=await raw(t,progressResetKey);
    assert(JSON.parse(marker).pending);assert.equal(await raw(t,'kelpchime.drawer.keel'),null);
    assert.equal(await t.button('cancelProgressReset').count(),0);assert.equal(await t.button('confirmProgressReset').count(),0);
    assert.equal(await t.button('dismiss').innerText(),'Close');await t.act('dismiss');
    assert.match(await t.panel('settings').innerText(),/Reset confirmed/);
    // The failed deletion is real. Inject only the installer's notification
    // at this boundary; ordinary waiting-worker activation is tested separately.
    assert.equal(await t.p.evaluate(()=>{
     const status=window.harbor.status;
     try{
      window.harbor.status=()=>({...status(),update:true});
      window.dispatchEvent(new Event('harborchange'));
      return !!document.querySelector('#menu [data-do=install]');
     }finally{window.harbor.status=status}
    }),false,'an available update does not displace pending Reset recovery');

    assert.doesNotMatch(await t.panel('settings').innerText(),/Progress and settings are saved|Another tab/);
    await t.act('dismiss');
    await t.p.locator('#menu').getByRole('alert').filter({hasText:'Reset confirmed'}).waitFor();
    assert.equal(await t.button('go').count(),0);assert.equal(await raw(t,progressResetKey),marker);
    await context.setOffline(true);await reload(t);
    await t.p.locator('#menu').getByRole('alert').filter({hasText:'Reset confirmed'}).waitFor();
    assert.equal(await raw(t,progressResetKey),marker);
    await t.p.evaluate(()=>sessionStorage.removeItem('qa.reset-fault'));await reload(t);await t.ready();await t.offlineReady();
    assert.equal(JSON.parse(await raw(t,progressResetKey)).pending,false);
    for(const k of [KEY,LEGACY,PREVIOUS])assert.deepEqual(JSON.parse(await raw(t,k)).prefs,prefs);
    assert.equal(await raw(t,'qa.other-project'),'never change');assert.deepEqual(await cache(t),cached);
    await t.act('chart');assert.match(await t.p.locator('#chartHead').innerText(),/0\s*\/\s*72/);
    await t.act('sail');await board(t);assert.equal(await t.money(),140);
    assert.equal(await win(t),undefined);t.noErrors();
    console.log(engine,'distinct pre-marker error, irreversible Close, persisted Home status and exact offline recovery')
  }finally{await context.close()}
}
async function cancelAndReopen(){
  const {context,tab:t}=await profile(desktop,'paid');
  try{
    await t.p.evaluate(()=>sessionStorage.setItem('qa.delayed-count','yes'));const before=await bytes(t);
    await openReset(t);await t.button('confirmProgressReset').focus();await t.p.keyboard.press('Enter');
    assert(await t.button('confirmProgressReset').isDisabled());
    await t.button('cancelProgressReset').focus();await t.p.keyboard.press('Enter');
    await t.button('resetProgress').focus();await t.p.keyboard.press('Enter');
    await resetPanel(t).waitFor();
    await t.p.waitForTimeout(2700); // longer than the original worker-count timeout
    assert.deepEqual(await bytes(t),before);
    assert(await t.button('confirmProgressReset').isEnabled());assert.equal(await raw(t,progressResetKey),null);
    await t.button('confirmProgressReset').focus();await t.p.keyboard.press('Enter');
    await t.p.getByRole('status').filter({hasText:'Progress reset. Your settings are unchanged.'}).waitFor();
    assert.equal(JSON.parse(await raw(t,progressResetKey)).pending,false);
    console.log(engine,'cancelled asynchronous confirmation cannot reset a reopened dialog; fresh keyboard consent works')
  }finally{await context.close()}
}
try{
  browser=await launch(engine);
  const size=engine==='webkit'?iphone:compact;
  await twoTabs(size);
  await twoTabs({width:568,height:320},true);
  await activeTab(phone);
  await actualQuota(size);
  await resetFaults(size);
  await cancelAndReopen();
}finally{await browser?.close();await new Promise(resolve=>server.close(resolve))}

import assert from 'node:assert/strict';
import {finaleId} from '../docs/navigation.js';
import {serve} from '../tools/serve.mjs';
import {launch,contextFor,watchPage,compact,desktop,iphone} from './ui.mjs';
import {controls,loss,keyboard,background,fits} from './controls.mjs';
import {pinnedPrior} from './pinned-prior.mjs';

const local=await serve();
const url=local.url;
const profiles={
  compact:{size:compact,scan:true,full:true},
  desktop:{size:desktop,keys:true},
  webkit:{size:iphone,engine:'webkit',full:true}
};
// Unlock the island but play the actual first wave. The pinned older
// geometry ties Blink/Flick on the fatal tick; new geometry spaces those
// swimmers differently. Both real cases must name the fatal enemy and
// keep offline reload and Retry behavior.
async function pairedLoss(t,historic=false) {
  await t.unlock(finaleId);
  await t.act('go');await t.p.locator('#seabed').waitFor({state:'hidden'});
  await t.speed(3);await t.act('start');await t.act('launch');await t.finishWave(true);
  const state=()=>historic?t.p.evaluate(async id=>{
    const [{runKey},{levels}]=await Promise.all([import('./storage.js'),import('./levels.js')]);
    return JSON.parse(localStorage.getItem(runKey(id,'classic',false,1,levels[id].layout)))?.state;
  },finaleId):t.state(finaleId);
  const lost=await state();
  assert.equal(lost.leaks.join(''),historic?'fffbfbf':'fffffb');
  const check=async()=>{
    const panel=t.panel('report');await panel.waitFor();
    assert.match(await panel.innerText(),/Blink took the last heart in wave 1\. Wave advice:/);
    assert.equal(await panel.locator('[data-sprite]').getAttribute('data-sprite'),'b');
    await fits(t,'paired loss');
  };
  await check();
  await t.p.reload();await t.ready();await t.act('go');await check();
  await t.act('retry');await t.button('start').waitFor();
  const restored=await state();
  assert.equal(restored.mode,'plan');assert.deepEqual(restored.leaks,[]);
  assert.equal(restored.wave,lost.wave);assert(restored.rewound);
  assert.deepEqual(restored.towers,lost.checkpoint.towers);
  assert.equal(restored.life,lost.checkpoint.life);assert.equal(restored.money,lost.checkpoint.money);
}
async function run(name) {
  const {size,engine='chromium',full,keys,scan}=profiles[name];
  const b=await launch(engine);
  const ctx=await contextFor(b,size);
  let t;
  try {
    const label=`${name}-${size.width}${size.height}`;
    t=await watchPage(ctx,url,label);
    await t.offlineReady();
    await controls(t,scan);
    console.log(name,'shared controls, economy, hold, refresh, chart and pause passed');
    await background(t);
    console.log(name,'page hide, return and resume passed');
    if(full) {
      await loss(t);
      console.log(name,'loss, reload, retry, win, next island passed');
    }
    if(name==='compact'){
      t.noErrors();await ctx.close();
      const fresh=await contextFor(b,size);
      t=await watchPage(fresh,url,label+'-pair');
      await t.offlineReady();await fresh.setOffline(true);
      await pairedLoss(t);
      console.log(name,'native arrival, offline loss reload and retry passed');
      await fresh.close();
      const archive=await pinnedPrior(),legacy=await contextFor(b,size);
      try {
        t=await watchPage(legacy,archive.url,label+'-historic-pair');
        await t.offlineReady();await legacy.setOffline(true);
        await pairedLoss(t,true);
        console.log(name,'pinned paired arrival, offline loss reload and retry passed');
      } finally {await legacy.close();await archive.close()}
    }
    if(keys) {
      const keyboardContext=await contextFor(b,size);
      t=await watchPage(keyboardContext,url,label+'-keyboard');
      await t.offlineReady();await keyboard(t);
      console.log(name,'keyboard passed');
    }
    t.noErrors();
  } catch(e) {
    if(t)await t.screenshot('failure',true);
    throw e;
  } finally {await b.close()}
}
try {
  const names=process.argv.length>2?process.argv.slice(2):Object.keys(profiles);
  const rows=await Promise.allSettled(names.map(run));
  for(const r of rows)if(r.status==='rejected'){console.error(r.reason);process.exitCode=1}
} finally {local?.server.close()}

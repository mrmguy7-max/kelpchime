import assert from 'node:assert/strict';
import {finaleId} from '../docs/navigation.js';
import {serve} from '../tools/serve.mjs';
import {launch,contextFor,watchPage,compact,desktop,iphone} from './ui.mjs';
import {controls,loss,keyboard,background,fits} from './controls.mjs';

const local=await serve();
const url=local.url;
const profiles={
  compact:{size:compact,scan:true,full:true},
  desktop:{size:desktop,keys:true},
  webkit:{size:iphone,engine:'webkit',full:true}
};
// Only unlock the island. The unguarded first wave of The Last Peal
// produces a real Blink and Flick arrival together with one heart left.
async function pairedLoss(t) {
  await t.unlock(finaleId);
  await t.act('go');await t.p.locator('#seabed').waitFor({state:'hidden'});
  await t.speed(3);await t.act('start');await t.act('launch');await t.finishWave(true);
  const lost=await t.state(finaleId);
  assert.equal(lost.leaks.join(''),'fffbfbf');
  const check=async()=>{
    const panel=t.panel('report');await panel.waitFor();
    assert.match(await panel.innerText(),/Blink took the last heart in wave 1\. Wave advice:/);
    assert.equal(await panel.locator('[data-sprite]').getAttribute('data-sprite'),'b');
    await fits(t,'paired loss');
  };
  await check();
  await t.p.reload();await t.ready();await t.act('go');await check();
  await t.act('retry');await t.button('start').waitFor();
  const restored=await t.state(finaleId);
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
      console.log(name,'paired arrival, offline loss reload and retry passed');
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

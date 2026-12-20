// A phone-size test of the shipped entry point. Only the six earlier island
// unlocks are fixtures in this disposable profile. Play all six waves, including
// a genuine loss, rewind, interrupted final wave, offline win and return.
import assert from 'node:assert/strict';
import {serve} from '../tools/serve.mjs';
import {launch,options,watchPage,iphone} from './ui.mjs';
import {accessibility,fits} from './controls.mjs';
import {orders} from './scenario.mjs';
const engine=process.env.KELP_ENGINE||'chromium';
const local=process.env.KELP_URL?null:await serve();
const browser=await launch(engine);
const android=engine==='chromium';
const profile=android?{
  ...options({width:412,height:892},true),
  userAgent:'Mozilla/5.0 (Linux; Android 14; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/145.0.0.0 Mobile Safari/537.36'
}:options(iphone);
let t;
try {
  const ctx=await browser.newContext(profile);
  t=await watchPage(ctx,local?.url||process.env.KELP_URL,'contract-'+engine);
  const {p}=t;
  await t.offlineReady();await t.unlock(6);await t.offlineReady();
  await t.act('chart');
  assert.equal(await t.button('island','[data-id="6"]').getAttribute('aria-pressed'),'true');
  await t.act('sail');await t.speed(3);
  assert.equal(await p.locator('#hud h2').innerText(),'Drydock');
  assert.equal(await t.money(),370);
  const rows=['b2 b6 +6 x6 d1','d7','+7','x7','','z6'];
  const reserves=[20,33,41,19,77,0];
  for(const [w,row] of rows.entries()){
    for(const cmd of orders(row))await t.issue(cmd);
    assert.equal(await t.money(),reserves[w]);
    if(w===5)break;
    await t.act('start');await t.finishWave(false);
    assert.equal(await t.money(),reserves[w]+58);
    assert.equal(await t.life(),6);
    const state=await t.state(6);
    assert.deepEqual(state.receipt,{wave:w+1,bounty:0,award:58,interest:0,balance:reserves[w]+58});
    if(w===3){assert.equal(state.kills,154);assert.equal(state.uses,0)}
  }
  await t.act('forecast');
  assert.match(await t.panel('forecast').innerText(),/Final wave · Clear pay \+58 shells/);
  await t.act('dismiss');await t.screenshot('before-final');
  await t.speed(1);await t.act('start');await t.button('ring').waitFor();
  for(const cmd of orders('-6 -7 -1 -2'))await t.issue(cmd);
  assert.equal(await t.money(),528,'80% of 660 deployed on Classic');
  await t.speed(3);await t.finishWave(true);
  const lost=await t.state(6);
  assert.equal(lost.mode,'lost');assert.equal(lost.checkpoint.money,0);
  assert.equal(lost.money,528);assert.equal(lost.receipt,null);
  assert.equal((await t.log()).stars[6],0);
  assert.equal(await t.panel('report').locator('.receipt').count(),0);
  await t.screenshot('loss');await p.reload();await t.ready();await t.act('go');
  await t.act('retry');assert.equal(await t.money(),0);
  const rewind=await t.state(6);
  assert.equal(rewind.kills,213);assert.equal(rewind.receipt.wave,5);
  assert.equal(rewind.towers[5].grade,4);
  await t.site(6);assert.match(await t.button('sell').innerText(),/370/);await t.act('cancel');
  await t.act('start');await p.waitForTimeout(680);await t.act('pause');
  const mid=await t.state(6);
  assert.ok(mid.tick>0&&mid.next>0);assert.equal(mid.money,0);
  await t.offlineReady();await ctx.setOffline(true);
  await p.reload();await t.ready();await t.offlineReady();
  await t.act('go');await t.panel('pause').waitFor();
  assert.deepEqual(await t.state(6),mid);
  await t.act('resume');await t.finishWave(true);
  const panel=t.panel('report');
  assert.equal(await t.life(),6);assert.equal(await t.money(),58);
  assert.equal(await t.state(6),undefined);
  const receipt={id:6,wave:6,bounty:0,award:58,interest:0,balance:58};
  assert.deepEqual((await t.log()).receipt,receipt);
  assert.equal((await t.log()).stars[6],3);
  const text=await panel.innerText();
  assert.match(text,/Bell restored/);assert.match(text,/283 stopped/);assert.match(text,/Bell uses 0/);
  assert.match(text,/Final wave · \+58 shells/);
  for(const [k,v] of [['bounty','+0'],['award','+58'],['balance','58']])
    assert.equal(await panel.locator('[data-pay="'+k+'"]').textContent(),v);
  await fits(t,'contract receipt');
  if(android)await accessibility(t,'contract receipt');
  await t.screenshot('receipt');
  await p.reload();await t.ready();await t.offlineReady();
  assert.deepEqual((await t.log()).receipt,receipt);
  assert.equal(await t.state(6),undefined);
  await t.act('settings');assert.match(await t.panel('settings').innerText(),/Drydock · Last win · \+58 shells/);
  await t.act('dismiss');await t.act('go');
  assert.equal(await p.locator('#hud h2').innerText(),'Roseglass');
  assert.equal(await t.money(),345);
  await t.act('pause');await t.act('chart');await t.act('island','[data-id="6"]');await t.act('sail');
  assert.equal(await t.money(),370);assert.equal((await t.state(6)).kills,0);
  assert.deepEqual((await t.log()).receipt,receipt);t.noErrors();
  console.log(engine,'Drydock · 19 → 77 on wave four · final loss, retry and offline resume · 0 → 58, no double payment on reload, replay or next island');
} catch(e) {
  if(t)await t.screenshot('failure',true);
  throw e;
} finally {await browser.close();local?.server.close()}

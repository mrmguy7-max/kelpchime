// Runs through visible controls from an earned final-wave checkpoint. The
// separate 24-map clean voyage and focus.mjs exercise every prior wave.
import assert from 'node:assert/strict';
import {serve} from '../tools/serve.mjs';
import {launch,contextFor,watchPage,iphone,phone,desktop} from './ui.mjs';
import {checkpoint,currentCheckpoint,openWatch} from './scenario.mjs';
import {fits,accessibility} from './controls.mjs';
import {KEY} from '../docs/storage.js';
import {trackFor} from '../docs/map-layout.js';
import {releaseOf} from './release-origin.mjs';

const historical=process.env.KELP_SCORE2_PINNED_DOCS;
if(historical)assert.equal(await releaseOf(historical),'5cd91685fea45294');
const wave=historical?12:18,opening=historical?68:36,stops=historical?267:583,award=58,balance=opening+award;
const {server,url}=await serve(0,historical),start=(historical?checkpoint:currentCheckpoint)(6,wave).state;
assert.equal(start.money,opening);
const expected={wave,bounty:0,award,interest:0,balance},digestShelf=historical?null:'coastScore';
const family=trackFor(6,start.layout),winShelf=family?family+'Wins':'wins';
async function paid(t){
 const finish=t.panel('report');await finish.waitFor();
 assert.equal(await finish.locator('#modalHeading').textContent(),'Bell tower defended');
 assert.match(await finish.innerText(),new RegExp(stops+' stopped'));
 for(const [name,text]of Object.entries({bounty:'+0',award:'+58',balance:String(balance)})){
  assert.equal((await finish.locator('[data-pay="'+name+'"]').innerText()).trim(),text)
 }
 assert.equal(await t.money(),balance);assert.equal(await t.life(),6)
}
async function testCase(name){
 const engine=name==='webkit'?'webkit':'chromium';
 const profile={phone,desktop,webkit:iphone}[name];
 const browser=await launch(engine);
 let t;
 try{
  const ctx=await contextFor(browser,profile);t=await watchPage(ctx,url,'dry-'+name);
  await t.offlineReady();await ctx.setOffline(true);
  const {p}=t;await openWatch(t,start,{speed:1,autoNext:true});
  const held=start.towers.map((x,i)=>x?i:-1).filter(i=>i>=0);
  await t.act('forecast');assert.match(await t.panel('forecast').innerText(),/58/);await t.act('dismiss');
  // Lose at sea after selling every tower. Reload the lost watch before
  // taking the offered rewind, undoing the sale income and all casualties.
  await t.act('start');
  for(const i of held)await t.issue(['sell',i]);
  await t.speed(3);await t.finishWave(true);
  assert.match(await t.panel('report').innerText(),new RegExp('Retry wave '+wave));
  const lost=await t.state(6);
  assert.equal(lost.mode,'lost');assert.equal(lost.checkpoint.money,opening);
  await p.reload();await t.ready();await t.offlineReady();await t.act('go');
  await t.act('retry');await t.button('start').waitFor();
  const restored=await t.state(6);
  assert.equal(restored.money,opening);assert.equal(restored.life,6);
  assert.equal(restored.kills,start.kills);assert.deepEqual(restored.towers,start.towers);
  assert.ok(restored.rewound);assert.equal(await t.button('stopAuto').count(),0);
  await t.act('start');await p.waitForTimeout(680);await t.act('pause');
  const during=await t.state(6);assert.equal(during.mode,'sail');assert.equal(during.money,opening);
  await p.reload();await t.ready();await t.offlineReady();await t.act('go');
  await t.panel('pause').waitFor();assert.deepEqual(await t.state(6),during);
  if(name!=='desktop'){
   // One storage adapter throws while another reports success without
   // storing anything. Reads and writes of the watch itself remain live.
   await p.evaluate(({key,name,winShelf,digestShelf})=>{
    const write=Storage.prototype.setItem;
    window.failures=0;window.testBlock=true;
    Storage.prototype.setItem=function(k,v){
     const classic=k===key?JSON.parse(v).charts?.classic:null;
     if(window.testBlock&&(digestShelf?classic?.[digestShelf]:classic)?.[winShelf]?.[6]){
      window.failures++;
      if(name==='phone')throw new DOMException('Disk full','QuotaExceededError');
      return
     }
     return write.call(this,k,v)
    }
   },{key:KEY,name,winShelf,digestShelf})
  }
  await t.act('resume');await t.finishWave(true);await paid(t);
  if(name!=='desktop'){
   const snapshot=await t.state(6);
   assert.equal(snapshot.mode,'won');assert.equal(snapshot.money,balance);
   assert.deepEqual(snapshot.receipt,expected);
   assert.equal((await t.log()).stars[6]||0,0);
   for(const key of ['next','free','replay'])assert.equal(await t.button(key).count(),0);
   await fits(t,'keeper failed');await t.screenshot('save-alert',true);
   await t.act('retrySave');await paid(t);assert.ok(await p.evaluate(()=>window.failures>=2));
   assert.deepEqual(await t.state(6),snapshot);
   if(name==='phone'){
    await p.reload();await t.ready();await t.offlineReady();
    assert.ok((await t.button('go').innerText()).toLowerCase().includes('save'));
    await t.act('go')
   }else{await p.evaluate(()=>{window.testBlock=false});await t.act('retrySave')}
  }
  await paid(t);
  await t.button('free').waitFor();await t.button('next').waitFor();
  assert.equal(await t.button('stopAuto').count(),0);
  await fits(t,'paid');await accessibility(t,'Drydock paid');await t.screenshot('paid',true);
  assert.equal(await t.state(6),undefined);assert.equal(await t.state(6,undefined,true),undefined);
  const ledger=await t.log(),win=ledger[winShelf][6];
  assert.equal(ledger.stars[6],3);assert.equal(win.money,balance);assert.equal(win.receipt.award,58);
  assert.equal(win.runId,start.runId);
  await t.act('next');assert.equal(await p.locator('#hud h2').innerText(),'Far Moorings');
  assert.equal((await t.state(21)).mode,'plan');
  assert.equal(await t.state(7),undefined);
  await p.reload();await t.ready();await t.offlineReady();
  assert.deepEqual((await t.log())[winShelf][6],win);
  assert.equal(await t.state(6),undefined);t.noErrors();
  console.log(name,browser.version(),'Drydock lost, reloaded twice, retried and paid once. ',stops,'stops,',opening,'+',award,'=',balance,'. Keeper',name==='phone'?'throw then cold recovery':name==='webkit'?'silent failure then retry':'uninterrupted')
 }catch(e){if(t)await t.screenshot('error',true);throw e}
 finally{await browser.close()}
}
try{for(const name of process.argv.length>2?process.argv.slice(2):['phone','desktop','webkit'])await testCase(name)}
finally{server.close()}

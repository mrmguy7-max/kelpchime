// A real cross-version rollout, rollback and second rollout on one origin.
// Requires the v1 commit locally. No network, credentials, live users or mocks.
import {strict as assert} from 'node:assert';
import {execFileSync} from 'node:child_process';
import {mkdtemp,rm,cp,mkdir,writeFile,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {dirname,join} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {levels} from '../docs/levels.js';
import {serve} from '../tools/serve.mjs';
import {launch,contextFor,watchPage,phone} from './ui.mjs';
import {orders} from './scenario.mjs';
import {surge} from './plans.mjs';

const original='a3c4f99863ccafa7a4a885d8bfdfd805975b489e';
const repo=fileURLToPath(new URL('../',import.meta.url));
const dir=await mkdtemp(join(tmpdir(),'kelpchime-upgrade-'));
const root=join(dir,'docs'),baseline=join(dir,'v1');
const git=(...args)=>execFileSync('git',args,{cwd:repo});
const legacy=async p=>p.evaluate(()=>Object.fromEntries(Object.entries(localStorage).filter(([key])=>
  key==='kelpchime.keeper'||key.startsWith('kelpchime.watch.'))));
const modern=async p=>p.evaluate(()=>Object.fromEntries(Object.entries(localStorage).filter(([key])=>
  key.startsWith('kelpchime.v2.'))));
async function change(t,edition,ctx,url) {
  // Installing the new shell must leave the visible page and current save alone.
  const {p}=t;
  const prior=await p.evaluate(()=>document.querySelectorAll('[data-do="difficulty"]').length);
  const old=await legacy(p),current=await modern(p);
  await cp(edition===1?baseline:join(repo,'docs'),root,{recursive:true});
  await p.evaluate(async()=>{const r=await navigator.serviceWorker.getRegistration();await r.update()});
  await p.waitForFunction(()=>window.harbor.status().update,null,{timeout:25000});
  assert.equal(await p.evaluate(()=>document.querySelectorAll('[data-do="difficulty"]').length),prior);
  assert.deepEqual(await legacy(p),old);assert.deepEqual(await modern(p),current);
  t.noErrors();await p.close();
  const next=await watchPage(ctx,url,'edition-'+edition);
  await next.offlineReady();
  assert.equal(await next.button('difficulty').count(),edition===2?1:0);
  assert.equal(await next.p.evaluate(()=>localStorage.getItem('qa.sentinel')),'unchanged');
  assert.equal(await next.p.evaluate(async()=>await (await caches.match('qa-marker')).text()),'preserved');
  return next;
}
async function originalDrydock(b,url) {
  // Separate local profile. Only the six preceding unlocks are fixtures.
  const ctx=await contextFor(b,phone);
  const old=await watchPage(ctx,url,'original-contract');
  try{
    await old.offlineReady();
    await old.p.evaluate(()=>localStorage.setItem('kelpchime.keeper',JSON.stringify({
      schema:1,stars:Array(6).fill(3),last:6,prefs:{muted:true}
    })));
    await old.p.reload();await old.ready();await old.act('go');await old.speed(3);
    assert.equal(await old.p.locator('#hud h2').innerText(),'Drydock');
    for(const [w,row] of ['b2 b6 +6 x6 d1','d7','+7','x7'].entries()){
      for(const cmd of orders(row))await old.issue(cmd);
      assert.equal(await old.money(),[20,33,41,19][w]);
      await old.act('start');await old.finishWave(w===3);
      assert.equal(await old.money(),[78,91,99,19][w]);
    }
    assert.equal(await old.life(),6);
    const text=await old.panel('report').innerText();
    assert.match(text,/154 stopped/);assert.match(text,/0 peals/);
    await old.screenshot('missing-final-pay');old.noErrors();
    console.log('Original Drydock · 154 stopped, 6/6, 0 peals · final balance 19 → 19, 58 missing');
  }finally{await ctx.close()}
}
let local,b,t;
try {
  const files=git('ls-tree','-r','--name-only',original,'--','docs/').toString().trim().split('\n');
  for(const path of files){
    assert.ok(path.startsWith('docs/')&&!path.includes('..'));
    const dest=join(baseline,path.slice(5));
    await mkdir(dirname(dest),{recursive:true});
    await writeFile(dest,git('show',original+':'+path));
  }
  const originalMap=(await import(pathToFileURL(join(baseline,'levels.js')))).levels[6];
  const current=levels[6];
  for(const key of ['bank','stipend','strength','pads','routes','contract'])
    assert.deepEqual(originalMap[key],current[key]);
  assert.deepEqual(originalMap.waves,current.waves.slice(0,4));
  const manifest=async folder=>JSON.parse(await readFile(join(folder,'manifest.webmanifest'),'utf8'));
  const oldManifest=await manifest(baseline),now=await manifest(join(repo,'docs'));
  for(const key of ['id','scope','start_url','name','short_name','icons'])assert.deepEqual(now[key],oldManifest[key]);
  await cp(baseline,root,{recursive:true});
  local=await serve(0,root);b=await launch();
  await originalDrydock(b,local.url);
  const ctx=await contextFor(b,phone);
  t=await watchPage(ctx,local.url,'edition-1');await t.offlineReady();
  assert.equal(await t.button('difficulty').count(),0);
  await t.p.evaluate(async()=>{
    localStorage.setItem('qa.sentinel','unchanged');
    await (await caches.open('qa-isolated')).put('qa-marker',new Response('preserved'));
  });
  await t.act('audio');await t.act('settings');await t.act('toggle','[data-key="contrast"]');
  await t.act('toggle','[data-key="reduced"]');await t.act('dismiss');await t.act('go');await t.speed(3);
  for(const [n,row] of ['d2 d5','+2','b4'].entries()) {
    for(const cmd of orders(row))await t.issue(cmd);
    await t.act('start');await t.finishWave(n===2);
  }
  assert.equal(await t.life(),6);assert.equal(await t.money(),69,'v1 final clear pay was missing');
  await t.act('next');await t.issue(['build',0,'kelp']);await t.act('start');
  await t.p.waitForTimeout(360);await t.act('pause');
  const prev=await legacy(t.p);
  const data=JSON.parse(prev['kelpchime.keeper']);
  assert.equal(data.stars[0],3);assert.ok(JSON.parse(prev['kelpchime.watch.1']).state.tick>0);
  assert.deepEqual(await modern(t.p),{});
  console.log('Original edition · real win, settings, island two paused');
  t=await change(t,2,ctx,local.url);
  assert.deepEqual(await legacy(t.p),prev);
  assert.deepEqual((await t.log()).prefs,data.prefs);
  assert.deepEqual((await t.log()).stars,Array(18).fill(0));
  assert.match(await t.button('go').innerText(),/Set sail/);
  assert.equal(await t.state(1),undefined);
  await t.screenshot('first-launch');
  await t.act('difficulty');await t.act('selectMode','[data-key="surge"]');
  await t.act('go');await t.island(0,surge[0]);await t.act('next');
  await t.issue(['build',1,'dart']);await t.act('start');
  await t.p.waitForTimeout(400);await t.act('pause');
  const fresh=await t.state(1);
  assert.equal(fresh.difficulty,'surge');assert.ok(fresh.tick>0);
  await ctx.setOffline(true);await t.p.reload();await t.ready();await t.offlineReady();
  assert.equal((await t.log()).stars[0],3);assert.deepEqual(await t.state(1),fresh);
  await ctx.setOffline(false);await t.act('go');await t.panel('pause').waitFor();
  const saved=await modern(t.p);
  assert.deepEqual(await legacy(t.p),prev);
  console.log('New campaign · no inherited stars, retained settings, live Surge win and offline reload');
  t=await change(t,1,ctx,local.url);
  assert.deepEqual(await legacy(t.p),prev);
  assert.deepEqual(await modern(t.p),saved);
  await t.act('go');await t.panel('pause').waitFor();
  assert.equal(await t.p.locator('#hud h2').innerText(),'Gullhook');
  assert.equal(await t.money(),65,'original Kelp purchase still present');
  await t.act('settings');await t.act('toggle','[data-key="muted"]');await t.act('dismiss');
  const oldAgain=await legacy(t.p);
  assert.equal(JSON.parse(oldAgain['kelpchime.keeper']).prefs.muted,false);
  assert.deepEqual(await modern(t.p),saved);
  t=await change(t,2,ctx,local.url);
  assert.deepEqual(await legacy(t.p),oldAgain);
  assert.deepEqual(await modern(t.p),saved);
  assert.equal((await t.log()).selected,'surge');
  assert.deepEqual((await t.log()).prefs,data.prefs);
  assert.equal(await t.p.locator('#notice').isVisible(),false,'fresh start must not repeat');
  await t.act('go');await t.panel('pause').waitFor();
  assert.equal(await t.money(),75,'new Dart purchase still present');
  assert.deepEqual(await t.state(1),fresh);
  t.noErrors();
  console.log('Real v1 → v2 → v1 → v2 · independent settings, scores, active watches, unchanged app identity and sentinel data');
} catch(e) {
  if(t&&!t.p.isClosed())await t.screenshot('migration-failure',true);
  throw e;
} finally {
  await b?.close();local?.server.close();
  await rm(dir,{recursive:true,force:true});
}

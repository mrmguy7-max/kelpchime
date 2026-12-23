// Upgrade, rollback and re-upgrade on one private origin. No real account,
// workspace outside this checkout, live URL or existing browser profile.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {existsSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {mkdtemp,rm,cp,mkdir,writeFile,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {serve} from '../tools/serve.mjs';
import {launch,contextFor,watchPage,phone} from './ui.mjs';
const release='0e6257bc0dad6525f017e07d3ffeab29c2b2ac69';
const repo=fileURLToPath(new URL('../',import.meta.url));
const dir=await mkdtemp(join(tmpdir(),'kelpchime-local-upgrade-'));
const root=join(dir,'docs'),baseline=join(dir,'v2');
const git=(...args)=>execFileSync('git',args,{cwd:repo});
const data=(p,n)=>p.evaluate(n=>Object.fromEntries(Object.entries(localStorage).filter(([k])=>k.startsWith('kelpchime.v'+n+'.'))),n);
const saved=async(p,n)=>JSON.parse((await data(p,n))['kelpchime.v'+n+'.classic.watch.0']).state;
async function change(t,edition,ctx,url){
 const {p}=t;
 const prev=await data(p,2),next=await data(p,3);
 const active=await p.evaluate(async()=>(await navigator.serviceWorker.getRegistration()).scope);
 assert.equal(active,url);
 await cp(edition===2?baseline:join(repo,'docs'),root,{recursive:true});
 await p.evaluate(async()=>{const r=await navigator.serviceWorker.getRegistration();await r.update()});
 await p.waitForFunction(()=>window.harbor.status().update,null,{timeout:25000});
 assert.deepEqual(await data(p,2),prev);assert.deepEqual(await data(p,3),next);
 t.noErrors();await p.close();
 const loaded=await watchPage(ctx,url,'v'+edition);
 await loaded.offlineReady();
 assert.equal(await loaded.p.evaluate(()=>localStorage.getItem('qa.sentinel')),'unchanged');
 assert.equal(await loaded.p.evaluate(async()=>await(await caches.match('qa-marker')).text()),'preserved');
 assert.match(await loaded.button('go').innerText(),edition===2?/Lantern Bay/:/Kitewater Reach/);
 return loaded
}
let local,b,t;
try{
 const frozen=process.env.KELP_V2_PINNED_DOCS||join(repo,'tests/released/static');
 if(existsSync(frozen)){
   await cp(frozen,baseline,{recursive:true});
 }else{
   const list=git('ls-tree','-r','--name-only',release,'--','docs/').toString().trim().split('\n');
   for(const path of list){
    assert.ok(path.startsWith('docs/')&&!path.includes('..'));
    const dest=join(baseline,path.slice(5));
    await mkdir(dirname(dest),{recursive:true});await writeFile(dest,git('show',release+':'+path))
   }
 }
 // Verify the pinned worker and all 30 v2 assets, including its entry point.
 // The handoff archive includes just this frozen fixture in lieu of Git history.
 const oldWorker=await readFile(join(baseline,'sw.js'));
 assert.equal(createHash('sha256').update(oldWorker).digest('hex'),'b54a02d2026a118b040533c5cfbf6856771f7260e71210cf2f418103de2ea506');
 const inventory=JSON.parse(oldWorker.toString().match(/const SHELL=(\{[\s\S]+?\n\});/)[1]);
 for(const [file,digest] of Object.entries(inventory)){
    const bytes=await readFile(join(baseline,file));
    assert.equal(createHash('sha256').update(bytes).digest('base64'),digest,file)
 }
 console.log('Pinned v2 worker and',Object.keys(inventory).length,'assets verified');
 const manifest=await readFile(join(baseline,'manifest.webmanifest'),'utf8');
 const {description:oldDescription,...oldIdentity}=JSON.parse(manifest);
 const {description:newDescription,...newIdentity}=JSON.parse(await readFile(join(repo,'docs/manifest.webmanifest'),'utf8'));
 assert.match(oldDescription,/eighteen lighthouse islands/);
 assert.match(newDescription,/bell towers of four seas/);
 assert.deepEqual(newIdentity,oldIdentity,'Only the description should change between editions');
 await cp(baseline,root,{recursive:true});
 local=await serve(0,root);
 b=await launch(process.env.KELP_ENGINE||'chromium');const ctx=await contextFor(b,phone);
 t=await watchPage(ctx,local.url,'v2-first');await t.offlineReady();
 await t.p.evaluate(async()=>{
  localStorage.setItem('qa.sentinel','unchanged');
  await(await caches.open('qa-sentinel')).put('qa-marker',new Response('preserved'))
 });
 await t.act('audio');await t.act('settings');await t.act('toggle','[data-key="contrast"]');await t.act('dismiss');
 await t.act('go');await t.site(2);await t.act('pick','[data-type="dart"]');await t.act('build');await t.speed(2);
 assert.equal(await t.money(),55);await t.act('start');await t.p.waitForTimeout(570);await t.act('pause');
 const old=await data(t.p,2),v2=await saved(t.p,2);assert.ok(v2.tick>0);
 assert.deepEqual(await data(t.p,3),{});
 t=await change(t,3,ctx,local.url);
 assert.deepEqual(await data(t.p,2),old);
 const log=await t.log();assert.equal(log.prefs.muted,true);assert.equal(log.prefs.speed,2);
 assert.equal(log.prefs.contrast,true);assert.equal(log.prefs.autoNext,false);assert.equal(log.prefs.pauseEdit,true);
 assert.equal(log.stars.reduce((n,x)=>x+n,0),0);
 assert.equal(await t.state(),undefined);
 await t.act('settings');await t.pace('delay');
 await t.act('toggle','[data-key="pauseEdit"]');await t.act('dismiss');
 await t.act('go');await t.issue(['build',3,'urchin']);assert.equal(await t.money(),80);
 await t.act('start');await t.p.waitForTimeout(860);await t.act('pause');
 const active=await t.state(),fresh=await data(t.p,3);assert.ok(active.tick>0);
 assert.deepEqual(await data(t.p,2),old);
 t=await change(t,2,ctx,local.url);
 assert.deepEqual(await data(t.p,3),fresh);assert.deepEqual(await data(t.p,2),old);
 await t.act('go');await t.panel('pause').waitFor();
 assert.deepEqual(await saved(t.p,2),v2);assert.equal(await t.money(),55);
 await t.act('resume');await t.p.waitForTimeout(630);await t.act('pause');
 assert.ok((await saved(t.p,2)).tick>v2.tick);
 const changed=await data(t.p,2);
 t=await change(t,3,ctx,local.url);
 assert.deepEqual(await data(t.p,3),fresh);assert.deepEqual(await data(t.p,2),changed);
 assert.equal((await t.log()).prefs.autoNext,true);assert.equal((await t.log()).prefs.pauseEdit,false);
 assert.equal(await t.p.locator('#notice').isVisible(),false);
 await ctx.setOffline(true);await t.p.reload();await t.ready();await t.offlineReady();
 await t.act('go');await t.panel('pause').waitFor();
 assert.deepEqual(await t.state(),active);assert.equal(await t.money(),80);
 t.noErrors();console.log('Passed v2 → v3 → v2 → v3 offline. Exact watches, settings, app identity and sentinel data verified.');
}catch(e){if(t&&!t.p.isClosed())await t.screenshot('migration-failure',true);throw e}
finally{await b?.close();local?.server.close();await rm(dir,{recursive:true,force:true})}

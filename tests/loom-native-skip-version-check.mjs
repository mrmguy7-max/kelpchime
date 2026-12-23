// SANCTIONED FUTURE CHECK ONLY. Candidate must already expose release UI and same
// save read contract; no environment switch, alternate network path or upload.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {cp,mkdir,mkdtemp,readFile,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {sep,join,resolve,relative} from 'node:path';
import {serve} from '../tools/serve.mjs';
import {launch,contextFor,watchPage,compact,phone} from './ui.mjs';
import {assertWorker,releaseOf} from './release-origin.mjs';
import {openWatch} from './scenario.mjs';
const fixture=JSON.parse(await readFile(new URL('./four-seas-3390-integer-loom-direct-upgrade-fixture.json',import.meta.url),'utf8'));
const expected=process.env.KELP_PRIVATE_LOOM_FUTURE_WORKER;
assert.match(expected??'',/^[a-f0-9]{16}$/,'operator supplies exact sealed future Loom worker');
assert(![fixture.old.worker,'2b73d7a000847daa'].includes(expected),'direct skip-version witness may not use either as destination');
const old=resolve(process.env.KELP_PRIVATE_LOOM_EXACT_OLD_DOCS),next=resolve(process.env.KELP_PRIVATE_LOOM_EXACT_FUTURE_DOCS);
const engine=process.argv[2];assert(['chromium','webkit'].includes(engine));
const digest=b=>createHash('sha256').update(b).digest('hex');
const w=await readFile(join(old,'sw.js'));
assert.equal(digest(w),fixture.old.workerSHA);
const expectedFutureSW=process.env.KELP_PRIVATE_LOOM_FUTURE_WORKER_SHA256;
assert.match(expectedFutureSW??'',/^[a-f0-9]{64}$/,'operator supplies exact SHA256 of candidate worker source');
assert.equal(digest(await readFile(join(next,'sw.js'))),expectedFutureSW);
async function verifyDocs(docs,worker,files=null){
 assert.equal(await releaseOf(docs),worker);
 const raw=await readFile(join(docs,'sw.js'),'utf8'),inventory=JSON.parse(raw.match(/const SHELL=(\{[\s\S]+?\n\});/)[1]);
 if(files)assert.equal(Object.keys(inventory).length,files);
 for(const [path,hash] of Object.entries(inventory)){
  assert(/^[a-z0-9_./-]+$/i.test(path)&&!path.split('/').includes('..'));
  assert.equal(createHash('sha256').update(await readFile(join(docs,path))).digest('base64'),hash,path);
 }
}
await verifyDocs(old,fixture.old.worker,fixture.old.verifiedFiles);
await verifyDocs(next,expected);
const tmp=await mkdtemp(join(tmpdir(),'kelp-loom-direct-proof-'));
const evidence=resolve(process.env.KELP_PRIVATE_LOOM_MIGRATION_EVIDENCE||'test-results/loom-native-migration-'+engine);
await mkdir(evidence,{recursive:true});
const results=[];
let b;
try{
 b=await launch(engine);
 for(const [j,f] of fixture.fixtures.entries()){
  const folder=join(tmp,'case-'+j,'site');await mkdir(folder,{recursive:true});await cp(old,folder,{recursive:true});
  const service=await serve(0,folder),ctx=await contextFor(b,j?phone:compact);
  let p;
  const keeper='kelpchime.v3.keeper';
  try{
   const diagnostics=t=>t.p.evaluate(keys=>{
     const resolveKeys=Object.fromEntries(keys.map(k=>[k,localStorage.getItem(k)]));
     const stars=JSON.parse(resolveKeys['kelpchime.v3.keeper']).charts.classic.coastScore.stars;
     return {keys:resolveKeys,stars}
   },[keeper,f.key,'qa-private-loom-sentinel']);
   p=await watchPage(ctx,service.url,engine+'-loom-old-'+j);
   await p.offlineReady(); // Observe the old release only after its real worker controls the origin.
   await assertWorker(p,fixture.old.worker);
   await openWatch(p,f.record.state,{muted:true,autoNext:false});
   await p.p.evaluate(()=>localStorage.setItem('qa-private-loom-sentinel','preserved'));
   const before=await diagnostics(p);
   assert.equal(JSON.parse(before.keys[f.key]).state.towers[f.pad].link,f.expect.post);
   await p.p.screenshot({path:join(evidence,'old-'+j+'.png')});
   assert.equal(new URL(p.p.url()).origin,new URL(service.url).origin);
   await cp(next,folder,{recursive:true});
   await p.p.evaluate(async()=>await (await navigator.serviceWorker.getRegistration()).update());
   await p.p.waitForFunction(()=>window.harbor.status().update,null,{timeout:60000});
   await assertWorker(p,fixture.old.worker);
   await p.p.close(); // last old origin page: allow ordinary worker transition
   p=await watchPage(ctx,service.url,engine+'-loom-new-first-'+j);
   await p.offlineReady();await assertWorker(p,expected);
   await p.p.close(); // no warm document for eventual offline success
   await ctx.setOffline(true);
   p=await watchPage(ctx,service.url,engine+'-loom-new-cold-offline-'+j);
   await p.offlineReady();await assertWorker(p,expected);
   assert.equal(new URL(p.p.url()).origin,new URL(service.url).origin);
   const transition=await diagnostics(p);
   assert.equal(transition.keys[f.key],before.keys[f.key],'reading old save is not an automatic rewrite');
   assert.equal(transition.keys['qa-private-loom-sentinel'],'preserved');
   assert.deepEqual(transition.stars,before.stars,'stars are not awarded/inflated by update');
   await p.act('go');await p.p.locator('#seabed').waitFor({state:'hidden'});
   const actual=await p.state(f.record.state.id,'classic',false,f.record.state.scoreRevision);
   assert.equal(actual.runId,f.record.state.runId);
   for(const k of ['life','money','wave','tick'])assert.equal(actual[k],f.record.state[k],k);
   assert.equal(actual.towers[f.pad].link,f.expect.post);
   assert.equal(actual.checkpoint.towers[f.pad].link,f.expect.checkpoint);
   assert.equal(actual.towers[f.pad].loomV1,undefined,'legacy line remains legacy until explicit opt-in');
   // An actual mid-wave save must return paused. Inspect the exact saved
   // state above before resuming; never disable the safety pause.
   await p.panel('pause').waitFor();
   await p.act('resume');await p.panel('pause').waitFor({state:'hidden'});
   await p.site(f.pad+1);
   assert.match(await p.p.locator('#towerWorkshop').innerText(),/Post|Legacy/);
   const cycle=p.button('turn');assert(await cycle.isEnabled(),'the genuine old integer Cycle is still usable');
   const prepared=await p.state(f.record.state.id,'classic',false,f.record.state.scoreRevision);
   await p.act('turn');
   const cycled=await p.state(f.record.state.id,'classic',false,f.record.state.scoreRevision);
   assert.notEqual(cycled.towers[f.pad].link,prepared.towers[f.pad].link);
   assert.equal(cycled.towers[f.pad].loomV1,undefined);
   await p.p.screenshot({path:join(evidence,'cold-new-'+j+'.png')});
   p.noErrors();
   results.push({j,passed:true,worker:expected});
  }catch(e){
   await p?.p?.screenshot({path:join(evidence,'failure-'+j+'.png')}).catch(()=>null);
   results.push({j,passed:false,message:String(e)});
  }finally{await ctx.close();service.server.close()}
 }
 await writeFile(join(evidence,'direct-3390-to-loom.json'),JSON.stringify({engine,from:fixture.old.worker,to:expected,results},null,2));
 assert(results.every(r=>r.passed),JSON.stringify(results));
}finally{
 await b?.close();
 const child=relative(resolve(tmpdir()),tmp);
 assert(child.startsWith('kelp-loom-direct-proof-')&&!child.includes(sep),'remove only private temporary runner directory');
 await rm(tmp,{recursive:true,force:true})
}

// Run on the normal hosted gates with an exact previous static artifact.
// An actual navigation replaces the controlling service worker. Do not clear
// caches, stamp preferences manually, or substitute a new fake browser disk.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {cp,mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve,relative,sep} from 'node:path';
import {serve} from '../tools/serve.mjs';
import {launch,contextFor,watchPage,compact,iphone} from './ui.mjs';
import {clone,openWatch} from './scenario.mjs';
import {placedFixture} from './placed-target-fixture.mjs';
import {assertWorker,releaseOf} from './release-origin.mjs';
import {runKey} from '../docs/storage.js';

const prior=process.env.KELP_TARGETING_OLD_DOCS;
assert(prior,'Point KELP_TARGETING_OLD_DOCS at the independently pinned release 3390 docs');
const docs=resolve(process.env.KELP_TARGETING_DOCS||'docs');
const digest=async path=>createHash('sha256').update(await readFile(join(path,'sw.js'))).digest('hex');
assert.equal(await digest(prior),'d6a878f1219f00bad6f4c4eb8741b94e5c00925ad3d8af214fe30c676f07f5e6');
const old=await releaseOf(prior),newer=await releaseOf(docs);assert.notEqual(newer,old);
const engine=process.argv.includes('webkit')?'webkit':'chromium';
const tempRoot=resolve(tmpdir()),tmp=await mkdtemp(join(tempRoot,'kelp-targeting-custody-'));
const root=join(tmp,'docs');
const {g,i}=placedFixture('dart',{prefer:3}),s=clone(g.s);
const k=runKey(s.id,s.difficulty,s.free,s.scoreRevision,s.layout);
const raw=t=>t.p.evaluate(k=>localStorage.getItem(k),k);
const selected=t=>t.button('aim').textContent();
let browser,session,ctx;
async function change(t,source,id){
 await cp(source,root,{recursive:true});
 await t.p.evaluate(async()=>await(await navigator.serviceWorker.getRegistration()).update());
 await t.p.waitForFunction(()=>window.harbor.status().update,null,{timeout:60000});
 t.noErrors();await t.p.close();
 const next=await watchPage(ctx,session.url,engine+'-targeting-'+id);
 await next.offlineReady();await assertWorker(next,id);
 await ctx.setOffline(true);await next.p.reload();await next.ready();await next.offlineReady();
 await assertWorker(next,id);await next.act('go');
 await next.p.locator('#seabed').waitFor({state:'hidden'});await next.site(i+1);
 await ctx.setOffline(false);
 return next
}
try{
 await cp(docs,root,{recursive:true});session=await serve(0,root);
 browser=await launch(engine);ctx=await contextFor(browser,engine==='webkit'?iphone:compact);
 let t=await watchPage(ctx,session.url,engine+'-targeting-new');
 await openWatch(t,s,{muted:true,autoNext:false});await assertWorker(t,newer);
 await t.site(i+1);
 for(const step of ['Strong','Hunt','Last','Weak']){await t.act('aim');assert.match(await selected(t),new RegExp(step))}
 const initial=await raw(t);assert.equal(JSON.parse(initial).aimV1,s.runId);
 t=await change(t,prior,old);assert.match(await selected(t),/First/);
 assert.equal(await raw(t),initial,'read-only fallback does not erase the extended setting');
 t=await change(t,docs,newer);assert.match(await selected(t),/Weak/);assert.equal(await raw(t),initial);
 t=await change(t,prior,old);
 for(const step of ['Strong','Hunt','First']){await t.act('aim');assert.match(await selected(t),new RegExp(step))}
 const saved=await raw(t),parsed=JSON.parse(saved);
 assert.equal(parsed.aimV1,undefined);assert.equal(parsed.state.towers[i].aim,'First');
 assert.equal(parsed.state.runId,s.runId);assert.equal(parsed.state.money,s.money);
 t=await change(t,docs,newer);assert.match(await selected(t),/First/);
 assert.equal(await raw(t),saved,'older explicit edits do not resurrect Weak after re-upgrade');
 t.noErrors();console.log(engine,newer,old,'four actual offline worker transitions, read-only fallback, old explicit edit and accurate re-upgrade');
}finally{
 await ctx?.close();await browser?.close();session?.server.close();
 const target=relative(tempRoot,tmp);
 assert(target.startsWith('kelp-targeting-custody-')&&!target.includes(sep),'clean only our exact temporary workspace');
 await rm(tmp,{recursive:true,force:true})
}

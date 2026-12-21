import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {launch,contextFor,phone,watchPage} from '../tests/ui.mjs';

const url='https://mrmguy7-max.github.io/kelpchime/';
const local=await readFile(new URL('../docs/sw.js',import.meta.url),'utf8');
const version=local.match(/const RELEASE="(.*?)"/)[1];
const table=JSON.parse(local.match(/const SHELL=(\{[\s\S]+?\n\});/)[1]);
const browser=await launch();
try{
  const ctx=await contextFor(browser,phone);
  const fetchFile=async file=>{
    const r=await ctx.request.get(url+file,{timeout:30000,headers:{'Cache-Control':'no-cache'}});
    assert.equal(r.status(),200,'HTTP status for '+file);
    assert.equal(r.url(),url+file,'unexpected redirect');
    return r.body();
  };
  assert.equal((await fetchFile('sw.js')).toString(),local,'different live worker');
  const queue=[['',table['index.html']],...Object.entries(table)];
  const check=async()=>{
    while(queue.length) {
      const [path,hash]=queue.shift();
      const body=await fetchFile(path);
      assert.equal(createHash('sha256').update(body).digest('base64'),hash,'remote asset differs: '+(path||'root'));
    }
  };
  await Promise.all([check(),check(),check()]);
  console.log('Published release',version,'matches all',Object.keys(table).length,'assets, root document and service worker.');
  const destinations=new Set();
  ctx.on('request',r=>destinations.add(r.url()));
  const t=await watchPage(ctx,url,'live-phone');
  await t.offlineReady();
  assert.ok(await t.p.evaluate(async base=>(await navigator.serviceWorker.getRegistration()).scope===base,url));
  await t.screenshot('home');
  await t.act('go');await t.site(2);await t.act('build');assert.equal(await t.money(),95);
  await t.act('start');await t.button('ring',':enabled').waitFor();await t.act('ring');await t.act('pause');
  const saved=await t.state();assert.equal(saved.uses,1);assert.equal(saved.life,6);
  await ctx.setOffline(true);await t.p.reload();await t.ready();await t.offlineReady();
  await t.act('go');await t.panel('pause').waitFor();assert.deepEqual(await t.state(),saved);
  await t.act('resume');await t.p.waitForTimeout(1200);await t.screenshot('active');
  await t.act('pause');assert.ok((await t.state()).tick>saved.tick);
  for(const request of destinations)assert.ok(request.startsWith(url),'unexpected game request '+request);
  t.noErrors();
  console.log('Live mobile profile · correct worker scope, placement, launch, peal, offline refresh and resume passed.');
} finally {await browser.close()}

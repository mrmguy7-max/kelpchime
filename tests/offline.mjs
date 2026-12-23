import assert from 'node:assert/strict';
import {cp,mkdtemp,readFile,writeFile,rm,mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import {chromium,webkit} from 'playwright';
import {serve} from '../tools/serve.mjs';
import {recordedAssets} from '../docs/media.js';
import {beasts,gear} from '../docs/catalog.js';
import {phone,iphone,launchOptions,launch,options,contextFor,watchPage} from './ui.mjs';

const temp=await mkdtemp(join(tmpdir(),'kelpchime-pwa-'));
const root=fileURLToPath(new URL('../',import.meta.url));
const shipped=join(root,'docs');
const dir=join(temp,'docs');
const run=null; // Never point the fault-injection cases at a remote copy.
const selected=process.argv.slice(2);
const wanted=name=>selected.length===0||selected.includes(name);
const status=p=>p.evaluate(()=>window.harbor.status());
const title='Kelpchime · Tower Defense';
const open=async(browser,url,label,size=phone)=>watchPage(await contextFor(browser,size),url,label);
async function firstWatch(t){
  await t.offlineReady();
  await t.act('audio');await t.act('settings');await t.act('toggle','[data-key="reduced"]');
  await t.act('dismiss');await t.act('go');
  await t.site(2);await t.act('pick','[data-type="dart"]');await t.act('build');await t.speed(2);await t.act('start');
  await t.p.waitForTimeout(630);await t.act('pause');
  const saved={prefs:(await t.log()).prefs,run:await t.state()};
  assert.ok(saved.run.tick>0);assert.equal(saved.run.money,95);
  assert.equal(saved.prefs.muted,true);assert.equal(saved.prefs.reduced,true);assert.equal(saved.prefs.speed,2);
  t.noErrors();return saved;
}
async function verifyWatch(t,saved) {
  await t.offlineReady();
  assert.deepEqual((await t.log()).prefs,saved.prefs);
  await t.act('go');await t.panel('pause').waitFor();
  assert.deepEqual(await t.state(),saved.run);
  await t.act('resume');await t.p.waitForTimeout(480);await t.act('pause');
  assert.ok((await t.state()).tick>saved.run.tick);
  t.noErrors();
}

async function cold(url,coldServer,engine='chromium') {
  const profile=join(temp,'cold-profile-'+engine);
  const launchProfile=()=>engine==='webkit'
    ?webkit.launchPersistentContext(profile,{executablePath:webkit.executablePath(),...options(iphone)})
    :chromium.launchPersistentContext(profile,{...launchOptions,...options(phone)});
  let ctx=await launchProfile();
  let saved;
  try {
    const online=await watchPage(ctx,url,'pwa-first');
    saved=await firstWatch(online);
    const p=online.p;
    const sw=await p.evaluate(async()=>{
      const reg=await navigator.serviceWorker.getRegistration();
      const cache=(await caches.keys()).find(k=>k.startsWith('kelpchime-shell@'+reg.scope+'#'));
      return {scope:reg.scope,script:reg.active.scriptURL,cache,keys:(await (await caches.open(cache)).keys()).map(q=>q.url)};
    });
    assert.equal(sw.scope,url);assert.equal(sw.script,url+'sw.js');
    const worker=await readFile(join(shipped,'sw.js'),'utf8');
    const release=worker.match(/const RELEASE="(.*?)"/)[1];
    const table=JSON.parse(worker.match(/const SHELL=(\{[\s\S]+?\n\});/)[1]);
    assert.equal(sw.cache,'kelpchime-shell@'+url+'#'+release);
    assert.deepEqual(sw.keys.sort(),Object.keys(table).map(path=>url+path).sort());
    console.log('Verified',sw.keys.length,'offline files in',sw.cache);
    // Chromium permits explicitly clearing just its HTTP cache here. WebKit
    // uses the stopped origin, no-store headers and fresh bookmark request.
    if(engine==='chromium'){
      const cdp=await ctx.newCDPSession(p);
      await cdp.send('Network.clearBrowserCache');await cdp.detach()
    }
  } finally {await ctx.close()}
  // Stop the origin too. Some headless processes still advertise a network
  // interface with context.setOffline(true), so use an independent negative
  // control: an uncached request to our own server must be impossible.
  coldServer.closeAllConnections();
  await new Promise(ok=>coldServer.close(ok));
  await assert.rejects(fetch(url+'offline-negative-control'));
  // New browser process. There has been precisely one online app navigation.
  ctx=await launchProfile();
  try {
    await ctx.setOffline(true);
    const t=await watchPage(ctx,url,'pwa-restarted');
    console.log('Offline cold origin stopped. Browser online hint',await t.p.evaluate(()=>navigator.onLine));
    await verifyWatch(t,saved);
    await t.act('guide');await t.act('chapter','[data-id="2"]');
    assert.equal(await t.panel('guide').locator('article').count(),Object.keys(beasts).length);
    await t.panel('guide').locator('article img').first().evaluate(img=>img.decode());
    await t.screenshot('offline-guide');
    await t.act('chapter','[data-id="1"]');
    assert.equal(await t.panel('guide').locator('article').count(),Object.keys(gear).length);
    const proof=await t.p.evaluate(async(files)=>{
      const images=Array.from(document.querySelectorAll('dialog article img'));
      for(const img of images){img.loading='eager';await img.decode()}
      const tracks=[];
      for(const file of files){
        const r=await fetch(file);
        tracks.push(r.ok&&(await r.arrayBuffer()).byteLength>1e6)
      }
      return [images.filter(i=>i.naturalWidth).length,...tracks]
    },recordedAssets);
    assert.deepEqual(proof,[Object.keys(gear).length,...recordedAssets.map(()=>true)]);
    await t.p.reload();await t.ready();await t.offlineReady();
    await t.p.goto(url+'?from=bookmark');await t.ready();await t.offlineReady();
    t.noErrors();
    console.log(engine,'full restart offline after one load · saved combat, settings, guide, reload and bookmark passed');
  } finally {await ctx.close()}
}

async function reopen(url,engine) {
  const browser=await launch(engine);
  try {
    const ctx=await contextFor(browser,iphone);
    const online=await watchPage(ctx,url,engine+'-online');
    const saved=await firstWatch(online);
    await online.p.close();
    await ctx.setOffline(true);
    const t=await watchPage(ctx,url,engine+'-offline');
    await verifyWatch(t,saved);
    t.noErrors();
    console.log(engine,'new offline tab with settings and run passed');
  } finally {await browser.close()}
}
async function prompts(url) {
  const browser=await launch();
  try {
    const android=await browser.newContext({...options(phone),userAgent:'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/145.0.0.0 Mobile Safari/537.36'});
    const t=await watchPage(android,url,'pwa-prompt',{before:async p=>{
      await p.addInitScript(()=>{
        // This is a disposable browser contract double. No OS app is installed.
        Object.defineProperty(navigator,'install',{value:undefined,configurable:true});
        window.calls=0;
        window.offer=outcome=>{
          const prompt=new Event('beforeinstallprompt',{cancelable:true});
          prompt.prompt=async()=>{
            window.calls++;
            if(outcome==='error')throw Error('Browser rejected the prompt');
            return outcome==='dismissed'?undefined:{outcome};
          };
          prompt.userChoice=Promise.resolve({outcome});
          return !window.dispatchEvent(prompt);
        };
      });
    }});
    await t.offlineReady();
    const p=t.p;
    await t.act('settings');await t.act('install');
    const heading=async()=>t.panel('install').innerText();
    assert.ok((await heading()).indexOf('Android')<(await heading()).indexOf('iPhone'));
    if(!(await status(p)).canPrompt) {
      await t.act('prompt');assert.match(await heading(),/No install prompt yet/);
    }
    let calls=0;
    for(const [outcome,expected] of [['dismissed',/Install dismissed/],['error',/did not finish/],['accepted',/Request accepted/]]) {
      assert.ok(await p.evaluate(x=>window.offer(x),outcome));
      assert.equal((await status(p)).canPrompt,true);
      await t.act('prompt');
      await p.waitForFunction(()=>!window.harbor.status().installing);
      assert.match(await heading(),expected);
      assert.equal(await p.evaluate(()=>window.calls),++calls);
      assert.equal((await status(p)).installed,false);
      assert.equal((await status(p)).canPrompt,false);
    }
    await p.evaluate(()=>window.dispatchEvent(new Event('appinstalled')));
    assert.equal((await status(p)).installed,true);
    assert.equal(await t.button('prompt').count(),0);
    t.noErrors();
    const apple=await browser.newContext({...options(iphone),userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1'});
    const ios=await watchPage(apple,url,'pwa-apple');
    await ios.offlineReady();await ios.act('settings');await ios.act('install');
    const text=await ios.panel('install').innerText();
    assert.match(text,/Safari.+Share.+Add to Home Screen.+Open as Web App/);
    assert.ok(text.indexOf('iPhone')<text.indexOf('Android'));
    assert.equal(await ios.button('prompt').count(),0);ios.noErrors();
    await ios.screenshot('install');
    console.log('Install contract · delayed Android offer, dismissal, error, retry and acceptance, Apple help passed');
  } finally {await browser.close()}
}

async function delayedInstall() {
  // Hold one nonessential icon past the UI's initial time limit. The browser
  // can still finish the worker after the fallback message has appeared.
  const {server,url}=await serve(0,shipped);
  const [send]=server.listeners('request');
  let release;
  const gate=new Promise(resolve=>{release=resolve});
  server.removeListener('request',send);
  server.on('request',async(req,res)=>{
    if(req.url.endsWith('/assets/maskable.png'))await gate;
    await send(req,res);
  });
  const b=await launch();
  try{
    const t=await open(b,url,'delayed'),p=t.p;
    await t.act('settings');await t.act('install');
    await p.waitForFunction(()=>!window.harbor.status().busy,null,{timeout:25000});
    assert.equal((await status(p)).cached,false);
    assert.match(await t.panel('install').locator('.tip[role="status"]').innerText(),/incomplete/);
    release();
    await p.waitForFunction(()=>navigator.serviceWorker.controller,null,{timeout:20000});
    await p.waitForFunction(()=>window.harbor.status().cached,null,{timeout:8000});
    assert.match(await t.panel('install').locator('.tip[role="status"]').innerText(),/Ready offline/);
    assert.equal(await t.button('retryCache').count(),0);
    await t.p.context().setOffline(true);await p.reload();await t.ready();await t.offlineReady();
    t.noErrors();console.log('Late first install · cache status recovered when the browser finished');
  }finally{release();await b.close();server.close()}
}

async function repair(url) {
  const b=await launch();
  try {
    const t=await open(b,url,'pwa-repair'),p=t.p;
    await t.offlineReady();
    assert.equal(await p.evaluate(async()=>{
      const prefix='kelpchime-shell@'+location.href+'#';
      const name=(await caches.keys()).find(k=>k.startsWith(prefix));
      return (await caches.open(name)).delete(new URL('./assets/maskable.png',location.href));
    }),true);
    await p.reload();await t.ready();
    await p.waitForFunction(()=>!window.harbor.status().busy);
    assert.equal((await status(p)).cached,false);
    await t.act('settings');await t.act('install');
    assert.match(await t.panel('install').innerText(),/incomplete/);
    await t.act('retryCache');await t.offlineReady();
    assert.equal(await t.button('retryCache').count(),0);
    t.noErrors();
    console.log('Incomplete cache detected and repaired');
  } finally {await b.close()}
}
async function editions(url) {
  // Serve two distinct sealed editions from a temporary copy. Keep the page
  // open during installation, then close it normally to allow activation.
  const browser=await launch(process.env.KELP_ENGINE||'chromium');
  const ctx=await contextFor(browser,phone);
  const file=join(dir,'index.html');
  const original=await readFile(file,'utf8');
  const edition='Kelpchime · QA edition';
  const baseline=await readFile(join(dir,'sw.js'),'utf8');
  const change=async next=>{
    await writeFile(file,original.replace(title,next));
    execFileSync(process.execPath,[join(temp,'tools/seal.mjs')],{stdio:'pipe'});
  };
  try {
    let current=await watchPage(ctx,url,'previous');
    const saved=await firstWatch(current);
    const cue=t=>t.p.locator('#home button[data-do=install]').filter({hasText:'Update ready'});
    assert.equal(await cue(current).count(),0,'no update clutter before a worker is waiting');
    // A different app on a shared origin must be left intact. Use only our own
    // disposable sentinel cache in this isolated profile.
    await current.p.evaluate(async()=>(await caches.open('isolated-qa-sentinel')).put('qa-keep',new Response('ok')));
    for(const [prior,next] of [[title,edition],[edition,title]]) {
      await change(next);
      const p=current.p;
      await p.evaluate(async()=>{const r=await navigator.serviceWorker.getRegistration();await r.update()});
      await p.waitForFunction(()=>window.harbor.status().update,null,{timeout:15000});
      assert.equal(await p.title(),prior);
      assert.equal(await p.evaluate(async()=>new DOMParser().parseFromString(await (await fetch('./')).text(),'text/html').title),prior);
      assert.deepEqual(await current.state(),saved.run);
      assert.equal(await cue(current).isVisible(),false,'not a live-game control');
      await current.act('home');await cue(current).waitFor();
      for(const size of [{width:320,height:568},{width:568,height:320},phone]){
        await p.setViewportSize(size);
        await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
        const stats=await cue(current).evaluate(button=>{
          const q=button.getBoundingClientRect();
          const neighbors=[...document.querySelectorAll('#home #menu button,#home .extras button,#home .utility button')]
            .filter(b=>b!==button).map(b=>b.getBoundingClientRect());
          const area=q.width>=44&&q.height>=44&&q.left>=0&&q.top>=0&&q.right<=innerWidth&&q.bottom<=innerHeight;
          const collision=neighbors.some(r=>Math.min(r.right,q.right)-Math.max(r.left,q.left)>1&&Math.min(r.bottom,q.bottom)-Math.max(r.top,q.top)>1);
          return {area,collision,hit:button.contains(document.elementFromPoint(q.x+q.width/2,q.y+q.height/2))};
        });
        assert.deepEqual(stats,{area:true,collision:false,hit:true},'waiting-only Home cue '+JSON.stringify(size));
      }
      await current.act('install');
      assert.match(await current.panel('install').innerText(),/new edition/);
      assert.equal(await p.title(),prior,'the cue does not reload or activate a worker');
      assert.deepEqual(await current.state(),saved.run,'reading the notice never changes the saved watch');
      current.noErrors();await p.close();
      current=await watchPage(ctx,url,'next-edition');
      await current.offlineReady();
      assert.equal(await current.p.title(),next);
      assert.equal(await cue(current).count(),0,'no stale update notice after activation');
      assert.equal(await current.p.evaluate(async()=>await (await caches.match('qa-keep')).text()),'ok');
      assert.deepEqual((await current.log()).prefs,saved.prefs);
      await current.act('go');await current.panel('pause').waitFor();
      assert.deepEqual(await current.state(),saved.run);
      current.noErrors();
    }
    assert.equal(await readFile(join(dir,'sw.js'),'utf8'),baseline);
    console.log('Service worker rollout and rollback · waiting page, atomic switch, exact saved watch, settings and unrelated cache preserved');
  } finally {await browser.close()}
}

let local;
try {
  if(!run){
    await cp(shipped,dir,{recursive:true});
    await mkdir(join(temp,'tools'));
    for(const file of ['seal.mjs','offline-budget.mjs','worker.js'])await cp(join(root,'tools',file),join(temp,'tools',file));
    local=await serve(0,dir,'/another/path/kelpchime/');
  }
  const url=run||local.url;
  if(wanted('cold')){
    const isolated=await serve(0,dir,'/isolated/kelpchime/');
    try{await cold(isolated.url,isolated.server)}finally{isolated.server.close()}
  }
  if(wanted('webkit-cold')){
    const isolated=await serve(0,dir,'/isolated/kelpchime/');
    try{await cold(isolated.url,isolated.server,'webkit')}finally{isolated.server.close()}
  }
  if(wanted('webkit'))await reopen(url,'webkit');
  if(wanted('prompts'))await prompts(url);
  if(!run&&wanted('delayed'))await delayedInstall();
  if(!run&&wanted('repair'))await repair(url);
  if(!run&&wanted('editions'))await editions(url);
} finally {
  local?.server.close();
  await rm(temp,{recursive:true,force:true});
}

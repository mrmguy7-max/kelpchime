import assert from 'node:assert/strict';
import {serve} from '../tools/serve.mjs';
import {chromium} from 'playwright';
import {launchOptions} from './ui.mjs';
const site=process.env.TROPHY_VERIFY_URL;
const local=site?null:await serve(0);
const url=site||local.url;
const server=local?.server;
const proxy=process.env.TROPHY_VERIFY_PROXY;
const browser=await chromium.launch({...launchOptions,...(proxy?{proxy:{server:proxy}}:{})});
try{
 const c=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
 await c.addInitScript(()=>{
  if(localStorage.getItem('kelpchime.v3.keeper'))return;
  const stars=Array(24).fill(0);for(const id of [12,13,14,15,16,17])stars[id]=3;
  localStorage.setItem('kelpchime.v3.keeper',JSON.stringify({schema:3,selected:'classic',prefs:{muted:true},charts:{tempest:{stars,last:17,passage:{version:1,through:null}}}}));
 });
 const p=await c.newPage();await p.goto(url,{waitUntil:'domcontentloaded'});
 await p.waitForFunction(()=>window.harbor?.status().cached&&navigator.serviceWorker.controller,null,{timeout:40000});
 const boot=()=>p.locator('#home:not([hidden]) [data-do="go"]').waitFor();
 await boot();
 if(site){
   const tag=await p.evaluate(async()=>(await (await fetch(new URL('sw.js',location.href))).text()).match(/const RELEASE="([a-f0-9]+)"/)?.[1]);
   if(process.env.TROPHY_VERIFY_RELEASE)assert.equal(tag,process.env.TROPHY_VERIFY_RELEASE);else assert.match(tag,/^[a-f0-9]{16}$/);
 }
 await c.setOffline(true);await p.reload({waitUntil:'domcontentloaded'});await boot();
 await p.locator('[data-trophy-open="home"]').tap();
 const d=p.getByRole('dialog',{name:'Trophy Chart'});
 await d.getByRole('button',{name:'Abyss',exact:true}).tap();
 assert.equal(await d.locator('[data-crown]').getAttribute('data-crown'),'earned');
 const before=await p.evaluate(()=>localStorage.getItem('kelpchime.v3.keeper'));
 await d.getByRole('button',{name:'Crown Bell',exact:true}).tap();await p.keyboard.press('Escape');
 await p.reload({waitUntil:'domcontentloaded'});await boot();
 assert.equal(await p.evaluate(()=>localStorage.getItem('kelpchime.v3.keeper')),before);
 await p.locator('[data-trophy-open="home"]').tap();await d.getByRole('button',{name:'Abyss',exact:true}).tap();
 assert.equal(await d.getByRole('button',{name:'Crown Bell',exact:true}).getAttribute('aria-pressed'),'true');
 console.log('Exact sealed worker installed, network disabled, Trophy Crown and appearance retained through two offline cold reloads, campaign ledger unchanged.');
}finally{await browser.close();server?.close()}


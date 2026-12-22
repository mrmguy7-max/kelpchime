import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {serve} from '../tools/serve.mjs';
import {launch,contextFor} from './ui.mjs';
import {accessibility,fits} from './controls.mjs';
import {KEY} from '../docs/storage.js';
const local=await serve(0);
const browser=await launch();
const action={
 activities:['[data-do="activities"]','#sheet[open][data-panel="activities"]'],
 guide:['[data-do="guide"]','#sheet[open][data-panel="guide"]'],
 trophies:['[data-trophy-open="home"]','#trophy-stage[open]'],
};
const results='test-results';
await mkdir(results,{recursive:true});
try {
 for(const [width,height] of [[480,320],[540,320],[568,320],[320,568],[390,844]]) {
   const label=width+'×'+height,c=await contextFor(browser,{width,height},true),p=await c.newPage();
   p.setDefaultTimeout(5000);
   await p.goto(local.url,{waitUntil:'domcontentloaded'});
   await p.waitForFunction(()=>window.harbor?.status().cached&&navigator.serviceWorker.controller,null,{timeout:45000});
   await c.setOffline(true);
   await p.reload();
   await p.locator('#home:not([hidden]) [data-do="go"]').waitFor();
   await p.evaluate(()=>document.fonts.ready);
   await fits({p,label},'all Home controls');
   await accessibility({p,label},'Home WCAG');
   await p.screenshot({path:results+'/trophy-home-'+width+'.png',animations:'disabled'});
   for(const [name,[trigger,target]] of Object.entries(action)) {
    const b=p.locator('#home '+trigger);
    for(const point of ['center','left','right','top','bottom']){
     const {x,y,width:w,height:h}=await b.boundingBox();
     const x1=x+(point==='left'?5:point==='right'?w-5:w/2),y1=y+(point==='top'?5:point==='bottom'?h-5:h/2);
     await p.touchscreen.tap(x1,y1);
     await p.locator(target).waitFor({timeout:3000}).catch(e=>{throw Error(label+' '+name+' '+point+' tapped '+x1+','+y1+'; '+e.message)});
     assert.equal(await p.locator('dialog[open]').count(),1,label+' '+name+' '+point);
     if(name==='trophies')await p.locator('#trophy-stage button[data-trophy-action="close"]').tap();
     else await p.locator('#sheet[open] [data-do="dismiss"]:visible').first().tap();
     await p.locator(target).waitFor({state:'hidden'});
    }
   }
   await p.locator('#home [data-do="settings"]').tap();
   const settings=p.locator('#sheet[data-panel="settings"]');
   const levels=settings.locator('.volumes');
   assert.equal(await levels.locator('input').first().isVisible(),false);
   await levels.locator('summary').tap();
   await settings.getByRole('switch',{name:'Music',exact:true}).tap();
   assert.equal(await levels.locator('input').first().isVisible(),true);
   const offline=settings.getByRole('button',{name:'Install & offline play'});
   await offline.tap();
   await p.keyboard.press('Escape');
   await settings.waitFor();
   assert.equal(await levels.locator('input').first().isVisible(),true);
   assert(await offline.evaluate(node=>node===document.activeElement));
   await p.keyboard.press('Escape');
   await p.locator('#home [data-do="chart"]').tap();
   await accessibility({p,label},'Sea chart WCAG');
   await p.getByRole('button',{name:/^Trophies/}).tap();
   await p.getByRole('dialog',{name:'Trophy Chart'}).waitFor();
   await p.keyboard.press('Escape');
   await p.getByRole('dialog',{name:'Trophy Chart'}).waitFor({state:'hidden'});
   assert.equal(await p.evaluate(()=>document.activeElement.dataset.trophyOpen),'chart');
   await c.close();
   console.log(label+': 15 coordinate taps (center + four inner edges per control), exact offline worker, full Home/Sea chart axe, keyboard focus passed');
 }

 const c=await contextFor(browser,{width:390,height:844},true);
 const a=await c.newPage(),b=await c.newPage();
 for(const p of [a,b])await p.goto(local.url);
 await a.evaluate(key=>{
   const stars=Array(24).fill(0);for(const id of [12,13,14,15,16,17])stars[id]=3;
   localStorage.setItem(key,JSON.stringify({schema:3,selected:'classic',prefs:{muted:true},charts:{tempest:{stars,last:17,passage:{version:1,through:null}}}}));
 },KEY);
 await a.locator('[data-trophy-open="home"]').tap();
 const trophy=a.getByRole('dialog',{name:'Trophy Chart'});
 await trophy.getByRole('button',{name:'Abyss',exact:true}).tap();
 await trophy.locator('[data-crown="earned"]').waitFor();
 await trophy.getByRole('button',{name:'Crown Bell',exact:true}).focus();
 const fresh=await b.evaluate(key=>{
   const data=JSON.parse(localStorage.getItem(key));data.charts.tempest.stars[17]=2;
   const newBytes=JSON.stringify(data);
   localStorage.setItem(key,newBytes);return newBytes;
 },KEY);
 await trophy.locator('[data-crown="locked"]').waitFor({timeout:2500});
 assert.match(await trophy.getByRole('status').innerText(),/progress changed.*locked/i);
 assert.equal(await trophy.getByRole('button',{name:'Crown Bell',exact:true}).count(),0);
 assert.equal(await a.evaluate(key=>localStorage.getItem(key),KEY),fresh);
 assert.equal(await a.evaluate(()=>localStorage.getItem('kelpchime.v3.appearance.bell')),null);
 assert.equal(await a.evaluate(()=>document.activeElement.getAttribute('role')),'status');
 await c.close();
 console.log('Actual second tab took Crown 18→17; open chart refreshed, lock reason is reachable, no appearance/save mutation by Trophy.');
}finally{await browser.close();local.server.close()}

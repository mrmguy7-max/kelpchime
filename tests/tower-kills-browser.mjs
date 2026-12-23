import assert from 'node:assert/strict';
import {serve} from '../tools/serve.mjs';
import {gear} from '../docs/catalog.js';
import {launch,options,watchPage} from './ui.mjs';
import {placedFixture} from './placed-target-fixture.mjs';
import {openWatch} from './scenario.mjs';
const engine=process.argv.includes('webkit')?'webkit':'chromium',out='test-results';
const session=await serve(0),browser=await launch(engine);
try{
 for(const size of [{width:320,height:568},{width:390,height:844},{width:412,height:915},{width:568,height:320},{width:740,height:360}]){
  const context=await browser.newContext(options(size));
  const t=await watchPage(context,session.url,'tower-kills-'+size.width);
  for(const type of size.width===320?Object.keys(gear):['dart','keel','loom']){
   const {g,i}=placedFixture(type,{prefer:23});
   g.upgrade(i);g.upgrade(i,0);g.upgrade(i,0);if(type==="keel"||type==="loom")g.s.towers[i].kills=999999;
   await openWatch(t,g.s,{pauseEdit:false,autoNext:false,speed:3,reduced:true});
   await t.act('site','[data-id="'+i+'"]');
   const counter=t.p.locator('#towerWorkshop .towerTally'),value=counter.locator('[data-tower-kills]');
   assert.equal(await value.textContent(),String(g.s.towers[i].kills||0));assert.equal(await counter.isVisible(),true);assert.match(await counter.textContent(),/Final hits since update/);
   const rect=await counter.evaluate(n=>{const r=n.getBoundingClientRect(),p=n.closest('.placedWorkshop').getBoundingClientRect(),range=document.createRange();range.selectNodeContents(n);const ink=[...range.getClientRects()];return {singleLine:Math.max(...ink.map(x=>x.top))-Math.min(...ink.map(x=>x.top))<3,fits:r.top>=p.top-.5&&r.bottom<=p.bottom+.5&&ink.every(x=>x.left>=p.left-.5&&x.right<=p.right+.5&&x.top>=p.top-.5&&x.bottom<=p.bottom+.5),scroll:n.closest('.placedWorkshop').scrollHeight>n.closest('.placedWorkshop').clientHeight}});
   assert(rect.fits&&rect.singleLine,JSON.stringify({size,type,rect}));
   if(['dart','keel','loom'].includes(type))await t.screenshot(type+'-placed',true);
   if(type==='dart'&&size.width===390){
    await t.act('cancel');await t.act('start');await t.act('site','[data-id="'+i+'"]');
    await t.p.waitForFunction(()=>Number(document.querySelector('[data-tower-kills]')?.textContent)>0,{},{timeout:20000});
    await t.screenshot('live-increment',true);
   }
   await t.act('cancel');
  }
  await context.close();console.log('passed',engine,size.width,size.height);
 }
}finally{await browser.close();await new Promise(r=>session.server.close(r))}

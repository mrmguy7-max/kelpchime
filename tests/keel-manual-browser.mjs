import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {serve} from '../tools/serve.mjs';
import {currentCheckpoint,clone,openWatch} from './scenario.mjs';
import {launch,contextFor,watchPage,phone,compact} from './ui.mjs';
import {keelOutlets} from '../docs/keel.js';
const out='test-results/keel-manual';await mkdir(out,{recursive:true});
const host=await serve(),browser=await launch(),rows=[];
try{
 const g=currentCheckpoint(0,12,'classic').game;
 for(const [i,t]of g.s.towers.entries())if(t)assert(g.sell(i));
 assert(g.build(0,'keel'));assert(g.upgrade(0,0));assert(g.upgrade(0,1));assert(g.upgrade(0,1));
 const original=keelOutlets(g,0,g.s.towers[0]).map(q=>[q.start,q.end]);
 for(const size of [phone,compact,{width:568,height:320}]){
  const c=await contextFor(browser,size,true),t=await watchPage(c,host.url,'manual-keel-'+size.width);
  await openWatch(t,clone(g.s),{pauseEdit:false,speed:1});
  await t.act('site','[data-id="0"]');
  const panel=t.p.locator('#towerWorkshop .keelDuty');
  assert.match(await panel.innerText(),/Auto/i);
  await t.p.screenshot({path:out+'/auto-'+size.width+'.png'});
  await t.act('turn');
  assert.match(await panel.innerText(),/Manual/i);
  const saved=await t.state(0,'classic',false,g.s.scoreRevision);
  assert(saved.towers[0].keelAim);
  await t.p.screenshot({path:out+'/late-'+size.width+'.png'});
  const dimensions=await t.button('turn').evaluate(e=>{const r=e.getBoundingClientRect();return {w:r.width,h:r.height,x:r.x,y:r.y,scroll:e.scrollWidth,client:e.clientWidth}});
  assert(dimensions.w>=44&&dimensions.h>=44);assert(dimensions.y>=0&&dimensions.y+dimensions.h<=size.height);
  await t.act('turn');
  await t.p.screenshot({path:out+'/early-'+size.width+'.png'});
  await t.act('turn');assert.match(await panel.innerText(),/Auto/i);
  await t.act('turn');await t.act('cancel');await t.act('start');await t.act('site','[data-id="0"]');
  assert.match(await panel.innerText(),/Manual/i);assert.match(await panel.innerText(),/Changes between waves/i);assert.equal(await t.button('turn').count(),0);
  await t.p.screenshot({path:out+'/locked-'+size.width+'.png'});
  t.noErrors();rows.push({size,original,choice:saved.towers[0].keelAim,dimensions});await c.close()
 }
 await writeFile(out+'/report.json',JSON.stringify(rows,null,2));console.log(rows)
}finally{await browser.close();await new Promise(ok=>host.server.close(ok))}

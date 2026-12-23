import assert from 'node:assert/strict';
import {options,watchPage} from './ui.mjs';
import {currentCheckpoint,openWatch} from './scenario.mjs';
import {gear} from '../docs/catalog.js';
import {hit} from './controls.mjs';
const frame=p=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
const geometry=p=>p.evaluate(()=>{
 const strip=document.querySelector('.towerStrip'),kit=strip.closest('.kit'),bounds=e=>{const r=e.getBoundingClientRect();return [r.x,r.y,r.width,r.height]};
 const cards=[...strip.children],visible=cards.filter(e=>{const r=e.getBoundingClientRect();return e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))});
 const pad=[...document.querySelectorAll('#posts .post')];
 const label=e=>{const r=e.getBoundingClientRect(),range=document.createRange();range.selectNodeContents(e.querySelector('b'));return [...range.getClientRects()].every(a=>a.left>=r.left-.5&&a.right<=r.right+.5&&a.top>=r.top-.5&&a.bottom<=r.bottom+.5)};
 const controls=[...document.querySelectorAll('#commands button,#commands select')].filter(e=>e.getClientRects().length&&!e.closest('.towerStrip'));
 return {grid:kit.classList.contains('grid'),cards:cards.map(e=>e.dataset.type),visible:visible.map(e=>e.dataset.type),labels:visible.every(label),
    cols:new Set(visible.map(e=>e.getBoundingClientRect().x)).size,rows:new Set(visible.map(e=>e.getBoundingClientRect().y)).size,
    rects:visible.map(bounds),clear:pad.every(e=>{const r=e.getBoundingClientRect();return e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))}),
    camera:bounds(document.querySelector('#board')),pads:pad.map(bounds),
    controls:controls.every(e=>{const [x,y,w,h]=bounds(e);return x>=-.51&&y>=-.51&&x+w<=innerWidth+.51&&y+h<=innerHeight+.51&&h>=43.9}),
    focus:document.activeElement.dataset.type,selected:cards.filter(e=>e.getAttribute('aria-pressed')==='true').map(e=>e.dataset.type),
    newKeel:!strip.querySelector('.newTower')?.hidden,scroll:strip.scrollLeft};
});
export async function verifyWideRoster(browser,url){
 const context=await browser.newContext(options({width:1920,height:1080},false));
 try{
 const t=await watchPage(context,url,'wide-roster'),p=t.p,{state}=currentCheckpoint(17,12);
 await openWatch(t,state,{pauseEdit:false,reduced:true});
 if(await t.button('trayClose').count())await t.act('trayClose');
 await frame(p);const closed=await p.locator('#board').boundingBox(),cash=await t.money();
 await t.act('trayOpen');await frame(p);
 const q=await geometry(p);assert(q.grid&&q.cols===4&&q.rows===4&&q.labels&&q.clear&&q.controls,q);
 assert.equal(q.cards.length,16);assert.deepEqual(q.cards,q.visible);assert(q.newKeel);
 assert.deepEqual(await p.locator('#board').boundingBox(),closed);assert.equal(await t.button('browse').count(),0);
 const card=type=>t.button('pick','[data-type="'+type+'"]');
 const keys=[['ArrowDown',4],['ArrowRight',5],['ArrowUp',1],['Home',0],['End',15]];
 await card(q.cards[0]).focus();for(const [key,i] of keys){await p.keyboard.press(key);const focused=await geometry(p);assert.equal(focused.focus,q.cards[i]);assert.deepEqual(focused.selected,[]);assert.equal(await t.money(),cash)}
 await p.keyboard.press('Space');assert.deepEqual((await geometry(p)).selected,['keel']);assert.equal(await t.money(),cash);
 await frame(p);assert((await geometry(p)).grid,'selecting a tower should not remove the grid when enough space remains');
 // With a smaller actual pane, return to the old honest scroll rail, and
 // preserve the focused card when a grid disappears.
 await p.setViewportSize({width:1366,height:768});await frame(p);await frame(p);
 const smaller=await geometry(p);assert(!smaller.grid&&smaller.clear&&smaller.controls);assert.deepEqual(smaller.selected,['keel']);assert(smaller.visible.includes('keel'));
 assert(await t.button('browse').count()===2);
 await p.setViewportSize({width:390,height:757});await frame(p);await frame(p);
 const phone=await geometry(p);assert(!phone.grid&&phone.controls);assert.deepEqual(phone.selected,['keel']);
 // Ordinary enlarged roster can overlay lower terrain; native Hide must
 // restore every pad while preserving the explicit tower-first selection.
 await t.act('trayClose');await frame(p);
 assert(await p.locator('#posts .post').evaluateAll(es=>es.every(e=>{const r=e.getBoundingClientRect();return e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))})));
 await t.act('trayOpen');await frame(p);assert.deepEqual((await geometry(p)).selected,['keel']);
 await p.setViewportSize({width:1920,height:1080});await frame(p);await frame(p);
 assert((await geometry(p)).grid);assert.deepEqual((await geometry(p)).selected,['keel']);
 // Browsed rail anchor remains when focus is elsewhere; the grid is not a
 // navigation or selection. Return to a phone, browse two steps left, then
 // focus Hide without activating it. The same cards reappear after resize.
 await p.setViewportSize({width:390,height:757});await frame(p);await frame(p);
 await t.act('browse','[data-id="-1"]');await t.act('browse','[data-id="-1"]');
 await t.button('trayClose').focus();await frame(p);
 const prior=await geometry(p);assert(prior.scroll>0);
 await p.setViewportSize({width:1920,height:1080});await frame(p);await frame(p);
 assert((await geometry(p)).grid);
 await p.setViewportSize({width:390,height:757});await frame(p);await frame(p);
 const restored=await geometry(p);assert.deepEqual(restored.visible,prior.visible);assert(Math.abs(restored.scroll-prior.scroll)<=2);assert.deepEqual(restored.selected,['keel']);
 await p.setViewportSize({width:1920,height:1080});await frame(p);await frame(p);

 await t.act('pick','[data-type="dart"]');
 const site=state.towers.findIndex(x=>!x)+1;assert(site);
 await hit(t,17,site);await t.button('build').waitFor();assert.match(await p.locator('#buildCard .previewHeading b').innerText(),new RegExp(gear.dart.name));assert.match(await t.button('build').innerText(),/Need 16 more/);
 assert((await geometry(p)).controls);assert.equal(await t.money(),cash);
 await t.act('cancel');if(await t.button('trayClose').count())await t.act('trayClose');
 await frame(p);assert.deepEqual(await p.locator('#board').boundingBox(),closed);assert.equal(await t.money(),cash);t.noErrors();
 console.log('Wide roster: 16 full-name cards, 4x4, new Keel, native keyword, resize/scroll fallback, unchanged funds/map and placement.')
 }finally{await context.close()}
}

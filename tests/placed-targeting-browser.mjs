// Normal hosted browser only. All input is a real tap, pointer, or keyboard
// action on the app UI. An ordinary disposable checkpoint lets this focus on
// placed controls without publishing test state or grinding 16 unlocks.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {serve} from '../tools/serve.mjs';
import {gear,linked,partners} from '../docs/catalog.js';
import {rank,priorityOf,titleOf,aimCycle} from '../docs/game.js';
import {autoRam} from '../docs/tactics.js';
import {ramDialNote} from '../docs/controls.js';
import {KEY,runKey} from '../docs/storage.js';
import {launch,options,watchPage,compact,phone,desktop} from './ui.mjs';
import {hit} from './controls.mjs';
import {clone,loadWatch,openWatch} from './scenario.mjs';
import {assertWorker,releaseOf} from './release-origin.mjs';
import {placedFixture} from './placed-target-fixture.mjs';
import {finalApproach} from './save-controls-fixture.mjs';

const engine=process.argv.includes('webkit')?'webkit':'chromium';
const record=process.argv.includes('record');
const docs=resolve(process.env.KELP_TARGETING_DOCS||'docs');
const release=await releaseOf(docs);
const digest=createHash('sha256').update(await readFile(join(docs,'sw.js'))).digest('hex');
const output=resolve('test-results','targeting',release,engine);
await mkdir(output,{recursive:true});
const meta={release,workerSha256:digest,engine,device:'automated browser with touch or keyboard; not physical hardware',cases:[]};
const session=await serve(0,docs),browser=await launch(engine);
const workshop=t=>t.p.locator('#towerWorkshop');
const row=t=>workshop(t).locator('.targeting');
const value=t=>row(t).locator('[data-target-value]').textContent();
const keyOf=s=>runKey(s.id,s.difficulty,s.free,s.scoreRevision,s.layout);
const raw=(t,key)=>t.p.evaluate(k=>localStorage.getItem(k),key);
const gameState=async(t,s)=>JSON.parse(await raw(t,keyOf(s))).state;
const frames=p=>p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
const camera=p=>p.locator('#board').evaluate(c=>{
 const r=c.getBoundingClientRect(),v=c.getContext('2d').getTransform();
 return [r.x,r.y,r.width,r.height,v.a,v.d,v.e,v.f]
});
const prefs={pauseEdit:false,autoNext:false,music:false,reduced:true};

async function physical(t,control,{min=true,scroll=true}={}){
 if(scroll)await control.scrollIntoViewIfNeeded();
 return control.evaluate((b,min)=>{
  const r=b.getBoundingClientRect(),issues=[],outside=g=>g.width>1&&g.height>1&&
   (g.left<r.left-1||g.right>r.right+1||g.top<r.top-1||g.bottom>r.bottom+1);
  const hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
  if(r.x<-.6||r.y<-.6||r.right>innerWidth+.6||r.bottom>innerHeight+.6)issues.push('outside viewport');
  if(min&&(r.width<43.8||r.height<43.8))issues.push('under 44px');
  if(!b.contains(hit))issues.push('tap covered by '+hit?.outerHTML.slice(0,150));
  const q=document.createRange(),walk=document.createTreeWalker(b,NodeFilter.SHOW_TEXT);
  for(let n=walk.nextNode();n;n=walk.nextNode()){
   if(!n.nodeValue.trim())continue;
   const sr=n.parentElement.closest('.sr');
   // An intentionally clipped one-pixel assistive label is announced, not
   // painted; Range reports the unpainted glyph's full width nevertheless.
   if(sr&&b.contains(sr)&&sr.getBoundingClientRect().width<=1&&getComputedStyle(sr).clipPath!=='none')continue;
   q.selectNodeContents(n);
   if([...q.getClientRects()].some(outside))issues.push('clipped visible content: '+n.nodeValue.trim());
  }
  if([...b.querySelectorAll('svg.icon')].some(e=>outside(e.getBoundingClientRect())))issues.push('clipped icon');
  return {text:b.innerText,issues,at:[r.x,r.y,r.width,r.height]}
 },min).then(result=>{assert.deepEqual(result.issues,[],t.label+' '+JSON.stringify(result));return result});
}
async function glyphDiscrimination(t,sell,refund){
 assert.equal(await sell.getAttribute('aria-label'),'Sell for '+refund+' shells');
 const probe=async readOnly=>sell.evaluate((b,readOnly)=>{
   const node=document.createElement('span');node.dataset.glyphProbe='true';node.textContent='deliberate overflowing label';
   if(readOnly)node.className='sr';
   else {node.setAttribute('aria-hidden','true');node.style.cssText='position:absolute;left:-22px;top:12px;white-space:nowrap'}
   b.append(node)
 },readOnly);
 try{await probe(true);await physical(t,sell);}
 finally{await sell.locator('[data-glyph-probe]').evaluate(n=>n.remove())}
 try{await probe(false);await assert.rejects(physical(t,sell),/clipped visible content: deliberate overflowing label/)}
 finally{await sell.locator('[data-glyph-probe]').evaluate(n=>n.remove())}
}
async function action(t,do_,attr=''){
 const a=t.button(do_,attr);await a.waitFor();await physical(t,a);
 if(t.touch)await t.act(do_,attr);
 else{await a.focus();await t.p.keyboard.press('Enter')}
 await frames(t.p);t.noErrors()
}
async function openPlaced(t,g,i){
 const before=await camera(t.p);await hit(t,g.s.id,i+1);await row(t).waitFor();await frames(t.p);
 assert.equal(await workshop(t).locator('select').count(),0,'targeting is deliberately not a drop-down');
 assert.deepEqual(await camera(t.p),before,'workshop cannot move the camera or the paths');
 const title=await workshop(t).locator('.towerName').textContent();
 assert.ok(title.includes(titleOf(g.s.towers[i])),title);assert.match(title,new RegExp('Rank '+['I','II','III','IV'][rank(g.s.towers[i])-1]+'$'));
 return before
}
async function away(t){
 const p=t.p,point=await p.locator('#board').evaluate(c=>{
  const r=c.getBoundingClientRect();
  for(const y of [.18,.31,.43,.55])for(const x of [.07,.17,.45,.72,.86,.93]){
   const a=Math.round(r.x+x*r.width),b=Math.round(r.y+y*r.height);
   if(document.elementFromPoint(a,b)===c)return [a,b];
  }
  return null
 });
 assert.ok(point,'find actual open board water');
 if(t.touch)await p.touchscreen.tap(...point);else await p.mouse.click(...point);
 await row(t).waitFor({state:'hidden'});await frames(p)
}
async function show(t,sample,step,expected,always=false){
 if(expected)assert.match(await value(t),expected);
 sample.actions.push({step,label:await row(t).count()?await value(t):null,ms:Date.now()-sample.start});
 if(record||always){
  await t.p.screenshot({path:join(output,sample.name+'-'+step+'.png')});
  if(record)await t.p.waitForTimeout(560)
 }
}
function expectedTurn(g,i){
 const t=g.s.towers[i],all=g.options(i,t),before=g.bearing(i,t);
 assert.ok(all.length>1);const to=all[(all.findIndex(x=>x.key===before.key)+1)%all.length];
 return {before,to}
}
async function cycle(t,g,i,sample){
 const {before,to}=expectedTurn(g,i),name=g.s.towers[i].type;
 const sceneBefore=record&&await t.p.locator('#board').screenshot();
 await show(t,sample,'selected-'+(before.lane===undefined?'site-'+(before.key+1):'gate-'+(before.lane+1)));
 await action(t,'turn');assert(g.turn(i));assert.equal(g.bearing(i).key,to.key);
 const actual=await gameState(t,g.s);
 assert.equal(actual.towers[i].link,g.s.towers[i].link,'durable target matches the registered fixed order');
 assert.equal(actual.towers[i].stock,g.s.towers[i].stock,'same trap stock rule');
 assert.notEqual(to.key,before.key);
 if(sceneBefore)assert.notDeepEqual(await t.p.locator('#board').screenshot(),sceneBefore,'configured board drew another link or trap');
 const target=name==='loom'?/Post|Site/:name==='urchin'?/Gate [A-Z].*Bend/:/Site/;
 await show(t,sample,'cycled-'+(to.lane===undefined?'site-'+(to.key+1):'gate-'+(to.lane+1)),target);
}
async function ram(t,g,i,sample,live=false){
 const initial=await gameState(t,g.s);assert.match(await value(t),/Auto.*Intercept/);
 await show(t,sample,'automatic',/Auto.*Intercept/);await action(t,'point');
 const prior=(await gameState(t,g.s)).towers[i];
 for(const k of ['link','azimuth','tracking'])assert.equal(prior[k],initial.towers[i][k],'opening direction does not commit an aim');
 const range=t.p.getByRole('slider',{name:/direction in degrees/i});await range.waitFor();
 assert.equal(await t.p.evaluate(()=>document.activeElement.id),'azimuth','focus enters the actual direction control');
 const {x,y,width,height}=await range.boundingBox();
 const old=Number(await range.inputValue()),wanted=old>185?.23:.76;
 if(t.touch)await t.p.touchscreen.tap(x+width*wanted,y+height/2);
 else{await range.focus();await t.p.keyboard.press(old>185?'Home':'End');await t.p.keyboard.press(old>185?'ArrowRight':'ArrowLeft')}
 const actual=(await gameState(t,g.s)).towers[i],d=Number(await range.inputValue())%360;
 assert.equal(actual.azimuth,d);assert.notEqual(d,old);assert(!autoRam(g,actual),'the paid tower is Fixed after actual input');
 assert.equal(await t.p.locator('#ramAimHint').textContent(),ramDialNote(g,actual,i).text);
 await show(t,sample,'direction-dial');
 await action(t,'aimDone');await show(t,sample,'fixed',/Fixed.*\d/);
 assert.equal((await gameState(t,g.s)).towers[i].azimuth,d);
 await action(t,'trackRam');assert.equal((await gameState(t,g.s)).towers[i].azimuth,undefined);
 assert(autoRam(g,(await gameState(t,g.s)).towers[i]));await show(t,sample,'restored-auto',/Auto.*Intercept/);
 if(live){
  const k=keyOf(g.s);
  await t.p.waitForFunction(([k,old])=>{const s=JSON.parse(localStorage.getItem(k))?.state;return s?.mode==='sail'&&s.tick>old},[k,initial.tick],{timeout:8000});
  assert.doesNotMatch(await t.p.locator('#hud .kicker').innerText(),/on hold/i);
 }
}
async function priority(t,g,i,sample){
 const tower=g.s.towers[i],initial=['lens','ember','well'].includes(tower.type)?'Strong':'First';
 assert.equal(priorityOf(tower),initial,`${tower.type} paid placement initial priority`);
 assert.equal(await value(t),initial,`${tower.type} initial rendered priority`);
 await show(t,sample,initial.toLowerCase(),new RegExp('^'+initial+'$'));
 const start=aimCycle.indexOf(initial);
 assert.ok(start>=0);
 for(const name of [...aimCycle.slice(start+1),...aimCycle.slice(0,start+1)]){
  await action(t,'aim');assert.equal(await value(t),name);
  const saved=(await gameState(t,g.s)).towers[i];assert.equal(priorityOf(saved),name);
  if(name==='Hunt')assert.match(await workshop(t).locator('#targetNote').textContent(),/Menders first.*then First/);
  if(['Last','Weak'].includes(name)){
   assert.equal(saved.aim,'First');assert.equal(JSON.parse(await raw(t,keyOf(g.s))).aimV1,g.s.runId);
  }
  await show(t,sample,(name===initial?'wrapped-':'')+name.toLowerCase(),new RegExp('^'+name+'$'));
 }
}
async function review(t,type,sample){
 const {g,i}=placedFixture(type,{choices:['loom','urchin'].includes(type)?2:0,
  prefer:record?(type==='loom'?8:type==='urchin'?4:3):undefined});
 const snapshot=clone(g.s),world=await freezeWatch(t,g);
 sample.map={id:g.s.id,name:g.level.name,pad:i+1,mode:g.s.difficulty,wave:g.s.wave+1};
 sample.start=Date.now();await openPlaced(t,g,i);sample.actions.push({step:'tap-built-site',ms:Date.now()-sample.start});
 assert.equal(await raw(t,keyOf(g.s)),world,'viewing a tower never writes its setup');
 if(partners.includes(type)){assert.equal(await row(t).locator('button').count(),0);await priority(t,g,i,sample)}
 else if(linked.includes(type)||type==='loom'||type==='urchin')await cycle(t,g,i,sample);
 else if(type==='ram')await ram(t,g,i,sample);
 else{
  await show(t,sample,'read-only',type==='kelp'?/Area pulse/:type==='kiln'?/Pressure vent/:/outlet/i);
  assert.equal(await workshop(t).locator('[data-do=aim],[data-do=turn],[data-do=point],[data-do=trackRam]').count(),0);
 }
 const afterEdit=await raw(t,keyOf(g.s));
 assert.equal(JSON.parse(afterEdit).state.money,snapshot.money,'no inspect or targeting costs shells');
 assert.equal(JSON.parse(afterEdit).state.towers.filter(Boolean).length,snapshot.towers.filter(Boolean).length);
 assert.equal(JSON.parse(afterEdit).state.runId,snapshot.runId);
 const {at:done}=await physical(t,t.button('cancel'));
 const upgrade=t.button('upgrade'),sell=t.button('sell');
 assert.ok(await upgrade.isVisible());const {text:offer}=await physical(t,upgrade);
 assert.match(offer,/\b\d+\b/,'upgrade still shows its price');
 if(await sell.count()){
  const refund=g.refund(i);assert.match((await physical(t,sell)).text,new RegExp('Sell.*'+refund,'s'),'sell still shows the exact refund');
  if(!record&&type==='dart'&&sample.viewport.width===320)await glyphDiscrimination(t,sell,refund);
 }
 sample.actions.push({step:'paid-actions-available',label:offer,at:done,ms:Date.now()-sample.start});
 if(record&&type==='kelp'){
  await away(t);await show(t,sample,'tap-away');
 }else if(t.touch)await action(t,'cancel');
 else{await t.p.keyboard.press('Escape');await row(t).waitFor({state:'hidden'})}
 assert.equal(await raw(t,keyOf(g.s)),afterEdit,'closing the workshop never changes a stationary watch');
 if(!record){
  await openPlaced(t,g,i);await action(t,'upgrade');
  assert.equal((await gameState(t,g.s)).towers[i].grade,1);
  assert.equal(await t.button('site','[aria-pressed="true"]').getAttribute('data-id'),String(i));
  await workshop(t).locator('.branch').first().waitFor();
  for(const [branch,b] of (await t.button('upgrade').all()).entries()){
   const {text}=await physical(t,b,{scroll:false});
   assert(text.includes(gear[type].branches[branch])&&text.includes(String(gear[type].price[1])),text);
  }
  await physical(t,t.button('cancel'),{scroll:false});
  if(await t.button('sell').count())await physical(t,t.button('sell'),{scroll:false});
  if([320,568].includes(sample.viewport.width)&&['dart','ram','buoy','urchin','loom','keel'].includes(type))
   await t.p.screenshot({path:join(output,sample.name+'-both-paid-branches.png')});
  await action(t,'cancel');
 }
 await assertWorker(t,release);t.noErrors();delete sample.start;
}
async function freezeWatch(t,g){
 await openWatch(t,clone(g.s),prefs);await assertWorker(t,release);await frames(t.p);
 return raw(t,keyOf(g.s))
}
async function profile(size,name,type){
 const dir=join(output,'raw');
 const c=await browser.newContext({...options(size),...(record?{recordVideo:{dir,size}}:{})});
 const sample={name,map:null,viewport:size,actions:[]};let t,video;
 try{
  t=await watchPage(c,session.url,name);video=t.p.video();
  await review(t,type,sample);meta.cases.push(sample);
 }catch(e){if(t)await t.screenshot('targeting-failure',true);throw e}
 finally{
  await c.close();
  if(video&&record)await video.saveAs(join(output,name+'.webm'));
 }
}
async function live(pauseEdit){
 const size=pauseEdit?compact:phone,c=await browser.newContext(options(size));
 try{
  const t=await watchPage(c,session.url,engine+'-targeting-autoplay-'+pauseEdit);
  const g=finalApproach(11),s=clone(g.s);const i=1,k=keyOf(s);
  await loadWatch(t,s,{muted:true,speed:3,pauseEdit,autoNext:true,autoDelay:0,reduced:true});
  await t.act('go');await t.p.locator('#seabed').waitFor({state:'hidden'});
  const keeper=await raw(t,KEY);
  await t.act('start');await t.button('ring').waitFor();await openPlaced(t,g,i);
  if(pauseEdit)assert.match(await t.p.locator('#hud .kicker').innerText(),/Wave on hold/i);
  const before=await gameState(t,s);
  await action(t,'aim');assert.equal(await value(t),'Strong');
  if(pauseEdit){
   await t.p.waitForTimeout(520);assert.equal((await gameState(t,s)).tick,before.tick);
   await away(t);
  }
  await t.p.waitForFunction(k=>{const s=JSON.parse(localStorage.getItem(k))?.state;return s?.mode==='sail'&&s.wave===11&&s.tick>=5},k,{timeout:40000});
  assert.equal(priorityOf((await gameState(t,s)).towers[i]),'Strong');
  assert.equal(await raw(t,KEY),keeper,'edit and ordinary wave rollover never change ranked keeper');
  if(!pauseEdit)assert.equal(await value(t),'Strong','autoplay continues through the open targeting row');
  await t.act('pause');await t.panel('pause').waitFor();const held=await raw(t,k);
  await c.setOffline(true);await t.p.reload();await t.ready();await t.offlineReady();
  await assertWorker(t,release);await t.act('go');await t.panel('pause').waitFor();assert.equal(await raw(t,k),held);
 }finally{await c.close()}
}
async function realRamBusy(){
 const c=await browser.newContext(options(phone));
 try{
  const t=await watchPage(c,session.url,engine+'-targeting-live-ram');
  const {g,i}=placedFixture('ram',{prefer:3});const sample={actions:[],start:Date.now()};
  await freezeWatch(t,g);await t.act('start');await t.button('ring').waitFor();
  await openPlaced(t,g,i);await ram(t,g,i,sample,true);await away(t);
  assert.equal((await gameState(t,g.s)).mode,'sail');t.noErrors()
 }finally{await c.close()}
}
try{
 if(record){
  for(const [type,size,name] of [['dart',phone,'390-auto-priorities'],['ram',phone,'390-ram-auto-fixed'],
   ['loom',compact,'320-loom-post-cycle'],['urchin',compact,'320-urchin-bend-cycle'],['kelp',compact,'320-kelp-passive-and-dismiss']])await profile(size,name,type);
 }else{
  for(const size of [compact,phone,{width:568,height:320}]){
   for(const type of Object.keys(gear))await profile(size,`${size.width}-${type}`,type);
  }
  await profile(desktop,'1366-keyboard-priority','dart');await profile(desktop,'1366-keyboard-ram','ram');
  await live(false);await live(true);await realRamBusy();
 }
 console.log(engine,release,meta.cases.length,'real targeting UI cases',record?'recorded from player input':'and active/offline autoplay');
}finally{
 await writeFile(join(output,(record?'clips':'checks')+'.json'),JSON.stringify(meta,null,2));
 await browser.close();session.server.close();
}

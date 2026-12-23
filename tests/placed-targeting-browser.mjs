// Normal hosted browser only. All input is a real tap, pointer, or keyboard
// action on the app UI. An ordinary disposable checkpoint lets this focus on
// placed controls without publishing test state or grinding 16 unlocks.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {serve} from '../tools/serve.mjs';
import {gear,linked,partners} from '../docs/catalog.js';
import {Game,rank,priorityOf,titleOf,aimCycle} from '../docs/game.js';
import {normalScore} from '../docs/scores.js';
import {autoRam} from '../docs/tactics.js';
import {keelChoices,keelOutlets} from '../docs/keel.js';
import {ramDialNote} from '../docs/controls.js';
import {KEY,runKey} from '../docs/storage.js';
import {launch,options,watchPage,compact,phone,desktop} from './ui.mjs';
import {hit} from './controls.mjs';
import {revealWorkshop,stickyWorkshop,tabToWorkshop,workshopDisclosure,workshopIdentity} from './workshop-native.mjs';
import {clone,loadWatch,openWatch} from './scenario.mjs';
import {assertWorker,releaseOf} from './release-origin.mjs';
import {placedFixture} from './placed-target-fixture.mjs';
import {finalApproach} from './save-controls-fixture.mjs';
import {effectiveLoomWatch,finishLoomQuote} from './loom-shared-qualification.mjs';
import {verifyWideRoster} from './wide-roster.mjs';
import {verifySwimmerRim} from './swimmer-rim.mjs';
import {verifyOrdinaryAttackPaint} from './ordinary-attack-paint.mjs';
import {verifyRosterPreview} from './roster-preview-browser.mjs';

const engine=process.argv.includes('webkit')?'webkit':'chromium';
const record=process.argv.includes('record'),preview=process.argv.includes('preview');
const docs=resolve(process.env.KELP_TARGETING_DOCS||'docs');
const release=await releaseOf(docs);
const digest=createHash('sha256').update(await readFile(join(docs,'sw.js'))).digest('hex');
const output=resolve('test-results','targeting',release,engine);
if(preview){
 const expected=process.env.KELP_WORKSHOP_WORKER_SHA256;
 assert(expected&&digest===expected.toLowerCase(),'confirm exact hosted workshop preview worker');
}
await mkdir(output,{recursive:true});
const meta={release,workerSha256:digest,engine,device:'automated browser with touch or keyboard; not physical hardware',cases:[],failures:[]};
const session=await serve(0,docs),browser=await launch(engine);
const workshop=t=>t.p.locator('#towerWorkshop');
const row=t=>workshop(t).locator('.targeting');
const value=t=>row(t).locator('[data-target-value]').textContent();
async function nativeTargetName(t){
 const b=workshop(t).locator('button.targetCycle');
 if(!await b.count())return '';
 const label=await b.evaluate(node=>Array.from(node.querySelectorAll('.targetCopy small,[data-target-value],#targetNote,.targetAction'))
  .map(n=>n.textContent.replace(/›/g,'').trim()).join(' ').replace(/\s+/g,' '));
 if(!label||await workshop(t).getByRole('button',{name:label,exact:true}).count()!==1)
  assert.fail('actual accessibility name must match the visible targeting words: '+label+': '+await b.ariaSnapshot());
 assert.equal(await b.getAttribute('aria-describedby'),null,'do not announce the note twice');
 return label;
}
const keyOf=s=>runKey(s.id,s.difficulty,s.free,s.scoreRevision,s.layout);
const raw=(t,key)=>t.p.evaluate(k=>localStorage.getItem(k),key);
const gameState=async(t,s)=>s.towers.some(x=>x?.type==='loom')?
  effectiveLoomWatch(t,keyOf(s)):JSON.parse(await raw(t,keyOf(s))).state;
const frames=p=>p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
const camera=p=>p.locator('#board').evaluate(c=>{
 const r=c.getBoundingClientRect(),v=c.getContext('2d').getTransform();
 return [r.x,r.y,r.width,r.height,v.a,v.d,v.e,v.f]
});
const prefs={pauseEdit:false,autoNext:false,music:false,reduced:true};

async function physical(t,control,{min=true,scroll=true,records=null,method='wheel'}={}){
 const revealed=await revealWorkshop(control,{method});
 if(!revealed&&scroll)await control.scrollIntoViewIfNeeded();
 return control.evaluate((b,min)=>{
  const r=b.getBoundingClientRect(),issues=[],outside=g=>g.width>1&&g.height>1&&
   (g.left<r.left-1||g.right>r.right+1||g.top<r.top-1||g.bottom>r.bottom+1);
  const hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
  if(r.x<-.6||r.y<-.6||r.right>innerWidth+.6||r.bottom>innerHeight+.6)issues.push('outside viewport');
  if(min&&(r.width<43.8||r.height<43.8))issues.push('under 44px');
  const limits={left:0,top:0,right:innerWidth,bottom:innerHeight},clippers=[];
  if(b.matches('#towerWorkshop button'))for(let p=b.parentElement;p;p=p.parentElement){
   const s=getComputedStyle(p),a=p.getBoundingClientRect();
   const x=/auto|scroll|hidden|clip/.test(s.overflowX),y=/auto|scroll|hidden|clip/.test(s.overflowY);
   // display:contents is not a box or clipping surface.
   if((!x&&!y)||!a.width||!a.height)continue;
   if(x){limits.left=Math.max(limits.left,a.left+p.clientLeft);limits.right=Math.min(limits.right,a.left+p.clientLeft+p.clientWidth)}
   if(y){limits.top=Math.max(limits.top,a.top+p.clientTop);limits.bottom=Math.min(limits.bottom,a.top+p.clientTop+p.clientHeight)}
   clippers.push({name:p.id||p.className,at:a.toJSON(),x,y,scroll:[p.scrollLeft,p.scrollTop]});
  }
  const within=q=>q.left>=limits.left-1&&q.right<=limits.right+1&&q.top>=limits.top-1&&q.bottom<=limits.bottom+1;
  if(!within(r))issues.push('button clipped by workshop');
  if(!b.contains(hit))issues.push('tap covered by '+hit?.outerHTML.slice(0,150));
  const q=document.createRange(),walk=document.createTreeWalker(b,NodeFilter.SHOW_TEXT),glyphs=[];
  for(let n=walk.nextNode();n;n=walk.nextNode()){
   if(!n.nodeValue.trim())continue;
   const sr=n.parentElement.closest('.sr');
   // An intentionally clipped one-pixel assistive label is announced, not
   // painted; Range reports the unpainted glyph's full width nevertheless.
   if(sr&&b.contains(sr)&&sr.getBoundingClientRect().width<=1&&getComputedStyle(sr).clipPath!=='none')continue;
   q.selectNodeContents(n);
   const ink=[...q.getClientRects()].filter(r=>r.width>1&&r.height>1);
   glyphs.push({text:n.nodeValue.trim(),rects:ink.map(r=>r.toJSON())});
   if(ink.some(r=>outside(r)||!within(r)))issues.push('clipped visible content: '+n.nodeValue.trim());
  }
  if([...b.querySelectorAll('svg.icon')].some(e=>outside(e.getBoundingClientRect())))issues.push('clipped icon');
  return {text:b.innerText,issues,at:[r.x,r.y,r.width,r.height],glyphs,limits,clippers}
 },min).then(result=>{if(revealed)result.scroll=revealed;if(records)records.push(result);assert.deepEqual(result.issues,[],t.label+' '+JSON.stringify(result));return result});
}
async function glyphDiscrimination(t,sell,refund){
 assert.equal(await sell.getAttribute('aria-label'),'Sell '+refund+' shells');
 const probe=async readOnly=>sell.evaluate((b,readOnly)=>{
   const node=document.createElement('span');node.dataset.glyphProbe='true';node.textContent='deliberate overflowing label';
   if(readOnly)node.className='sr';
   else {node.setAttribute('aria-hidden','true');node.style.cssText='position:absolute;left:-22px;top:12px;white-space:nowrap'}
   b.append(node)
 },readOnly);
 const original=await stickyWorkshop(t.p);
 try{await probe(true);await physical(t,sell);assert.deepEqual(await stickyWorkshop(t.p),original);}
 finally{await sell.locator('[data-glyph-probe]').evaluate(n=>n.remove())}
 try{
  await probe(false);
  await assert.rejects(physical(t,sell),/clipped visible content: deliberate overflowing label/);
  await assert.rejects(stickyWorkshop(t.p),/fully legible.*deliberate overflowing label/);
 }finally{await sell.locator('[data-glyph-probe]').evaluate(n=>n.remove())}
 assert.deepEqual(await stickyWorkshop(t.p),original);
}
async function action(t,do_,attr=''){
 const a=t.button(do_,attr);await a.waitFor();await physical(t,a);
 if(t.touch)await t.act(do_,attr);
 else{await a.focus();await t.p.keyboard.press('Enter')}
 await frames(t.p);t.noErrors()
}
async function openPlaced(t,g,i,expected=rank(g.s.towers[i])){
 const before=await camera(t.p);await hit(t,g.s.id,i+1);await row(t).waitFor();await frames(t.p);
 assert.equal(await workshop(t).locator('select').count(),0,'targeting is deliberately not a drop-down');
 await nativeTargetName(t);
 assert.deepEqual(await camera(t.p),before,'workshop cannot move the camera or the paths');
 const title=await workshop(t).locator('.towerName').textContent();
 const owned=(await gameState(t,g.s)).towers[i];
 assert.equal(rank(owned),expected,'native paid state matches the expected rank');
 assert.ok(title.includes(titleOf(owned)),title);
 assert.match(title,new RegExp('Rank '+['I','II','III','IV'][expected-1]+'$'));
 await workshopIdentity(t.p);await workshopDisclosure(t.p);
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
 await nativeTargetName(t);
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
 assert.match(await nativeTargetName(t),/Aiming mode.*Auto.*Intercept.*Set fixed/);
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
  const label=await nativeTargetName(t);
  assert.match(label,new RegExp('Automatic.*'+name+'.*Next'));
  if(name==='Hunt'){
   assert.match(await workshop(t).locator('#targetNote').textContent(),/Menders first.*then First/);
   assert.match(label,/Menders first.*then First/);
  }
  if(['Last','Weak'].includes(name)){
   assert.equal(saved.aim,'First');assert.equal(JSON.parse(await raw(t,keyOf(g.s))).aimV1,g.s.runId);
  }
  await show(t,sample,(name===initial?'wrapped-':'')+name.toLowerCase(),new RegExp('^'+name+'$'));
 }
}
async function keelCycle(t,g,i,sample){
 const tower=g.s.towers[i],options=keelChoices(g,i,tower),pack=()=>keelOutlets(g,i,tower).map(q=>[q.lane,q.start,q.end]);
 const auto=pack();await show(t,sample,'automatic-channel',/outlet/i);
 const available=options.length>1||options.length===1&&g.level.routes.length>1;
 assert.equal(await t.button('turn').count(),Number(available));
 assert.equal(await workshop(t).locator('[data-do=aim],[data-do=point],[data-do=trackRam]').count(),0);
 if(!available)return;
 assert.match(await nativeTargetName(t),/Auto.*Cycle/);
 const seen=new Set();
 for(let n=0;n<options.length;n++){
  await action(t,'turn');assert(g.turn(i));const saved=(await gameState(t,g.s)).towers[i];
  assert.deepEqual(saved.keelAim,tower.keelAim,'native Cycle persists the same exact reachable channel');
  const key=JSON.stringify(saved.keelAim);assert(saved.keelAim&&!seen.has(key));seen.add(key);
  assert.match(await nativeTargetName(t),/Manual.*Gate [A-Z].*Cycle/);
  await show(t,sample,'manual-channel-'+(n+1),/Gate [A-Z].*%/);
  if(n===0&&options.length>1)assert.notDeepEqual(pack(),auto,'first Cycle chooses a genuinely different stretch');
 }
 assert.equal(seen.size,options.length);await action(t,'turn');assert(g.turn(i));
 assert.equal((await gameState(t,g.s)).towers[i].keelAim,undefined);assert.deepEqual(pack(),auto);
 await show(t,sample,'restored-automatic-channel',/outlet/i);assert.match(await nativeTargetName(t),/Auto.*Cycle/);
}
async function review(t,type,sample){
 const {g,i}=placedFixture(type,{choices:['loom','urchin'].includes(type)?2:0,
  prefer:sample.prefer??(record?(type==='loom'?8:type==='urchin'?4:3):undefined)});
 const snapshot=clone(g.s),world=await freezeWatch(t,g);
 sample.map={id:g.s.id,name:g.level.name,pad:i+1,mode:g.s.difficulty,wave:g.s.wave+1};
 sample.start=Date.now();const originalCamera=await openPlaced(t,g,i);sample.actions.push({step:'tap-built-site',ms:Date.now()-sample.start});
 assert.equal(await raw(t,keyOf(g.s)),world,'viewing a tower never writes its setup');
 if(partners.includes(type)){assert.equal(await row(t).locator('button').count(),0);await priority(t,g,i,sample)}
 else if(linked.includes(type)||type==='loom'||type==='urchin')await cycle(t,g,i,sample);
 else if(type==='ram')await ram(t,g,i,sample);
 else if(type==='keel')await keelCycle(t,g,i,sample);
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
 assert.ok(await upgrade.isVisible());const {text:offer,glyphs:initialGlyphs}=await physical(t,upgrade,{scroll:record,records:record?null:(sample.rankOne=[])});
 assert.equal(await upgrade.getAttribute('data-price'),String(gear[type].price[0]));
 assert(initialGlyphs.some(r=>r.text===String(gear[type].price[0])),'rank I price is visible');
 if(await sell.count()){
  const refund=g.refund(i);assert.match((await physical(t,sell)).text,new RegExp('Sell.*'+refund,'s'),'sell still shows the exact refund');
  if(!record&&type==='dart'&&sample.viewport.width===320)await glyphDiscrimination(t,sell,refund);
 }
 sample.actions.push({step:'paid-actions-available',label:offer,at:done,ms:Date.now()-sample.start});
 if((record&&type==='kelp')||sample.prefer===3){
  await away(t);await show(t,sample,'tap-away');
 }else if(t.touch)await action(t,'cancel');
 else{await t.p.keyboard.press('Escape');await row(t).waitFor({state:'hidden'})}
 assert.equal(await raw(t,keyOf(g.s)),afterEdit,'closing the workshop never changes a stationary watch');
 if(sample.prefer===3){
  assert.deepEqual(await camera(t.p),originalCamera,'tap-away restored the original camera');
  assert(await t.p.locator('#posts .post').evaluateAll(nodes=>nodes.every(e=>{
   const r=e.getBoundingClientRect();return e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))
  })),'every pad center is restored after tap-away');
 }
 if(!record){
  await openPlaced(t,g,i);await action(t,'upgrade');
  assert.equal((await gameState(t,g.s)).towers[i].grade,1);
  sample.identityII=await workshopIdentity(t.p);assert.equal(sample.identityII.rank,'Rank II');
  assert.equal(await t.button('site','[aria-pressed="true"]').getAttribute('data-id'),String(i));
  await workshop(t).locator('.branch').first().waitFor();
  const footerBefore=await stickyWorkshop(t.p);
  const inspectBranches=async branchRects=>{
  const checkedStart=await camera(t.p);
  await workshop(t).locator('.branch').first().waitFor();
  const checked=await t.button('upgrade').all();assert.equal(checked.length,2);
  // Each whole choice must fit inside the one intended native scrollport
  // and remain hittable after actual wheel/keyboard input. Never scroll the map.
  for(const [branch,b] of checked.entries()){
   const method=type==='dart'&&sample.viewport.width===320&&branch===1?'keyboard':'wheel';
   const {text,glyphs,scroll}=await physical(t,b,{scroll:false,records:branchRects,method});
   if(method==='keyboard')assert(scroll&&(!scroll.steps||scroll.method==='keyboard'),'if the second branch needs scroll, reveal it with actual keyboard input');
   const label=gear[type].branches[branch],price=String(gear[type].price[1]);
   assert.equal(await b.getAttribute('data-price'),price);
   assert(glyphs.some(r=>r.text===label)&&glyphs.some(r=>r.text===price),text);
   const note=b.locator('small'),message=await note.textContent();
   if(await note.evaluate(n=>n.classList.contains('pressureHint')))assert.match(message,/^Wave .*Keel: /);
   else if(type==='loom'&&branch===1)assert.equal(message,'Place two wires that cover different parts of the trail.');
   else assert.equal(message,gear[type].notes[branch]);
   assert(glyphs.some(r=>r.text===message&&r.rects.length),text);
  }
  await physical(t,t.button('cancel'),{scroll:false,records:branchRects});
  if(await t.button('sell').count())await physical(t,t.button('sell'),{scroll:false,records:branchRects});
  assert.deepEqual(await camera(t.p),checkedStart);
  assert.deepEqual(await stickyWorkshop(t.p),footerBefore);
  };
  await inspectBranches(sample.branches=[]);
  if(type==='ram'&&sample.viewport.width<=568){
   await action(t,'point');
   const dial=t.p.getByRole('slider',{name:/direction in degrees/i});
   const {x,y,width,height}=await dial.boundingBox(),v=Number(await dial.inputValue());
   await t.p.touchscreen.tap(x+width*(v>180?.26:.72),y+height/2);
   await action(t,'aimDone');
   assert.match(await value(t),/Fixed.*\d/);
   await inspectBranches(sample.fixedBranches=[]);
   await t.p.screenshot({path:join(output,sample.name+'-fixed-both-paid-branches.png')});
   await action(t,'trackRam');await inspectBranches(sample.restoredBranches=[]);
  }
  if([320,568].includes(sample.viewport.width))
   await t.p.screenshot({path:join(output,sample.name+'-both-paid-branches.png')});
  const rankTwo=await gameState(t,g.s);
  sample.finishes=[];
  for(const branch of [0,1]){
   if(branch){
    await action(t,'cancel');await openWatch(t,rankTwo,prefs);
    await openPlaced(t,g,i,2);
   }
   const data={branch,crown:[],maximum:[]};sample.finishes.push(data);
   const ids='[data-id="'+branch+'"]',initial=await t.money(),char=gear[type];
   if(type==='dart'&&sample.viewport.width===320&&branch===1){
    data.tabs=await tabToWorkshop(t.button('upgrade',ids));await t.p.keyboard.press('Enter');
   }else await action(t,'upgrade',ids);
   if(type==='loom'&&branch===1)await finishLoomQuote(t,(key,attr)=>action(t,key,attr),keyOf(g.s),branch);
   assert.equal((await gameState(t,g.s)).towers[i].grade,2+branch);
   data.identityIII=await workshopIdentity(t.p);assert.equal(data.identityIII.rank,'Rank III');
   assert.equal(await t.money(),initial-char.price[1]);
   const crown=t.button('upgrade',ids),stamp=await camera(t.p),note=crown.locator('small');
   assert.equal(await t.button('upgrade').count(),1);
   assert.equal(await crown.getAttribute('data-price'),String(char.price[2]));
   const crownLook=await physical(t,crown,{scroll:false,records:data.crown});
   assert(crownLook.glyphs.some(q=>q.text.startsWith('IV')&&q.text.endsWith(char.crowns[branch])));
   assert(crownLook.glyphs.some(q=>q.text===String(char.price[2])));
   const parts=await note.evaluate(node=>[...node.childNodes].filter(n=>n.nodeType===3).map(n=>n.nodeValue.trim()).filter(Boolean));
   assert(parts.length&&parts.every(text=>crownLook.glyphs.some(q=>q.text===text&&q.rects.length)),crownLook.text);
   const detail=await note.innerText();
   if(await note.evaluate(n=>n.classList.contains('pressureHint')))assert.match(detail,/^Wave .*Keel: /);
   else if(type==='loom'&&branch===0)assert.match(detail,/base cut.*(post[s]? here)/s);
   else if(type==='loom')assert.match(detail,/Both wires slow swimmers/);
   else assert.equal(detail,char.perks[branch]);
   await physical(t,t.button('sell'),{scroll:false,records:data.crown});
   await physical(t,t.button('cancel'),{scroll:false,records:data.crown});
   if([320,568].includes(sample.viewport.width)&&['dart','urchin','ram','keel','loom'].includes(type))
    await t.p.screenshot({path:join(output,sample.name+'-ranked-workshop-III-'+branch+'.png')});
   await action(t,'upgrade',ids);
   if(type==='loom'&&branch===1)await finishLoomQuote(t,(key,attr)=>action(t,key,attr),keyOf(g.s),branch,true);
   assert.equal((await gameState(t,g.s)).towers[i].grade,4+branch);
   const revealIdentity=type==='keel'&&sample.viewport.width===568;
   data.identityIV=await workshopIdentity(t.p,{reveal:revealIdentity});assert.equal(data.identityIV.rank,'Rank IV');
   if(revealIdentity)await t.p.screenshot({path:join(output,sample.name+'-rank-IV-identity-'+branch+'.png')});
   data.disclosureIV=await workshopDisclosure(t.p);
   assert.equal(await t.money(),initial-char.price[1]-char.price[2]);
   assert.equal(await t.button('upgrade').count(),0);
   const max=workshop(t).locator('.max'),summary=await physical(t,max,{min:false,scroll:false,records:data.maximum});
   assert(summary.glyphs.some(q=>q.text==='Top rank'&&q.rects.length)&&summary.glyphs.some(q=>q.text===char.perks[branch]&&q.rects.length),summary.text);
   await physical(t,t.button('sell'),{scroll:false,records:data.maximum});
   await physical(t,t.button('cancel'),{scroll:false,records:data.maximum});
   assert.deepEqual(await camera(t.p),stamp);
  }
  await action(t,'cancel');
  if(type==='keel'){
   // A paid rank-IV manual choice remains readable but immutable in combat.
   await openPlaced(t,g,i,4);await action(t,'turn');
   const chosen=(await gameState(t,g.s)).towers[i].keelAim;assert(chosen);
   await action(t,'cancel');await t.act('start');await t.button('ring').waitFor();
   await openPlaced(t,g,i,4);assert.equal(await t.button('turn').count(),0);
   assert.match(await workshop(t).locator('#targetNote').textContent(),/Changes between waves/);
   const active=await gameState(t,g.s);assert.equal(active.mode,'sail');assert.deepEqual(active.towers[i].keelAim,chosen);
   await show(t,sample,'live-locked-manual-channel',/Gate [A-Z].*%/);await action(t,'cancel');
  }
 }
 await assertWorker(t,release);t.noErrors();delete sample.start;
}
async function freezeWatch(t,g){
 await openWatch(t,clone(g.s),prefs);await assertWorker(t,release);await frames(t.p);
 return raw(t,keyOf(g.s))
}
async function profile(size,name,type,prefer){
 const dir=join(output,'raw');
 const c=await browser.newContext({...options(size),...(record?{recordVideo:{dir,size}}:{})});
 const sample={name,map:null,viewport:size,actions:[],prefer};let t,video;
 try{
  t=await watchPage(c,session.url,name);video=t.p.video();
  await review(t,type,sample);meta.cases.push(sample);
 }catch(e){
  meta.failures.push({...sample,reason:e.message});console.error(name,e);
  if(t)await t.screenshot('targeting-failure',true).catch(capture=>console.error(name,capture));
 }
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
  await action(t,'aim');assert.equal(await value(t),'Strong');
  let heldTick=null;
  if(pauseEdit){
   // Start from a native action that actually wrote current runtime state.
   // Opening Hold itself stops the clock but does not write the latest tick.
   heldTick=(await gameState(t,s)).tick;
   await t.p.waitForTimeout(520);
   for(const aim of ['Hunt','Last','Weak','First','Strong']){
    assert.match(await t.p.locator('#hud .kicker').innerText(),/Wave on hold/i);
    await action(t,'aim');assert.equal(await value(t),aim);
    const held=await gameState(t,s);
    assert.equal(held.mode,'sail');assert.equal(held.tick,heldTick,'actual held aim writes must not advance the gameplay clock');
    assert.equal(priorityOf(held.towers[i]),aim);
   }
   await away(t);
  }
  await t.p.waitForFunction(k=>{const s=JSON.parse(localStorage.getItem(k))?.state;return s?.mode==='sail'&&s.wave===11&&s.tick>=5},k,{timeout:40000});
  assert.equal(priorityOf((await gameState(t,s)).towers[i]),'Strong');
  assert.equal(await raw(t,KEY),keeper,'edit and ordinary wave rollover never change ranked keeper');
  if(!pauseEdit)assert.equal(await value(t),'Strong','autoplay continues through the open targeting row');
  await t.act('pause');await t.panel('pause').waitFor();const held=await raw(t,k);
  await c.setOffline(true);await t.p.reload();await t.ready();await t.offlineReady();
  await assertWorker(t,release);await t.act('go');await t.panel('pause').waitFor();assert.equal(await raw(t,k),held);
  meta.cases.push({name:pauseEdit?'live-held-targeting':'live-unpaused-targeting',heldTick,realOfflineResume:true});
 }finally{await c.close()}
}
async function urchinLiveCost(){
 const c=await browser.newContext(options(compact));
 try{
  const t=await watchPage(c,session.url,engine+'-urchin-live-cost');
  const g=new Game(4,undefined,'classic',{revision:normalScore('classic')}),i=0;
  g.s.runId='urchin-live-cost-w1';
  assert.equal(g.level.name,'Ferry Switch');assert(g.build(i,'urchin'));assert(g.options(i).length>1);
  await openWatch(t,clone(g.s),{...prefs,pauseEdit:true});await assertWorker(t,release);
  await openPlaced(t,g,i);
  const note=workshop(t).locator('#targetNote');
  const snap=async(name)=>t.p.screenshot({path:join(output,'320-urchin-'+name+'.png'),animations:'disabled'});
  await snap('planning-cost');assert.equal(await note.textContent(),'Changing bend resets traps.');
  await action(t,'cancel');await t.act('start');await t.button('ring').waitFor();await openPlaced(t,g,i);
  const live=await gameState(t,g.s),before=live.towers[i];
  assert.equal(live.mode,'sail');
  assert(before.stock>0&&before.traps.some(p=>p.armed),'require genuinely stocked and armed trap before native Cycle');
  await snap('live-cost');
  assert.equal(await note.textContent(),'Clears traps and stock. Reload restarts.');
  assert.match(await nativeTargetName(t),/Trap location.*Clears traps and stock\. Reload restarts\..*Cycle/);
  await action(t,'turn');
  const after=await gameState(t,g.s),bed=after.towers[i];
  assert.notEqual(bed.link,before.link);
  assert.equal(bed.stock,0);
  assert.equal(bed.traps.filter(p=>p.armed).length,0);
  assert(bed.reload>0);assert.equal(after.money,live.money);
  assert.equal(await note.textContent(),'Clears traps and stock. Reload restarts.');
  await snap('after-cycle');
  meta.cases.push({name:'320-urchin-live-cost',before:{link:before.link,stock:before.stock,armed:before.traps.filter(p=>p.armed).length},
   after:{link:bed.link,stock:bed.stock,armed:0,reload:bed.reload}});
  t.noErrors()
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
 if(process.argv.includes('keel-only')){
  for(const size of [compact,phone,{width:568,height:320}])await profile(size,size.width+'-keel','keel');
 }else if(record){
  for(const [type,size,name] of [['dart',phone,'390-auto-priorities'],['ram',phone,'390-ram-auto-fixed'],
   ['loom',compact,'320-loom-post-cycle'],['urchin',compact,'320-urchin-bend-cycle'],['kelp',compact,'320-kelp-passive-and-dismiss']])await profile(size,name,type);
 }else if(preview){
  const wide={width:568,height:320};
  for(const [size,tower] of [[compact,'dart'],[compact,'chorus'],[compact,'keel'],
   [phone,'well'],[phone,'keel'],[wide,'dart'],[wide,'ram'],[wide,'keel']])
   await profile(size,size.width+'-'+tower,tower);
  await live(true);await realRamBusy();
 }else{
  await urchinLiveCost();
  for(const size of [compact,phone,{width:568,height:320}]){
   for(const type of Object.keys(gear))await profile(size,`${size.width}-${type}`,type);
  }
  await profile({width:390,height:757},'390-twin-inlets-open-drawer','dart',3);
  await profile(desktop,'1366-keyboard-priority','dart');await profile(desktop,'1366-keyboard-ram','ram');
  await verifyWideRoster(browser,session.url);
  await verifySwimmerRim(browser,session.url);
   await verifyOrdinaryAttackPaint(browser,session.url);
  await verifyRosterPreview(browser,session.url);
  await live(false);await live(true);await realRamBusy();
 }
 assert.equal(meta.failures.length,0,meta.failures.map(x=>x.name).join(', '));
 console.log(engine,release,meta.cases.length,'real targeting UI cases',record?'recorded from player input':'and active/offline autoplay');
}finally{
 await writeFile(join(output,(record?'clips':'checks')+'.json'),JSON.stringify(meta,null,2));
 await browser.close();session.server.close();
}

// Earn purchases using the real 432-shell opening budget. Classic refunds
// allow one test profile to inspect all prices without fabricating a bank.
// Only earlier chart stars are seeded for access to every family on one map.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {loomPaint,loomPostControls} from './loom-render.mjs';
import {serve} from '../tools/serve.mjs';
import {launch,contextFor,watchPage,compact,desktop,iphone,phone} from './ui.mjs';
import {fits,accessibility} from './controls.mjs';
import {levelFor,levels} from '../docs/levels.js';
import {normalScore} from '../docs/scores.js';
import {currentRecipe} from './scenario.mjs';
import {effectiveLoomWatch,effectiveLoomSlot,finishLoomQuote,ordinaryWatch} from './loom-shared-qualification.mjs';
import {gear,types} from '../docs/catalog.js';
import {hotkeys} from '../docs/picker.js';
import {runKey} from '../docs/storage.js';
import {aimCycle,invested,priorityOf} from '../docs/game.js';
const {server,url}=await serve();
const profiles={modes:phone,ferry:compact,finale:phone,keys:desktop,compact,desktop,iphone,phone,landscape:{width:568,height:320},'landscape-wide':{width:740,height:360},tablet:{width:768,height:1024}};
const keys='1234567890QWERT';
const chrome=process.env.KELP_ENGINE;
const inspect=process.env.KELP_DEEP==='1';
async function check(t,label){
 const ranked=(t.label+' '+label).replace(/[^A-Za-z0-9]+/g,'-');
 const rec=async key=>{
  await t.screenshot('ranked-workshop-'+ranked+'-'+key,true);
  const boxes=await t.p.locator('#commands').evaluate(x=>({
   viewport:[innerWidth,innerHeight],panel:x.getBoundingClientRect().toJSON(),
   actions:[...x.querySelectorAll('button[data-do=upgrade],button[data-do=sell],button[data-do=cancel]')].map(b=>{
    const q=document.createRange();q.selectNodeContents(b);
    return {action:b.dataset.do,text:b.innerText,price:b.dataset.price,box:b.getBoundingClientRect().toJSON(),lines:[...q.getClientRects()].map(s=>s.toJSON())}
   })
  }));
  await mkdir('test-results',{recursive:true});
  await writeFile('test-results/'+t.label+'-ranked-workshop-'+ranked+'-'+key+'.json',JSON.stringify(boxes,null,2))
 };
 try{
 await fits(t,label);
 const clips=await t.p.evaluate(()=>{
   const out=[];for(const e of document.querySelectorAll('#commands .inspectRow, #commands .upgrades button, #commands .orders button, #commands .max, #commands .tools, #commands .dial, #commands .price, #commands .kit b')){
    if(e.clientWidth&&(e.scrollWidth>e.clientWidth+2||e.scrollHeight>e.clientHeight+2))out.push([e.className,e.innerText,e.clientHeight,e.scrollHeight,e.clientWidth,e.scrollWidth])
   }
   return out
 });
 assert.deepEqual(clips,[],label+' text overflow');
 }catch(error){
  await Promise.allSettled([rec('FAILED')]);throw error
 }
 if(label.includes('landscape Harpoon 0 rank 3'))await rec('BROADSIDE');
}
// Test the actual first paint separately from the event queue. Opposed
// shafts must reach both targets without drawing through the mounting.
async function contactPaint(page){
 const failures=await page.evaluate(async()=>{
   const {Head}=await import('./rig.js'),{Board}=await import('./board.js');
   const canvas=document.createElement('canvas');canvas.width=240;canvas.height=140;
   const ctx=canvas.getContext('2d',{willReadFrequently:true}),bad=[];
   const board=new Board(canvas,null);board.game={level:null};
   const painted=(x,y)=>ctx.getImageData(x-3,y-3,7,7).data.some((a,i)=>i%4===3&&a>0);
   for(const type of ['ember','dart'])for(const motion of [true,false]){
     const head=new Head({x:120,y:108,u:.5},type);
     const targets=[{id:1,x:216,y:65}];if(type==='dart')targets.push({id:2,x:24,y:65});
     const live=targets.map(t=>[{id:t.id,kind:'b'},t]);board.motion=motion;
     head.aim({kind:'shot',type,grade:type==='dart'?4:5,targets},e=>{
       const shot={...e,age:0,ttl:.15};
       const paint=(fx,active)=>{ctx.clearRect(0,0,240,140);board.drawDirect(fx,active)};
       paint(shot,live);
       if(!targets.every(p=>painted(p.x,p.y))||painted(120,68))bad.push({type,motion,why:'first'});
       // A departed target must not erase a sibling or reappear later.
       shot.age=.03;paint(shot,live.slice(1));
       if(painted(216,65)||type==='dart'&&!painted(24,65))bad.push({type,motion,why:'departed'});
       paint(shot,live);
       if(painted(216,65))bad.push({type,motion,why:'reappeared'});
       // No bodies and no pop budget. The outer rim must outlast the
       // shaft when the next salvo takes over this outlet.
       const hit={...e,age:0,ttl:.15};paint(hit,[]);
       if(!painted(222,65))bad.push({type,motion,why:'rim'});
       hit.spent=true;hit.age=.03;paint(hit,[]);
       if(!painted(222,65)||painted(185,65))bad.push({type,motion,why:'superseded'})
     },true);
   }
   return bad
 });
 assert.deepEqual(failures,[])
}
async function shortcutSemantics(t,id,fire){
 const p=t.p,card=type=>t.button('pick','[data-type="'+type+'"]');
 const active=type=>card(type).getAttribute('aria-pressed');
 async function holdMortar(){
  await p.evaluate(()=>{window.qaHeldTowerKey=false});
  await p.keyboard.down('2');
  try{await p.keyboard.down('2')}finally{await p.keyboard.up('2')}
  assert.equal(await p.evaluate(()=>window.qaHeldTowerKey),true,'real held-key repeat reached the page');
  assert.equal(await active('bomb'),'true','holding Mortar does not deselect it');
 }
 await p.evaluate(()=>{
  window.qaHeldTowerKey=false;
  window.addEventListener('keydown',e=>{if(e.key==='2'&&e.repeat&&e.isTrusted)window.qaHeldTowerKey=true});
 });
 const shells=await t.money();
 await p.keyboard.press('1');
 assert.equal(await active('dart'),'true');
 await p.keyboard.press('2');await holdMortar();
 assert.equal(await p.evaluate(()=>document.activeElement.dataset.type),'bomb');
 assert.equal(await t.money(),shells);
 assert.equal((await t.state(id))?.towers?.filter(Boolean).length??0,0);
 assert.equal(await t.p.locator('dialog[open]').count(),0);
 await t.act('pick','[data-type="bomb"]');assert.equal(await active('bomb'),'false','card click still toggles the pending choice');
 await p.keyboard.press('2');await p.keyboard.press('Escape');
 assert.equal(await active('bomb'),'false','Escape still clears the pending choice');
 assert.equal(await t.p.locator('dialog[open]').count(),0);
 await fire('site','[data-id="0"]');await p.keyboard.press('2');
 assert.match(await t.button('build').innerText(),/Build Mortar/);
 assert.equal(await t.money(),shells,'switching a highlighted pad does not buy');
 await fire('build');
 assert.equal(await t.money(),shells-gear.bomb.cost);
 assert.equal((await t.state(id)).towers[0].type,'bomb');
 await fire('start');await t.button('ring').waitFor();
 const before=await t.state(id),key=runKey(id,'classic',false,before.scoreRevision??1,before.layout);
 await p.keyboard.press('1');await holdMortar();
 assert.equal(await t.p.locator('dialog[open]').count(),0,'hotkey did not pause battle');
 await p.waitForFunction(({key,tick})=>{
  const s=JSON.parse(localStorage.getItem(key))?.state;
  return s?.mode==='sail'&&s.tick>tick;
 },{key,tick:before.tick});
 const running=await t.state(id);
 const inventory=s=>s.towers.map(t=>t&&[t.uid,t.type,t.grade]);
 assert.deepEqual(inventory(running),inventory(before),'shortcuts did not buy or replace a tower during play');
 assert(running.money>=before.money,'hotkeys did not spend during play');
 await fire('pause');await t.panel('pause').waitFor();
 await t.act('restart');await t.act('replay');await p.locator('#seabed').waitFor({state:'hidden'});
 assert.equal(await t.money(),shells);
 console.log('Trusted repeated and alternating shortcuts retain selection both idle and sailing; manual card click and Escape still clear it.')
}
async function familyWalk(t,name){
 if(name==='compact'){await contactPaint(t.p);await loomPaint(t.p);await t.offlineReady();await t.p.context().setOffline(true);await loomPostControls(t)}
 const id=17,revision=normalScore('classic'),l=levelFor(id,'classic',revision),p=t.p,keyboard=name==='desktop';
 const keyOf=runKey(id,'classic',false,revision,l.layout),current=()=>effectiveLoomWatch(t,keyOf);
 let frozenOrdinary=null;
 assert.equal(l.open.length,15);assert.equal(hotkeys,keys+'Y');
 await t.unlock(id);await t.offlineReady();await p.context().setOffline(true);
 await t.act('go');await p.locator('#seabed').waitFor({state:'hidden'});
 const fire=async(key,attr='')=>{
  if(!keyboard)return t.act(key,attr);
  const node=t.button(key,attr);await node.focus();await p.keyboard.press('Enter');t.noErrors()
 };
 const site=async(i=0)=>fire('site','[data-id="'+i+'"]');
 const select=async key=>{
   const index=l.open.indexOf(key);
   if(keyboard){
    // Replay may correctly leave the roster closed; reveal it with the
    // keyboard before reading the card's accessible shortcut.
    if(await t.button('trayOpen').count())await fire('trayOpen');
    const card=t.button('pick','[data-type="'+key+'"]');
    await card.waitFor();
    const chord=keys[index];
    assert.equal(await card.getAttribute('aria-keyshortcuts'),chord,'Cumulative roster shortcut announcement for '+key);
    await p.keyboard.press(chord);
    assert.equal(await card.getAttribute('aria-pressed'),'true','Keyboard selects '+key);
    if(key==='bomb'){
     await p.keyboard.press(keys[index]);
     assert.equal(await card.getAttribute('aria-pressed'),'true','Repeating Mortar shortcut does not clear it');
    }
    await site()
   }else{
    await site();
    await fire('pick','[data-type="'+key+'"]')
   }
 };
 if(keyboard)await shortcutSemantics(t,id,fire);
 const labels=new Set(),steps=[0,1];
 for(const key of l.open)for(const branch of steps){
   const info=gear[key],tag=name+' '+info.name+' '+branch;
   assert.equal(await t.money(),432);await select(key);
   const b=t.button('build');assert.ok(await b.isEnabled());
   assert.match(await b.innerText(),new RegExp('Build '+info.name));
   await check(t,tag+' placement');
   if(key==='ram'&&branch===1){
     await fire('point');await check(t,tag+' dial');
     const slider=p.locator('#azimuth');await slider.focus();await slider.press('Home');
     await slider.press('ArrowRight');assert.equal(await slider.inputValue(),'1');
     await slider.press('End');assert.equal(await p.locator('#degrees').innerText(),'0°');
     await fire('aimDone')
   }
   await fire('build');await site();
   let spent=info.cost;
   assert.equal(await t.money(),432-spent);
   const tower=async()=> (await current()).towers[0];
   assert.equal((await tower()).type,key);
   if(key==='ram'&&branch===1)assert.equal((await tower()).azimuth,0);
   await check(t,tag+' I');
   if(await t.button('aim').count()){
    const sequence=['First','Strong','Hunt','Last','Weak'];
    assert.deepEqual(aimCycle,sequence,tag+' targeting order');
    const original=['lens','ember','well'].includes(key)?'Strong':'First';
    const s=await effectiveLoomWatch(t,keyOf),slotKey=runKey(id,s.difficulty,false,s.scoreRevision,s.layout);
    const label=p.locator('#towerWorkshop .targeting [data-target-value]');
    const verify=async expected=>{
     assert(await label.isVisible(),tag+' active targeting label');
     assert.equal(await label.innerText(),expected,tag+' visible priority');
     const row=await effectiveLoomSlot(t,slotKey);
     assert.equal(row.state.runId,s.runId,tag+' same paid watch');
     const actual=row.state.towers[0],extra=expected==='Last'||expected==='Weak';
     assert.equal(priorityOf(actual),expected,tag+' effective saved priority');
     assert.equal(actual.aim,extra?'First':expected,tag+' backwards-safe fallback');
     assert.equal(actual.aimExtra,extra?expected:undefined,tag+' explicit extension only when necessary');
     if(extra)assert.equal(row.aimV1,s.runId,tag+' extended priority belongs to this run');
     assert.equal(await t.money(),432-spent,tag+' aiming does not charge');
    };
    await verify(original);
    for(let j=1;j<=sequence.length;j++){
     const expected=sequence[(sequence.indexOf(original)+j)%sequence.length];
     await fire('aim');await verify(expected);
    }
    assert.equal(priorityOf(await tower()),original,tag+' wraps to its starting rule');
   }
   if(await t.button('turn').count()&&await t.button('turn').isEnabled()){
    const before=(await tower()).link;await fire('turn');
    assert.notEqual((await tower()).link,before)
   }
   for(let j=0;j<3;j++){
    const pick=j===0?0:branch;
    const button=t.button('upgrade','[data-id="'+pick+'"]');
    assert.ok(await button.isEnabled(),tag+' insufficient opening budget');
    assert.equal(await t.button('upgrade').count(),j===1?2:1);
    assert.match(await button.innerText(),new RegExp(info.price[j]));
    if(j===1){
      for(let i=0;i<2;i++)assert.ok((await t.button('upgrade','[data-id="'+i+'"]').innerText()).includes(info.branches[i]));
      if((key==='ram'||key==='buoy')&&branch===0){
       await t.screenshot('branches-'+key,true);await accessibility(t,tag+' branch choice')
      }
    }
    if(j===2)assert.ok((await button.innerText()).includes(info.crowns[branch]));
    await fire('upgrade','[data-id="'+pick+'"]');spent+=info.price[j];
    const wide=key==='loom'&&branch===1&&j>0;
    if(wide){
     if(j===1){
      frozenOrdinary=await ordinaryWatch(t,keyOf);
      const old=JSON.parse(frozenOrdinary)?.state?.towers[0];
      assert.equal(old?.type,'loom');assert.equal(old?.grade,1);assert(Number.isInteger(old.link));
     }
     await finishLoomQuote(t,fire,keyOf,branch,j===2);
    }
    assert.equal(await t.money(),432-spent);
    assert.equal((await tower()).grade,j===0?1:j===1?2+branch:4+branch);
    assert.equal(await t.button('site','[aria-pressed="true"]').getAttribute('data-id'),'0');
    assert.equal(await p.evaluate(()=>document.activeElement.dataset.do),wide?'loomMove':j===2?'cancel':'upgrade');
    if(j===1&&!wide)assert.equal(await p.evaluate(()=>document.activeElement.dataset.id),String(branch));
    await check(t,tag+' rank '+(j+2));
   }
   assert.equal(await t.button('upgrade').count(),0);assert.equal(invested(await tower()),spent);
   assert.ok((await p.locator('#commands').innerText()).includes(info.crowns[branch]));
   assert.match(await t.button('sell').innerText(),new RegExp(spent));
   labels.add(info.crowns[branch]);
   if((key==='urchin'||key==='ram'||key==='lens'||key==='well')&&inspect)await t.screenshot(key+'-'+branch,true);
   await fire('sell');assert.equal(await tower(),null);assert.equal(await t.money(),432)
 }
 assert.equal(labels.size,30);assert.equal((await current()).mode,'plan');
 assert(frozenOrdinary,'real ranked custom upgrade preserved an actual integer-post watch');
 assert.equal(await ordinaryWatch(t,keyOf),frozenOrdinary,'custom tower sale must preserve the old integer-post bytes');
 // Two nearby attackers and both kinds of support. Cycle every link.
 await t.issue(['build',0,'dart']);await t.issue(['build',2,'bomb']);
 for(const k of ['buoy','chorus']){
   await t.issue(['build',1,k]);await t.site(2);
   const selected=async()=>{
    const row=(await current()).towers[1];assert.equal(row?.type,k,'paid support belongs to the current watch');
    return row.link
   };
   const target=p.locator('#towerWorkshop .targeting [data-target-value]');
   const first=await selected(),firstLabel=await target.innerText();
   await fire('turn');assert.notEqual(await selected(),first);assert.notEqual(await target.innerText(),firstLabel);
   await fire('turn');assert.equal(await selected(),first);assert.equal(await target.innerText(),firstLabel);
   await fire('sell')
 }
 await t.issue(['sell',0]);await t.issue(['sell',2]);
 await t.issue(['build',0,'lens']);await t.issue(['upgrade',0,0]);
 await t.issue(['upgrade',0,1]);await t.issue(['upgrade',0,1]);
 assert.equal(await t.money(),17);
 await t.site(2);await t.act('pick','[data-type="dart"]');const low=t.button('build');assert.ok(await low.isDisabled());assert.match(await low.innerText(),/Need/);
 await t.act('cancel');await t.act('pause');await t.act('home');
 const fresh=(await current()).towers[0];assert.equal(fresh?.type,'lens');assert.equal(fresh?.grade,5);
 assert.equal(await ordinaryWatch(t,keyOf),frozenOrdinary,'refits do not rewrite the preserved old watch');
 assert.equal(await p.evaluate(()=>navigator.onLine),false,'reopen must be cold offline');
 await p.reload();await t.ready();await t.offlineReady();await t.act('go');
 await p.locator('#seabed').waitFor({state:'hidden'});await t.site(1);
 const identity=p.locator('#towerWorkshop .towerName');
 assert.equal(await identity.locator('b').innerText(),gear.lens.crowns[1],'real reopened UI shows the new Prism mastery, not the old Loom');
 assert.equal(await identity.locator('small').innerText(),'Rank IV');
 const replay=(await current()).towers[0];
 assert.equal(replay?.uid,fresh.uid);assert.equal(replay?.type,'lens');assert.equal(replay?.grade,5);
 assert.equal(await ordinaryWatch(t,keyOf),frozenOrdinary,'offline reopen retains exact old bytes');
 assert.equal(await t.money(),17);t.noErrors()
}
// Preserve the checkout's existing CI entry points across the four-sea expansion.
async function chooseMode(t,mode) {
  await t.act('difficulty');
  const panel=t.panel('difficulty');
  for(const [key,hp,rate] of [['classic',100,80],['surge',120,70],['tempest',140,50]]){
    const text=await panel.locator('[data-key="'+key+'"]:not([data-revision])').innerText();
    assert.ok(text.includes(hp+'% enemy health')&&text.includes(rate+'%'));
  }
  await t.act('selectMode','[data-key="'+mode+'"]:not([data-revision])');
  assert.equal((await t.log()).selected,mode);
}
async function modes(t,ctx){
  assert.equal((await t.log()).selected,'classic');
  await t.act('go');await t.issue(['build',1,'dart']);await t.issue(['upgrade',1]);
  await t.site(2);assert.match(await t.button('sell').innerText(),/95/);await t.act('cancel');
  await t.act('pause');assert.equal(await t.button('difficulty').count(),0);await t.act('home');
  const classic=await t.state();
  await chooseMode(t,'surge');await t.act('go');assert.equal(await t.money(),140);
  await t.issue(['build',0,'dart']);await t.issue(['upgrade',0]);
  await t.site(1);await t.act('sell');assert.match(await t.button('confirmSell').innerText(),/66/);
  await t.act('unsell');await t.act('cancel');await t.act('pause');await t.act('home');
  const surge=await t.state();assert.equal(surge.difficulty,'surge');
  await chooseMode(t,'tempest');await t.act('go');assert.equal(await t.money(),140);
  await t.issue(['build',2,'dart']);await t.issue(['upgrade',2]);await t.site(3);await t.act('sell');
  await fits(t,'sale confirmation');
  assert.match(await t.button('confirmSell').innerText(),/47/);
  await t.act('confirmSell');assert.equal(await t.money(),92);
  await t.act('pause');await t.act('home');await chooseMode(t,'classic');await t.act('go');
  assert.deepEqual(await t.state(),classic);
  await t.issue(['sell',1]);assert.equal(await t.money(),140);
  await t.act('pause');await t.act('home');await chooseMode(t,'surge');
  await t.p.reload();await t.ready();await t.offlineReady();
  assert.deepEqual(await t.state(),surge);
  await t.act('go');await t.issue(['sell',0]);assert.equal(await t.money(),111);
  await t.act('pause');await t.act('home');await chooseMode(t,'tempest');
  await ctx.setOffline(true);await t.p.reload();await t.ready();await t.offlineReady();
  await t.act('go');assert.equal(await t.money(),92);
  await t.act('pause');await t.act('restart');await t.act('replay');
  // A free, resumable rewind must end the moment the wave launches.
  await t.speed(3);await t.act('start');await t.act('launch');await t.finishWave(true);
  assert.match(await t.panel('report').innerText(),/Full refunds until the wave starts/);
  await t.act('retry');await t.issue(['build',0,'dart']);await t.site(1);
  assert.match(await t.button('sell').innerText(),/45/);await t.act('sell');
  assert.equal(await t.money(),140);await t.issue(['build',0,'dart']);
  await t.p.reload();await t.ready();await t.act('go');await t.site(1);
  assert.match(await t.button('sell').innerText(),/45/);await t.act('cancel');
  await t.act('start');await t.site(1);
  assert.match(await t.button('sell').innerText(),/22/);await t.act('cancel');
  await t.act('pause');await t.act('restart');await t.act('replay');
  await t.island(0,currentRecipe(0,'tempest').slice(0,2));await t.act('chart');await t.act('home');
  await chooseMode(t,'classic');
  assert.equal((await t.log()).stars[0],0);assert.equal((await t.log()).charts.tempest.coastScore.stars[0],3);
  await t.act('chart');await t.act('island','[data-id="1"]');
  assert.equal(await t.button('sail').isEnabled(),false);
  await t.act('home');await chooseMode(t,'tempest');await t.p.reload();await t.ready();
  assert.match(await t.button('go').innerText(),/Gullhook/);
  assert.equal((await t.log()).selected,'tempest');
  assert.equal((await t.state(0,'surge')).money,111);
  assert.equal((await t.state(0,'classic')).money,140);
  await ctx.setOffline(false);
  console.log(t.label,'independent modes · refunds, offline loss/rewind, harder win, stars and resume passed');
}
async function ferry(t,ctx) {
  await t.unlock(4,'tempest');await t.offlineReady();
  await t.act('go');await t.speed(3);assert.equal(await t.p.locator('#hud h2').innerText(),'Ferry Switch');
  assert.equal(await t.money(),225);
  await t.issue(['build',1,'arc']);await t.issue(['upgrade',1]);
  await t.site(2);assert.match(await t.button('sell').innerText(),/125/);await t.act('cancel');
  await t.act('start');await t.site(2);
  assert.match(await t.button('sell').innerText(),/62/);
  await t.act('sell');await check(t,'Tempest deployed sale');
  await t.act('unsell');await t.act('cancel');await t.finishWave(false);
  assert.equal(await t.money(),156);assert.equal(await t.life(),6);
  assert.deepEqual((await t.state(4)).receipt,{wave:1,bounty:19,award:37,interest:0,balance:156});
  assert.equal((await t.state(4)).rewound,false);
  await ctx.setOffline(true);await t.p.reload();await t.ready();await t.act('go');
  await t.act('forecast');
  assert.match(await t.panel('forecast').innerText(),/Full refunds until launch/);
  await t.act('dismiss');await t.site(2);await t.screenshot('free-refit');
  await t.act('sell');assert.equal(await t.money(),281);
  await t.issue(['build',5,'arc']);await t.issue(['upgrade',5]);
  assert.equal(await t.money(),156);await t.act('start');await t.site(6);
  assert.match(await t.button('sell').innerText(),/62/);
  await t.act('sell');assert.match(await t.button('confirmSell').innerText(),/62/);
  await t.act('confirmSell');assert.equal(await t.money(),218);
  t.noErrors();console.log(t.label,'Tempest Ferry Switch · 125 in planning, 62 deployed, full refit after offline reload, 62 at relaunch');
}
async function run(name){
 const engine=chrome|| (name==='iphone'?'webkit':'chromium'),browser=await launch(engine);
 let t;
 try{
  const ctx=await contextFor(browser,profiles[name],name!=='desktop'&&name!=='keys');
  t=await watchPage(ctx,url,'families-'+name+'-'+engine);await t.offlineReady();
  if(name==='modes')return await modes(t,ctx);
  if(name==='ferry')return await ferry(t,ctx);
  if(name==='finale'){
    await t.unlock(17,'classic');await t.offlineReady();
    await t.act('go');assert.equal((await t.state(17)).scoreRevision,normalScore('classic'));
    await t.island(17,currentRecipe(17,'classic').slice(0,2));
    await fits(t,'finale');await accessibility(t,'finale');
    console.log(name,'The Last Peal Classic complete: all 30 ranked waves and verified final receipt; the separate Surge boss test checks live reload');return
  }
  await familyWalk(t,name==='keys'?'desktop':name);console.log(name,browser.version(),'30 earned masteries, 15 aim/role inspections, both supports, refunds, offline reload and insufficient funds passed')
 }catch(e){if(t)await t.screenshot('error',true);throw e}
 finally{await browser.close()}
}
try{
 const names=process.argv.length>2?process.argv.slice(2):['compact','landscape','desktop','iphone'];
 for(const name of names){assert(profileExists(name));await run(name)}
}finally{server.close()}
function profileExists(name){return Object.hasOwn(profiles,name)}

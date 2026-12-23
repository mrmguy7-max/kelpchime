// Standard hosted browsers only. Keep exact native range events (no DOM event
// fakes or direct azimuth assignment). Disposable paid checkpoint fixtures.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {serve} from '../tools/serve.mjs';
import {Game} from '../docs/game.js';
import {gear} from '../docs/catalog.js';
import {levels} from '../docs/levels.js';
import {launch,options,watchPage} from './ui.mjs';
import {hit,paintedPads} from './controls.mjs';
import {revealWorkshop,workshopGlyphs} from './workshop-native.mjs';
import {currentCheckpoint,openWatch} from './scenario.mjs';
import {releaseOf,assertWorker} from './release-origin.mjs';

assert.equal(process.env.KELP_HOSTED_VISUAL_QA,'1','Use the approved hosted browser lane');
const release=await releaseOf('docs');
const sha=createHash('sha256').update(await readFile('docs/sw.js')).digest('hex');
assert.equal(sha,(process.env.KELP_RAM_CANDIDATE_SHA256||process.env.KELP_ROSTER_CANDIDATE_SHA256)?.toLowerCase());
const engine=process.argv.includes('webkit')?'webkit':'chromium',host=await serve(),browser=await launch(engine);
const out=join('test-results','ram-trail-warning',release,engine),proof=[],collapse=[];await mkdir(out,{recursive:true});
const dry='No trail in this direction.',quiet='Gate C is quiet this wave.';
const reel=async(t,angle)=>{
 const p=t.p,range=p.locator('#azimuth'),r=await range.boundingBox();assert(r&&r.width>=43.8&&r.height>=43.8);
 assert.equal(await range.getAttribute('aria-describedby'),'ramAimHint');
 if(Number(await range.inputValue())===angle){await range.focus();await p.keyboard.press(angle===360?'ArrowLeft':'ArrowRight')}
 await p.touchscreen.tap(r.x+9+angle/360*(r.width-18),r.y+r.height/2);
 // A native thumb's inset differs a few pixels between engines. Finish at
 // the intentional exact degree with real native range keyboard increments.
 await range.focus();let current=Number(await range.inputValue());
 if(Math.abs(current-angle)>30){await p.keyboard.press(angle>180?'End':'Home');current=Number(await range.inputValue())}
 for(let i=0;i<=360&&current!==angle;i++){
  await p.keyboard.press(current<angle?'ArrowRight':'ArrowLeft');
  const got=Number(await range.inputValue());assert.notEqual(got,current,'native range key must move the thumb');current=got;
 }
 assert.equal(current,angle);
};
async function visible(t,what,attr=''){
 const b=t.button(what,attr);await b.waitFor();
 if(await revealWorkshop(b))await workshopGlyphs(b);
 assert(await b.evaluate(e=>{const r=e.getBoundingClientRect();return r.width>=43.8&&r.height>=43.8&&
  r.x>=-.6&&r.y>=-.6&&r.right<=innerWidth+.6&&r.bottom<=innerHeight+.6&&
  e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))}),`${t.label}: ${what}${attr} must remain exposed`);
 return b
}
const camera=p=>p.locator('#board').evaluate(c=>{
 const r=c.getBoundingClientRect(),m=c.getContext('2d').getTransform();return [r.x,r.y,r.width,r.height,m.a,m.d,m.e,m.f]
});
async function clearBoard(t,g,view,expanded=false){
 assert.deepEqual(await camera(t.p),view,'opening or changing Ram controls never moves the board');
 const pads=await paintedPads(t,g.s.id),end=g.level.routes.map(r=>r.samples.at(-1));
 const visibility=await t.p.locator('#board').evaluate((c,{pads,end,expanded})=>{
  const w=document.querySelector('#towerWorkshop'),ordinary=expanded&&!w.hidden&&!!w.querySelector(':scope>.placedWorkshop')&&
   !document.querySelector('#stage.pointing')&&w.getBoundingClientRect().height>0;
  const owns=n=>ordinary&&n?.closest('#towerWorkshop')===w;
  const padHits=pads.map(([x,y],i)=>{const n=document.elementFromPoint(x,y);return n?.closest('[data-do=site]')?.dataset.id===String(i)?'pad':owns(n)?'workshop':'blocked'});
  const r=c.getBoundingClientRect(),m=c.getContext('2d').getTransform();
  const mouths=end.map(({x,y})=>{
   const px=Math.max(r.left+1,Math.min(r.right-1,r.x+(m.a*x+m.e)*r.width/c.width));
   const py=r.y+(m.d*y+m.f)*r.height/c.height,n=document.elementFromPoint(px,py);
   return n?.closest('#stage')===c.closest('#stage')?'stage':owns(n)?'workshop':'blocked';
  });
  return {ordinary,padHits,mouths}
 },{pads,end,expanded});
 if(expanded)assert(visibility.ordinary,'only the visible ordinary non-pointing workshop may overlap terrain');
 assert(visibility.padHits.every(hit=>hit==='pad'||expanded&&hit==='workshop'),JSON.stringify(visibility));
 assert(visibility.mouths.every(hit=>hit==='stage'||expanded&&hit==='workshop'),'Bell mouths must stay clear during actual aiming or after collapse: '+JSON.stringify(visibility));
 return visibility
}
async function one(size,spec){
 const context=await browser.newContext(options(size));let t;
 try{
  const id=levels.find(l=>l.name===spec.map).id,i=spec.site-1;
  const g=spec.wave===1?new Game(id,undefined,'classic',{revision:3}):currentCheckpoint(id,spec.wave,'classic',null,false).game;
  // openWatch deliberately requires the entire paid fixture to match durable state.
  g.s.runId||='ram-trail-w1-'+id+'-'+spec.site;
  if(g.s.towers[i])assert(g.sell(i));const wallet=g.s.money;assert(g.build(i,'ram'));assert.equal(g.s.money,wallet-75);
  const label=`${size.width}x${size.height}-${spec.tag}`;
  t=await watchPage(context,host.url,label);
  await openWatch(t,g.s,{muted:true,pauseEdit:false,reduced:true});await assertWorker(t,release);
  const view=await camera(t.p);await hit(t,id,i+1);
  let paid=wallet-75;
  if(spec.rankII){
   await visible(t,'upgrade');await t.act('upgrade');paid-=gear.ram.price[0];
   assert.equal((await t.state(id,'classic',false,3)).towers[i].grade,1);
   assert.equal(await t.money(),paid);
  }
  const beforeDial=await t.state(id,'classic',false,3);await t.act('point');
  assert.deepEqual(await t.state(id,'classic',false,3),beforeDial,'only opening the compass never edits the paid watch');
  assert.match(await t.p.locator('#ramAimHint').textContent(),/Auto until you choose/);
  for(const [angle,expected] of spec.angles){
   await reel(t,angle);
   const hint=t.p.locator('#ramAimHint');assert.equal(await hint.innerText(),expected||'Fixed · applies live. 0° is up.');
   assert.equal(await hint.evaluate(e=>e.classList.contains('ramTrailWarn')),!!expected);
   await visible(t,'trackRam');await visible(t,'turn');await visible(t,'aimDone');await clearBoard(t,g,view);
   await t.p.screenshot({path:join(out,label+'-'+angle+'-dial.png')});
   await t.act('aimDone');
   assert.match(await t.p.locator('[data-target-value]').textContent(),new RegExp('Fixed.*'+angle+'°'));
   const note=t.p.locator('#targetNote');
   assert.equal(await note.innerText(),expected||'Holds its direction.');
   // Done returns to the selected tower. Do not scroll the controls first:
   // the warning must be painted in this first return state.
   await workshopGlyphs(note,{button:false});
   await t.p.screenshot({path:join(out,label+'-'+angle+'-placed-initial.png')});
   await visible(t,'trackRam');await visible(t,'point');await visible(t,'sell');await visible(t,'cancel');const openMap=await clearBoard(t,g,view,true);
   const s=await t.state(id,'classic',false,3);assert.equal(s.towers[i].azimuth,angle);assert.equal(s.money,paid);
   const fixedLabel=await t.p.locator('[data-target-value]').textContent();
   // Ordinary information may cover the lower map, unlike the active compass.
   // Verify actual Done restores every native site and Bell before reselecting.
   await t.act('cancel');const restoredMap=await clearBoard(t,g,view);
   assert.deepEqual(await t.state(id,'classic',false,3),s,'closing the ordinary drawer writes no paid watch data');
   await hit(t,id,i+1);assert.deepEqual(await t.state(id,'classic',false,3),s,'native reselect preserves the paid fixed Ram');
   assert.equal(await t.p.locator('[data-target-value]').textContent(),fixedLabel);
   assert.equal(await t.p.locator('#targetNote').innerText(),expected||'Holds its direction.');
   collapse.push({viewport:size,map:spec.map,site:spec.site,angle,ordinaryWorkshop:openMap,collapsed:restoredMap});
   if(spec.rankII){
    for(const [j,name] of gear.ram.branches.entries()){
     const b=await visible(t,'upgrade','[data-id="'+j+'"]');
     assert(await b.isEnabled());assert((await b.innerText()).includes(name));assert((await b.innerText()).includes(String(gear.ram.price[1])));
     // Verify each complete card and price after real user scroll, without
     // moving or rewriting the stored fixed angle or Bell/board footprint.
     assert(await b.evaluate(e=>{
      const bounds=e.getBoundingClientRect(),r=document.createRange();r.selectNodeContents(e);
      return [...r.getClientRects()].filter(q=>q.width>1&&q.height>1).every(q=>q.left>=bounds.left-1&&q.right<=bounds.right+1&&q.top>=bounds.top-1&&q.bottom<=bounds.bottom+1)
     }),`${t.label}: clipped text for ${name}`);
     await t.p.screenshot({path:join(out,label+'-dry-branch-'+j+'.png')});
    }
    await t.p.screenshot({path:join(out,label+'-dry-both-branches.png')});
    await visible(t,'point');await t.act('point');assert.deepEqual(await t.state(id,'classic',false,3),s,'reopening a fixed dial writes nothing');
    await t.act('aimDone');assert.deepEqual(await t.state(id,'classic',false,3),s);
    const branch=size.width===320?0:1,key='[data-id="'+branch+'"]';
    await visible(t,'upgrade',key);await t.act('upgrade',key);
    const after=await t.state(id,'classic',false,3);
    assert.equal(after.towers[i].grade,2+branch);assert.equal(after.money,paid-gear.ram.price[1]);
    assert.equal(after.runId,s.runId);assert.equal(after.towers[i].azimuth,s.towers[i].azimuth);
    continue
   }
   await t.p.screenshot({path:join(out,label+'-'+angle+'-placed.png')});
   await visible(t,'point');await t.act('point');
  }
  await visible(t,'trackRam');await t.act('trackRam');assert.match(await t.p.locator('[data-target-value]').textContent(),/Auto.*Intercept/);
  assert.doesNotMatch(await t.p.locator('#targetNote').innerText(),/quiet|No trail/);
  t.noErrors();proof.push({viewport:size,map:spec.map,site:spec.site,wave:spec.wave,angles:spec.angles});
 }catch(e){if(t)await t.screenshot('ram-trail-failure',true);throw e}
 finally{await context.close()}
}
try{
 for(const size of [{width:320,height:568},{width:390,height:844},{width:568,height:320}]){
  await one(size,{map:'Twin Inlets',site:2,wave:1,tag:'dry-then-active',angles:[[0,dry],[189,null]]});
  await one(size,{map:'Echo Strait',site:6,wave:1,tag:'quiet-c',angles:[[154,quiet]]});
  await one(size,{map:'Echo Strait',site:6,wave:3,tag:'active-c',angles:[[154,null]]});
  if(size.width!==390)await one(size,{map:'Twin Inlets',site:2,wave:1,tag:'dry-paid-rank-ii',rankII:true,angles:[[0,dry]]});
 }
}finally{
 await writeFile(join(out,'checks.json'),JSON.stringify({engine,release,sha,proof,collapse},null,2));
 await browser.close();host.server.close()
}

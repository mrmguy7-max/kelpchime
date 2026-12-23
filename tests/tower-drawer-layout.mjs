// Measure player-facing coordinates without hard-coding a second pad camera.
// A map release can run this against every authored island. No WebKit lane.
import assert from 'node:assert/strict';
import {serve} from '../tools/serve.mjs';
import {launch,contextFor,watchPage} from './ui.mjs';
import {levels} from '../docs/levels.js';
import {currentCheckpoint,loadWatch} from './scenario.mjs';
import {preview} from '../docs/board.js';
import {paintedPads} from './controls.mjs';

const origin=await serve(),browser=await launch();
const profiles={compact:[320,568],phone:[390,844],landscape:[740,360]};
const settle=p=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
const rects=p=>p.evaluate(()=>{
 const c=document.getElementById('board'),band=document.getElementById('dock'),ps=[...document.querySelectorAll('#posts button')];
 const pos=e=>{const a=e.getBoundingClientRect();return [a.x,a.y,a.width,a.height]};
 const body=[...document.querySelectorAll('#commands button,#commands select')].filter(x=>x.getClientRects().length&&!x.closest('.towerStrip')).map(x=>[x.dataset.do,...pos(x)]);
 return {camera:pos(c),dock:pos(band),pads:ps.map(pos),occluded:ps.flatMap((x,i)=>{
   const [left,top,w,h]=pos(x),center=document.elementFromPoint(left+w/2,top+h/2);
   return x.contains(center)?[]:[[i+1,center?.closest('#towerTray:not([hidden])')?'ordinaryRoster':center?.closest('button,[id]')?.getAttribute('id')||center?.closest('button')?.dataset.do||center?.tagName]]
 }),body}
});
const snap=async(t,key)=>t.p.screenshot({path:'test-results/tower-drawer-'+key+'.png'});
async function catalog(name,[width,height]){
 const c=await contextFor(browser,{width,height}),bad=[];
 try{
 const t=await watchPage(c,origin.url,'drawer-map-matrix-'+name),p=t.p;
 for(const l of levels){
  await t.unlock(l.id);
  await t.act('go');await p.locator('#seabed').waitFor({state:'hidden',timeout:25000});await settle(p);
  const a=await rects(p);
  await t.act('trayOpen');await settle(p);const b=await rects(p);
  assert.deepEqual([a.camera,a.pads],[b.camera,b.pads],l.name+' moved pads across disclosure');
  await t.act('trayClose');await settle(p);const restored=await rects(p);
  assert.deepEqual([a.camera,a.pads],[restored.camera,restored.pads]);
  if(a.occluded.length||restored.occluded.length||b.occluded.some(x=>x[1]!=='ordinaryRoster'))
    bad.push({id:l.id,name:l.name,closed:a.occluded,open:b.occluded,restored:restored.occluded});
  await t.act('pause');await t.act('home');t.noErrors();
 }
 console.log(JSON.stringify({name,maps:levels.length,occlusion:bad}));
 assert.deepEqual(bad,[],name+' map controls cover pad centers');return bad
 }finally{await c.close()}
}
async function directed(){
 const c=await contextFor(browser,{width:320,height:568});
 try{
  const t=await watchPage(c,origin.url,'drawer-short-editors'),p=t.p;
  const {game,state}=currentCheckpoint(17,12);
  await loadWatch(t,state,{contrast:true,reduced:true});await t.act('go');await p.locator('#seabed').waitFor({state:'hidden'});
  const closed=await rects(p);
  await t.act('trayOpen');
  for(const type of ['ram','loom']){
   const post=state.towers.findIndex((x,i)=>!x&&preview(game,{type,index:i})?.legal);
   if(post<0)continue;
   await t.act('pick','[data-type="'+type+'"]');await t.site(post+1);await settle(p);
   const shown=await rects(p);
   assert.deepEqual(shown.camera,closed.camera);
   assert.equal(await t.button('build').count(),1);
   assert.ok(shown.body.every(([action,x,y,w,h])=>x>=-.51&&y>=-.51&&x+w<=320.51&&y+h<=568.51),type+' editor clipped');
   console.log(JSON.stringify({type,post:post+1,dock:shown.dock,camera:shown.camera,occluded:shown.occluded,buttonBounds:shown.body}));
   await snap(t,'320-placement-'+type);
   if(type==='ram'&&await t.button('point').count()){
    await t.act('point');const compass=await rects(p);
    assert.ok(compass.body.every(([action,x,y,w,h])=>x>=-.51&&x+w<=320.51&&y>=-.51&&y+h<=568.51),'short compass clipped');
    console.log(JSON.stringify({type:'compass',dock:compass.dock,camera:compass.camera,occluded:compass.occluded}));
    await t.act('aimDone')
   }
   await t.act('cancel');
  }
  const tower=state.towers.findIndex(Boolean);
  await t.site(tower+1);await settle(p);
  const upgrade=await rects(p);
  assert.ok(upgrade.body.every(([action,x,y,w,h])=>x>=-.51&&x+w<=320.51&&y>=-.51&&y+h<=568.51),'short workshop clipped');
  console.log(JSON.stringify({type:'workshop',dock:upgrade.dock,camera:upgrade.camera,occluded:upgrade.occluded}));await snap(t,'320-workshop');
  t.noErrors()
 }finally{await c.close()}
}
async function rotate(){
 const c=await contextFor(browser,{width:390,height:844});
 try{
 const t=await watchPage(c,origin.url,'drawer-rotation'),p=t.p;
 await t.unlock(17);await t.act('go');await p.locator('#seabed').waitFor({state:'hidden'});
 await t.act('trayOpen');await t.act('browse','[data-id="1"]');
 const x=await p.locator('.towerStrip').evaluate(e=>e.scrollLeft);
 for(const [width,height] of [[740,360],[390,844]]){
  await p.setViewportSize({width,height});await settle(p);
  const a=await rects(p);await t.act('trayClose');await settle(p);
  const closed=await rects(p);assert.deepEqual(closed.occluded,[]);assert.deepEqual([a.camera,a.pads],[closed.camera,closed.pads]);await t.act('trayOpen');await settle(p);
  const b=await rects(p);assert.deepEqual([a.camera,a.pads],[b.camera,b.pads]);assert(b.occluded.every(x=>x[1]==='ordinaryRoster'));
 }
 assert.ok(Math.abs((await p.locator('.towerStrip').evaluate(e=>e.scrollLeft))-x)<10);
 console.log('Rotating the same watch kept the roster’s position and all pad centers tappable; hiding/showing never moved them.')
 }finally{await c.close()}
}
// The 44px pad controls may touch on the shortest landscape. The inner
// 20px of neighboring sites must still select the correct native button.
async function shortLandscapeEdges(){
 const c=await contextFor(browser,{width:568,height:320});
 try{
  const t=await watchPage(c,origin.url,'drawer-shared-edge-568');
  await t.unlock(19);await t.act('go');await t.p.locator('#seabed').waitFor({state:'hidden'});
  if(!await t.button('trayOpen').count())await t.act('trayClose');
  const camera=(await rects(t.p)).camera;
  for(const drawer of ['closed','open']){
   for(const [index,dy]of [[2,20],[3,-20]]){
    const opened=await t.button('trayClose').isVisible();
    if(opened!==(drawer==='open'))await t.act(opened?'trayClose':'trayOpen');
    const button=t.button('site','[data-id="'+index+'"]'),b=await button.boundingBox();
    assert(b.width>=44&&b.height>=44,drawer+' shortened a pad target');
    if(levels[19].portrait){
     const sites=await paintedPads(t,19),a=sites[index],other=sites[index===2?3:2];
     const dir=a.map((v,k)=>v-other[k]),n=Math.hypot(...dir);
     assert(n<44,'the expected neighboring real targets still overlap');
     await t.p.touchscreen.tap(...a.map((v,k)=>(v+other[k])/2+dir[k]/n*1.4));
    }else await t.p.touchscreen.tap(b.x+b.width/2,b.y+b.height/2+dy);
    assert.equal(await button.getAttribute('aria-pressed'),'true',drawer+' adjacent pad stole the edge');
    assert.deepEqual((await rects(t.p)).camera,camera,drawer+' pad selection moved the map');
    if(process.env.KELP_SHOTS==='1')await snap(t,'shared-edge-'+drawer+'-'+index);
    await t.act('trayClose');
   }
  }
  t.noErrors();console.log('Both adjacent Breakwater Mouth edges at ±20 CSS px select the correct 44px pad, open and closed.')
 }finally{await c.close()}
}
try{
 const args=process.argv.slice(2),names=args.length?args:['edge','compact','phone','landscape','directed','rotate'];
 for(const n of names)if(profiles[n])await catalog(n,profiles[n]);else if(n==='edge')await shortLandscapeEdges();else if(n==='directed')await directed();else if(n==='rotate')await rotate();else throw Error(n)
}finally{await browser.close();origin.server.close()}

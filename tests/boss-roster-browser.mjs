// Real paid checkpoints put all four bosses on the clock just before their
// signature events. Only the player can Resume, open the roster, and close it.
import assert from 'node:assert/strict';
import {Game} from '../docs/game.js';
import {beasts} from '../docs/catalog.js';
import {normalScore} from '../docs/scores.js';
import {serve} from '../tools/serve.mjs';
import {currentCheckpoint,clone,loadWatch} from './scenario.mjs';
import {launch,options,watchPage} from './ui.mjs';

const modes={
 3:['crownB','crownCrack',/^Hatchlings released$/],
 7:['skiffB','skiffSignal',/^Gate [ABC] escorts$/],
 11:['mantisB','mantisPulse',/^Escorts sped up$/],
 17:['unmooredB','undertowTell',/^Undertow incoming$/]
};
const profiles=[[320,568],[375,667],[390,757],[568,320]];
const ids=(process.env.KELP_BOSS_ROSTER_MAPS||'3,7,11,17').split(',').map(Number);
const widths=(process.env.KELP_BOSS_ROSTER_WIDTHS||'320,375,390,568').split(',').map(Number);
const engines=(process.env.KELP_SCORE3_ENGINES||'chromium,webkit').split(',');
function authored(id){
 const [kind,event]=modes[id],mode=id===17?'tempest':'surge';
 const length=new Game(id,undefined,mode,{revision:normalScore(mode)}).level.waves.length;
 const {state}=currentCheckpoint(id,length,mode);
 let target,removed;
 const trial=Game.restore(state,e=>{
  if(e.kind===event&&(event!=='mantisPulse'||e.recipients.length)&&target==null)target=trial.s.tick;
  if(e.kind==='pop'&&e.what===kind&&removed==null)removed=trial.s.tick;
 });
 assert(trial.start());while(trial.s.mode==='sail')trial.step();
 assert(Number.isInteger(target)&&target>70,id+' real phase');
 assert(Number.isInteger(removed)&&removed>target,id+' real defeat');
 const stage=t=>{const g=Game.restore(state);assert(g.start());while(g.s.tick<t)g.step();return clone(g.s)};
 return {state:stage(target-47),defeat:stage(removed-15),clear:trial.s,kind,name:beasts[kind].name};
}
const captures=new Map(ids.map(id=>[id,authored(id)]));
const server=await serve(0,process.env.KELP_DOCS);
function measure(){
 const hud=document.querySelector('#hud'),b=hud.querySelector('.bossReadout b'),tip=hud.querySelector('.bossTell');
 const forecast=document.querySelector('#watchForecast .forecast'),progress=forecast.querySelector('#progress');
 const launch=document.querySelector('#towerLauncher'),at=e=>e.getBoundingClientRect();
 const fit=e=>{
   const box=at(e),range=document.createRange();range.selectNodeContents(e);
   const text=range.getBoundingClientRect();
   return box.width>0&&box.height>0&&text.left>=box.left-1&&text.right<=box.right+1&&text.top>=at(hud).top&&text.bottom<=at(hud).bottom&&e.scrollWidth<=e.clientWidth+1;
 };
 const title=launch.querySelector('span b'),chip=launch.querySelector('.newTower');
 const left=at(title),right=chip&&at(chip),button=at(launch);
 const separation=right&&left.right<=right.left+1&&right.right<=button.right+1;
 const pause=hud.querySelector('[data-do=pause]'),pb=at(pause);
 const pauseHit=pb.width>=44&&pb.height>=44&&pause.contains(document.elementFromPoint(pb.x+pb.width/2,pb.y+pb.height/2));
 const hitsMoney=e=>{
   if(!at(e).height)return false;
   const range=document.createRange();range.selectNodeContents(e);
   const q=range.getBoundingClientRect(),cash=at(hud.querySelector('.assets'));
   return Math.min(q.right,cash.right)-Math.max(q.left,cash.left)>1&&Math.min(q.bottom,cash.bottom)-Math.max(q.top,cash.top)>1
 };
 return {
  name:b.textContent,cue:tip.hidden?'':tip.textContent,open:!!at(b).height,
  nameFit:fit(b),tipFit:!tip.hidden&&fit(tip),peek:hud.classList.contains('bossPeek'),pauseHit,moneyClear:!hitsMoney(b)&&!hitsMoney(tip),
  closedName:at(forecast.querySelector('.waveName')).height?forecast.querySelector('.waveName').textContent:'',
  count:forecast.querySelector('#count')?.textContent||'',boss:progress?.classList.contains('boss')||false,
  width:innerWidth,new:chip?.innerText||'',tower:title.textContent,
  towerFit:title.scrollWidth<=title.clientWidth+1&&!!separation&&button.height>=44
 };
}
async function run(engine,b,id,width,height){
 const c=await b.newContext({...options({width,height},true),deviceScaleFactor:2});
 let t;
 try{
  t=await watchPage(c,server.url,'boss-roster-'+engine+'-'+width+'-'+id);await t.offlineReady();await c.setOffline(true);
  const p=t.p,{state,defeat,name}=captures.get(id);
  await loadWatch(t,state,{speed:1,pauseEdit:false,contrast:width===375});await t.act('go');
  await p.locator('#seabed').waitFor({state:'hidden'});await t.panel('pause').waitFor();
  const rect=()=>p.locator('#board').boundingBox(),board=await rect();
  // The controls are still paused above; wait for actual operation before measuring.
  await t.act('resume');
  await t.button('trayOpen').waitFor();
  const tag=await p.evaluate(measure);
  assert.equal(tag.tower,'Towers');assert.match(tag.new,/New/);
  assert(tag.towerFit,JSON.stringify(tag)+' New badge obscures launcher');
  await t.act('trayOpen');await t.button('trayClose').waitFor();
  assert.deepEqual(await rect(),board);
  const sample=p.locator('#hud .bossReadout b');
  await sample.waitFor();
  assert.match(await sample.textContent(),new RegExp('^'+name+' [0-9]+%$'));
  const phase=modes[id][2];
  await p.locator('#hud .bossTell').filter({hasText:phase}).waitFor({timeout:10000});
  const saw=await p.evaluate(measure);
  assert(saw.open&&saw.peek&&saw.nameFit&&saw.tipFit&&saw.pauseHit&&saw.moneyClear,JSON.stringify(saw)+' clipped living boss status');
  await t.screenshot('open-phase',true);
  const now=await sample.textContent();
  await p.waitForFunction(now=>document.querySelector('#hud .bossReadout b')?.textContent!==now,now,{timeout:19000});
  const later=await p.evaluate(measure);
  assert(later.open&&later.nameFit&&later.name!==now,JSON.stringify(later)+' stale or obscured health');
  assert.equal(await t.panel('pause').count(),0);
  await t.act('trayClose');assert.deepEqual(await rect(),board);
  const closed=await p.evaluate(measure);
  assert(!closed.open&&closed.closedName.startsWith(name),JSON.stringify(closed));
  await t.screenshot('closed-after-phase',true);
  await t.act('pause');await t.act('home');

  await loadWatch(t,defeat,{speed:1,pauseEdit:false});
  await t.act('go');await p.locator('#seabed').waitFor({state:'hidden'});await t.panel('pause').waitFor();await t.act('resume');
  await p.waitForFunction(()=>{
   const foreground=document.querySelector('#forecast')||document.querySelector('#watchForecast .forecast');
   return !!document.querySelector('#sheet[data-panel=report][open]')||
     !!foreground?.querySelector('#count')?.textContent?.includes('next')&&!foreground.querySelector('#progress.boss')
  },null,{timeout:14000});
  const gone=await p.evaluate(measure);
  assert.equal(gone.open,false);
  if(!await t.panel('report').isVisible())assert(!gone.boss&&gone.count.includes('next'),JSON.stringify(gone));
  t.noErrors();
  console.log(engine,width,name,saw.name,saw.cue,'→',later.name,'normal forecast/report restored; camera unchanged and Towers New fully readable.');
 }catch(e){if(t)await t.screenshot('boss-roster-failure',true);throw e}
 finally{await c.close()}
}
try{
 for(const engine of engines){
  const b=await launch(engine);
  try{for(const [w,h] of profiles)if(widths.includes(w))for(const id of ids)await run(engine,b,id,w,h)}
  finally{await b.close()}
 }
}finally{server.server.close()}

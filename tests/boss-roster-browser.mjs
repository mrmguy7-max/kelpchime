// Real paid checkpoints put all four bosses on the clock just before their
// signature events. Only the player can Resume, open the roster, and close it.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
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
 const pause=hud.querySelector('[data-do=pause]'),info=hud.querySelector('.hudForecast');
 const hit=e=>{
   const r=at(e);return r.width>=44&&r.height>=44&&e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))
 };
 const intersects=(q,r)=>Math.min(q.right,r.right)-Math.max(q.left,r.left)>1&&Math.min(q.bottom,r.bottom)-Math.max(q.top,r.top)>1;
 const rects=e=>{
   const range=document.createRange();range.selectNodeContents(e);
   return [...range.getClientRects()].filter(r=>r.width>0&&r.height>0)
 };
 const clear=e=>![...rects(b),...rects(tip)].some(r=>intersects(r,at(e)));
 const bounds=e=>({box:at(e).toJSON(),ink:rects(e).map(r=>r.toJSON()),scroll:e.scrollWidth,client:e.clientWidth});
 const compact=matchMedia('(orientation:portrait) and (max-width:359px),(orientation:landscape) and (max-width:599px)').matches;
 const life=at(hud.querySelector('.life')),cash=at(hud.querySelector('.wallet'));
 const counters=at(hud.querySelector('.assets')),rail=at(hud),glyph=[...rects(b),...rects(tip)];
 const railPadded=glyph.every(r=>r.top>=rail.top+1&&r.bottom<=rail.bottom-1&&r.right<=at(info).left-1);
 const split=life.right<=cash.left+1&&Math.abs(life.y+life.height/2-cash.y-cash.height/2)<=1;
 const retained=rail.height>0&&at(pause).height>=44&&at(info).height>=44&&Math.abs(at(pause).y-at(info).y)<=.25;
 const compactReadout=!compact||rects(b).length===1&&(tip.hidden||rects(tip).length===1)&&railPadded&&split&&retained;
 const towerVisible=button.width>0&&button.height>0;
 return {
  name:b.textContent,cue:tip.hidden?'':tip.textContent,open:!!at(b).height,
  nameFit:fit(b),tipFit:!tip.hidden&&fit(tip),peek:hud.classList.contains('bossPeek'),
  pauseHit:hit(pause),forecastHit:hit(info),moneyClear:clear(hud.querySelector('.assets')),buttonsClear:clear(pause)&&clear(info),
  linesClear:!rects(b).some(r=>rects(tip).some(t=>intersects(r,t))),
  cueSize:parseFloat(getComputedStyle(tip).fontSize),compact,compactReadout,railPadded,split,
  closedName:at(forecast.querySelector('.waveName')).height?forecast.querySelector('.waveName').textContent:'',
  count:forecast.querySelector('#count')?.textContent||'',boss:progress?.classList.contains('boss')||false,
  width:innerWidth,new:chip?.innerText||'',tower:title.textContent,
  towerFit:towerVisible&&title.scrollWidth<=title.clientWidth+1&&!!separation&&hit(launch),
  bounds:{hud:at(hud).toJSON(),name:bounds(b),tip:bounds(tip),assets:at(hud.querySelector('.assets')).toJSON(),
   pause:at(pause).toJSON(),forecast:at(info).toJSON(),tower:button.toJSON(),title:bounds(title),chip:right?.toJSON(),
   life:life.toJSON(),cash:cash.toJSON(),counters:counters.toJSON()}
 };
}
async function run(engine,b,id,width,height){
 const c=await b.newContext({...options({width,height},true),deviceScaleFactor:2});
 let t;
 const label='boss-roster-'+engine+'-'+width+'-'+id,record={engine,id,width,height};
 try{
  t=await watchPage(c,server.url,label);await t.offlineReady();await c.setOffline(true);
  const p=t.p,{state,defeat,name}=captures.get(id);
  await loadWatch(t,state,{speed:1,pauseEdit:false,contrast:width===375});await t.act('go');
  await p.locator('#seabed').waitFor({state:'hidden'});await t.panel('pause').waitFor();
  const rect=()=>p.locator('#board').evaluate(c=>{
   const q=c.getBoundingClientRect(),m=c.getContext('2d').getTransform();
   return [q.x,q.y,q.width,q.height,m.a,m.d,m.e,m.f]
  }),board=await rect();
  // The controls are still paused above; wait for actual operation before measuring.
  await t.act('resume');
  await t.button('trayOpen').waitFor();
  const tag=record.launcher=await p.evaluate(measure);
  assert.equal(tag.tower,'Towers');assert.match(tag.new,/New/);
  assert(tag.towerFit,JSON.stringify(tag)+' New badge obscures launcher');
  await t.act('trayOpen');await t.button('trayClose').waitFor();
  const hint=record.rosterHint=await p.evaluate(()=>{
   const tray=document.querySelector('#towerTray'),card=tray?.querySelector('#buildCard'),e=card?.querySelector('.trayDetail p');
   if(!e||tray.dataset.open!=='true'||tray.dataset.placing!=='false')throw Error('Expected the actual open, browse-only tower roster');
   const desktopPortrait=matchMedia('(orientation:portrait)').matches&&document.querySelector('#stage').classList.contains('portraitBoard');
   const compact=matchMedia('(orientation:portrait) and (max-width:420px) and (max-height:680px)').matches;
   const r=e.getBoundingClientRect(),b=card.getBoundingClientRect(),css=getComputedStyle(card);
   const tap=n=>{
    if(!n)return null;
    const q=n.getBoundingClientRect(),label=n.getAttribute('aria-label')||n.textContent.trim();
    const hit=q.width>=43.9&&q.height>=43.9&&q.left>=-.6&&q.top>=-.6&&q.right<=innerWidth+.6&&q.bottom<=innerHeight+.6&&
     !n.disabled&&n.contains(document.elementFromPoint(q.x+q.width/2,q.y+q.height/2));
    return {label,hit,at:q.toJSON()}
   };
   const strip=tray.querySelector('.towerStrip'),hide=tap(tray.querySelector('[data-do=trayClose]'));
   const picks=[...strip.querySelectorAll('button[data-do=pick]')].map(tap).filter(v=>v.label&&v.hit);
   return {text:e.textContent.trim(),mode:compact?'compact-hidden':desktopPortrait?'portrait-assistive':'visible',
    box:r.toJSON(),card:b.toJSON(),display:css.display,position:css.position,clip:css.clipPath,overflow:css.overflow,
    client:[e.clientWidth,e.clientHeight],content:[e.scrollWidth,e.scrollHeight],
    fits:r.width>0&&r.height>0&&r.left>=-.6&&r.top>=-.6&&r.right<=innerWidth+.6&&r.bottom<=innerHeight+.6&&
     e.scrollWidth<=e.clientWidth+1&&e.scrollHeight<=e.clientHeight+1,
    hide,picks,strip:{name:strip.getAttribute('aria-label'),overflow:getComputedStyle(strip).overflowX,
     client:strip.clientWidth,content:strip.scrollWidth}}
  });
  assert.equal(hint.text,'Swipe or tap a tower.');
  assert(hint.hide?.hit&&hint.hide.label&&hint.picks.length&&hint.strip.name==='Available towers',JSON.stringify(hint)+' no real browse/Hide controls');
  if(hint.strip.content>hint.strip.client+1)assert.match(hint.strip.overflow,/^(auto|scroll)$/);
  if(hint.mode==='compact-hidden'){
   assert(hint.display==='none'&&hint.card.width===0&&hint.card.height===0,JSON.stringify(hint)+' expected the deliberate compact browse shell');
  }else if(hint.mode==='portrait-assistive'){
   assert(hint.display!=='none'&&hint.position==='absolute'&&hint.overflow==='hidden'&&
    /^inset\(50%(?:\s+50%){0,3}\)$/.test(hint.clip)&&hint.card.width<=1&&hint.card.height<=1,
    JSON.stringify(hint)+' expected the deliberate assistive portrait hint');
  }else assert(hint.display!=='none'&&hint.fits,JSON.stringify(hint)+' clipped visible tower roster hint');
  assert.deepEqual(await rect(),board);
  const sample=p.locator('#hud .bossReadout b');
  await sample.waitFor();
  assert.match(await sample.textContent(),new RegExp('^'+name+' [0-9]+%$'));
  const phase=modes[id][2];
  await p.locator('#hud .bossTell').filter({hasText:phase}).waitFor({timeout:10000});
  const saw=record.phase=await p.evaluate(measure);
  await t.screenshot('open-phase',true);
  assert(saw.open&&saw.peek&&saw.nameFit&&saw.tipFit&&saw.pauseHit&&saw.forecastHit&&saw.moneyClear&&saw.buttonsClear&&saw.linesClear&&saw.cueSize>=10&&saw.compactReadout,JSON.stringify(saw)+' clipped living boss status');
  assert.deepEqual(saw.bounds.pause,tag.bounds.pause,'boss status shifted the Pause hitbox');
  assert.equal(saw.bounds.hud.height,tag.bounds.hud.height,'boss status changed the header footprint');
  assert.deepEqual(await rect(),board,'active phase shifted canvas geometry');
  const now=await sample.textContent();
  await p.waitForFunction(now=>document.querySelector('#hud .bossReadout b')?.textContent!==now,now,{timeout:19000});
  const later=record.health=await p.evaluate(measure);
  assert(later.open&&later.nameFit&&later.name!==now&&later.compactReadout,JSON.stringify(later)+' stale or obscured health');
  assert.equal(await t.panel('pause').count(),0);
  await t.act('trayClose');assert.deepEqual(await rect(),board);
  const closed=record.closed=await p.evaluate(measure);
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
 }catch(e){
  if(t)await t.screenshot('boss-roster-failure',true);
  record.failure=e.message;throw e
 }finally{
  await c.close();
  await mkdir('test-results',{recursive:true});
  await writeFile('test-results/'+label+'-bounds.json',JSON.stringify(record,null,2));
 }
}
// Paid ordinary fights, no boss. Check the full title (including long island
// names), wave/heart/shell ink and real buttons at both rail allocations.
const railCases={
 0:{title:'Kitewater Reach',wave:12,mode:'classic',minCash:0},
 16:{title:'Stormwall',wave:30,mode:'classic',minCash:1000},
 22:{title:'Countercurrent Arch',wave:44,mode:'tempest',minCash:1000}
};
async function ordinary(engine,b,width,height,id){
 const c=await b.newContext({...options({width,height},true),deviceScaleFactor:2});
 let t;
 const {title,wave,mode,minCash}=railCases[id],record={engine,id,width,height,title,wave,mode},
  label='boss-ordinary-'+engine+'-'+width+'-'+id;
 try{
  t=await watchPage(c,server.url,label);await t.offlineReady();await c.setOffline(true);
  const p=t.p,{state}=currentCheckpoint(id,wave,mode);
  assert.equal(state.mode,'plan');assert.equal(state.wave,wave-1);assert(state.money>=minCash);
  const slot=state.towers.findIndex(Boolean);assert(slot>=0);
  await loadWatch(t,state);await t.act('go');await p.locator('#seabed').waitFor({state:'hidden'});
  const rect=()=>p.locator('#board').evaluate(c=>{
   const q=c.getBoundingClientRect(),m=c.getContext('2d').getTransform();
   return [q.x,q.y,q.width,q.height,m.a,m.d,m.e,m.f]
  });
  const rail=()=>p.evaluate(()=>{
   const hud=document.querySelector('#hud'),range=e=>{
    const r=document.createRange();r.selectNodeContents(e);
    return [...r.getClientRects()].filter(q=>q.width>0&&q.height>0);
   },a=e=>e.getBoundingClientRect(),box=a(hud),heading=hud.querySelector('.heading'),k=heading.querySelector('.kicker'),
      title=heading.querySelector('h2'),wave=k.querySelector('.waveOrdinal'),life=hud.querySelector('.life'),cash=hud.querySelector('.wallet'),
      controls=[...hud.querySelectorAll('button:not([hidden])')],counter=[a(life),a(cash)],lines=[...range(k),...range(title)];
   const i=(u,v)=>Math.min(u.right,v.right)-Math.max(u.left,v.left)>1&&Math.min(u.bottom,v.bottom)-Math.max(u.top,v.top)>1;
   const inside=(q,p)=>q.top>=p.top-.5&&q.bottom<=p.bottom+.5&&q.left>=p.left-.5&&q.right<=p.right+.5;
   const buttons=controls.map(e=>{const r=a(e);return {name:e.dataset.do,rect:r.toJSON(),
    hit:r.width>=43.9&&r.height>=43.9&&inside(r,box)&&e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))}});
   return {title:title.textContent,wave:wave.textContent,life:life.textContent,cash:cash.textContent,buttons,
    noOverlap:lines.every(q=>inside(q,box)&&[...counter,...controls.map(a)].every(r=>!i(q,r)))&&
      range(k).every(q=>range(title).every(r=>!i(q,r))),
    fullTitle:title.scrollWidth<=title.clientWidth&&range(title).every(q=>q.left>=a(title).left-.5&&q.right<=a(title).right+.5),
    moneyClear:!i(...counter)&&counter.every(q=>inside(q,box)&&controls.every(e=>!i(q,a(e)))),
    ordinary:!hud.querySelector('.bossPeek .bossReadout:not([hidden])'),
    bounds:{hud:box.toJSON(),heading:a(heading).toJSON(),text:lines.map(q=>q.toJSON()),life:counter[0].toJSON(),cash:counter[1].toJSON()}};
  });
  const check=(m,open)=>{
   assert.equal(m.title,title);assert.equal(m.wave,'Wave '+wave+'/'+wave);
   assert.equal(+m.life,state.life);assert.equal(+m.cash,state.money);
   assert.deepEqual(m.buttons.map(b=>b.name),open?['forecast','pause']:['pause']);
   assert(m.noOverlap&&m.fullTitle&&m.moneyClear&&m.ordinary&&m.buttons.every(b=>b.hit),
    JSON.stringify(m)+' ordinary rail must keep all real ink and action centers visible');
  };
  const board=record.board=await rect();record.closed=await rail();
  await t.screenshot('before-workshop',true);check(record.closed,false);
  await t.site(slot+1);
  await p.locator('#towerWorkshop').waitFor();await p.locator('#hud .hudForecast').waitFor();
  record.open=await rail();record.boardOpen=await rect();
  await t.screenshot('ordinary-workshop',true);
  check(record.open,true);assert.deepEqual(record.boardOpen,board,'opening ordinary workshop shifted board geometry');
  await t.act('cancel');record.after=await rail();check(record.after,false);
  assert.deepEqual(await rect(),board,'closing ordinary workshop shifted board geometry');
  t.noErrors();console.log(engine,width,title,'Wave '+wave+'/'+wave+', full title, health and '+state.money+' shells stay visible; board preserved.');
 }catch(e){
  if(t)await t.screenshot('ordinary-failure',true);
  record.failure=e.message;throw e;
 }finally{
  await c.close();await mkdir('test-results',{recursive:true});
  await writeFile('test-results/'+label+'-bounds.json',JSON.stringify(record,null,2));
 }
}
const failures=[];
try{
 for(const engine of engines){
  const b=await launch(engine);
  try{
   for(const [w,h] of profiles)if(widths.includes(w))for(const id of ids){
    try{await run(engine,b,id,w,h)}
    catch(error){failures.push({engine,width:w,height:h,id,error:error.message});console.error(engine,w,h,id,error)}
   }
   for(const [w,h] of profiles)if(widths.includes(w)&&[320,568].includes(w))for(const id of w===320?[16,0,22]:[16]){
    try{await ordinary(engine,b,w,h,id)}
    catch(error){failures.push({engine,width:w,height:h,id:'ordinary-'+id,error:error.message});console.error(engine,w,h,'ordinary',id,error)}
   }
  }finally{await b.close()}
 }
 assert.equal(failures.length,0,failures.map(x=>[x.engine,x.width,x.height,x.id].join('/')).join(', '));
}finally{server.server.close()}

import assert from 'node:assert/strict';
import {normalScore} from '../docs/scores.js';
import {Game} from '../docs/game.js';
import {newBosses} from '../docs/bosses.js';
import {beasts} from '../docs/catalog.js';
import {orders} from './plans.mjs';
import {registeredPlans} from './registered-plans.mjs';
import {loadWatch,clone,currentRecipe} from './scenario.mjs';
import {serve} from '../tools/serve.mjs';
import {launch,contextFor,watchPage} from './ui.mjs';

const before=process.env.KELP_BOSS_FORECAST_BEFORE==='1';
const selected=process.env.KELP_BOSS_FORECAST_WIDTH&&Number(process.env.KELP_BOSS_FORECAST_WIDTH);
const bosses=[3,7,11,17],profiles=[['chromium',320,568],['webkit',375,667],['chromium',390,757],
 ['chromium',568,320],['webkit',568,320,[11]],['chromium',844,390,[11]],['chromium',1280,720,[11]]];
const {url,server}=await serve(0,process.env.KELP_DOCS);
function nearBoss(id){
  const mode='surge',revision=before?2:normalScore(mode);
  const plans=before?registeredPlans(id,mode,revision):[currentRecipe(id,mode).slice(0,2)];
  for(const path of plans){
    const g=new Game(id,undefined,mode,{revision}),q=orders(id,mode,path);
    g.s.runId='qa-live-boss-cue-'+id;
    while(g.s.mode==='plan'&&g.s.wave<g.level.waves.length-1){
      while(q.length){const [fn,i,k]=q[0];if(!g[fn](i,k))break;q.shift()}
      assert(g.start());
      while(g.s.mode==='sail'){
        if(g.s.bell&&g.s.enemies.some(e=>g.left(e)<(beasts[e.kind].boss?90:55)))g.ring();
        g.step();assert(g.s.tick<7500);
      }
    }
    if(g.s.mode!=='plan')continue;
    while(q.length){const [fn,i,k]=q[0];if(!g[fn](i,k))break;q.shift()}
    const entry=g.wave.queue.find(e=>Object.hasOwn(newBosses,e.kind));
    assert(entry);
    const s=clone(g.s),result={s,kind:entry.kind,name:beasts[entry.kind].name};
    const event={skiffB:'skiffSignal',unmooredB:'undertowTell'}[entry.kind];
    if(!event)return result;
    // Determine an event checkpoint from this same legally paid campaign.
    // Resume just before the transition; the browser itself must trigger it.
    let phase;const trial=Game.restore(s,e=>{if(e.kind===event&&!phase)phase=trial.s.tick});
    assert(trial.start());while(!phase&&trial.s.mode==='sail')trial.step();
    if(!phase)continue;
    const clean=Game.restore(s);assert(clean.start());while(clean.s.tick<phase-18)clean.step();
    return {...result,phase:clone(clean.s)};
  }
  throw Error('No legally earned final-wave checkpoint for '+id);
}
const cases=new Map((before?[7]:bosses).map(id=>[id,nearBoss(id)]));
const snapshot=p=>p.evaluate(()=>window.cueSample.at(-1));
function readable(s){
 assert(s.text.startsWith(s.name+' ')&&s.text.endsWith('%'),JSON.stringify(s));
 assert(s.rect[0]>=40&&s.rect[1]>=12&&s.clip==='none',JSON.stringify(s)+' boss text must be visually readable');
 assert(s.scroll[0]<=s.rect[0]+2&&s.scroll[1]<=s.rect[1]+2,JSON.stringify(s)+' boss text must not overflow');
 assert(s.control[2]>=44&&s.control[3]>=44&&s.hit,JSON.stringify(s)+' Forecast must be reachable');
}
async function one(t,c,id,{s,kind,name,phase},width,phaseOnly=false){
 // Launch warning lasts 1600ms; 1× naturally ends it just before tick 50.
 // The player-supported 2× setting exercises both in the very same row.
 await loadWatch(t,phaseOnly?phase:s,{speed:phaseOnly?1:2,pauseEdit:false,still:true,reduced:false});
 const p=t.p;
 await p.evaluate(({kind,name})=>{
   window.cueSample=[];
   const observe=()=>{
     const box=document.querySelector('#watchForecast .forecast'),progress=box?.querySelector('#progress.boss'),label=box?.querySelector('.waveName');
     if(progress&&label){
       const r=label.getBoundingClientRect(),control=box.getBoundingClientRect(),css=getComputedStyle(label);
       const front=document.elementFromPoint(control.x+control.width/2,control.y+control.height/2),dialog=!!document.querySelector('#sheet[open]');
       const inRow=box.classList.contains('withTip'),banner=document.querySelector('#banner');
       const phase=inRow?box.querySelector('.inlineTip'):banner?.hidden||getComputedStyle(banner).visibility!=='visible'?null:banner;
       const ph=phase?.getBoundingClientRect(),region=inRow?control:{x:0,y:0,right:innerWidth,bottom:innerHeight};
       window.cueSample.push({kind,name,text:label.textContent,clip:css.clipPath,rect:[r.width,r.height],scroll:[label.scrollWidth,label.scrollHeight],
         control:[control.x,control.y,control.width,control.height],hit:box.contains(front),front:front?.id||front?.className,
         tip:phase?.innerText,inRow,tipFits:ph&&ph.width>0&&ph.height>0&&ph.x>=region.x&&ph.right<=region.right+.5&&ph.y>=region.y&&ph.bottom<=region.bottom+.5&&phase.scrollWidth<=ph.width+1&&phase.scrollHeight<=ph.height+1,
         count:box.querySelector('#count')?.textContent,visibility:!!control.height&&!dialog});
     }
     requestAnimationFrame(observe)
   };
   requestAnimationFrame(observe)
 },{kind,name});
 await t.act('go');await p.locator('#seabed').waitFor({state:'hidden'});
 if(phaseOnly){await t.panel('pause').waitFor();await t.act('resume');await p.locator('#sheet[open]').waitFor({state:'hidden'})}
 else {if(width>=900&&await t.button('trayClose').count())await t.act('trayClose');await t.act('start')}
 await p.waitForFunction(()=>window.cueSample.some(x=>x.visibility),null,{timeout:23000});
 const first=await snapshot(p);
 if(before){assert.equal(first.rect[0],1);assert.notEqual(first.clip,'none');await t.screenshot('actual-hidden-'+id,true);return}
 readable(first);
 await t.screenshot((phaseOnly?'phase-':'visible-')+id,true);
 let next=first;
 if(!phaseOnly){
   await p.waitForFunction(initial=>window.cueSample.some(x=>x.visibility&&x.text!==initial&&x.text.endsWith('%')),first.text,{timeout:22500});
   next=await p.evaluate(initial=>window.cueSample.find(x=>x.visibility&&x.text!==initial&&x.text.endsWith('%')),first.text);
 }
 readable(next);
 assert(next.count?.endsWith(' here'),'live arrival count stays accessible');
 if(id===17&&width===320&&!phaseOnly){
  await t.act('trayOpen');await t.button('trayClose').waitFor();
  // Actual roster interaction keeps the wave running and never resizes the board.
  assert.equal(await t.panel('pause').count(),0);
  const rect=()=>p.locator('#board').boundingBox();const open=await rect();
  await t.act('trayClose');assert.deepEqual(await rect(),open);
  await p.waitForFunction(()=>window.cueSample.at(-1)?.visibility,null,{timeout:4500});
  readable(await snapshot(p));
 }
 const expected=phaseOnly?(kind==='skiffB'?'Skiff signals Gate B':'The Unmoored is about to surge'):name+' approaches';
 try {await p.waitForFunction(expected=>window.cueSample.some(x=>x.visibility&&x.tip?.includes(expected)),expected,{timeout:5500})}
 catch(e){throw Error(t.label+' could not see '+expected+' alongside the live boss; observed '+JSON.stringify(await p.evaluate(()=>[...new Set(window.cueSample.map(x=>x.tip))])),{cause:e})}
 const warning=await p.evaluate(expected=>window.cueSample.find(x=>x.visibility&&x.tip?.includes(expected)),expected);readable(warning);
 assert(warning.tipFits,t.label+' phase warning fits its visible surface: '+JSON.stringify(warning));
 if(id===11&&width===568)assert(warning.inRow,t.label+' exercises the precise short-landscape inline warning that used to hide the live name');
 await t.screenshot((phaseOnly?'verified-phase-':'after-health-')+id,true);
 assert.equal(await c.pages().length,1);t.noErrors();
 console.log(t.label,name,expected,warning.inRow?'inline':'on board',first.text,'→',next.text,'full name and 44px Forecast');
 if(await t.panel('report').isVisible())await t.act('home');
 else {await t.act('pause');await t.act('home')}
 await t.ready();
}
try {
 for(const [engine,width,height,ids] of profiles){
  if(before&&width!==320||selected&&width!==selected)continue;
  const b=await launch(engine);
  try{
   const c=await contextFor(b,{width,height});
   const t=await watchPage(c,url,'boss-forecast-'+engine+'-'+width);
   await t.offlineReady();await c.setOffline(true);
   for(const [id,item] of cases)if(!ids||ids.includes(id)){
    await one(t,c,id,item,width);
    if(!before&&engine==='chromium'&&item.phase&&(width===568||width===320&&id===17))await one(t,c,id,item,width,true);
   }
  }finally{await b.close()}
 }
}finally{server.close()}

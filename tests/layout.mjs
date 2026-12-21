import assert from 'node:assert/strict';
import {serve} from '../tools/serve.mjs';
import {launch,contextFor,watchPage,phone} from './ui.mjs';
import {fits,hit,accessibility} from './controls.mjs';
import {levels} from '../docs/levels.js';
import {finaleId} from '../docs/navigation.js';
import {WIDTH,HEIGHT} from '../docs/routes.js';

const profiles=[
  [320,568],[360,740],[375,667],[390,844,47,34,0],[430,932,59,34,0],
  [568,320],[667,375],[844,390,0,21,47],[768,1024],[1024,768],[1280,720],[1366,768]
];
const local=await serve();
const b=await launch(process.env.KELP_ENGINE||'chromium');
const ctx=await contextFor(b,phone);
const t=await watchPage(ctx,local.url,'layout');
const {p}=t;
const settle=()=>p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>done())))));
let centers=0,taps=0;
async function verify(id,frame) {
  await settle();await fits(t,frame+' map '+(id+1));
  const result=await p.evaluate(({pads,width,height,apron})=>{
    const board=document.getElementById('board').getBoundingClientRect();
    const zoom=Math.min(board.width/(width+apron*2),board.height/height);
    const errors=[];
    pads.forEach(({x,y},i)=>{
      const left=board.x+(board.width-width*zoom)/2+x*zoom;
      const top=board.y+(board.height-height*zoom)/2+y*zoom;
      const post=document.querySelector('.post[data-id="'+i+'"]'),r=post.getBoundingClientRect();
      if(Math.hypot(r.x+r.width/2-left,r.y+r.height/2-top)>1.5)errors.push('shifted site '+(i+1));
      if(r.width<44||r.height<44||r.x<board.x-1||r.y<board.y-1||r.right>board.right+1||r.bottom>board.bottom+1)errors.push('clipped site '+(i+1));
      for(const [dx,dy] of [[0,0],[-20,0],[20,0],[0,-20],[0,20]]) {
        if(document.elementFromPoint(left+dx,top+dy)!==post)errors.push('blocked site '+(i+1)+' '+dx+'/'+dy);
      }
    });
    const banner=document.getElementById('banner');
    if(!banner.hidden&&!banner.classList.contains('relocated')) {
      const br=banner.getBoundingClientRect();
      for(const post of document.querySelectorAll('.post'))if(post.getBoundingClientRect().bottom>br.top)errors.push('notice overlaps site');
    }
    const controls=document.querySelectorAll('#hud h2,#battle .kicker,#commands .orders button,#commands .inspectRow,#commands .inlineTip');
    for(const e of controls)if(e.clientHeight&&(e.scrollHeight>e.clientHeight+2||e.scrollWidth>e.clientWidth+2))errors.push('text does not fit '+e.innerText);
    return errors;
  },{pads:levels[id].pads,width:WIDTH,height:levels[id].height||HEIGHT,apron:id===23?16:0});
  assert.deepEqual(result,[],frame+' · '+levels[id].name);
  centers+=levels[id].pads.length;
}
try {
  await t.offlineReady();
  // Only the unlock record is a fixture here. No game, tower, wave or result
  // is injected. campaign.mjs separately plays every unlock from a clean start.
  await t.unlock(finaleId);
  const all=process.env.KELP_MATRIX==='all';
  for(const [w,h,top=0,bottom=0,sides=0] of profiles) {
    const frame=w+'x'+h;
    t.label='layout-'+frame;
    await p.setViewportSize({width:w,height:h});
    await p.evaluate(([top,bottom,sides])=>{
      for(const [edge,v] of Object.entries({t:top,b:bottom,l:sides,r:sides}))document.documentElement.style.setProperty('--'+edge,v+'px');
    },[top,bottom,sides]);
    await settle();await fits(t,frame+' home');
    if([320,768,844].includes(w))await t.screenshot('home');
    await t.act('chart');await settle();await fits(t,frame+' chart');
    if([320,768,844].includes(w))await t.screenshot('chart');
    const chosen=all||[320,568].includes(w)?levels:[levels[0],levels[4],levels[7],levels[8],levels[12],levels[finaleId]];
    for(const l of chosen) {
      await t.act('sea','[data-id="'+l.chapter+'"]');
      await t.act('island','[data-id="'+l.id+'"]');await settle();
      await t.act('sail');
      await p.locator('#seabed').waitFor({state:'hidden'});
      await verify(l.id,frame);
      if(l.id===finaleId){
        await t.screenshot('last');
        if(w===390)await accessibility(t,frame+' last map');
      }
      const numbers=all?l.pads.map((_,i)=>i+1):[l.pads.length];
      for(const num of numbers) {
        await hit(t,l.id,num,11);taps++;
        if(l.id===finaleId&&num===l.pads.length) {
          if(!await t.button('pick','[data-type="arc"]').isVisible())await t.act('page');
          await t.act('pick','[data-type="arc"]');
          await fits(t,frame+' Arc preview');
          if(!await t.button('pick','[data-type="ember"]').isVisible())await t.act('page');
          await t.act('pick','[data-type="ember"]');
          await fits(t,frame+' Ember preview');
          if([568,844,390,1280].includes(w))await t.screenshot('preview');
        }
        await t.act('cancel');
      }
      await t.act('pause');await t.act('chart');await settle();
    }
    await t.act('home');t.noErrors();
    console.log(frame,'passed');
  }
  console.log('Real touch events at',taps,'sites, geometry and five-point target checks on',centers,'sites');
} catch(err) {await t.screenshot('failure',true);throw err}
finally {await b.close();local.server.close()}

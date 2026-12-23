import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {launch,contextFor,watchPage} from './ui.mjs';
import {serve} from '../tools/serve.mjs';

const browser=await launch(),{server,url}=await serve(),out=process.env.KELP_SHOTS_DIR||'test-results/deep-objectives';
await mkdir(out,{recursive:true});
async function check(t,previous,expanded=false){
 const s=await t.p.evaluate(async()=>{
  const {portFor}=await import('./ports.js');
  const b=window.qaBoard,r=b.canvas.getBoundingClientRect(),stage=b.canvas.parentElement.id;
  const q=(x,y)=>[r.left+b.dx+x*b.zoom,r.top+b.dy+y*b.zoom];
  const id=b.game.s.id,y=id===8?676:523;
  const l=b.game.level;
  const sample=!l.portrait&&id===8?[[67,y],[354,y],[67,640],[354,640]]:!l.portrait&&id===23?[[327,y],[326,495]]:
   l.routes.flatMap((route,i)=>{
    const p=portFor(l,i),rim=l.portrait?.bellBottom??Math.min(l.height-1,p.y+22*p.sy);
    return [[p.x,rim],[Math.max(1,p.x-15*p.sx),rim],[Math.min(419,p.x+15*p.sx),rim],[p.end.x,p.end.y]]
   });
  const controls=[...document.querySelectorAll('#commands button, #commands select')].filter(e=>e.offsetWidth&&e.offsetHeight);
  const minTop=Math.min(...controls.map(x=>x.getBoundingClientRect().top));
  const hits=sample.map(([x,y])=>{
   const [a,c]=q(x,y);
   return [Math.round(a*10)/10,Math.round(c*10)/10,
     !!document.elementFromPoint(a,c)?.closest('#commands'),!!document.elementFromPoint(a,c)?.closest('#towerTray:not([hidden])')];
  });
  return {id,stage,bounds:[r.left,r.top,r.right,r.bottom,b.zoom],hits,minTop};
 });
 if(previous)assert.deepEqual(s.bounds,previous.bounds,'disclosure moves the playable camera');
 if(!expanded)assert(s.hits.every(([,y,blocked])=>!blocked&&y<=s.minTop-3),t.label+' full painted sill not clear '+JSON.stringify(s));
 else assert(s.hits.every(([,y,blocked,roster])=>!blocked||roster)||await t.p.locator('#towerWorkshop>.placedWorkshop').isVisible(),'only an ordinary open roster/workshop may overlay objective water');
 t.noErrors();return s;
}
try{
 for(const viewport of [{width:320,height:568},{width:390,height:844},{width:412,height:915},
  {width:600,height:850},{width:768,height:935},{width:768,height:1024},
  {width:799,height:980},{width:800,height:980},{width:801,height:1070},{width:900,height:1200}]){
  for(const id of [8,23,18,19]){
   for(const inset of viewport.width===320||viewport.width===600||viewport.width===800?[false,true]:[false]){
    const c=await contextFor(browser,viewport),t=await watchPage(c,url,[id,viewport.width,viewport.height,inset?'safe':'plain'].join('-'));
    try{
     await t.unlock(id);
     if(inset)await t.p.addStyleTag({content:':root { --b:24px; --t:12px; --l:0px; --r:0px; }'});
     await t.p.evaluate(async()=>{const {Board}=await import('./board.js'),bind=Board.prototype.bind;
       Board.prototype.bind=function(...a){window.qaBoard=this;return bind.apply(this,a)};
     });
     await t.act('go');await t.p.locator('#seabed').waitFor({state:'hidden'});
     const base=await check(t);
     await t.act('trayOpen');await check(t,base,true);await t.act('trayClose');await check(t,base);await t.act('trayOpen');
     // Returning from compact list scroll keeps labels and 44px target.
     const first=await t.button('pick').first().getAttribute('data-type');
     await t.act('pick','[data-type="'+first+'"]');
     await check(t,base,true);
     await t.p.screenshot({path:out+'/'+t.label+'-selected.png',animations:'disabled'});
     await t.act('site','[data-id="0"]');await check(t,base,true);
     await t.act('build');
     await t.act('site','[data-id="0"]');await check(t,base,true);
     await t.act('cancel');if(await t.button('trayClose').count())await t.act('trayClose');await check(t,base);
     await t.act('start');
     await t.act('trayOpen');
     const detail=t.p.locator('#buildCard .trayDetail b');
     // The picker can preserve its last card. Avoid toggling it off.
     if(!await t.button('pick','[aria-pressed="true"]').count())await t.act('pick','[data-type="'+first+'"]');
     assert.notEqual(await detail.innerText(),'Pick a tower','full selected name now renders at every portrait size');
     assert(await detail.isVisible());
     const active=await check(t,base,true);
     await t.p.screenshot({path:out+'/'+t.label+'-live-selected.png',animations:'disabled'});
     console.log(t.label,JSON.stringify({closed:base,liveSelected:active}));
    }finally{await c.close()}
   }
  }
 }
}finally{await browser.close();server.close()}

// Android-sized and mobile-landscape Chromium inspection, with real input
// and release renderer. No live origin, production state or hardware claim.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {serve} from '../tools/serve.mjs';
import {launch,contextFor,watchPage} from './ui.mjs';
import {twinId,twinCove} from '../docs/twin-cove.js';
const cases=[{width:320,height:568},{width:390,height:844},{width:568,height:320},{width:740,height:360},{width:1366,height:768}];
const out=process.env.COVE_SHOTS||'test-results';
// COVE_ARCHIVED_DOCS may point to pinned da1 release bytes, never to the
// candidate. Keep the original measurements and custody proof separate.
const archived=process.env.COVE_ARCHIVED_DOCS;
const expected=archived?{layout:twinCove,height:532,contact:[313,464],port:[313,464],sill:501,deep:431}:
 {layout:'portrait-coast-v1',height:735,contact:[307,556],port:[307,561],sill:599,deep:520};
const browser=await launch();
const {server,url}=await serve(0,archived);
await mkdir(out,{recursive:true});
const report=[];
function read({port,sill,contact}){
 const root=document;
 const b=window.coveBoard,g=b.game,r=b.canvas.getBoundingClientRect(),scale=b.zoom;
 const xy=(x,y)=>[r.left+b.dx+x*scale,r.top+b.dy+y*scale];
 const obscured=(x,y)=>!!root.elementFromPoint(...xy(x,y))?.closest('#commands');
 const simpleOverlay=(x,y)=>!!root.elementFromPoint(...xy(x,y))?.closest('#towerTray:not([hidden])');
 const node=(x,y)=>root.elementFromPoint(...xy(x,y));
 const bell=xy(...port),bellEdge=xy(port[0],sill),lowSite=g.level.pads.at(-1);
 const hits=g.level.pads.map(p=>!!node(p.x,p.y)?.closest('button.post'));
 const padCoordinates=g.level.pads.map(p=>xy(p.x,p.y)),exactHits=g.level.pads.map((p,i)=>node(p.x,p.y)?.closest('button.post')?.dataset.id===String(i));
 const commands=root.querySelector('#commands');
 const shown=[commands.querySelector('.forecast'),...commands.querySelectorAll('button,input,select')].filter(e=>e?.offsetHeight&&e.offsetWidth);
 const toolbarTop=Math.min(...shown.map(e=>e.getBoundingClientRect().top));
 const xLeft=Math.min(...shown.map(e=>e.getBoundingClientRect().left));
 const actualRoute=g.level.routes.flatMap(o=>o.knots).every(p=>xy(Math.max(.5,Math.min(419.5,p.x)),p.y).every((q,i)=>q>=0&&q<=(i?innerHeight:innerWidth)));
 return {layout:g.level.layout,screen:[innerWidth,innerHeight],
  height:g.level.height,bolts:g.level.pads.length,
  board:[r.left,r.top,r.width,r.height,b.dx,b.dy,scale],
  bell,bellEdge,bellClear:!obscured(...contact)&&!obscured(...port)&&!obscured(port[0],sill),
  hits,padCoordinates,exactHits,overlayOnly:g.level.pads.every(({x,y},i)=>hits[i]||simpleOverlay(x,y))&&[[...contact],[...port],[port[0],sill]].every(([x,y])=>!obscured(x,y)||simpleOverlay(x,y)),toolbarTop,xLeft,actualRoute,
  entries:g.level.routes.map(q=>xy(q.knots[0].x,q.knots[0].y)),
  lowSite:xy(lowSite.x,lowSite.y),afterBuild:g.s.towers.filter(Boolean).map(t=>t.type),
  money:g.s.money,lives:g.s.life,
  swimmers:g.s.enemies.map(e=>({kind:e.kind,lane:e.lane,...g.point(e)}))};
}
async function inspect(name,t,baseline,expanded=false,chosenSite=null) {
 const bits=await t.p.evaluate(read,expected);
 assert.equal(bits.layout,expected.layout,name);assert.equal(bits.height,expected.height,name);
 assert.equal(bits.bolts,8,name);
 if(!expanded){assert(bits.bellClear,name+' Bell overlaps controls: '+JSON.stringify(bits.bellEdge));assert(bits.hits.every(Boolean),name+' obscured site: '+bits.hits)}else assert(bits.overlayOnly||await t.p.locator('#towerWorkshop>.placedWorkshop').isVisible(),'only ordinary open roster/workshop can overlay terrain');
 assert(bits.actualRoute,name+' edge clips an actual route');
 if(baseline){
  if(!archived&&chosenSite!==null&&bits.screen[0]<bits.screen[1]){
   assert.deepEqual(bits.board.filter((_,i)=>i!==5),baseline.board.filter((_,i)=>i!==5),name+' placement changed scale, X or canvas rect');
   const dy=bits.board[5]-baseline.board[5];assert(dy<=0,name+' portrait placement shifted downward');
   for(const [i,xy] of bits.padCoordinates.entries()){const old=baseline.padCoordinates[i];assert.equal(xy[0],old[0]);assert(Math.abs(xy[1]-old[1]-dy)<1e-7,name+' native projected pad not following placement offset')}
   assert(bits.exactHits[chosenSite],name+' selected pad center is obscured or hits another pad');
  }else assert.deepEqual(bits.board,baseline.board,name+' moves the map when controls open');
 }
 assert.equal(await t.p.evaluate(()=>document.documentElement.scrollWidth),bits.screen[0],name+' scrolls horizontally');
 t.noErrors();await t.p.screenshot({path:out+'/'+name+'.png',animations:'disabled'});
 return bits;
}
try{
 for(const size of cases) {
  const label=(archived?'archived-cove-':'cove-')+size.width+'x'+size.height;
  const ctx=await contextFor(browser,size);
  const t=await watchPage(ctx,url,label);
  await t.unlock(twinId);
  await t.p.evaluate(async()=>{
   const {Board}=await import('./board.js');
   const raw=Board.prototype.bind,event=Board.prototype.emit;
   Board.prototype.bind=function(...args){window.coveBoard=this;return raw.apply(this,args)};
   Board.prototype.emit=function(e){
     if(e.kind==='leak'&&!window.coveContact)window.coveContact={x:e.x,y:e.y,life:this.game.s.life,tick:this.game.s.tick};
     return event.call(this,e)
   }
  });
  await t.act('go');
  await t.p.waitForFunction(()=>window.coveBoard?.bg&&!window.coveBoard.waiting&&document.querySelector('#seabed').hidden);
  if(size.width>=900){
   await t.p.keyboard.press('Escape');await t.panel('pause').waitFor();
   await t.act('resume');
  }
  if(!await t.button('trayOpen').count())await t.act('trayClose'); // desktop deliberately opens the roster by default.
  const closed=await inspect(label+'-closed',t);
  if(archived&&size.width===390&&process.env.COVE_LAYOUT_COMPARE){
   const bottom=closed.board[1]+closed.board[3];
   const nearer=await t.p.addStyleTag({content:`#stage.coveWater~#dock #watchForecast:not(.trayPeek){position:fixed;top:${bottom+12}px;left:8px;right:8px}`});
   await inspect(label+'-nearby-forecast-study',t,closed);
   await nearer.evaluate(e=>e.remove());
  }
  await t.act('trayOpen');const open=await inspect(label+'-open',t,closed,!archived);
  if(!archived){await t.act('trayClose');await inspect(label+'-roster-collapsed',t,closed);}
  await t.act('site','[data-id="7"]');if(!archived)await t.act('pick','[data-type="dart"]');const placing=await inspect(label+'-low-site',t,closed,!archived,7);
  const previousMoney=await t.money();await t.act('build');
  const built=await inspect(label+'-built',t,closed);
  assert(built.money<previousMoney);assert.equal(built.afterBuild.length,1);
  await t.act('site','[data-id="7"]');
  const workshop=await inspect(label+'-workshop',t,closed,!archived);
  await t.act('cancel');if(await t.button('trayClose').count())await t.act('trayClose');
  await inspect(label+'-collapsed',t,closed);
  await t.act('start');
  let flow,contact;
  if(size.width===320||size.width===390) {
   // Observe an actual player-started 1× wave; do not fast-forward, replace
   // game state, or assign a synthetic simulation clock.
   await t.p.waitForFunction(deep=>{const g=window.coveBoard.game;return g.s.enemies.some(e=>g.point(e).y>=deep)},expected.deep,{timeout:44000});
   flow=await inspect(label+'-live-cove',t,closed);
   assert(flow.swimmers.some(e=>e.y>=expected.deep),label+' wave never showed a real swimmer in the lower sweep');
   await t.p.waitForFunction(()=>window.coveContact,null,{timeout:14000});
   contact=await t.p.evaluate(()=>window.coveContact);
   // A base Harpoon may stop the first few, but at least one must leak here.
   assert.deepEqual([contact.x,contact.y,contact.life],[...expected.contact,closed.lives-1],label+' invalid objective impact');
   await inspect(label+'-bell-impact',t,closed);
  }
  report.push({label,closed,open,placing,built,workshop,flow,contact});
  console.log(label,JSON.stringify({layout:closed.layout,board:closed.board,bell:closed.bell,edge:closed.bellEdge,controls:[closed.toolbarTop,open.toolbarTop,placing.toolbarTop,workshop.toolbarTop],entries:closed.entries,site:closed.lowSite,flow:flow?.swimmers.filter(e=>e.y>=expected.deep),contact,openX:open.xLeft}));
  await ctx.close();
 }
}finally{
 await writeFile(out+'/viewport-report.json',JSON.stringify(report,null,2));
 await browser.close();await new Promise(ok=>server.close(ok));
}

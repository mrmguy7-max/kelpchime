// Android-sized and mobile-landscape Chromium inspection, with real input
// and release renderer. No live origin, production state or hardware claim.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {serve} from '../tools/serve.mjs';
import {launch,contextFor,watchPage} from './ui.mjs';
import {twinId,twinCove} from '../docs/twin-cove.js';
const cases=[{width:320,height:568},{width:390,height:844},{width:568,height:320},{width:740,height:360},{width:1366,height:768}];
const out=process.env.COVE_SHOTS||'test-results';
const browser=await launch();
const {server,url}=await serve();
await mkdir(out,{recursive:true});
const report=[];
function read(root=document){
 const b=window.coveBoard,g=b.game,r=b.canvas.getBoundingClientRect(),scale=b.zoom;
 const xy=(x,y)=>[r.left+b.dx+x*scale,r.top+b.dy+y*scale];
 const obscured=(x,y)=>!!root.elementFromPoint(...xy(x,y))?.closest('#commands');
 const node=(x,y)=>root.elementFromPoint(...xy(x,y));
 const bell=xy(313,464),bellEdge=xy(313,501);
 const hits=g.level.pads.map(p=>!!node(p.x,p.y)?.closest('button.post'));
 const commands=root.querySelector('#commands');
 const shown=[commands.querySelector('.forecast'),...commands.querySelectorAll('button,input,select')].filter(e=>e?.offsetHeight&&e.offsetWidth);
 const toolbarTop=Math.min(...shown.map(e=>e.getBoundingClientRect().top));
 const xLeft=Math.min(...shown.map(e=>e.getBoundingClientRect().left));
 const actualRoute=g.level.routes.flatMap(o=>o.knots).every(p=>xy(Math.max(.5,Math.min(419.5,p.x)),p.y).every((q,i)=>q>=0&&q<=(i?innerHeight:innerWidth)));
 return {layout:g.level.layout,screen:[innerWidth,innerHeight],
  height:g.level.height,bolts:g.level.pads.length,
  board:[r.left,r.top,r.width,r.height,b.dx,b.dy,scale],
  bell,bellEdge,bellClear:!obscured(313,464)&&!obscured(313,501),
  hits,toolbarTop,xLeft,actualRoute,
  gateA:xy(6,48),gateB:xy(414,48),join:xy(210,152),turn:xy(78,391),
  lowSite:xy(231,405),afterBuild:g.s.towers.filter(Boolean).map(t=>t.type),
  money:g.s.money,lives:g.s.life,
  swimmers:g.s.enemies.map(e=>({kind:e.kind,lane:e.lane,...g.point(e)}))};
}
async function inspect(name,t,baseline) {
 const bits=await t.p.evaluate(read);
 assert.equal(bits.layout,twinCove,name);assert.equal(bits.height,532,name);
 assert.equal(bits.bolts,8,name);assert(bits.bellClear,name+' Bell overlaps controls: '+JSON.stringify(bits.bellEdge));
 assert(bits.hits.every(Boolean),name+' obscured site: '+bits.hits);
 assert(bits.actualRoute,name+' edge clips an actual route');
 if(baseline)assert.deepEqual(bits.board,baseline.board,name+' moves the map when controls open');
 assert.equal(await t.p.evaluate(()=>document.documentElement.scrollWidth),bits.screen[0],name+' scrolls horizontally');
 t.noErrors();await t.p.screenshot({path:out+'/'+name+'.png',animations:'disabled'});
 return bits;
}
try{
 for(const size of cases) {
  const label='cove-'+size.width+'x'+size.height;
  const ctx=await contextFor(browser,size);
  const t=await watchPage(ctx,url,label);
  await t.unlock(twinId);
  await t.p.evaluate(async()=>{
   const {Board}=await import('./board.js');
   const raw=Board.prototype.bind;
   Board.prototype.bind=function(...args){window.coveBoard=this;return raw.apply(this,args)};
  });
  await t.act('go');
  await t.p.waitForFunction(()=>window.coveBoard?.bg&&!window.coveBoard.waiting&&document.querySelector('#seabed').hidden);
  if(size.width>=900){
   await t.p.keyboard.press('Escape');await t.panel('pause').waitFor();
   await t.act('resume');
  }
  if(!await t.button('trayOpen').count())await t.act('trayClose'); // desktop deliberately opens the roster by default.
  const closed=await inspect(label+'-closed',t);
  if(size.width===390&&process.env.COVE_LAYOUT_COMPARE){
   const bottom=closed.board[1]+closed.board[3];
   const nearer=await t.p.addStyleTag({content:`#stage.coveWater~#dock #watchForecast:not(.trayPeek){position:fixed;top:${bottom+12}px;left:8px;right:8px}`});
   await inspect(label+'-nearby-forecast-study',t,closed);
   await nearer.evaluate(e=>e.remove());
  }
  await t.act('trayOpen');const open=await inspect(label+'-open',t,closed);
  await t.act('site','[data-id="7"]');const placing=await inspect(label+'-low-site',t,closed);
  const previousMoney=await t.money();await t.act('build');
  const built=await inspect(label+'-built',t,closed);
  assert(built.money<previousMoney);assert.equal(built.afterBuild.length,1);
  await t.act('site','[data-id="7"]');
  const workshop=await inspect(label+'-workshop',t,closed);
  await t.act('cancel');await t.act('trayClose');
  await t.act('start');
  let flow,contact;
  if(size.width===320||size.width===390) {
   await t.p.evaluate(()=>{
    const b=window.coveBoard,g=b.game;
    // Engine advances a real wave to the lower sweep; captures a specific
    // live frame before a swimmer reaches the Bell, not a mock image.
    for(let i=0;i<4000&&g.s.mode==='sail'&&!g.s.enemies.some(e=>g.point(e).y>=431&&g.point(e).x<294);i++){
      g.step();b.sync();b.draw(1/60,1);
    }
    g.paused=true;b.draw(0,1);
   });
   flow=await inspect(label+'-live-cove',t,closed);
   assert(flow.swimmers.some(e=>e.y>=431&&e.x<294),label+' wave never showed a real swimmer in the cove sweep');
   contact=await t.p.evaluate(()=>{
    const b=window.coveBoard,g=b.game,base=g.emit,life=g.s.life;
    let splash;
    g.emit=e=>{base(e);if(e.kind==='leak')splash=e};
    g.paused=false;
    for(let i=0;i<4000&&!splash&&g.s.mode==='sail';i++){g.step();b.sync();b.draw(1/60,1)}
    g.emit=base;g.paused=true;b.draw(0,1);
    return splash?{x:splash.x,y:splash.y,payment:life-g.s.life}:null;
   });
   // A base Harpoon may stop the first few, but at least one must leak here.
   assert.deepEqual(contact,{x:313,y:464,payment:1},label+' invalid objective impact');
   await inspect(label+'-bell-impact',t,closed);
  }
  report.push({label,closed,open,placing,built,workshop,flow,contact});
  console.log(label,JSON.stringify({board:closed.board,bell:closed.bell,edge:closed.bellEdge,controls:[closed.toolbarTop,open.toolbarTop,placing.toolbarTop,workshop.toolbarTop],gateA:closed.gateA,gateB:closed.gateB,join:closed.join,turn:closed.turn,site:closed.lowSite,flow:flow?.swimmers.filter(e=>e.y>=431),openX:open.xLeft}));
  await ctx.close();
 }
}finally{
 await writeFile(out+'/viewport-report.json',JSON.stringify(report,null,2));
 await browser.close();await new Promise(ok=>server.close(ok));
}

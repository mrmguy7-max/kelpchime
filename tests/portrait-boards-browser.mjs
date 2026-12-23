import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {launch,contextFor,watchPage} from './ui.mjs';
import {serve} from '../tools/serve.mjs';
import {Game} from '../docs/game.js';
import {preview} from '../docs/board.js';
import {portraitLayout,portraitMaps} from '../docs/portrait-coast.js';
import {levels} from '../docs/levels.js';

const engine=process.argv[2]||'chromium',partial=process.argv.includes('review'),full=process.argv.includes('full');
const dir=resolve(process.env.KELP_PORTRAIT_RESULTS||'test-results/portrait');
const native=levels.filter(l=>Object.hasOwn(portraitMaps,l.id)).sort((a,b)=>a.ordinal-b.ordinal);
if(!partial)assert.equal(native.length,24,'fresh public launch is required for all 24 native boards');
const only=process.env.KELP_PORTRAIT_IDS?.split(',').map(Number),maps=only?native.filter(l=>only.includes(l.id)):native;
assert(maps.length);
const modes={main:[390,757,0],compact:[320,568,0],safe:[320,568,12],tall:[414,804,0],wide:[740,360,0],landscape:[568,320,0],desktop:[1366,768,0],tablet:[768,1024,0],long:[390,844,0]};
const which=process.env.KELP_PORTRAIT_PROFILES?.split(',')||(full?Object.keys(modes):engine==='webkit'?['compact','main','landscape']:['compact','main','tall','wide','desktop']);
const out=[];
async function model(p) {
 return p.evaluate(()=>{
  const b=globalThis.portraitBoard,{game,canvas}=b,l=game.level,r=canvas.getBoundingClientRect();
  const css=p=>[r.x+b.dx+p.x*b.zoom,r.y+b.dy+p.y*b.zoom];
  function status(p) {
   const xy=css(p),n=document.elementFromPoint(...xy);
   return {xy,through:!n?.closest('#dock .orders,#towerTray,#towerWorkshop,#watchForecast,#towerLauncher'),roster:!!n?.closest('#towerTray:not([hidden])'),site:n?.closest('.post')?.dataset.id??null}
  }
  const paths=l.routes.map(q=>[q.samples[0],...q.samples.filter((_,i)=>i%15===0),q.samples.at(-1)].map(status));
  const bells=b.ports.map(x=>({at:status(x.end),face:status({x:x.x,y:x.y}),bottom:status({x:x.x,y:l.portrait.bellBottom})}));
  const controls=[...document.querySelectorAll('#commands>*')].filter(e=>e.offsetHeight).map(e=>e.getBoundingClientRect().top);
  return {layout:l.layout,p:{world:l.height,x:b.dx,y:b.dy,z:b.zoom,size:[r.width,r.height]},art:b.bg.src,
   artBottom:css({x:0,y:l.height})[1],deep:Math.max(...paths.flat().map(x=>x.xy[1])),paths,bells,
   pads:l.pads.map(status),top:Math.min(...controls),s:{wave:game.s.wave,money:game.s.money,count:game.s.towers.filter(Boolean).length},
   armed:document.querySelector('#commands').dataset.view};
 });
}
let b,host;
try{
 await mkdir(dir,{recursive:true});host=await serve(0);b=await launch(engine);
 for(const mode of which){
  const [width,height,safe]=modes[mode],ctx=await contextFor(b,{width,height},width<900);
  try{
   if(safe)await ctx.addInitScript(px=>document.addEventListener('DOMContentLoaded',()=>document.documentElement.style.setProperty('--b',px+'px'),{once:true}),safe);
   const t=await watchPage(ctx,host.url,'native-'+engine+'-'+mode);
   await t.offlineReady();await ctx.setOffline(true);
   for(const l of maps){
    const name=engine+'-'+mode+'-'+String(l.ordinal).padStart(2,'0'),errors=t.issues.length;
    try{
     await t.unlock(l.id);
     await t.p.evaluate(async()=>{
      const {Board}=await import('./board.js'),bind=Board.prototype.bind;
      Board.prototype.bind=function(...a){globalThis.portraitBoard=this;return bind.apply(this,a)}
     });
     // Normal player Home → Continue; no direct map or selection injection.
     await t.act('go');
     await t.p.waitForFunction(()=>globalThis.portraitBoard?.bg&&document.querySelector('#seabed').hidden);
     assert.equal(await t.p.locator('#hud h2').textContent(),l.name);
     if(await t.button('trayClose').count())await t.act('trayClose');
     const before=await model(t.p);
     assert.equal(before.layout,portraitLayout);
     assert(new URL(before.art).pathname.endsWith('/'+l.scene.painting),'no superseded or mismatched map art');
     assert.equal(before.s.wave,0);
     assert(before.pads.every((v,i)=>v.site===String(i)),'all real site taps use the painted slot centers');
     if(width<height){
      assert(before.deep>height*.666,`deepest authored route misses lower playable third: ${before.deep}/${height}`);
      assert(before.paths.flat().every(x=>x.through),'closed controls cover swim path');
      assert(before.bells.every(x=>x.at.through&&x.face.through&&x.bottom.through),'closed controls cover painted impact');
     }
     if(process.env.KELP_SHOTS==='1')await t.p.screenshot({path:resolve(dir,name+'-closed.png'),animations:'disabled'});
     await t.act('trayOpen');const open=await model(t.p);
     assert.deepEqual(before.p,open.p,'roster changes actual camera');
     if(width<height){
      assert(open.paths.flat().every(x=>x.through||x.roster),'only ordinary roster may temporarily overlay swim path');
      assert(open.bells.every(x=>[x.at,x.face,x.bottom].every(v=>v.through||v.roster)),'ordinary roster is the only allowed Bell overlay');
      await t.act('trayClose');const restored=await model(t.p);
      assert.deepEqual(restored.p,before.p);assert(restored.paths.flat().every(x=>x.through));assert(restored.bells.every(x=>x.at.through&&x.face.through&&x.bottom.through));assert(restored.pads.every((v,i)=>v.site===String(i)));
     }
     if(process.env.KELP_SHOTS==='1')await t.p.screenshot({path:resolve(dir,name+'-open.png'),animations:'disabled'});
     const g=new Game(l.id);
     const i=g.level.pads.reduce((a,x,j)=>x.y>g.level.pads[a].y?j:a,0);
     const type=g.open.find(type=>preview(g,{index:i,type})?.legal);
     assert(type,'deepest native pad must have real valid build');
     await t.site(i+1);await t.act('pick','[data-type="'+type+'"]');const placing=await model(t.p);
     // The placement card may translate the unchanged portrait picture
     // just enough to expose the selected real pad; never resize or alter it.
     assert.deepEqual({...placing.p,y:before.p.y},before.p,'placement changed map scale or X framing');
     assert(placing.p.y<=before.p.y,'placement must not move the scene downward');
     if(width>=height)assert.deepEqual(placing.p,before.p,'landscape camera changed');
     assert.equal(placing.pads[i].site,String(i),'selected real pad was covered by its own placement card');
     assert.equal(placing.s.money,before.s.money);assert.equal(placing.s.count,before.s.count);
     assert.equal(await t.button('site','[aria-pressed="true"]').getAttribute('data-id'),String(i));
     assert(g.build(i,type));await t.act('build');const after=await model(t.p);
     assert.deepEqual(after.s,{wave:0,money:g.s.money,count:1},'deliberate purchase has the exact engine cost');
     assert.deepEqual(after.p,before.p,'purchase must restore the exact closed camera');
     assert.equal(t.issues.length,errors);
     out.push({name:l.name,id:l.id,profile:mode,engine,width,height,deepest:before.deep,paid:i+1,loadedOffline:true});
     console.log(name,l.name,'deepest=',Math.round(before.deep),', paid site',i+1,', cached current art');
    }catch(e){
     out.push({name:l.name,id:l.id,profile:mode,engine,error:e.message});
     console.error(name,e.message);
     await t.p.screenshot({path:resolve(dir,name+'-FAIL.png'),animations:'disabled'}).catch(()=>{});
    }
   }
  }finally{await ctx.close()}
 }
}finally{await writeFile(resolve(dir,engine+'-'+which.join('-')+'.json'),JSON.stringify(out,null,2)+'\n');await b?.close();host?.server.close()}
assert.equal(out.filter(x=>x.error).length,0,'all audited native boards must launch and preserve contact and input');

import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from'node:fs';
import {Game} from'../docs/game.js';import{normalScore}from'../docs/scores.js';
import{keelDelay,keelPower,keelOutlets,keelChoices}from'../docs/keel.js';
import{serve}from'../tools/serve.mjs';
import{launch,options,watchPage}from'./ui.mjs';
import{currentCheckpoint,clone,openWatch}from'./scenario.mjs';
import{runKey}from'../docs/storage.js';
const engine=process.argv.includes('webkit')?'webkit':'chromium',session=await serve(0),browser=await launch(engine),rows=[];
const fixture=JSON.parse(readFileSync(new URL('./keel-cadence-prior.json',import.meta.url),'utf8'));
try{
 for(const [mode,size,branch]of [['classic',{width:320,height:568},0],['surge',{width:390,height:844},1],['tempest',{width:568,height:320},0]]){
  const context=await browser.newContext(options(size)),t=await watchPage(context,session.url,'keel-cadence-'+mode);
  const g=currentCheckpoint(22,new Game(22,undefined,mode,{revision:normalScore(mode)}).level.waves.length,mode).game;
  for(const[i,q]of g.s.towers.entries())if(q)assert(g.sell(i));
  const i=g.s.towers.findIndex((_,i)=>keelOutlets(g,i,{grade:4}).length===2&&keelOutlets(g,i,{grade:0}).length>0);assert(i>=0);
  assert(g.build(i,'keel'));for(const b of [0,branch,branch])assert(g.upgrade(i,b));
  await openWatch(t,clone(g.s),{pauseEdit:false,speed:1,reduced:false,autoNext:false});
  const site='[data-id="'+i+'"]';await t.act('site',site);
  const stats=await t.p.locator('#towerWorkshop').innerText();assert.match(stats,/600 damage/);assert.match(stats,/1.80s recovery/);
  await t.screenshot('placed',true);await t.act('cancel');
  await t.p.evaluate(async i=>{
   const [{Board},{keelOutlets},{sampleChannel}]=await Promise.all([import('./board.js'),import('./keel.js'),import('./swim.js')]);
   let events=[],frames=[];window.cadenceQA={events,frames};
   const {draw,emit}=Board.prototype;
   Board.prototype.emit=function(e){if(e.kind==='crest'&&e.index===i)events.push({tick:this.game.s.tick,outlet:e.outlet,wall:performance.now()});return Reflect.apply(emit,this,[e])};
   Board.prototype.draw=function(dt,...args){const result=Reflect.apply(draw,this,[dt,...args]),g=this.game,q=g.s.towers[i];if(q?.type==='keel'&&g.s.mode==='sail')keelOutlets(g,i,q).forEach((p,j)=>{
    const f=q.crest?.[j];if(!Number.isFinite(f?.cursor)||frames.length>=24||frames.some(x=>x.outlet===j&&x.cursor===f.cursor))return;
    frames.push({tick:g.s.tick,outlet:j,cursor:f.cursor,start:p.start,end:p.end,point:sampleChannel(g.level.routes[p.lane],f.cursor),image:frames.filter(x=>x.outlet===j).length<2?this.canvas.toDataURL('image/png'):null})
   });return result}
  },i);
  await t.act('start');await t.p.waitForFunction(()=>window.cadenceQA.events.length>=1&&window.cadenceQA.frames.length>=1,null,{timeout:45000});
  await t.screenshot('crest',true);
  await t.p.waitForFunction(()=>window.cadenceQA.events.some((e,i,a)=>a.slice(0,i).some(z=>z.outlet===e.outlet)),null,{timeout:80000});
  const proof=await t.p.evaluate(()=>window.cadenceQA);for(const [j,e]of proof.events.entries()){const prior=proof.events.slice(0,j).findLast(z=>z.outlet===e.outlet);if(prior)assert(e.tick-prior.tick>=54)}
  assert(proof.frames.every(f=>f.cursor>f.start&&f.cursor<=f.end));for(const [n,f]of proof.frames.entries()){if(f.image)writeFileSync('test-results/keel-cadence-'+mode+'-native-crest-'+n+'.png',Buffer.from(f.image.split(',')[1],'base64'));delete f.image}rows.push({mode,size,stats,proof});await context.close();
 }
 // A blocked hypothetical purchase during combat describes its next
 // possible fresh tower, not an actual old active crest's saved cadence.
 for(const[mode,wave,size]of [['classic',12,{width:390,height:844}],['surge',23,{width:568,height:320}],['tempest',33,{width:320,height:568}]]){
  const ctx=await browser.newContext(options(size)),t=await watchPage(ctx,session.url,'keel-preview-fresh-'+mode);
  const g=currentCheckpoint(22,wave,mode,null,false).game;
  const i=g.s.towers.findIndex((v,i)=>!v&&keelOutlets(g,i,{grade:0}).length);assert(i>=0);
  const site='[data-id="'+i+'"]',key=runKey(22,mode,false,g.s.scoreRevision,g.s.layout);
  const read=()=>t.state(22,mode,false,3),preview=()=>t.p.locator('#buildCard').innerText();
  await openWatch(t,clone(g.s),{pauseEdit:false,speed:3,autoNext:false});
  if(await t.button('trayClose').count())await t.act('trayClose');
  await t.act('site',site);await t.act('pick','[data-type="keel"]');
  const planning=await preview();assert.match(planning,/4.00s recovery/);assert.equal(await t.button('build').count(),1);assert.equal((await read()).towers[i],null);await t.screenshot('planning',true);
  await t.act('cancel');await t.act('start');await t.button('ring').waitFor();await t.act('site',site);await t.act('pick','[data-type="keel"]');
  const blocked=await preview();assert.match(blocked,/4.00s recovery/);assert.match(blocked,/Build Keel between waves/);assert.equal(await t.button('build').count(),0);assert.equal((await read()).towers[i],null);await t.screenshot('blocked',true);
  await t.p.waitForFunction(k=>JSON.parse(localStorage.getItem(k))?.state?.mode==='plan',key,{timeout:55000});
  const settled=await preview();assert.match(settled,/4.00s recovery/);const purse=await t.money();await t.act('build');assert.equal(await t.money(),purse-235);
  await t.act('site',site);let placed=await t.p.locator('#towerWorkshop').innerText();assert.match(placed,/123 damage/);assert.match(placed,/4.00s recovery/);await t.screenshot('placed-rank1',true);
  await t.act('cancel');await t.act('start');await t.button('ring').waitFor();await t.act('site',site);const active=await t.p.locator('#towerWorkshop').innerText();assert.match(active,/123 damage/);assert.match(active,/4.00s recovery/);assert.equal((await read()).towers[i].keelCadenceV1,1);await t.screenshot('active-rank1',true);t.noErrors();
  rows.push({prospective:true,mode,size,planning,blocked,settled,placed,active,purse});await ctx.close();
 }
 // Actual older active snapshot, no new-wave marker, remains old 3.60 sec and old damage.
 const context=await browser.newContext(options({width:390,height:844})),t=await watchPage(context,session.url,'keel-cadence-old-tempest');
 const old=fixture.rows.find(x=>x.mode==='tempest'&&x.grade===5);assert(old);
 const legacy=clone(old.snapshot);legacy.runId='cadence-legacy-native';await openWatch(t,legacy,{pauseEdit:false,speed:1,reduced:true,autoNext:false});
 await t.act('resume');await t.act('site','[data-id="'+old.i+'"]');const text=await t.p.locator('#towerWorkshop').innerText();assert.match(text,/755 damage/);assert.match(text,/3.60s recovery/);await t.screenshot('restored',true);rows.push({old:true,text});await context.close();

 // Actual re-authored Ferry final: forecast both gates before choosing, cycle
 // manual options through both active lanes, freeze selected outlet in combat.
 const fctx=await browser.newContext(options({width:390,height:844})),ft=await watchPage(fctx,session.url,'keel-cadence-ferry-pursuit');
 const f=currentCheckpoint(4,38,'tempest').game;for(const[i,t]of f.s.towers.entries())if(t)assert(f.sell(i));
 let fi=-1;for(let i=0;i<f.s.towers.length;i++){if(!f.build(i,'keel'))continue;for(const b of [0,0,0])assert(f.upgrade(i,b));if(new Set(keelChoices(f,i,f.s.towers[i]).map(a=>a.lane)).size===2){fi=i;break}assert(f.sell(i))}assert(fi>=0);
 await openWatch(ft,clone(f.s),{pauseEdit:false,speed:1,reduced:true,autoNext:false});
 await ft.act('forecast');assert.match(await ft.p.locator('#sheet').innerText(),/Both gates open/);await ft.screenshot('forecast-two-gates',true);await ft.act('dismiss');
 await ft.act('site','[data-id="'+fi+'"]');const lanes=new Set;
 for(let j=0;j<keelChoices(f,fi,f.s.towers[fi]).length;j++){
  await ft.act('turn');const state=await ft.state(f.s.id,'tempest',false,3),a=state.towers[fi].keelAim;if(a)lanes.add(a.lane)
 }
 assert.deepEqual([...lanes].sort(),[0,1]);await ft.screenshot('manual-two-gates',true);await ft.act('cancel');await ft.act('start');
 await ft.p.waitForTimeout(1500);await ft.act('pause');const live=await ft.state(4,'tempest',false,3);assert.equal(live.pressureV2,1);assert.equal(live.towers[fi].keelCadenceV1,1);assert.deepEqual(Game.restore(live).s,live);
 rows.push({ferry:true,lanes:[...lanes],wave:live.wave+1,profile:live.pressureV2});await fctx.close();
 writeFileSync('test-results/keel-cadence-native-'+engine+'.json',JSON.stringify(rows,null,2)+'\n');
 console.log('passed exact native cadence',engine,rows.length)
}finally{await browser.close();await new Promise(r=>session.server.close(r))}

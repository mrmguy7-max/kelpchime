import assert from 'node:assert/strict';
import {Game} from '../docs/game.js';
import {loadWatch,openWatch} from './scenario.mjs';
import {fits} from './controls.mjs';

// Seed two geometrically valid, previously offered wires just as an old
// version would save them, then exercise the player-visible controls.
export async function loomPostControls(t,capture=async()=>{}){
 const game=new Game(2,undefined,'classic',{layout:null}),i=5;
 game.s.runId='loom-post-controls';game.s.money=432;
 assert(game.build(i,'loom')&&game.upgrade(i)&&game.upgrade(i,1)&&game.upgrade(i,1));
 game.s.towers[i].link=7;
 await openWatch(t,game.s,{pauseEdit:false});
 await t.site(6);
 assert.match(await t.button('turn').getAttribute('aria-label'),/^Saved Post 8 · 2 crossings · Change post/);
 assert.match(await t.p.locator('#commands').innerText(),/111 base cut · 4 posts/);
 await fits(t,'old Iron Narrows tether');await capture('saved');
 const choices=[],painted=await t.p.evaluateHandle(()=>{
  const rows=[],old=CanvasRenderingContext2D.prototype.fillText;
  CanvasRenderingContext2D.prototype.fillText=function(text,x,y,...rest){
   if(this.canvas.id==='board'&&/^\+?\d+\*?$/.test(text))rows.push([text,x,y]);
   return old.call(this,text,x,y,...rest)
  };
  return {rows,reset:()=>{CanvasRenderingContext2D.prototype.fillText=old}}
 });
 try{for(let n=0;n<4;n++){
  await painted.evaluate(r=>r.rows.length=0);
  await t.act('turn');
  const post=(await t.state(2)).towers[i].link+1;choices.push(post);
  if(post===7)await t.p.waitForFunction(({rows})=>rows.slice(-3).map(x=>x[0]).join() === '1,2*,+3',painted);
  if(post===1)await t.p.waitForFunction(({rows})=>rows.some(([label,x])=>label==='+2'&&x>107&&x<108),painted);
 }}finally{await painted.evaluate(r=>r.reset());await painted.dispose()}
 assert.deepEqual(choices,[5,7,1,4]);
 await fits(t,'new Iron Narrows tether');await capture('distinct');
 await t.act('cancel');await t.act('start');
 await t.site(6);
 await t.act('turn');assert.equal((await t.state(2)).towers[i].link+1,5);
 assert.match(await t.p.locator('#hud .kicker').innerText(),/Wave /i);
 await capture('active');
 const arch=new Game(22,undefined,'classic',{layout:null}),site=6;arch.s.runId='loom-only-one';arch.s.money=432;
 assert(arch.build(site,'loom'));
 arch.s.towers[site].link=8;
 await openWatch(t,arch.s);
 await t.site(7);
 assert.match(await t.button('turn').getAttribute('aria-label'),/^Saved Post 9.*Change post/);
 assert(await t.button('turn').isEnabled());
 await t.act('turn');assert.equal((await t.state(22)).towers[site].link+1,8);
 assert(await t.button('turn').isDisabled());
 await fits(t,'only fresh Countercurrent tether');
 await t.act('cancel');await t.site(4);
 await t.button('pick','[data-type="loom"]').scrollIntoViewIfNeeded();
 await t.act('pick','[data-type="loom"]');
 assert.match(await t.button('turn').getAttribute('aria-label'),/^Post 3/);
 await t.act('build');assert.equal((await t.state(22)).towers[3].link+1,3);
 // The old calibrated labels above are intentionally literal. On the new
 // route, exercise the same UI against a legal current-geometry tether.
 const latest=new Game(2);latest.s.runId='loom-latest-controls';latest.s.money=432;
 assert(latest.s.layout);assert(latest.build(i,'loom')&&latest.upgrade(i)&&latest.upgrade(i,1)&&latest.upgrade(i,1));
 const offered=latest.options(i,latest.s.towers[i]);
 assert(offered.length>=2);
 await loadWatch(t,latest.s,{pauseEdit:false});await t.act('chart');
 await t.act('island','[data-id="2"]');await t.act('sail','[data-course="tall"]');
 await t.p.locator('#seabed').waitFor({state:'hidden'});
 await t.site(i+1);
 for(let n=0;n<offered.length;n++){
   const before=(await t.state(2)).towers[i].link;
   const next=offered[(offered.findIndex(p=>p.key===before)+1)%offered.length];
   assert.match(await t.button('turn').getAttribute('aria-label'),/Change post/);
   await t.act('turn');
   assert.equal((await t.state(2)).towers[i].link,next.key);
 }
 await fits(t,'updated Iron Narrows tether');await capture('updated');
 t.noErrors();
 return {choices,savedLongRetarget:true,soleChoice8:true,activeRetarget:true,freshDefault3:true}
}

export async function loomPaint(page){
 const observations=await page.evaluate(async()=>{
  const {Game}=await import('./game.js'),{gesture,enqueue}=await import('./wake.js');
  const canvas=document.createElement('canvas');canvas.width=420;canvas.height=450;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  const shots=[],g=new Game(2,e=>{if(e.kind==='shot')shots.push(e)}),i=5;
  g.s.money=432;g.build(i,'loom');g.upgrade(i);g.upgrade(i,1);g.upgrade(i,1);g.turn(i,4);
  const {end,crossings}=g.bearing(i), [first,second]=crossings, origin=g.level.pads[i];
  const colorAt=(x,y,r=1)=>ctx.getImageData(Math.round(x)-r,Math.round(y)-r,2*r+1,2*r+1).data
    .some((v,k)=>k%4===3&&v>25);
  const wire=()=>[.08,.23,.76,.94].map(u=>colorAt(origin.x+(end.x-origin.x)*u,origin.y+(end.y-origin.y)*u));
  const add=(cross,delta=0)=>{
   const e=g.spawn('h',cross.lane,cross.d+delta-.2);
   e.high=e.d=cross.d+delta+.3;return e
  };
  const fire=()=>{g.fire(g.s.towers[i],i,g.s.enemies);return shots.at(-1)};
  const paint=(e,motion,age=.053)=>{
   ctx.clearRect(0,0,canvas.width,canvas.height);
   const queued=[];enqueue(queued,e);gesture(ctx,{...queued[0],age},g.level,motion,true)
  };
  const rows=[];
  for(const motion of [true,false]){
   g.s.enemies=[];
   const firstTarget=add(first),secondTarget=add(second);
   add(first);add(second); // Four primaries force the follow-up past the old cap.
   const trailing=add(first,28),mixed=fire();
   const saveMixed=JSON.stringify(g.s);
   paint(mixed,motion);
   const primaryPainted=mixed.targets.slice(0,4).every(p=>colorAt(p.x,p.y,4));
   const follow=mixed.targets.find(p=>p.id===trailing.id);
   const both=wire().every(Boolean)&&primaryPainted&&colorAt(follow.x,follow.y,10);
   g.s.enemies=[];
   const solo=add(first,28),single=fire();
   paint(single,motion);
   const noNewWire=wire().every(x=>!x);
   const localMark=colorAt(single.targets[0].x,single.targets[0].y,10);
   paint(single,motion,single.type==='loom'?.24:9);
   const expired=!colorAt(single.targets[0].x,single.targets[0].y,12)&&wire().every(x=>!x);
   rows.push({motion,both,noNewWire,localMark,expired,single:single.follow?.[0]===solo.id,
      mixed:JSON.stringify(mixed.follow)===JSON.stringify([trailing.id]),
      primary:mixed.targets.some(p=>p.id===firstTarget.id)&&mixed.targets.some(p=>p.id===secondTarget.id),
      noSavedTag:!saveMixed.includes('"follow"')});
  }
  return rows;
 });
 for(const {motion,...result} of observations)
   for(const [key,value] of Object.entries(result))assert(value,`Loom actual canvas ${key}, motion=${motion}`);
 return observations
}

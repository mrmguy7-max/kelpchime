import assert from 'node:assert/strict';
import {mkdir,readFile} from 'node:fs/promises';
import {serve} from '../tools/serve.mjs';
import {launch,contextFor,watchPage,phone,compact,desktop} from './ui.mjs';
import {checkpoint,clone} from './scenario.mjs';
import {orders} from './plans.mjs';
import {levels,levelFor} from '../docs/levels.js';
import {normalScore} from '../docs/scores.js';
import {appearanceKey} from '../docs/trophy-reward.private.js';
import {KEY,runKey} from '../docs/storage.js';
import {accessibility,fits} from './controls.mjs';

const {server,url}=await serve(),b=await launch(),out='test-results/mastery';
await mkdir(out,{recursive:true});
const chart=()=>({stars:Array(24).fill(3),last:0,passage:{version:1,through:null}});
const keeper=()=>({schema:3,selected:'classic',prefs:{muted:true,reduced:true,still:true,speed:3},
 charts:{classic:chart(),surge:chart(),tempest:chart()}});
const trophy=t=>t.p.getByRole('dialog',{name:'Trophy Chart'});
const panel=t=>t.panel('masters');
const seed=t=>t.p.evaluate(()=>Object.entries(localStorage).sort());
const shot=(t,name)=>t.p.screenshot({path:out+'/'+name+'.png',animations:'disabled'});
const settled=t=>t.p.locator('#seabed').waitFor({state:'hidden'});
const press=(t,e)=>e[t.touch?'tap':'click']();
const open=async t=>{await press(t,t.p.locator('[data-trophy-open]:visible'));await trophy(t).waitFor()};
async function context(size,data,extra={},audio=false){
 const c=await contextFor(b,size,size.width<900);
 if(audio)await c.addInitScript(()=>{
  window.masterNotes=[];
  const create=AudioContext.prototype.createOscillator;
  AudioContext.prototype.createOscillator=function(){
   const voice=create.call(this),frequency=voice.frequency,set=frequency.setValueAtTime;
   frequency.setValueAtTime=function(hz,at){window.masterNotes.push([hz,at]);return set.call(this,hz,at)};
   return voice
  }
 });
 await c.addInitScript(([key,keeper,others])=>{
  if(!localStorage.getItem(key)){localStorage.setItem(key,JSON.stringify(keeper));for(const [k,v] of Object.entries(others))localStorage.setItem(k,v)}
 },[KEY,data,extra]);
 const t=await watchPage(c,url,'mastery-'+size.width);
 await t.offlineReady();await c.setOffline(true);await t.p.reload();await t.ready();
 return {c,t}
}
async function locked(){
 const data=keeper();data.charts.classic.stars[0]=2;
 const {c,t}=await context(compact,data,{[appearanceKey]:'keeper-bell'});
 try{
  await open(t);const d=trophy(t);
  const card=d.getByRole('region',{name:'Keeper of the Four Seas reward'});
  assert.match(await card.innerText(),/215 \/ 216 ranked stars earned · Locked/);
  assert.equal(await card.locator('button').count(),0);
  assert.equal(await d.locator('[data-bell=keeper-bell]').count(),0);
  assert.deepEqual(await t.p.evaluate(async()=>{
   const m=await import('/kelpchime/trophy-reward.private.js');
   return [m.bellChoice(localStorage),m.chooseBell(localStorage,'keeper-bell')];
  }),['original',false]);
  assert(await t.p.evaluate(()=>document.dispatchEvent(new CustomEvent('trophy-master',{cancelable:true}))));
  assert.equal(await panel(t).count(),0);
  await card.scrollIntoViewIfNeeded();await accessibility(t,'215-star Mastery');
  await shot(t,'01-215-locked');
  t.noErrors();
 }finally{await c.close()}
}
async function earned(){
 const data=keeper();data.charts.classic.stars[0]=2;
 const selected='classic',revision=normalScore(selected);
 assert.equal(revision,3);
 const target=levelFor(0,selected,revision);
 const results=JSON.parse(await readFile(new URL('./score3-shore-surface-plans.json',import.meta.url),'utf8'));
 const roster=orders(0,selected,results['0/classic'],target.layout);
 const {game:g}=checkpoint(0,target.waves.length,selected,roster,true,target.layout,revision);
 assert.equal(g.s.scoreRevision,3);
 g.s.runId='legitimate-last-perfect-star';assert(g.start());
 const trail=[];
 while(g.s.mode==='sail'){trail.push(clone(g.s));g.step()}
 assert.equal(g.s.mode,'won');assert.equal(g.s.life,g.maxLife);
 const state=trail.at(-13),key=runKey(0,selected,false,revision,state.layout);
 const {c,t}=await context(phone,data,{[key]:JSON.stringify({schema:state.layout?4:3,state}),'separate-app':'retained'});
 try{
  await t.act('go');await t.panel('pause').waitFor();await t.act('resume');
  const rank=t.panel('report');await rank.locator('[data-mastery-victory]').waitFor();
  assert.match(await rank.innerText(),/Keeper of the Four Seas earned/);
  const paid=JSON.parse(await t.p.evaluate(k=>localStorage.getItem(k),KEY)).charts.classic.coastScore.coastWins[0];
  assert.equal(paid.runId,state.runId);
  assert.equal(paid.receipt.wave,target.waves.length);
  assert.equal(paid.receipt.award,target.waves.at(-1).pay??target.stipend);
  assert.equal(paid.receipt.balance,g.s.money);
  assert.ok(paid.receipt.award>0 && paid.receipt.bounty>0);
  await shot(t,'02-earned-actual-ranked-victory');
  await t.act('chart');
  await open(t);const d=trophy(t);
  const mastery=d.getByRole('region',{name:'Keeper of the Four Seas reward'});
  assert.match(await mastery.innerText(),/216 \/ 216 ranked stars earned · Unlocked/);
  const before=await seed(t);
  await mastery.getByRole('button',{name:'Keeper Bell',exact:true}).tap();
  assert.match(await mastery.getByRole('status').innerText(),/Keeper Bell selected/);
  assert.deepEqual(await seed(t),[...before,[appearanceKey,'keeper-bell']].sort());
  const retained=await seed(t);
  await shot(t,'03-keeper-bell-selected');
  await mastery.getByRole('button',{name:/^Set up a Master/}).tap();
  const setup=panel(t);await setup.waitFor();
  assert.equal(await d.count(),0);
  await setup.getByLabel('Island').selectOption('17');
  await setup.getByLabel('Difficulty').selectOption('tempest');
  const range=setup.getByRole('slider');
  assert.equal(await range.getAttribute('max'),String(levelFor(17,'tempest',normalScore('tempest')).waves.length));
  await setup.getByLabel('Difficulty').selectOption('classic');
  await setup.getByLabel('Island').selectOption('0');
  assert.equal(await range.getAttribute('max'),String(levelFor(0,'classic',normalScore('classic')).waves.length));
  await range.press('Home');await range.press('ArrowRight');
  assert.equal(await range.inputValue(),'2');assert.equal(await setup.locator('#masterValue').innerText(),'2');
  await accessibility(t,'Watch setup');await fits(t,'Watch setup');
  await shot(t,'04-master-watch-setup');
  await t.act('takeMaster');await settled(t);
  assert.match(await t.p.locator('#hud .kicker').innerText(),/Master’s Watch · W1/i);
  assert.equal(await t.autoChoice().count(),0);
  await t.issue(['build',1,'dart']);await t.issue(['build',2,'bomb']);
  await t.act('start');
  await t.panel('intermission').getByText('Wave 1 defended',{exact:true}).waitFor({timeout:50000});
  await t.act('dismiss','.primary');
  assert.match(await t.button('start').innerText(),/Wave 2/i);
  await t.act('start');
  await t.panel('result').getByText('Master’s Watch cleared',{exact:true}).waitFor({timeout:50000});
  assert.equal(await t.button('start').count(),0);
  assert.match(await t.panel('result').innerText(),/No campaign rewards or changes to campaign saves/);
  await shot(t,'05-full-custom-result');
  await t.act('home');await t.ready();assert.deepEqual(await seed(t),retained);
  assert.equal(await t.p.evaluate(()=>document.activeElement?.dataset.trophyOpen),'home');
  await t.p.reload();await t.ready();await t.offlineReady();
  assert.deepEqual(await seed(t),retained);
  await open(t);assert.equal(await trophy(t).getByRole('button',{name:'Keeper Bell',exact:true}).getAttribute('aria-pressed'),'true');
  await t.p.keyboard.press('Escape');
  await t.act('settings');await t.act('resetProgress');await t.act('confirmProgressReset');
  await t.p.getByText('Progress reset. Your settings are unchanged.',{exact:true}).waitFor();
  await open(t);assert.equal(await trophy(t).locator('[data-mastery=locked]').count(),1);
  assert.equal(await trophy(t).locator('[data-master-open]').count(),0);
  assert.equal(await t.p.evaluate(k=>localStorage.getItem(k),appearanceKey),null);
  assert.equal(await t.p.evaluate(()=>localStorage.getItem('separate-app')),'retained');
  t.noErrors();
 }finally{await c.close()}
}
async function setup(t,id,mode){
 await open(t);
 const card=trophy(t).getByRole('region',{name:'Keeper of the Four Seas reward'});
 assert.match(await card.innerText(),/216 \/ 216 ranked stars earned · Unlocked/);
 await press(t,card.getByRole('button',{name:/^Set up a Master/}));
 const d=panel(t);await d.waitFor();
 await d.getByLabel('Island').selectOption(String(id));
 await d.getByLabel('Difficulty').selectOption(mode);
 return d
}
async function boardFrame(t,id){
 await t.p.locator('#battle:not([hidden]) #board').waitFor();await settled(t);
 assert.equal(await t.p.locator('#hud h2').innerText(),levels[id].name);
 return t.p.locator('#board').evaluate(c=>({url:c.toDataURL(),width:c.width,height:c.height,
  spots:[...document.querySelectorAll('#posts button')].map(e=>e.style.cssText)}))
}
async function bellFrames(){
 const samples=[[0,compact],[3,phone],[8,phone],[22,phone],[23,compact],[17,{width:740,height:360}]];
 for(const [id,size] of samples){
  const data=keeper(),{c,t}=await context(size,data);
  try{
   await setup(t,id,'tempest');await t.act('takeMaster');const original=await boardFrame(t,id);
   await t.act('pause');await t.act('home');await t.ready();await open(t);
   const card=trophy(t).getByRole('region',{name:'Keeper of the Four Seas reward'});
   await press(t,card.getByRole('button',{name:'Keeper Bell',exact:true}));
   await press(t,card.getByRole('button',{name:/^Set up a Master/}));
   const d=panel(t);await d.waitFor();
   await d.getByLabel('Island').selectOption(String(id));await d.getByLabel('Difficulty').selectOption('tempest');
   await t.act('takeMaster');const keeper=await boardFrame(t,id);
   assert.deepEqual([keeper.width,keeper.height,keeper.spots],[original.width,original.height,original.spots]);
   const delta=await t.p.evaluate(async({original,keeper,id})=>{
    const {levelFor}=await import('/kelpchime/levels.js'),{normalScore}=await import('/kelpchime/scores.js');
    const {gatesFor}=await import('/kelpchime/ports.js');
    const l=levelFor(id,'tempest',normalScore('tempest')),ports=gatesFor(l);
    const board=document.getElementById('board'),br=board.getBoundingClientRect();
    const sites=[...document.querySelectorAll('#posts button')].map(n=>{
     const r=n.getBoundingClientRect();return {x:(r.left+r.right)/2-br.left,y:(r.top+r.bottom)/2-br.top};
    });
    const j=l.pads.findIndex((p,i)=>i>0&&Math.abs(p.x-l.pads[0].x)>40);
    const z=(sites[j].x-sites[0].x)/(l.pads[j].x-l.pads[0].x),dx=sites[0].x-z*l.pads[0].x,dy=sites[0].y-z*l.pads[0].y;
    function rectFor(g){const x=(dx+g.x*z)*board.width/br.width,y=(dy+g.y*z)*board.height/br.height;
     const w=18*g.sx*z*board.width/br.width,h=g.sy*z*board.height/br.height;
     return {x0:x-w-2,x1:x+w+2,y0:y-30*h-2,y1:y+8*h+2,pixels:0}}
    const bounds=ports.map(rectFor);
    async function read(frame){
     const img=new Image();img.src=frame.url;await img.decode();
     const c=document.createElement('canvas');c.width=frame.width;c.height=frame.height;
     const ctx=c.getContext('2d');ctx.drawImage(img,0,0);return ctx.getImageData(0,0,c.width,c.height).data
    }
    const [a,b]=await Promise.all([read(original),read(keeper)]);
    let escaped=0;
    for(let i=0;i<a.length;i+=4)if(a[i]!==b[i]||a[i+1]!==b[i+1]||a[i+2]!==b[i+2]){
     const x=(i/4)%board.width,y=Math.floor(i/(4*board.width));
     const q=bounds.find(B=>x>=B.x0&&x<=B.x1&&y>=B.y0&&y<=B.y1);
     if(q)q.pixels++;else escaped++
    }
    return {ports:bounds.map(p=>p.pixels),escaped}
   },{original,keeper,id});
   assert(delta.ports.length&&delta.ports.every(px=>px>22)&&delta.escaped===0,JSON.stringify({id,...delta}));
   if ([3,8,22].includes(id))await shot(t,'06-keeper-board-'+id);
   t.noErrors();
   console.log('Keeper actual frame',id,size.width,delta.ports.join('/'),'changed only real painted Bell faces');
  }finally{await c.close()}
 }
}
async function bellSound(){
 for(const skin of ['original','keeper-bell']){
  const data=keeper();data.prefs={...data.prefs,muted:false,music:false,sfxVolume:70,speed:1};
  const {c,t}=await context(phone,data,skin==='original'?{}:{[appearanceKey]:skin},true);
  try{
   await setup(t,0,'classic');await t.act('takeMaster');await settled(t);
   await t.act('start');await t.act('launch');
   const bell=t.button('ring');await bell.waitFor();
   await t.p.waitForFunction(()=>document.querySelector('#battle button[data-do=ring]:not(:disabled)'));
   await t.p.evaluate(()=>window.masterNotes.length=0);
   await press(t,bell);
   const notes=await t.p.evaluate(()=>window.masterNotes);
   const signature=skin==='original'?[62,74,81,87.5]:[55,67,74];
   const rounded=notes.map(([hz])=>Math.round((69+12*Math.log2(hz/440))*10)/10);
   assert(rounded.some((_,i)=>signature.every((note,j)=>rounded[i+j]===note)),JSON.stringify({skin,rounded}));
   assert.match(await t.p.locator('#announce').innerText(),/Ring Bell|out of charges/i);
   t.noErrors();
  }finally{await c.close()}
 }
 console.log('Actual trusted Ring Bell launches different Web Audio notes with selected earned skin; default Bell remains original.');
}
async function lossAndReplay(){
 const data=keeper(),{c,t}=await context(phone,data);
 try{
  const retained=await seed(t),d=await setup(t,13,'classic');
  await d.getByRole('slider').press('Home');
  await t.act('takeMaster');await settled(t);
  assert.equal(await t.life(),levelFor(13,'classic',normalScore('classic')).hearts);
  await t.act('start');await t.act('launch');
  const report=t.panel('result');
  await report.getByRole('heading',{name:'Bell tower breached'}).waitFor({timeout:55000});
  assert.match(await report.innerText(),/Master’s Watch/i);
  await report.getByRole('button',{name:'Replay this challenge',exact:true}).tap();await settled(t);
  assert.equal(await t.p.locator('#hud h2').innerText(),levels[13].name);
  assert.match(await t.button('start').innerText(),/Wave 1/i);
  await t.act('pause');await t.act('home');await t.ready();
  assert.deepEqual(await seed(t),retained);
  t.noErrors();
 }finally{await c.close()}
 console.log('A real unranked loss, exact challenge replay and quit leave all ranked and appearance bytes untouched.');
}
async function setupSizes(){
 for(const size of [compact,{width:568,height:320},desktop]){
  const {c,t}=await context(size,keeper());
  try{
   const d=await setup(t,17,'tempest');
   await d.getByRole('slider').press('End');
   assert.equal(await d.getByRole('slider').inputValue(),String(levelFor(17,'tempest',normalScore('tempest')).waves.length));
   const stats=await d.evaluate(e=>[...e.querySelectorAll('button,select,input')].map(x=>{
    const r=x.getBoundingClientRect();return [r.x,r.right,r.width,r.height]
   }));
   for(const [l,r,w,h] of stats){assert(l>=-1&&r<=size.width+1);assert(w>=43.9&&h>=43.9)}
   await fits(t,'Master Setup across widths');await accessibility(t,'Master Setup across widths');
   if(size.width===568){await d.getByRole('button',{name:/^Start Master/}).scrollIntoViewIfNeeded();await shot(t,'07-masters-watch-short-landscape')}
   await t.p.keyboard.press('Escape');assert.equal(await panel(t).count(),0);
   assert.equal(await t.p.evaluate(()=>document.activeElement?.dataset.trophyOpen),'home','Returning from the setup should focus Trophies');
  }finally{await c.close()}
 }
 console.log('Compact portrait, short landscape and desktop Master’s Watch menus fit; native selection, keyboard and focus return passed.');
}
try{await locked();console.log('215 genuine stars lock the trophy, direct entry and appearance.');
 await earned();console.log('Genuine 216th ranked star, optional cosmetic and two complete unranked waves passed offline without save writes; Reset clears the reward.');
 await setupSizes();await bellFrames();await bellSound();await lossAndReplay();}
finally{await b.close();server.close()}

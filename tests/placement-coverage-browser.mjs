import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {launch,contextFor,watchPage} from './ui.mjs';
import {openWatch,currentCheckpoint,clone} from './scenario.mjs';
import {serve} from '../tools/serve.mjs';
import {revealWorkshop,workshopGlyphs,stickyWorkshop} from './workshop-native.mjs';
import {Game} from '../docs/game.js';
import {levels} from '../docs/levels.js';
import {gear} from '../docs/catalog.js';
import {normalScore} from '../docs/scores.js';
import {keelBuy,keelOutlets} from '../docs/keel.js';

const engine=process.argv[2]||'chromium',dir=resolve('test-results/coverage-'+engine),report=[];
const witnesses=[[19,10,'kelp','II'],[3,1,'kelp','III'],[8,3,'kelp','II'],[8,3,'kiln','II'],[22,2,'kelp','II'],[17,5,'kelp','II'],[17,5,'kiln','II']];
await mkdir(dir,{recursive:true});
let host,browser;
const box=async(node,names)=>node.evaluate((el,label)=>{
 const parts=[el,...el.querySelectorAll('.coins')].slice(0,2);
 function measure(part){
  const r=part.getBoundingClientRect();
  const line=document.createRange();line.selectNodeContents(part);
  const text=[...line.getClientRects()].filter(l=>l.width>1&&l.height>1);
  let left=0,right=innerWidth,top=0,bottom=innerHeight;
  for(let parent=part.parentElement;parent;parent=parent.parentElement){
   const c=getComputedStyle(parent),r=parent.getBoundingClientRect();
   if(/auto|scroll|hidden|clip/.test(c.overflowX)){left=Math.max(left,r.left);right=Math.min(right,r.right)}
   if(/auto|scroll|hidden|clip/.test(c.overflowY)){top=Math.max(top,r.top);bottom=Math.min(bottom,r.bottom)}
  }
  const fits=r.width>1&&r.height>1&&text.length>0&&text.every(x=>x.left>=left-1&&x.right<=right+1&&x.top>=top-1&&x.bottom<=bottom+1);
  const onScreen=r.left>=left-1&&r.right<=right+1&&r.top>=top-1&&r.bottom<=bottom+1;
  const hit=part.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
  return {fits,onScreen,hit,w:r.width,h:r.height,top:r.top,bottom:r.bottom,text:part.innerText.trim(),textRows:text.length}
 }
 return {label,measured:parts.map(measure)}
},names);
function check(rect,{button=false}={}){
 assert(rect.measured.every(m=>m.fits),JSON.stringify(rect));
 if(button){
  const touch=rect.measured[0];
  assert(touch.onScreen&&touch.hit&&touch.w>=43.9&&touch.h>=43.9,JSON.stringify(rect));
 }
 return rect
}
const site=i=>'[data-id="'+i+'"]',pick=k=>'[data-type="'+k+'"]';
const notice=t=>t.p.locator('#placeCoverage');
const capture=(t,name)=>t.p.screenshot({path:resolve(dir,name+'.png'),animations:'disabled'});
const fromStart=id=>new Game(id,undefined,'classic',{revision:normalScore('classic')});
async function placement(t,i,type){
 await t.act('site',site(i));await t.act('pick',pick(type));
}
async function warning(t,size) {
 for(const [id,i,type,first] of witnesses) {
  const g=fromStart(id),initial=g.s.money;
  g.s.runId='coverage-ui-'+id+'-'+type;
  await openWatch(t,clone(g.s),{pauseEdit:false});
  await placement(t,i,type);
  const before=await notice(t).innerText();
  assert.equal(before,'No route in reach. Rank '+first+' can reach.');
  const buy=t.button('build');
  await buy.scrollIntoViewIfNeeded();
  assert.equal(await buy.getAttribute('aria-describedby'),'placeCoverage');
  assert.match(await buy.innerText(),new RegExp('Build '+gear[type].name));
  assert.equal(await buy.getAttribute('data-price'),String(gear[type].cost));
  assert.equal(await buy.isEnabled(),true);
  assert.equal(await t.money(),initial);
  const boxes=[check(await box(notice(t),'warning')),check(await box(buy,'buy'),{button:true})];
  if((id===3||id===8&&type==='kiln')&&size.width<500)await capture(t,size.width+'-preview-'+id+'-'+type);
  if(id===3||type==='kiln'){
   await t.act('build');assert.equal(await t.money(),initial-gear[type].cost);
  }
  report.push({size,id,i,type,before,boxes});
 }
 // A quiet selected trap gate does not prohibit the spend, and cycling the
 // existing legal alternatives clears the information without changing cash.
 const g=fromStart(4),initial=g.s.money;g.s.runId='quiet-trap';
 await openWatch(t,clone(g.s),{pauseEdit:false});
 await placement(t,3,'urchin');
 assert.match(await notice(t).innerText(),/Trap gate not in this wave forecast/);
 assert.equal(await t.button('build').isEnabled(),true);
 for(let n=0;n<g.options(3,{type:'urchin',grade:0}).length&&await notice(t).count();n++)await t.act('turn');
 assert.equal(await notice(t).count(),0);
 assert.equal(await t.money(),initial);
 t.noErrors();
}
async function keel(t,size,branch){
 const g=currentCheckpoint(levels.find(l=>l.name==='Stormwall').id,30,'classic').game,i=4;
 for(const [j,tower] of g.s.towers.entries())if(tower)assert(g.sell(j));
 assert(keelBuy(g,i)&&g.s.money>=825);
 await openWatch(t,clone(g.s),{pauseEdit:false});
 await placement(t,i,'keel');
 assert.equal(await notice(t).innerText(),'1 outlet · A');
 await t.button('build').scrollIntoViewIfNeeded();
 check(await box(notice(t),'outlets before purchase'));check(await box(t.button('build'),'Keel price'),{button:true});
 const initial=await t.money();
 await t.act('build');assert.equal(await t.money(),initial-235);
 const purchase=(await t.state(g.s.id,g.s.difficulty,g.s.free,g.s.scoreRevision)).towers[i];
 assert.equal(purchase?.type,'keel');assert.equal(purchase.grade,0);
 // Buying intentionally clears the current selection. Reopen the actual
 // placed site before inspecting the fixed assignment and price.
 await t.act('site',site(i));
 const footer=t.p.locator('#towerWorkshop .keelDuty');
 await footer.waitFor({state:'visible'});
 assert.equal(await t.p.locator('.workshopBody .keelDuty').count(),0);
 const rows=[];
 for(const rank of [0,1,2,3]){
  const s=await t.state(g.s.id,g.s.difficulty,g.s.free,g.s.scoreRevision);
  const owned=s.towers[i];
  assert(owned?.type==='keel');
  const options=keelOutlets(g,i,owned).map(q=>q.lanes.map(n=>'ABC'[n]).join('+'));
  assert.equal(options.length,1);
  assert.match(await footer.innerText(),/1 outlet/);
  assert.ok((await footer.innerText()).includes('Gates '+options[0]));
  const upgrade=rank<3?t.button('upgrade','[data-id="'+(rank===0?0:branch)+'"]'):t.button('sell');
  const shown=rank===1?await t.button('upgrade').all():[upgrade];
  if(rank===1)assert.equal(shown.length,2);
  const name=size.width+'-keel-branch'+branch+'-rank'+(rank+1);
  const receipts=[];
  try{
   for(const b of shown){
    await revealWorkshop(b);
    const found=await box(b,'current price or sell action');
    receipts.push(found);check(found,{button:true});await workshopGlyphs(b);
   }
   if(rank===1){
    for(const [n,b] of shown.entries()){
     assert.equal(await b.getAttribute('data-price'),String(gear.keel.price[1]));
     assert.match(await b.innerText(),new RegExp(gear.keel.branches[n],'i'));
     assert.equal(await b.locator('small').textContent(),gear.keel.notes[n]);
    }
   }
  }catch(e){
   await capture(t,name+'-FAILED');
   await writeFile(resolve(dir,name+'-FAILED.json'),JSON.stringify(receipts,null,2));
   throw e
  }
  const price=receipts[rank===1?branch:0];
  const gate=check(await box(footer,'pinned assignment'));
  const body=t.p.locator('#towerWorkshop .workshopBody');
  assert.equal(await body.count(),1);
  if(rank===3||rank===1)await capture(t,size.width+'-keel-branch'+branch+'-rank'+(rank+1));
  if(rank<3){
   const amount=Number(await upgrade.getAttribute('data-price')),cash=await t.money();
   assert.equal(amount,gear.keel.price[rank]);
   await revealWorkshop(upgrade);await workshopGlyphs(upgrade);
   await upgrade.tap();assert.equal(await t.money(),cash-amount)
  }else{
   assert.ok(options[0].includes('A')&&options[0].includes('B')&&options[0].includes('C'),'one shared gate group');
   await stickyWorkshop(t.p);
   const state=await body.evaluate(e=>[e.scrollHeight,e.clientHeight]);
   if(state[0]>state[1]+1)await revealWorkshop(body.locator('.max'));
   assert.deepEqual(check(await box(footer,'assignment after body scroll')).measured[0].text,gate.measured[0].text)
  }
  rows.push({rank:rank+1,options,price,gate});
 }
 report.push({size,kind:'keel',branch,rows});t.noErrors();
}
try{
 host=await serve();browser=await launch(engine);
 for(const size of [{width:320,height:568},{width:390,height:844},{width:568,height:320}]){
  const c=await contextFor(browser,size,true);
  const offhost=[];
  try {
   const origin=new URL(host.url).origin;
   await c.route(/^https?:/,route=>{
    if(new URL(route.request().url()).origin===origin)return route.continue();
    offhost.push(new URL(route.request().url()).origin);return route.abort()
   });
   const t=await watchPage(c,host.url,'coverage-'+engine+'-'+size.width);
   await warning(t,size);
   for(const branch of [0,1])await keel(t,size,branch);
   assert.deepEqual(offhost,[]);t.noErrors()
  } finally {await c.close()}
 }
 console.log('Both Keel branches and all seven placement notices, three touch layouts: '+engine);
}finally{
 await writeFile(resolve(dir,'report.json'),JSON.stringify(report,null,2)+'\n');
 await browser?.close();host?.server.close()
}

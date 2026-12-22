import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {serve} from '../tools/serve.mjs';
import {launch,contextFor,watchPage} from './ui.mjs';
import {accessibility} from './controls.mjs';
import {chapters} from '../docs/navigation.js';
import {KEY} from '../docs/storage.js';
const {server,url}=await serve(),browser=await launch();
const dir='test-results/bonus-watches';
await mkdir(dir,{recursive:true});
function save(earned){
 const none=Array(24).fill(0),surge=none.slice(),tempest=none.slice();
 for(const id of chapters[0].ids.slice(0,earned===true?6:5))surge[id]=tempest[id]=1;
 for(const id of chapters.at(-1).ids)tempest[id]=3;
 if(!earned)tempest[17]=2;
 const passage={version:1,through:null};
 return JSON.stringify({schema:3,selected:'classic',prefs:{muted:true,still:true,reduced:true},charts:{
  classic:{stars:none,last:0,passage},surge:{stars:surge,last:0,passage},tempest:{stars:tempest,last:17,passage}
 }})
}
try{
 for(const [width,height] of [[320,568],[390,844],[768,1024],[1024,768]]){
  const c=await contextFor(browser,{width,height},true);
  await c.addInitScript(([key,data])=>{
   if(!localStorage.getItem(key))localStorage.setItem(key,data);
  },[KEY,save(false)]);
  const t=await watchPage(c,url,width+'×'+height),p=t.p;
  await t.offlineReady();await c.setOffline(true);await p.reload();await t.ready();
  const home=p.locator('#home:not([hidden])');
  assert.equal(await home.getByRole('button',{name:'Activities',exact:true}).count(),1);
  assert.equal(await home.locator('[data-key=autoNext],[data-key=pauseEdit]').count(),0);
  const entry=home.getByRole('button',{name:'Trophies',exact:true});
  const dialog=p.getByRole('dialog',{name:'Trophy Chart'});
  const bonus=dialog.getByRole('region',{name:'Bonus Watches',exact:true});
  const heading=bonus.getByRole('heading',{name:'Bonus Watches',exact:true});
  for(const earned of [false,true]){
   if(earned)await p.evaluate(([key,value])=>localStorage.setItem(key,value),[KEY,save(true)]);
   const prior=await p.evaluate(()=>Object.entries(localStorage).sort());
   await entry.tap();await bonus.waitFor();await heading.waitFor();
   const explanation=bonus.getByText('At sea, a watch is a crew’s shift on duty. Here, it’s a bonus wave you replay under special rules without changing your campaign progress.',{exact:true});
   assert.equal(await explanation.count(),1);
   assert.equal(await explanation.isVisible(),true);
   assert.equal(await explanation.evaluate(node=>node.previousElementSibling?.id),'bonus-challenge-title');
   assert.equal(await explanation.evaluate(node=>node.scrollWidth<=node.clientWidth+1),true,'definition clipped');
   assert.equal(await bonus.locator('button').evaluateAll(buttons=>buttons.every(n=>n.scrollWidth<=n.clientWidth+2&&n.scrollHeight<=n.clientHeight+2)),true,'challenge action clipped');
   assert.equal(await dialog.getByRole('heading',{name:'Earned Watches',exact:true}).count(),0);
   await bonus.scrollIntoViewIfNeeded();
   assert.equal(await heading.evaluate(node=>node.scrollWidth<=node.clientWidth+1),true,'heading clipped');
   assert.equal(await bonus.evaluate(node=>node.scrollWidth<=node.clientWidth+1),true,'section clipped');
   await accessibility(t,earned?'Bonus Watches unlocked':'Bonus Watches locked');
   if(earned){
    for(const name of [/^Surge Trial/,/^Tempest No Bell/,/^Lean Budget Watch/])assert.equal(await bonus.getByRole('button',{name}).count(),1);
   }else{
    assert.match(await bonus.innerText(),/Surge Trial: clear all six islands here on Surge\./i);
    assert.match(await bonus.innerText(),/Tempest No Bell: clear all six islands here on Tempest\./i);
    assert.equal(await bonus.locator('[data-reward-run]').count(),0);
   }
   assert.deepEqual(await p.evaluate(()=>Object.entries(localStorage).sort()),prior);
   if(width===320||width===768)await p.screenshot({path:dir+'/'+width+'-'+(earned?'earned':'locked')+'.png',animations:'disabled'});
   await p.keyboard.press('Escape');await dialog.waitFor({state:'hidden'});
   assert.equal(await p.evaluate(()=>document.activeElement.dataset.trophyOpen),'home');
  }
  await c.close();
  console.log(t.label+': visible and assistive “Bonus Watches” match, section fits, locked rules and individual challenges unchanged, full axe and offline proof.');
 }
}finally{await browser.close();server.close()}

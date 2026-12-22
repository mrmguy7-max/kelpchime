import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {serve} from '../tools/serve.mjs';
import {launch,contextFor,watchPage} from './ui.mjs';
import {accessibility} from './controls.mjs';
import {chapters} from '../docs/navigation.js';
import {KEY,runKey} from '../docs/storage.js';

const {server,url}=await serve(0),browser=await launch();
const skin='kelpchime.v3.appearance.bell',dir='test-results/trophy-hold';
await mkdir(dir,{recursive:true});
const ledger=(()=>{
 const classic=Array(24).fill(0),surge=classic.slice(),tempest=classic.slice();
 for(const m of chapters[0].ids)surge[m]=tempest[m]=1;
 for(const m of chapters.at(-1).ids)tempest[m]=3;
 for(let i=0;i<tempest.length;i++)if(!tempest[i])tempest[i]=1;
 const passage={version:1,through:null};
 return JSON.stringify({schema:3,selected:'classic',prefs:{muted:true,reduced:true,still:true,speed:1,pauseEdit:true},charts:{
  classic:{stars:classic,last:0,passage},surge:{stars:surge,last:0,passage},tempest:{stars:tempest,last:17,passage}
 }})
})();
const seed={[KEY]:ledger,[skin]:'abyss-crown',[runKey(12,'tempest',true)]:JSON.stringify({slotMarker:'keep bytes'}),'unrelated-local':'  keep  '};
async function context(viewport){
 const c=await contextFor(browser,viewport,true);
 await c.addInitScript(({seed,key})=>{
  if(!localStorage.getItem(key))for(const [k,v] of Object.entries(seed))localStorage.setItem(k,v);
  window.holdWrites=[];
  for(const method of ['setItem','removeItem','clear']){
   const call=Storage.prototype[method];
   Storage.prototype[method]=function(...args){
    if(this===localStorage)window.holdWrites.push([method,args[0]]);
    return call.apply(this,args)
   };
  }
 },{seed,key:KEY});
 return c;
}
const snap=p=>p.evaluate(()=>Object.entries(localStorage).sort());
const opener=p=>p.locator('#home:not([hidden]) [data-trophy-open="home"]');
const trophy=p=>p.getByRole('dialog',{name:'Trophy Chart'});
const headline=p=>p.locator('#hud .kicker');
const icon=p=>headline(p).locator('.watchHoldGlyph');
const word=p=>headline(p).locator('.watchHoldWords');
const board=p=>p.locator('#battle:not([hidden]) #board');
const watchModes=['Surge Trial','Tempest No Bell','Lean Budget Watch'];
async function layout(p){
 return p.evaluate(()=>{
  const head=document.querySelector('#hud .heading'),line=head.querySelector('.kicker'),title=head.querySelector('h2'),hearts=document.querySelector('#hud .life'),wallet=document.querySelector('#hud .wallet');
  const nodes=[...line.childNodes].filter(n=>n.nodeType===Node.TEXT_NODE||n.nodeType===Node.ELEMENT_NODE&&!n.matches('.sr')&&getComputedStyle(n).display!=='none')
  const parts=nodes.flatMap(n=>{
    if(n.nodeType===Node.ELEMENT_NODE)return [n.getBoundingClientRect()];
    const r=new Range();r.selectNodeContents(n);return [...r.getClientRects()]
  });
  const furthest=Math.max(...parts.map(r=>r.right));
  return {headingRight:head.getBoundingClientRect().right,textRight:furthest,heartsLeft:hearts.getBoundingClientRect().left,walletLeft:wallet.getBoundingClientRect().left,titleTop:title.getBoundingClientRect().top};
 });
}
function fits(rect,why){
 assert.ok(rect.textRight<=rect.headingRight+.51,why+' paints after heading: '+JSON.stringify(rect));
 assert.ok(rect.textRight<=Math.min(rect.heartsLeft,rect.walletLeft)+.51,why+' paints into resources: '+JSON.stringify(rect));
}
async function closeEdit(t){await t.act('cancel');}
async function hold(t,{label,screenshot=false,normal=false}={}){
 const p=t.p;
 await board(p).waitFor();
 await p.locator('#seabed').waitFor({state:'hidden'});
 await t.site(1);await t.act('pick','[data-type="dart"]');await t.act('build');
 if(await p.locator('#battle [data-do="cancel"]:visible').count())await closeEdit(t);
 await t.act('start');
 const confirm=p.locator('#sheet[open] [data-do="launch"]');
 if(await confirm.isVisible())await confirm.tap();
 const old=await layout(p);
 fits(old,t.label+' '+label+' active');
 for(const [num,type] of [[2,'empty pad'],[1,'built tower']]){
  await t.site(num);
  if(normal){
   assert.match(await headline(p).innerText(),/wave on hold/i);
   assert.equal(await icon(p).count(),0);
  }else{
   const a11y=await headline(p).ariaSnapshot();
   assert.match(a11y,new RegExp(label+' · W[24]','i'));
   assert.match(a11y,/wave on hold/i);
   const visibleIcon=await icon(p).isVisible(),visibleWord=await word(p).isVisible();
   assert.notEqual(visibleIcon,visibleWord,'exactly one Hold indicator should be visible on each layout');
   if(p.viewportSize().width===320&&label==='Lean Budget Watch')assert.equal(visibleIcon,true);
  }
  const paused=await layout(p);
  fits(paused,t.label+' '+label+' '+type);
  assert.ok(Math.abs(paused.titleTop-old.titleTop)<=.51,'title moved vertically while selecting: '+JSON.stringify({old,paused}));
  await accessibility(t,label+' held on '+type);
  if(screenshot&&type==='built tower')await p.screenshot({path:dir+'/'+p.viewportSize().width+'-'+label.replaceAll(' ','-')+'.png',animations:'disabled'});
  await closeEdit(t);
  assert.equal(await icon(p).count(),0);
  assert.doesNotMatch(await headline(p).ariaSnapshot(),/wave on hold/i);
 }
 await t.act('pause');await t.act('home');await opener(p).waitFor();
}
try{
 for(const viewport of [{width:320,height:568},{width:390,height:844}]){
  const c=await context(viewport),t=await watchPage(c,url,viewport.width+'×'+viewport.height),p=t.p;
  await t.offlineReady();await c.setOffline(true);await p.reload();await t.ready();
  const start=await snap(p);await p.evaluate(()=>holdWrites.length=0);
  for(const label of watchModes){
   await opener(p).tap();await trophy(p).getByRole('button',{name:new RegExp('^'+label)}).tap();
   await hold(t,{label,screenshot:label==='Lean Budget Watch'});
   assert.deepEqual(await snap(p),start);
   assert.deepEqual(await p.evaluate(()=>holdWrites),[]);
  }
  await t.act('go');await hold(t,{label:'Classic campaign',normal:true});
  const rank=await t.log();
  assert.equal(rank.stars[0],0);
  assert.equal(await p.evaluate(k=>localStorage.getItem(k),skin),'abyss-crown');
  await c.close();
  console.log(t.label+': live touch selecting empty and built pads passed three unranked watches and Classic; full accessible Hold meaning, no HUD overlap/reflow, WCAG axe, unranked bytes/write calls unchanged.');
 }
}finally{await browser.close();server.close()}

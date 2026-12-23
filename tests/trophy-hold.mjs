import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {serve} from '../tools/serve.mjs';
import {launch,contextFor,watchPage} from './ui.mjs';
import {accessibility} from './controls.mjs';
import {chapters} from '../docs/navigation.js';
import {KEY,runKey} from '../docs/storage.js';

const engine=process.argv[2]||'chromium';
const {server,url}=await serve(0),browser=await launch(engine);
const skin='kelpchime.v3.appearance.bell',dir='test-results/trophy-hold-'+engine;
await mkdir(dir,{recursive:true});
const railReads=[];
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
  const hud=document.querySelector('#hud'),head=hud.querySelector('.heading'),line=head.querySelector('.kicker'),title=head.querySelector('h2'),
    rect=r=>[r.left,r.top,r.right,r.bottom],at=e=>rect(e.getBoundingClientRect());
  const ink=e=>{
   const it=document.createTreeWalker(e,NodeFilter.SHOW_TEXT),out=[];
   for(let n;n=it.nextNode();){
    if(!n.textContent.trim()||n.parentElement.closest('.sr'))continue;
    const r=new Range();r.selectNodeContents(n);
    out.push(...[...r.getClientRects()].filter(q=>q.width>0&&q.height>0).map(rect));
   }
   return out;
  };
  const icons=[...line.querySelectorAll('svg')].map(at).filter(q=>q[2]>q[0]&&q[3]>q[1]);
  const actions=[...hud.querySelectorAll('button:not([hidden])')].map(e=>{
   const r=e.getBoundingClientRect(),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
   return {name:e.dataset.do,rect:rect(r),hit:r.width>=43.9&&r.height>=43.9&&e.contains(hit)};
  });
  return {rail:at(hud),caption:[...ink(line),...icons],title:ink(title),titleTop:at(title)[1],titleFit:title.scrollWidth<=title.clientWidth,
   resources:[at(hud.querySelector('.life')),at(hud.querySelector('.wallet'))],actions,
   board:at(document.querySelector('#board'))};
 });
}
function fits(rect,why){
 const gap=(a,b,d)=>Math.max(a[d],b[d])-Math.min(a[d+2],b[d+2]);
 const inside=(a,b)=>a[0]>=b[0]-.51&&a[1]>=b[1]-.51&&a[2]<=b[2]+.51&&a[3]<=b[3]+.51;
 const intersects=(a,b)=>gap(a,b,0)<-.51&&gap(a,b,1)<-.51;
 const separation=(a,b)=>!intersects(a,b)&&(gap(a,b,1)>=-.51||gap(a,b,0)>=4);
 assert.ok(rect.caption.length&&rect.title.length&&rect.titleFit&&[...rect.caption,...rect.title,...rect.resources].every(q=>inside(q,rect.rail)),
  why+' clips real caption/title/resource ink: '+JSON.stringify(rect));
 assert.ok(rect.caption.every(q=>rect.title.every(r=>!intersects(q,r)))&&
  [...rect.caption,...rect.title].every(q=>rect.resources.every(r=>separation(q,r)))&&
  rect.actions.every(a=>a.hit&&inside(a.rect,rect.rail)&&[...rect.caption,...rect.title,...rect.resources].every(q=>!intersects(q,a.rect))),
  why+' visible glyphs interfere with other text, resources or actions: '+JSON.stringify(rect));
}
async function checkRail(t,rect,why){
 railReads.push({viewport:t.p.viewportSize(),phase:why,...rect});
 try{fits(rect,t.label+' '+why)}
 catch(e){await t.p.screenshot({path:dir+'/'+t.p.viewportSize().width+'-'+why.replaceAll(' ','-')+'-FAILED.png'});throw e}
}
async function closeEdit(t,kind){
 if(kind==='empty pad')await t.act('trayClose','[aria-label="Cancel tower placement"]');
 else await t.act('cancel');
 const p=t.p;
 await p.locator('#towerTray').waitFor({state:'hidden'});
 await p.locator('#towerWorkshop').waitFor({state:'hidden'});
 assert.equal(await p.locator('#commands').getAttribute('data-view'),'closed',t.label+' '+kind+' returns to the ordinary board');
 await p.locator('#towerLauncher').waitFor();
}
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
 await checkRail(t,old,label+' active');
 // Positive control: the same real snapshot fails if the caption overlaps its heart.
 assert.throws(()=>fits({...old,caption:[old.resources[0]]},'overlap control'),/interfere/);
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
  await checkRail(t,paused,label+' '+type);
  assert.ok(Math.abs(paused.titleTop-old.titleTop)<=.51,'title moved vertically while selecting: '+JSON.stringify({old,paused}));
  assert.deepEqual(paused.board,old.board,'hold label changes must not shift the battlefield');
  await accessibility(t,label+' held on '+type);
  if((screenshot||label==='Tempest No Bell')&&type==='built tower')await p.screenshot({path:dir+'/'+p.viewportSize().width+'-'+label.replaceAll(' ','-')+'.png',animations:'disabled'});
  await closeEdit(t,type);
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
}finally{
 await writeFile(dir+'/actual-hold-rail-bounds.json',JSON.stringify({engine,railReads},null,2));
 await browser.close();server.close()
}

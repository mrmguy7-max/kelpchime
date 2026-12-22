// Exercise the designated inner native scrollport, not Playwright's
// scrollIntoView (which can scroll an overflow:hidden battlefield).
import assert from 'node:assert/strict';
export const workshopView=p=>p.evaluate(()=>{
 const rect=e=>{const r=e.getBoundingClientRect();return [r.x,r.y,r.width,r.height]};
 const canvas=document.querySelector('#board'),hud=document.querySelector('#hud');
 const m=canvas.getContext('2d').getTransform();
 return {canvas:rect(canvas),hud:rect(hud),transform:[m.a,m.b,m.c,m.d,m.e,m.f],
  outer:[window.scrollX,window.scrollY,document.querySelector('#battle').scrollTop,document.querySelector('#commands').scrollTop]}
});
function position(node){
 const p=node.closest('.placedWorkshop');
 if(!p)return null;
 const r=node.getBoundingClientRect(),b=p.getBoundingClientRect(),l=b.left+p.clientLeft,t=b.top+p.clientTop;
 return {node:[r.left,r.top,r.right,r.bottom],port:[l,t,l+p.clientWidth,t+p.clientHeight],
  top:p.scrollTop,scroll:p.scrollHeight,client:p.clientHeight,label:node.innerText||node.getAttribute('aria-label')};
}
export const portState=loc=>loc.evaluate(position);
export async function workshopDisclosure(p){
 const cue=p.locator('.workshopScrollCue'),port=p.locator('.placedWorkshop');
 if(!await port.count())return null;
 // Let layout/ResizeObserver settle; independently compare visibility to
 // actual content rather than trusting the cue's claimed overflow state.
 await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
 const sizes=await port.evaluate(e=>({content:e.scrollHeight,client:e.clientHeight}));
 const cueVisible=await cue.isVisible();
 assert.equal(cueVisible,sizes.content>sizes.client+1,'workshop overflow must have a truthful scroll cue');
 return {...sizes,cueVisible}
}
export async function workshopIdentity(p,{reveal=false}={}){
 const identity=p.locator('.targetTitle');
 if(!await identity.count())return null;
 const shown=reveal?await revealWorkshop(identity):null;
 const r=await identity.evaluate(root=>{
  const own=root.getBoundingClientRect().toJSON();
  const name=root.querySelector('.towerName b'),rank=root.querySelector('.towerName small');
  const stats=[...root.children].filter(n=>!n.classList.contains('towerName'));
  function textInk(n){
   const q=document.createRange(),w=document.createTreeWalker(n,NodeFilter.SHOW_TEXT),ink=[];
   for(let t=w.nextNode();t;t=w.nextNode()){
    if(!t.nodeValue.trim())continue;
    const sr=t.parentElement.closest('.sr');
    if(sr&&n.contains(sr)){
     const r=sr.getBoundingClientRect(),style=getComputedStyle(sr);
     if(r.width<=1&&r.height<=1&&style.position==='absolute'&&style.clipPath!=='none'&&style.overflow==='hidden')continue;
    }
    q.selectNodeContents(t);
    ink.push(...[...q.getClientRects()].filter(r=>r.width>1&&r.height>1).map(r=>r.toJSON()))
   }
   return ink
  }
  const n=textInk(name),k=textInk(rank),s=stats.flatMap(textInk);
  const inside=(r,b)=>r.left>=b.left-1&&r.right<=b.right+1&&r.top>=b.top-1&&r.bottom<=b.bottom+1;
  const apart=(a,b)=>Math.min(a.right,b.right)-Math.max(a.left,b.left)<=1||
    Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)<=1;
  const fits=n.length>0&&k.length>0&&s.length>0&&[...n,...k,...s].every(r=>inside(r,own))&&
    n.every(r=>k.every(t=>r.bottom<=t.top+1))&&[...n,...k].every(r=>s.every(t=>apart(r,t)));
  return {name:name.textContent,rank:rank.textContent,nameInk:n,rankInk:k,statsInk:s,box:own,fits}
 });
 assert(r.fits,'tower name, rank and stats must retain independent readable bands '+JSON.stringify(r));
 if(shown){
  const [l,t,rt,b]=shown.after.port;
  assert([...r.nameInk,...r.rankInk,...r.statsInk].every(q=>q.left>=l-1&&q.right<=rt+1&&q.top>=t-1&&q.bottom<=b+1),
    'native return to tower identity must reveal its full name, rank and stats');
 }
 return shown?{...r,shown}:r
}
export async function stickyWorkshop(p){
 const footer=p.locator('.workshopFooter');if(!await footer.count())return null;
 const result=[];
 for(const button of await footer.locator('button').all()){
  const action=await button.getAttribute('data-do'),paint=await workshopGlyphs(button);
  assert(action==='sell'||action==='cancel', 'unexpected sticky footer action '+action);
  const coin=button.locator('.coins'),price=await coin.count()?(await coin.textContent()).trim():'';
  const name=price?'Sell '+price+' shells':action==='sell'?'Remove':'Done';
  const native=footer.getByRole('button',{name,exact:true});
  assert.equal(await native.count(),1,'sticky action accessible name: '+name);
  assert.equal(await native.getAttribute('data-do'),action);
  const text=paint.paint.filter(q=>q.rects.length).map(q=>q.text);
  if(price){
   assert(/^\d+$/.test(price)&&text.includes('Sell')&&text.includes(price)&&paint.icons.length===1,
    'paid Sell must show its word, coin and full refund '+JSON.stringify(paint));
  }else assert(text.includes(name),'missing visible '+name);
  result.push({action,name,price,box:paint.box})
 }
 assert(result.some(b=>b.action==='cancel'),'Done stays available');
 return result
}
export async function revealWorkshop(loc,{method='wheel'}={}){
 const p=loc.page();
 if(!await portState(loc))return null;
 const disclosure=await workshopDisclosure(p),before=await portState(loc);
 const mobileWebKit=p.context().browser()?.browserType().name()==='webkit'&&
   await p.evaluate(()=>navigator.maxTouchPoints>0);
 // Playwright does not send a mouse-wheel event to mobile WebKit. Keep
 // its real taps, but move the focusable pane with trusted native keys.
 const input=method==='keyboard'||mobileWebKit?'keyboard':'wheel';
 const seen=q=>q.node[0]>=q.port[0]-1&&q.node[1]>=q.port[1]-1&&q.node[2]<=q.port[2]+1&&q.node[3]<=q.port[3]+1;
 const field=await workshopView(p),footer=await stickyWorkshop(p);
 assert.deepEqual(field.outer,[0,0,0,0],'workshop has already scrolled the battlefield');
 let after=before,steps=0;
 const scroll=p.getByRole('region',{name:'Tower details and upgrades'});
 while(!seen(after)&&steps++<18){
  const dy=after.node[1]<after.port[1]?-1:1,old=after.top;
  assert(after.client>=43.9&&after.node[3]-after.node[1]<=after.client+1,
   'the whole target must fit in this scrollport '+JSON.stringify(after));
  if(input==='keyboard'){
   const info=await loc.evaluate(n=>({tab:n.matches('button:not(:disabled),[tabindex="0"]'),end:n.matches('.upgrades .max'),home:n.matches('.targetTitle')}));
   if(!await scroll.evaluate(n=>n===document.activeElement))await scroll.focus();
   if(info.tab&&steps===1){
    let focused=false;
    for(let tabs=0;tabs<18;tabs++){
     await p.keyboard.press('Tab');
     focused=await loc.evaluate(n=>n===document.activeElement);if(focused)break;
     assert(await scroll.evaluate(n=>n.contains(document.activeElement)),'Tab left the expected Workshop region');
    }
    assert(focused,'native Tab did not reach the requested Workshop action');
    if((await portState(loc)).top===old)await p.keyboard.press(dy<0?'ArrowUp':'ArrowDown');
   }else await p.keyboard.press(info.home?'Home':info.end?(dy<0?'Home':'End'):(dy<0?'ArrowUp':'ArrowDown'));
  }else{
   const [l,t,r,b]=after.port;
   await p.mouse.move((l+r)/2,(t+b)/2);
   const d=dy<0?after.node[1]-t:after.node[3]-b;
   await p.mouse.wheel(0,d+dy*2);
  }
  await p.waitForFunction(n=>document.querySelector('.placedWorkshop')?.scrollTop!==n,old,{timeout:1600});
  await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  after=await portState(loc)
 }
 assert(seen(after),'real scroll did not fully reveal the requested control '+JSON.stringify(after));
 assert.deepEqual(await workshopView(p),field,'native scroll moved the HUD, map or the battlefield itself');
 assert.deepEqual(await stickyWorkshop(p),footer,'native scroll moved the persistent actions');
 return {action:before.label,before,after,disclosure,method:steps?input:'none',steps}
}
export async function workshopGlyphs(loc,{button=true}={}){
 const r=await loc.evaluate((node,button)=>{
  const q=node.getBoundingClientRect(),clip=[0,0,innerWidth,innerHeight];
  for(let p=node.parentElement;p;p=p.parentElement){
   const c=getComputedStyle(p),x=p.getBoundingClientRect();
   if(!x.width||!x.height)continue;
   if(/auto|scroll|hidden|clip/.test(c.overflowX)){clip[0]=Math.max(clip[0],x.left+p.clientLeft);clip[2]=Math.min(clip[2],x.left+p.clientLeft+p.clientWidth)}
   if(/auto|scroll|hidden|clip/.test(c.overflowY)){clip[1]=Math.max(clip[1],x.top+p.clientTop);clip[3]=Math.min(clip[3],x.top+p.clientTop+p.clientHeight)}
  }
  const fits=(r,area)=>r.left>=area[0]-1&&r.top>=area[1]-1&&r.right<=area[2]+1&&r.bottom<=area[3]+1;
  const inner=[q.left,q.top,q.right,q.bottom],paint=[],walk=document.createTreeWalker(node,NodeFilter.SHOW_TEXT);
  const range=document.createRange();
  for(let n=walk.nextNode();n;n=walk.nextNode()){
   const text=n.nodeValue.trim();if(!text)continue;
   const sr=n.parentElement.closest('.sr');
   if(sr&&node.contains(sr)){
    const box=sr.getBoundingClientRect(),style=getComputedStyle(sr);
    if(box.width<=1&&box.height<=1&&style.position==='absolute'&&style.clipPath!=='none'&&style.overflow==='hidden')continue;
   }
   range.selectNodeContents(n);paint.push({text,rects:[...range.getClientRects()].filter(v=>v.width>1&&v.height>1).map(v=>v.toJSON())})
  }
  const icons=[...node.querySelectorAll('svg.icon')].map(e=>e.getBoundingClientRect())
   .filter(r=>r.width>1&&r.height>1).map(r=>r.toJSON());
  const inside=r=>fits(r,clip)&&fits(r,inner),hasInk=paint.some(x=>x.rects.length);
  const ink=hasInk&&paint.every(p=>p.rects.every(inside))&&icons.every(inside);
  const hit=node.contains(document.elementFromPoint(q.x+q.width/2,q.y+q.height/2));
  return {text:node.innerText,box:inner,clip,ink,hit,paint,icons,valid:fits(q,clip)&&ink&&(!button||(q.width>=43.9&&q.height>=43.9&&(node.disabled||hit)))}
 },button);
 assert(r.valid,'fully legible and actionable within the declared scrollport '+JSON.stringify(r));
 return r
}
export async function proveWorkshopControls(t){
 const port=t.p.locator('.placedWorkshop');if(!await port.count())return;
 for(const b of await port.locator('button').all()){
  await revealWorkshop(b);await workshopGlyphs(b)
 }
 await stickyWorkshop(t.p)
}
export async function tabToWorkshop(loc){
 const p=loc.page();await p.getByRole('region',{name:'Tower details and upgrades'}).focus();
 for(let n=0;n<12;n++){
  await p.keyboard.press('Tab');
  if(await loc.evaluate(e=>e===document.activeElement)){
   await workshopGlyphs(loc);return n+1
  }
 }
 assert.fail('Tab did not reach the real workshop action')
}

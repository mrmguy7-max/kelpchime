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
 const layout=e=>{
  if(!e)return null;
  const q=e.getBoundingClientRect(),css=getComputedStyle(e);
  return {box:[q.x,q.y,q.width,q.height],rows:css.gridTemplateRows,columns:css.gridTemplateColumns,
   maxWidth:css.maxWidth,align:css.alignSelf,font:css.fontSize,gap:css.gap}
 };
 return {node:[r.left,r.top,r.right,r.bottom],port:[l,t,l+p.clientWidth,t+p.clientHeight],
  top:p.scrollTop,scroll:p.scrollHeight,client:p.clientHeight,label:node.innerText||node.getAttribute('aria-label'),
  layout:{target:layout(node),lead:layout(p.querySelector('.workshopLead')),stats:layout(p.querySelector('.targetTitle .stats'))}};
}
export const portState=loc=>loc.evaluate(position);
export async function workshopDisclosure(p){
 const cue=p.locator('.workshopScrollCue'),port=p.locator('.placedWorkshop');
 if(!await port.count())return null;
 // Let layout/ResizeObserver settle; independently compare visibility to
 // actual content rather than trusting the cue's claimed overflow state.
 await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
 const sizes=await port.evaluate(e=>({content:e.scrollHeight,client:e.clientHeight,
  panel:e.closest('#towerWorkshop').getBoundingClientRect().height,viewport:innerHeight}));
 const cueVisible=await cue.isVisible();
 assert.equal(cueVisible,sizes.content>sizes.client+1,'workshop overflow must have a truthful scroll cue');
  const fullHeight=await p.evaluate(()=>innerWidth>=320&&innerWidth<innerHeight&&innerHeight>=568&&
    !document.querySelector('#stage.pointing'));
 if(fullHeight){
  assert.equal(cueVisible,false,'ordinary portrait workshop must fit all details without scrolling');
  const min=Math.min(260,Math.max(205,sizes.viewport*.2975));
  assert(sizes.panel>=min-.6,'ordinary portrait workshops share the approved minimum height: '+JSON.stringify(sizes));
 }
 return {...sizes,cueVisible}
}
export async function workshopIdentity(p,{reveal=false}={}){
 const identity=p.locator('.targetTitle');
 if(!await identity.count())return null;
 const shown=reveal?await revealWorkshop(identity):null;
 const r=await identity.evaluate((root,verifiedReveal)=>{
  const own=root.getBoundingClientRect().toJSON();
  const name=root.querySelector('.towerName b'),rank=root.querySelector('.towerName small');
  const stats=[...root.children].filter(n=>!n.classList.contains('towerName'));
  const port=root.closest('.placedWorkshop'),viewport=[0,0,innerWidth,innerHeight],clip=viewport.slice();
  const clamps=[];
  for(let e=root;e;e=e.parentElement){
   const css=getComputedStyle(e),q=e.getBoundingClientRect();if(!q.width||!q.height)continue;
   const x=/auto|scroll|hidden|clip/.test(css.overflowX),y=/auto|scroll|hidden|clip/.test(css.overflowY);
   if(!x&&!y)continue;
   const l=q.left+e.clientLeft,t=q.top+e.clientTop;
   if(x){clip[0]=Math.max(clip[0],l);clip[2]=Math.min(clip[2],l+e.clientWidth)}
   if(y){clip[1]=Math.max(clip[1],t);clip[3]=Math.min(clip[3],t+e.clientHeight)}
   clamps.push({name:e.id||e.className,x,y,box:[l,t,l+e.clientWidth,t+e.clientHeight]});
  }
  const ctx=document.createElement('canvas').getContext('2d');
  function textInk(n){
   const q=new Range(),w=document.createTreeWalker(n,NodeFilter.SHOW_TEXT),ranges=[],paint=[];
   for(let t=w.nextNode();t;t=w.nextNode()){
    const text=t.nodeValue.trim();if(!text)continue;
    const sr=t.parentElement.closest('.sr');
    if(sr&&n.contains(sr)){
     const r=sr.getBoundingClientRect(),style=getComputedStyle(sr);
     if(r.width<=1&&r.height<=1&&style.position==='absolute'&&style.clipPath!=='none'&&style.overflow==='hidden')continue;
    }
    const css=getComputedStyle(t.parentElement);
    ctx.font=css.fontStyle+' '+css.fontWeight+' '+css.fontSize+' '+css.fontFamily;
    const m=ctx.measureText(text),ascent=m.fontBoundingBoxAscent,descent=m.fontBoundingBoxDescent;
    const span=ascent+descent;
    if(!Number.isFinite(span)||span<=0||!Number.isFinite(m.actualBoundingBoxAscent+m.actualBoundingBoxDescent))
     throw Error('Native identity font ink bounds unavailable for '+text);
    q.selectNodeContents(t);
    for(const rect of [...q.getClientRects()].filter(r=>r.width>1&&r.height>1)){
     ranges.push(rect.toJSON());
     // Range gives font-box leading, not the ink. Use the engine's own
     // glyph ascent/descent for clipping; keep Range for separation.
     const scale=rect.height/span,base=rect.top+ascent*scale;
     paint.push({left:rect.left,right:rect.right,top:base-m.actualBoundingBoxAscent*scale,
      bottom:base+m.actualBoundingBoxDescent*scale});
    }
   }
   return {ranges,paint}
  }
  const a=textInk(name),b=textInk(rank),info=stats.map(textInk),
   n=a.ranges,k=b.ranges,s=info.flatMap(g=>g.ranges),ink=[...a.paint,...b.paint,...info.flatMap(g=>g.paint)];
  const inside=(q,[l,t,r,b])=>q.left>=l-1&&q.right<=r+1&&q.top>=t-1&&q.bottom<=b+1;
  const apart=(a,b)=>Math.min(a.right,b.right)-Math.max(a.left,b.left)<=1||
    Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)<=1;
  // A deliberately scrolled-off identity is not reported clipped. Its
  // real clipped edges are judged at initial full visibility or after
  // the real scroll path has brought this row back.
  const onScreen=inside(own,clip)&&!!port;
  const fits=n.length>0&&k.length>0&&s.length>0&&[...n,...k,...s].every(q=>q.left>=own.left-1&&q.right<=own.right+1)&&
    n.every(r=>k.every(t=>r.bottom<=t.top+1))&&[...n,...k].every(r=>s.every(t=>apart(r,t)));
  return {name:name.textContent,rank:rank.textContent,nameInk:n,rankInk:k,statsInk:s,fontInk:ink,
   box:own,clip,clamps,fits,realClipChecked:onScreen||verifiedReveal,
   paintUnclipped:!(onScreen||verifiedReveal)||ink.every(g=>inside(g,clip))}
 },!!shown);
 assert(r.fits,'tower name, rank and stats must retain independent readable bands '+JSON.stringify(r));
 assert(r.paintUnclipped,'revealed native tower name, rank and stats must not paint outside actual clipping ancestors '+JSON.stringify(r));
 return shown?{...r,shown}:r
}
async function namedWorkshopRegion(p){
 const name=await p.locator('.loomDraftBody').count()?'Set Tidal Loom anchors':'Tower details and upgrades';
 const region=p.getByRole('region',{name,exact:true});assert.equal(await region.count(),1);
 return region
}
export async function stickyWorkshop(p){
 const footer=p.locator('.workshopFooter');if(!await footer.count())return null;
 if(await p.locator('.loomDraftBody').count()){
  assert.equal(await p.locator('.loomDraftFooter').count(),1,'draft owns one sticky footer');
  const buttons=await footer.locator('button').all(),actions=[];
  for(const button of buttons){
   const action=await button.getAttribute('data-do'),paint=await workshopGlyphs(button);
   const name=paint.paint.filter(q=>q.rects.length).map(q=>q.text).join(' ');
   if(action==='loomAbort')assert.equal(name,'Cancel');
   else {assert.equal(action,'loomApply');assert.match(name,/^Apply(?: · [0-9]+ shells)?$/)}
   const native=footer.getByRole('button',{name,exact:true});
   assert.equal(await native.count(),1,'draft sticky action accessible name: '+name);
   assert.equal(await native.getAttribute('data-do'),action);
   actions.push({action,name,box:paint.box})
  }
  assert.deepEqual(actions.map(b=>b.action),['loomAbort','loomApply'],'only Cancel and Apply own the draft footer');
  return actions
 }
 const result=[];
 for(const button of await footer.locator('button').all()){
  const action=await button.getAttribute('data-do'),paint=await workshopGlyphs(button);
  if(action==='turn'){
   assert(await button.evaluate(e=>!!e.closest('.keelDuty')),'only Keel may pin Cycle to footer');
   const native=footer.getByRole('button',{name:/Targeting.*Cycle/i});assert.equal(await native.count(),1);assert.equal(await native.getAttribute('data-do'),'turn');
   assert(paint.paint.some(q=>q.rects.length&&q.text.includes('Cycle')),'Cycle text must be visible');
   result.push({action,name:'Cycle Keel channel',price:'',box:paint.box});continue
  }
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
 const runner=p.context().browser()?.browserType().name();
 assert(runner==='chromium'||runner==='webkit','identify the native Workshop test runner');
 // Playwright cannot wheel a mobile WebKit context. Select the native
 // key path by runner, not viewport touch-point heuristics.
 const input=method==='keyboard'||runner==='webkit'?'keyboard':'wheel';
 const button=await loc.evaluate(n=>n.matches('button'));
 const usable=(q,i)=>Math.min(q.node[i+2],q.port[i+2])-Math.max(q.node[i],q.port[i]);
 // Fractional leading tolerance is not permission to clip a 44px target.
 const seen=q=>q.node[0]>=q.port[0]-1&&q.node[1]>=q.port[1]-1&&q.node[2]<=q.port[2]+1&&q.node[3]<=q.port[3]+1&&
  (!button||(usable(q,0)>=43.9&&usable(q,1)>=43.9));
 const field=await workshopView(p),footer=await stickyWorkshop(p);
 assert.deepEqual(field.outer,[0,0,0,0],'workshop has already scrolled the battlefield');
 let after=before,steps=0;
 const scroll=await namedWorkshopRegion(p);
 while(!seen(after)&&steps++<18){
  const dy=after.node[1]<after.port[1]&&after.node[3]<=after.port[3]?-1:1,old=after.top;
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
 return {action:before.label,before,after,disclosure,runner,method:steps?input:'none',steps}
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
  const visible=[Math.min(q.right,clip[2])-Math.max(q.left,clip[0]),Math.min(q.bottom,clip[3])-Math.max(q.top,clip[1])];
  return {text:node.innerText,box:inner,clip,ink,hit,paint,icons,visible,
   valid:fits(q,clip)&&ink&&(!button||(visible.every(v=>v>=43.9)&&(node.disabled||hit)))}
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
 const p=loc.page();await (await namedWorkshopRegion(p)).focus();
 for(let n=0;n<12;n++){
  await p.keyboard.press('Tab');
  if(await loc.evaluate(e=>e===document.activeElement)){
   await workshopGlyphs(loc);return n+1
  }
 }
 assert.fail('Tab did not reach the real workshop action')
}

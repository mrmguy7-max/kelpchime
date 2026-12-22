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
 const p=loc.page(),before=await portState(loc);
 if(!before)return null;
 const seen=q=>q.node[0]>=q.port[0]-1&&q.node[1]>=q.port[1]-1&&q.node[2]<=q.port[2]+1&&q.node[3]<=q.port[3]+1;
 const field=await workshopView(p),footer=await stickyWorkshop(p);
 assert.deepEqual(field.outer,[0,0,0,0],'workshop has already scrolled the battlefield');
 if(before.scroll>before.client+1)assert(await p.locator('.workshopScrollCue').isVisible(),'overflow must be discoverable');
 let after=before,steps=0;
 const scroll=p.getByRole('region',{name:'Tower details and upgrades'});
 while(!seen(after)&&steps++<18){
  const dy=after.node[1]<after.port[1]?-1:1,old=after.top;
  assert(after.client>=43.9&&after.node[3]-after.node[1]<=after.client+1,
   'the whole target must fit in this scrollport '+JSON.stringify(after));
  if(method==='keyboard'){
   if(!await scroll.evaluate(n=>n===document.activeElement))await scroll.focus();
   await p.keyboard.press(dy<0?'ArrowUp':'ArrowDown');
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
 return {action:before.label,before,after,method:steps?method:'none',steps}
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

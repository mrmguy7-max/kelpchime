// Exercise the actual shared native dialog. Chrome's closed dialog can
// retain its old layout offset even if scrollTop=0 is assigned while hidden.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {serve} from '../tools/serve.mjs';
import {launch,watchPage,options,compact} from './ui.mjs';
const file=process.env.KELP_PLAY,old=process.env.KELP_NEGATIVE==='1';
const suffix=(old?'before':'after')+'-'+(file?'file':'pwa');
const folder='test-results/panels-'+suffix;
mkdirSync(folder,{recursive:true});
const host=file?null:await serve(0),b=await launch();
const url=file?pathToFileURL(resolve(file)).href:host.url;
const rows=[];
async function run(size,touch){
 const c=await b.newContext({...options(size,touch),deviceScaleFactor:touch?2:1,offline:!!file});
 const tag=(touch?'touch':'keys')+'-'+size.width;
 const t=await watchPage(c,url,'panels-'+tag),p=t.p;
 p.setDefaultNavigationTimeout(45000);
 const cd=touch?await c.newCDPSession(p):null;
 const modal=p.locator('#sheet');
 const save=async name=>p.screenshot({path:folder+'/'+tag+'-'+name+'.png',scale:'css'});
 const stable=async()=>p.evaluate(async()=>{
   const s=document.querySelector('#sheet');
   await Promise.allSettled(s.getAnimations().map(a=>a.finished));
   await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))
 });
 const read=async label=>{
   await stable();
   const info=await modal.evaluate((s)=>{
     const header=s.querySelector('.sheethead').getBoundingClientRect();
     const shown=e=>{
       const r=e.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2;
       return r.top>=header.bottom-.5&&r.bottom<=s.getBoundingClientRect().bottom+.5&&e.contains(document.elementFromPoint(cx,cy))
     };
     const focus=document.activeElement,q=focus.getBoundingClientRect();
     const buttons=[...s.querySelectorAll(s.dataset.panel==='settings'?'[data-key="muted"],[data-key="music"]':'.tabs button')];
     return {panel:s.dataset.panel,top:s.scrollTop,room:s.scrollHeight-s.clientHeight,
       visible:buttons.filter(shown).map(e=>e.getAttribute('aria-label')||e.textContent),
       focus:focus.dataset.do,focusKey:focus.dataset.key,focusType:focus.dataset.type,
       inView:s.contains(focus)&&focus.contains(document.elementFromPoint(q.left+q.width/2,q.top+q.height/2))}
   });
   const row={tag,label,...info};rows.push(row);return row
 };
 const open=async name=>{
   const el=t.button(name);
   if(touch)await el.tap();else{await el.focus();await p.keyboard.press('Enter')}
   await t.panel(name).waitFor();await stable()
 };
 const dismiss=async()=>{
   if(touch)await t.act('dismiss');else await p.keyboard.press('Escape');
   await modal.waitFor({state:'hidden'})
 };
 const swipe=async()=>{
   if(touch){
     const r=await modal.boundingBox();
     const x=Math.round(r.x+r.width*.55),y=Math.round(r.y+r.height*.85);
     const send=(type,y)=>cd.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y,id:1,radiusX:3,radiusY:3,force:.7}]});
     await send('touchStart',y);
     for(let i=1;i<=14;i++){
       await send('touchMove',y-Math.round(338*i/14));await p.waitForTimeout(17)
     }
     // End with a still finger to avoid momentum-dependent distances.
     await p.waitForTimeout(145);await send('touchEnd',0)
   }else await p.keyboard.press('PageDown');
   await p.waitForFunction(()=>document.querySelector('#sheet').scrollTop>140);
   await p.waitForTimeout(300)
 };
 const top=(info,name)=>{
   assert.equal(info.panel,name);assert.ok(info.top<=1,JSON.stringify(info));
   assert.equal(info.focus,'dismiss');assert.ok(info.inView,JSON.stringify(info));
   assert.deepEqual(info.visible,name==='guide'?['Basics','Towers','Swimmers']:['Sound','Music'])
 };
 try{
    if(!file){await t.offlineReady();await c.setOffline(true)}
    await open('guide');top(await read('fresh'),'guide');
    await swipe();const a=await read('guide-down');
    await dismiss();await open('settings');const settings=await read('settings-from-guide');
    await save('settings-from-guide');
    // A reload makes the reverse direction independent of the first swipe.
    await dismiss();await p.reload();await t.ready();
    if(!file)await t.offlineReady();
    await open('settings');top(await read('fresh-settings'),'settings');
    await swipe();
    const prior=await read('settings-down');
    await dismiss();await open('guide');const guide=await read('guide-from-settings');await save('guide-from-settings');
    console.log(tag,'Guide',a.top,'→ Settings',settings.top,settings.visible,'· Settings',prior.top,'→ Guide',guide.top,guide.visible);
    if(old){
      if(touch){
        assert.ok(settings.top>100&&!settings.visible.includes('Sound'),JSON.stringify(settings));
        assert.ok(guide.top>100&&!guide.visible.length,JSON.stringify(guide))
      }
      t.noErrors();return
    }
    top(settings,'settings');top(guide,'guide');
    if(!touch){
      await p.keyboard.press('Tab');
      assert.equal(await p.evaluate(()=>document.activeElement.dataset.id),'0');
      await p.keyboard.press('Tab');await p.keyboard.press('Enter')
    }else await t.act('chapter','[data-id="1"]');
    const tabs=await read('tower-tab');
    assert.equal(tabs.top,0);assert.equal(tabs.focus,'chapter');assert.ok(tabs.inView);
    await p.locator('#guideFind').selectOption('ram');
    const where=await read('jumped');assert.ok(where.top>500&&where.focusType==='ram'&&where.inView,JSON.stringify(where));
    if(touch)await t.act('painting','[data-type="ram"]');else await p.keyboard.press('Enter');
    await t.panel('painting').waitFor();await stable();
    if(touch)await t.act('dismiss');else await p.keyboard.press('Escape');
    await t.panel('guide').waitFor();
    const ret=await read('returned-from-painting');
    assert.equal(ret.focusType,'ram');assert.ok(ret.inView);
    assert.ok(Math.abs(ret.top-where.top)<2,JSON.stringify([where,ret]));
    await dismiss();await open('settings');top(await read('after-painting'),'settings');
    const sound=t.button('toggle','[data-key="muted"]');
    if(!touch){
      await p.keyboard.press('Tab');assert.ok(await sound.evaluate(e=>e===document.activeElement));
      await p.keyboard.press('Enter');assert.ok(await sound.evaluate(e=>e===document.activeElement));
    }
    await swipe();
    const toggle=t.button('toggle','[data-key="reduced"]');
    if(!touch)await toggle.focus();else await toggle.scrollIntoViewIfNeeded();
    const prev=await read('before-toggle'),was=await toggle.getAttribute('aria-checked');
    if(touch)await toggle.tap();else await p.keyboard.press('Enter');
    const now=await read('after-toggle');assert.notEqual(await toggle.getAttribute('aria-checked'),was);
    assert.ok(Math.abs(prev.top-now.top)<=1,JSON.stringify([prev,now]));
    assert.ok(now.inView,JSON.stringify(now));assert.equal(now.focusKey,'reduced');
    await dismiss();await open('guide');top(await read('after-toggle-and-reopen'),'guide');await dismiss();
    t.noErrors();
 }catch(e){await save('failure');throw e}finally{await c.close()}
}
try{
 console.log('Chromium',b.version(),suffix,file?createHash('sha256').update(readFileSync(file)).digest('hex'):'local offline');
 await run(compact,true);await run({width:1024,height:568},false)
}finally{
 writeFileSync(folder+'/results.json',JSON.stringify(rows,null,2)+'\n');
 await b.close();host?.server.close()
}

// Pure keyboard navigation in a fresh disposable Chromium profile.
// KELP_NEGATIVE=1 replays the known failures against frozen Four Seas 6.
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
import {launch,watchPage,options,compact,phone,desktop} from './ui.mjs';
import {serve} from '../tools/serve.mjs';
const file=process.env.KELP_PLAY,prior=process.env.KELP_NEGATIVE==='1';
const digest=file?createHash('sha256').update(readFileSync(file)).digest('hex'):'local offline PWA';
const host=file?null:await serve(0,process.env.KELP_WEB),url=file?pathToFileURL(resolve(file)).href:host.url;
const b=await launch(),rows=[],errors=[];
const dir='test-results/settings-keys-'+(process.env.KELP_ROUND||(prior?'before':file?'file':'pwa'));
mkdirSync(dir,{recursive:true});console.log(b.version(),digest);
const keyOf=()=>{const e=document.activeElement;return e.dataset.key||e.dataset.volume||e.dataset.do||e.tagName};
async function check(size){
 const width=size.width,tag=width+'x'+size.height;
 const c=await b.newContext({...options(size,width<=844),deviceScaleFactor:width<=844?2:1,offline:!!file});
 const t=await watchPage(c,url,'settings-'+tag),p=t.p;
 try{
  if(!file){await t.offlineReady();await c.setOffline(true)}
  const key=()=>p.evaluate(keyOf),press=k=>p.keyboard.press(k);
  const snap=what=>p.screenshot({path:dir+'/'+tag+'-'+what+'.png',scale:'css'});
  const until=async name=>{
    for(let i=0;i<32;i++){
      if(await key()===name)return;
      await press('Tab')
    }
    throw Error('Tab did not find '+name+' at '+tag+', last '+await key())
  };
  const view=async step=>{
    const q=await p.evaluate(()=>{
      const e=document.activeElement,d=document.querySelector('#sheet'),h=d.querySelector('.sheethead');
      const r=e.getBoundingClientRect(),top=h.getBoundingClientRect().bottom,bottom=d.getBoundingClientRect().bottom-2;
      const within=e.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
      return {focus:e.dataset.key||e.dataset.volume||e.dataset.do||e.tagName,scroll:d.scrollTop,top:r.top,bottom:r.bottom,header:top,limit:bottom,within,checked:e.getAttribute('aria-checked')};
    });
    const visible=q.top>=q.header-1&&q.bottom<=q.limit+1&&q.within;
    const data={tag,step,...q,visible};rows.push(data);
    if(!visible)errors.push(data);
    return data
  };
  const open=async()=>{
    await until('settings');await press('Enter');await t.panel('settings').waitFor();await p.waitForTimeout(230);
    assert.equal(await key(),'dismiss');
  };
  const back=async (variant,expected='settings')=>{
    await press('Escape');await t.panel('settings').waitFor({state:'hidden'});
    await p.waitForTimeout(120);
    const after=await key();await press('Tab');const next=await key();
    rows.push({tag,variant,after,next});
    console.log(tag,variant,'Escape →',after,'Tab →',next);
    if(variant==='changed')await snap('next');
    if(prior&&variant==='changed'){assert.notEqual(after,'settings');assert.equal(next,'difficulty')}
    else {assert.equal(after,expected);if(variant!=='battle'&&variant!=='nested')assert.equal(next,'go')}
  };
  await open();
  for(let i=1;i<=16;i++){
    await press('Tab');const row=await view('tab-'+i);
    if(row.focus==='speed')break
  }
  assert.equal(await key(),'speed');
  for(const [i,name]of ['contrast','reduced','still','autoNext','pauseEdit'].entries()){
    await press('Shift+Tab');const q=await view('reverse-'+(i+1));assert.equal(q.focus,name);
    if(i>=3)await snap(name);
    if(i===4){
      console.log(tag,'Pause while editing',q.top,q.bottom,'below header',q.header,'visible',q.visible);
      assert.equal(q.checked,'true');
      if(prior&&width===320)assert.ok(q.top<q.header&&!q.visible)
    }
  }
  await press('Space');const changed=await view('changed');
  assert.equal(changed.focus,'pauseEdit');assert.equal(changed.checked,'false');
  await snap('changed');await back('changed');
  await open();await back('unchanged');
  await open();
  if(!prior&&await p.locator('.volumes').count()){await until('SUMMARY');await press('Enter');}
  await until('musicVolume');await press('ArrowLeft');await back('range');
  if(!prior){
   await open();await until('contrast');await press('Space');await view('contrast');await back('contrast');
   await open();await until('muted');await press('Space');await view('sound');await back('sound');
   await open();await until('speed');await press('Space');await view('speed');await back('speed');
   assert.equal(await key(),'go');await press('Enter');await p.locator('#seabed').waitFor({state:'hidden'});await t.button('start').waitFor();
   const pause=t.button('pause');await pause.focus();await press('Enter');await t.panel('pause').waitFor();
   await open();await until('reduced');await press('Space');await view('nested');
   await back('nested');await t.panel('pause').waitFor();await press('Escape');
   // On desktop the in-battle opener ends the document's tab order.
   // Check its return explicitly, then skip only the next-tab assertion.
   if(await t.button('settings').isVisible()){
      await t.button('settings').focus();await open();await until('still');await press('Space');await view('battle');
      await back('battle')
   }
  }
  t.noErrors();
 }finally{await c.close()}
}
try{
 const profile={compact,phone,desktop,side:{width:568,height:320}};
 for(const key of (process.argv.length>2?process.argv.slice(2):prior?['compact','phone']:Object.keys(profile)))await check(profile[key]);
 if(!prior)assert.deepEqual(errors,[]);
 console.log('Checked',rows.length,'observations · hidden focused controls',errors.length);
}finally{
 writeFileSync(dir+'/results.json',JSON.stringify({digest,rows,errors},null,2)+'\n');
 await b.close();host?.server.close()
}

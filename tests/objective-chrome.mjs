// Inspect real text, computed accessible names and actions in the file
// entry point or the cold-installed PWA. Seed ratings only for later maps.
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {mkdirSync,writeFileSync} from 'node:fs';
import {watchPage,launch,options,phone,compact,desktop} from './ui.mjs';
import {fits,accessibility} from './controls.mjs';
import {serve} from '../tools/serve.mjs';
import {KEY} from '../docs/storage.js';
const file=process.env.KELP_PLAY,host=file?null:await serve(0);
const url=file?pathToFileURL(resolve(file)).href:host.url;
const keeper=file?KEY.replace('kelpchime.v3.','kelpchime.private-review.v3.'):KEY;
const path='test-results/goal-'+(file?'file':'pwa'),list=[];
mkdirSync(path,{recursive:true});
const b=await launch();
const at=i=>'[data-id="'+i+'"]';
async function review(size,ids){
 const keyboard=size.width>1000;
 const c=await b.newContext({...options(size,!keyboard),deviceScaleFactor:size.width===320?2:1,offline:!!file});
 try{
  const t=await watchPage(c,url,'goal-'+size.width),p=t.p;
  p.setDefaultNavigationTimeout(45000);
  if(!file){await t.offlineReady();await c.setOffline(true)}
  assert.match(await p.locator('meta[name=description]').getAttribute('content'),/bell towers/);
  await t.act('guide');const rules=await t.panel('guide').innerText();
  assert.match(rules,/protect the bell towers/i);assert.match(rules,/Lighthouses are scenery/);assert.match(rules,/Use Ring Bell/i);
  assert.match(rules,/Ring Bell and all Tide Rams share a push limit\./);
  if(size===phone)await accessibility(t,'guide');
  await t.act('dismiss');await t.act('go');
  for(const id of ids){
    const name=size.width+'-'+id;
    const snap=tag=>p.screenshot({path:path+'/'+name+'-'+tag+'.png',scale:'css'});
    if(id!==0){
      await p.evaluate(k=>localStorage.setItem(k,JSON.stringify({schema:3,selected:'classic',
        charts:{classic:{stars:Array(18).fill(3),last:17}},prefs:{muted:true}})),keeper);
      await p.reload();await t.ready();await t.act('chart');await t.act('sea',at([19].includes(id)?0:[4,21].includes(id)?1:id===15?3:2));
      await t.act('island',at(id));await t.act('sail');
    }
    await p.locator('#seabed').waitFor({state:'hidden'});await t.button('start').waitFor();
    const goal=id===0?'the lower-right bell tower':[19,21,22,23].includes(id)?'both bell towers':'the bell tower';
    const board=p.getByRole('img',{name:/Defend .*bell tower.*Ring Bell/i});
    assert.equal(await board.count(),1);
    const label=await board.getAttribute('aria-label');
    assert.ok(label.includes('Defend '+goal+'.'));assert.doesNotMatch(label,/lighthouse/i);
    if(!id){
      const intro=await p.locator('#battle').innerText();
      assert.match(intro,/lower-right bell tower/i);
      await snap('intro');
      if(size===phone)await accessibility(t,'first watch')
    }
    await fits(t,'entry '+id);
    if(id===21){
      for(let i=0;i<3&&!await t.button('pick','[data-type="buoy"]').count();i++)await t.act('page');
      const buoy=p.getByRole('button',{name:/Aiming Buoy/i});assert.equal(await buoy.count(),1)
    }
    if(keyboard){await board.focus();await p.keyboard.press('Space')}
    else await t.act('start');
    await t.panel('empty').waitFor();const alert=await t.panel('empty').innerText();
    assert.ok(alert.includes('defend '+goal+'.'),alert);assert.doesNotMatch(alert,/lighthouse/i);
    await snap('warning');await fits(t,'empty '+id);
    if(size===phone&&!id)await accessibility(t,'empty primary action');
    await t.act('launch');
    const charge=id===15?2:1;
    const action=p.getByRole('button',{name:new RegExp('^Ring Bell, '+charge+' charge')});
    await action.waitFor();await p.waitForFunction(()=>!document.querySelector('button[data-do=ring]')?.disabled);
    assert.match(await action.innerText(),/Ring Bell/i);
    const before=await action.getAttribute('aria-label');
    if(keyboard){await board.focus();await p.keyboard.press('Space')}
    else await action.tap();
    const after=await t.button('ring').getAttribute('aria-label');
    assert.ok(after.startsWith('Ring Bell, '+(charge-1)+' charge'));
    await fits(t,'ability '+id);
    if(!id){await snap('ability');if(size===phone)await accessibility(t,'ability')}
    await t.act('pause');await t.act('home');await t.ready();t.noErrors();
    list.push({width:size.width,id,goal,label,alert,before,after});console.log(name,goal,before,'→',after)
  }
 }finally{await c.close()}
}
try{
 await review(compact,[0]);
 await review(phone,[0,4,19,21,22,23,15,10]);
 await review({width:844,height:390},[0]);
 await review(desktop,[0])
}finally{
 writeFileSync(path+'/result.json',JSON.stringify(list,null,2)+'\n');
 await b.close();host?.server.close()
}

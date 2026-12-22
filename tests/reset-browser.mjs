
import assert from 'node:assert/strict';
import {serve} from '../tools/serve.mjs';
import {launch,contextFor,watchPage,compact,desktop} from './ui.mjs';
import {KEY,PREVIOUS,LEGACY,progressResetKey,runKey} from '../docs/storage.js';
import {levels} from '../docs/levels.js';
import {newLayout} from '../docs/map-layout.js';
import {Game} from '../docs/game.js';

const {server,url}=await serve(), b=await launch();
const prefs={muted:true,music:false,reduced:true,contrast:true,still:true,speed:2,pauseEdit:false,
 autoNext:true,autoDelay:0,musicVolume:22,sfxVolume:36};
const id=3,legacy=new Game(id,undefined,'classic',{layout:null});
legacy.s.runId='archived-reset-browser';assert(legacy.start());for(let n=0;n<81;n++)legacy.step();
const oldKey=runKey(id,'classic',false,1,null),want=levels.map(l=>l.ordinal<levels[id].ordinal?3:0);
const seeded={
 [KEY]:JSON.stringify({schema:3,selected:'classic',prefs,charts:{classic:{last:id,stars:want,passage:{version:1,through:null}}}}),
 [PREVIOUS]:'{"schema":2,"selected":"classic","charts":{"classic":{"stars":[3]}}}',
 [LEGACY]:'{"stars":[3]}',
 [oldKey]:JSON.stringify({schema:3,state:legacy.s}),
 [runKey(id,'classic',false,1,newLayout(id))+'.keel1.saved.qa']:'retired physical progression slot',
 'kelpchime.drawer.keel':'seen','kelpchime.v3.appearance.bell':'earned skin','another-app.saved-state':'preserved',
 'kelpchime.v3.side.practice':'won practice','kelpchime.v3.side.rescue':'won rescue','kelpchime.v3.side.bonus':'won bonus'
};
const snapshot=t=>t.p.evaluate(async()=>({entries:Object.entries(localStorage).sort(),cache:(await caches.keys()).sort()}));
const storage=t=>t.p.evaluate(key=>JSON.parse(localStorage.getItem(key)),KEY);
async function cases(name,size,keyboard){
 const c=await contextFor(b,size,!keyboard);
 let t;
 try{
  t=await watchPage(c,url,'reset-'+name);await t.offlineReady();
  await t.p.evaluate(s=>{for(const [k,v] of Object.entries(s))localStorage.setItem(k,v)},seeded);
  await t.p.reload();await t.ready();await t.offlineReady();
  const before=await snapshot(t), press=async action=>{
   if(!keyboard)return t.act(action);
   await t.button(action).focus();await t.p.keyboard.press('Enter');t.noErrors()
  };
  const open=async()=>{await press('settings');await press('resetProgress');await t.panel('resetProgress').waitFor()};
  await open();
  assert.equal(await t.panel('resetProgress').locator('h2').innerText(),'Are you sure? This cannot be undone!');
  assert.equal(await t.p.evaluate(()=>document.activeElement.dataset.do),'cancelProgressReset');
  await t.button('confirmProgressReset').evaluate(button=>button.click()); // An untrusted event cannot confirm.
  await press('cancelProgressReset');assert.deepEqual(await snapshot(t),before);
  await press('dismiss');
  const other=await watchPage(c,url,'old-window-for-reset');await other.offlineReady();
  await open();await press('confirmProgressReset');
  await t.panel('resetProgress').getByRole('alert').filter({hasText:'Close other Kelpchime'}).waitFor();
  assert.deepEqual(await snapshot(t),before);await other.p.close();
  // A different project on the same host is not a game window.
  const otherProject=await c.newPage(),otherURL=new URL('elsewhere/',url).href;
  await otherProject.route(otherURL,r=>r.fulfill({body:'<h1>Unrelated app</h1>',contentType:'text/html'}));
  await otherProject.goto(otherURL);
  await c.setOffline(true);await press('confirmProgressReset');
  await t.p.getByText('Progress reset. Your settings are unchanged.',{exact:true}).waitFor();
  const saved=await storage(t);assert.equal(saved.selected,'classic');assert.deepEqual(saved.charts,{});assert.deepEqual(saved.prefs,prefs);
  const after=await snapshot(t);
  assert.deepEqual(after.cache,before.cache);
  assert.equal(Object.fromEntries(after.entries)['another-app.saved-state'],'preserved');
  assert.equal(JSON.parse(Object.fromEntries(after.entries)[progressResetKey]).pending,false);
  for(const key of Object.keys(seeded))if(![KEY,LEGACY,PREVIOUS,'another-app.saved-state'].includes(key))
   assert(!(key in Object.fromEntries(after.entries)),key+' resurrected');
  await t.p.reload();await t.ready();await t.offlineReady();await t.act('chart');
  assert.match(await t.p.locator('#chartHead').innerText(),/0\s*\/\s*72/);
  assert.match(await t.p.locator('#destination .trip').innerText(),/Kitewater Reach/);
  assert.equal(await t.button('sail').count(),1);await otherProject.close();
  t.noErrors();console.log(name,'trusted confirmation, exact Cancel, same-origin isolation, earlier archive purge and offline reset proved');
 }catch(e){await t?.screenshot('failure',true);throw e}
 finally{await c.close()}
}
try{await cases('compact-touch',compact,false);await cases('desktop-keys',desktop,true)}
finally{await b.close();server.close()}

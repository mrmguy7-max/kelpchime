import assert from 'node:assert/strict';
import {serve} from '../tools/serve.mjs';
import {launch,contextFor,watchPage,compact,phone,desktop} from './ui.mjs';
import {fits,hit,accessibility} from './controls.mjs';
import {levels} from '../docs/levels.js';
import {installEarnedActivities} from './earned-activities.mjs';

const {server,url}=await serve(),browser=await launch();
const snapshot=p=>p.evaluate(()=>Object.entries(localStorage).sort());
const settled=t=>t.p.locator('#seabed').waitFor({state:'hidden'});
async function newKitewater(t){await t.act('chart');await t.act('sea','[data-id="0"]');await t.act('island','[data-id="0"]');await t.act('sail');await settled(t)}
const waitReport=async(t,id='result')=>{
  const sheet=t.panel(id);
  await sheet.waitFor({timeout:35000});
  if(id==='result')assert.equal(await t.p.locator('#commands [data-do="start"]').count(),0);
  await fits(t,id);await t.screenshot(id);
  t.noErrors();
  return sheet.innerText()
};
// Observe real canvas drawing in the actual player, not a coordinate
// helper in isolation. The marked route follows every plotted sample and
// stops just inside the physical Bell approach, with no old fixed oval.
async function rescueGuide(t){
 const route=levels[19].routes[1],last=route.samples.at(-1);
 const geometry=await t.p.evaluate(async goal=>{
   const c=document.querySelector('#board').getContext('2d'),points=[],old={},ghost=[];
   for(const name of ['moveTo','lineTo','ellipse']){
    old[name]=c[name];
    c[name]=function(...a){
     if(name==='ellipse'){
      if(a[0]>388&&Math.abs(a[1]-goal.y)<12&&a[2]>20&&a[3]>20)ghost.push(a.slice(0,4))
     } else if(this.getLineDash().join()=== '4,7')points.push(a.slice(0,2));
     return old[name].apply(this,a)
    }
   }
   try{await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))}
   finally{for(const name of Object.keys(old))delete c[name]}
   return {points,ghost}
 },last);
 const expected=route.samples.filter((p,i)=>i>=14&&i<=route.length-8&&(i-14)%3===0).map(({x,y})=>[x,y]);
 assert(geometry.points.length>=expected.length,'marked Gate B route is visible');
 assert.deepEqual(geometry.points.slice(0,expected.length),expected,'each visible guide segment follows the playable route');
 assert.deepEqual(geometry.ghost,[],'no legacy target ring over the east cliff');
 assert(Math.hypot(expected.at(-1)[0]-last.x,expected.at(-1)[1]-last.y)<11,'guide enters the correct Bell mouth');
 await t.act('forecast');
 assert.match(await t.panel('forecast').locator('[data-watch-rules]').innerText(),/from Gate B to the right Bell/);
 await t.act('dismiss');
}
async function rescue(t,rebuild){
  const native=levels[19].layout==='portrait-coast-v1';
  await t.act('activities');await t.act('rescue');
  assert.match(await t.panel('rescue').innerText(),/Gate B is exposed/);
  await t.act('takeWatch');await settled(t);
  await fits(t,'rescue');await t.screenshot('opening');
  const initial=async()=>{
    assert.equal(await t.money(),130);assert.equal(await t.life(),3);
    assert.match(await t.button('start').innerText(),/wave 5/i);
    assert.equal(await t.autoChoice().count(),0);
  };
  await initial();await rescueGuide(t);await t.speed(3);
  if(!rebuild){
    await t.act('start');
    const loss=await waitReport(t);
    assert.match(loss,/No clear pay/);assert.match(loss,/East.*3 escaped/);
    const remaining=native?155:152;
    assert.equal(await t.life(),0);assert.equal(await t.money(),remaining);
    assert.equal(await t.panel('result').getByRole('img',{name:'0 hearts'}).count(),1);
    assert.equal(await t.panel('result').getByRole('img',{name:remaining+' shells'}).count(),1);
    await t.screenshot('loss');
    await t.act('reset');await settled(t);await initial();
    await hit(t,19,9);await t.act('pick','[data-type="arc"]');await t.act('build');
    await t.issue(['upgrade',8,0]);
  }else{
    await t.site(3);await t.act('sell');
    assert.match(await t.button('confirmSell').innerText(),/164/);
    await t.act('confirmSell');assert.equal(await t.money(),294);
    for(const [n,key] of [[10,'arc'],[native?12:3,'dart'],[5,'shoal'],[7,'arc']])await t.issue(['build',n-1,key]);
  }
  assert.equal(await t.money(),rebuild?44:5);
  await t.act('start');
  const mid=await waitReport(t,'intermission');
  assert.match(mid,/West.*11 stopped/);assert.match(mid,/East.*12 stopped/);
  assert.match(mid,/Bounties \+44.*Clear pay \+37/);
  assert.equal(await t.money(),rebuild?125:86);
  await t.act('dismiss','.primary');
  // Outwait both campaign delay settings. No launch while reading or planning.
  await t.p.waitForTimeout(3350);
  assert.match(await t.button('start').innerText(),/wave 6/i);
  if(rebuild)await t.issue(['upgrade',4,0]);
  await t.act('start');
  const win=await waitReport(t);
  assert.match(win,/Both towers saved/);assert.match(win,/59 stopped/);
  assert.match(win,/West.*28 stopped/);assert.match(win,/East.*8 stopped/);
  assert.match(win,/Bounties \+49.*Clear pay \+37/);
  assert.equal(await t.life(),3);assert.equal(await t.money(),rebuild?156:172);
  await t.act('home');await t.ready();
}
async function practice(t){
  await t.act('activities');await t.act('practice');await t.screenshot('drills');
  await t.act('drill','[data-key="armor"]');await settled(t);
  assert.equal(await t.money(),5000);await t.speed(3);
  await t.issue(['build',4,'dart']);
  await t.site(5);
  for(const n of [0,1,1])await t.act('upgrade','[data-id="'+n+'"]');
  await t.act('cancel');assert.equal(await t.money(),4715);
  await t.act('start');await t.p.waitForTimeout(300);
  await t.act('reset');await settled(t);
  assert.equal(await t.life(),6);assert.equal(await t.money(),5000);
  assert.match(await t.button('start').innerText(),/wave 12/i);
  await t.act('pause');await t.act('settings');
  assert.equal(await t.autoChoice().count(),0);
  await t.act('toggle','[data-key="pauseEdit"]');
  await t.act('dismiss');await t.act('exercises');
  await t.act('drill','[data-key="swarm"]');await settled(t);
  assert.match(await t.button('start').innerText(),/wave 17/i);
  await t.speed(3);await t.act('start');await t.act('launch');
  assert.match(await waitReport(t),/No clear pay/);
  await t.act('exercises');await t.act('drill','[data-key="opening"]');await settled(t);
  assert.equal(await t.money(),285);await t.speed(3);
  for(const [n,key] of [[4,'hook'],[2,'arc']]){
    await t.issue(['build',n-1,key]);await t.issue(['upgrade',n-1,0]);
  }
  await t.act('start');
  const win=await waitReport(t);
  assert.match(win,/Practice wave cleared/);assert.match(win,/12 stopped/);
  assert.equal(await t.money(),81);assert.equal(await t.life(),6);
  await t.act('reset');await settled(t);assert.equal(await t.money(),285);
  await t.act('pause');await t.act('home');await t.ready();
}
async function run(size){
  const c=await contextFor(browser,size),label='side-'+size.width;
  try{
    await installEarnedActivities(c);
    const t=await watchPage(c,url,label),p=t.p;
    await t.offlineReady();await c.setOffline(true);await fits(t,'home');
    if(size===desktop){
      const escapePause=async()=>{
        // Chrome's default Escape can cancel the very dialog just opened
        // by keydown. Check both keys after their default actions run.
        await p.keyboard.press('Escape');await t.panel('pause').waitFor();
        await p.keyboard.press('Escape');await t.panel('pause').waitFor({state:'hidden'});
        await p.keyboard.press('p');await t.panel('pause').waitFor();
        await t.button('home').press('Enter');await t.ready()
      };
      await t.button('activities').press('Enter');
      await t.button('practice').focus();await p.keyboard.press('Enter');
      await t.panel('practice').waitFor();await p.keyboard.press('Escape');
      await t.panel('practice').waitFor({state:'hidden'});
      assert(await t.button('practice').evaluate(el=>el===document.activeElement));
      await t.button('practice').press('Enter');await t.button('drill','[data-key="opening"]').press('Enter');
      await settled(t);await escapePause();
      await t.button('activities').press('Enter');
      await t.button('rescue').focus();await p.keyboard.press('Enter');
      await t.button('takeWatch').press('Enter');await settled(t);
      await escapePause();
      assert(await t.button('activities').evaluate(el=>el===document.activeElement));
      await t.button('go').press('Enter');await settled(t);await escapePause();
    }else{
      if(size===phone){
        await t.pace('instant');
        await newKitewater(t);await t.issue(['build',1,'dart']);
        await t.act('start');await p.waitForTimeout(400);await t.act('pause');await t.act('home');await t.ready();
      }else await t.pace('delay');
      const before=await snapshot(p);
      // Detect transient writes too, even if a later write restores the old value.
      await p.evaluate(()=>{
        window.writes=[];
        for(const key of ['setItem','removeItem','clear']){
          const fn=Storage.prototype[key];
          Storage.prototype[key]=function(...args){
            if(this===localStorage)window.writes.push([key,args[0]]);
            return fn.apply(this,args)
          }
        }
      });
      await rescue(t,size===phone);
      if(size===compact)await practice(t);
      assert.deepEqual(await p.evaluate(()=>window.writes),[]);
      assert.deepEqual(await snapshot(p),before);
      await t.act('activities');await t.act('practice');await accessibility(t,'practice');
      await t.act('drill','[data-key="opening"]');await settled(t);
      await p.reload({waitUntil:'domcontentloaded',timeout:45000});await t.ready();await t.offlineReady();
      assert.deepEqual(await snapshot(p),before);
      if(size===phone){
        await t.act('go');await t.panel('pause').waitFor();
        assert.equal(await t.money(),95);
      }
    }
    t.noErrors();console.log(label,'passed');
  }finally{await c.close()}
}
// Reverse keyboard traversal must not scroll a focused drill over the sticky
// header. Click the original screen coordinate so automation cannot scroll
// Close back into view or silently redirect a click to the intended button.
async function practiceClose(size){
  const c=await contextFor(browser,size,true);
  try{
    await installEarnedActivities(c);
    const t=await watchPage(c,url,'practice-close-'+size.width),p=t.p;
    await t.act('activities');await t.act('practice');
    const sheet=t.panel('practice'),close=sheet.getByRole('button',{name:'Close',exact:true});
    await close.waitFor();
    await sheet.evaluate(e=>Promise.all(e.getAnimations().map(a=>a.finished)));
    const settle=()=>p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
    await settle();
    assert(await close.evaluate(e=>e===document.activeElement));
    const box=await close.boundingBox(),x=box.x+box.width/2,y=box.y+box.height/2;
    const first=sheet.locator('[data-key="opening"]'),armor=sheet.locator('[data-key="armor"]'),swarm=sheet.locator('[data-key="swarm"]');
    // The raw label text contains every option, but the real combobox
    // accessible name excludes its own options. Keep native Tab traversal.
    const selectors=[['Island','sandboxIsland'],['Difficulty','sandboxDifficulty'],['Wave','sandboxWave']];
    const fields=selectors.map(([name])=>sheet.getByRole('combobox',{name,exact:true}));
    for(const [i,[name,id]] of selectors.entries())
      assert.equal(await fields[i].getAttribute('id'),id,name+' labels the actual sandbox input');
    const forward=[...fields,sheet.getByRole('button',{name:'Plan selected wave'}),
      first,armor,swarm,sheet.getByRole('button',{name:'Return to campaign'})];
    for(const target of forward){
      await p.keyboard.press('Tab');
      assert(await target.evaluate(e=>e===document.activeElement),
        t.label+' Tab order: '+await target.evaluate(e=>e.id||e.dataset.key||e.textContent.trim()));
    }
    for(const target of [swarm,armor,first]){
      await p.keyboard.press('Shift+Tab');
      assert(await target.evaluate(e=>e===document.activeElement),t.label+' reverse Tab order');
    }
    await settle();
    assert(await first.evaluate(e=>e===document.activeElement));
    const target=await close.evaluate((e,[x,y])=>e.contains(document.elementFromPoint(x,y)),[x,y]);
    await t.screenshot('reverse-tab');
    await p.mouse.click(x,y);
    await sheet.waitFor({state:'hidden'});
    await t.panel('activities').waitFor();
    assert(await t.button('practice').evaluate(el=>el===document.activeElement));
    const screen=await p.locator('.screen:not([hidden])').getAttribute('id');
    console.log(t.label,'Close exposed',target,'click reached',screen);
    assert.equal(screen,'home','clicking Close launched an exercise');
    assert(target,'focused drill covers Close');
    t.noErrors()
  }finally{await c.close()}
}
try{
  for(const size of [compact,{width:568,height:320},{width:844,height:390}])await practiceClose(size);
  for(const size of [compact,phone,desktop])await run(size)
}
finally{await browser.close();server.close()}

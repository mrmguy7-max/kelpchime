import assert from 'node:assert/strict';
import {proveWorkshopControls} from './workshop-native.mjs';
import {createRequire} from 'node:module';
import {levels} from '../docs/levels.js';
import {runKey} from '../docs/storage.js';

const axePath=createRequire(import.meta.url).resolve('axe-core/axe.min.js');
const tags=['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa'];
export async function accessibility(t,stage) {
  const p=t.p;
  if(!await p.evaluate(()=>!!window.axe))await p.addScriptTag({path:axePath});
  const results=await p.evaluate(async tags=>{
    const out=await window.axe.run(document,{runOnly:{type:'tag',values:tags},resultTypes:['violations']});
    return out.violations.map(x=>[x.id,x.nodes.map(y=>[String(y.target),y.failureSummary])]);
  },tags);
  assert.deepEqual(results,[],t.label+' · '+stage+' accessibility');
}

// Assert touchable size and unclipped controls in the active layer. Tall modal
// content can scroll vertically, and its close button must remain reachable.
export async function fits(t,stage) {
  // Every deliberately scrolling control gets a stricter native reveal,
  // text and tappability check. These are not waived as offscreen buttons.
  await proveWorkshopControls(t);
  const issues=await t.p.evaluate(()=>{
    const dialog=document.querySelector('dialog[open]');
    const host=dialog||document.querySelector('.screen:not([hidden])');
    const errors=[];
    const box=host.getBoundingClientRect();
    if(box.x<-.51||box.right>innerWidth+.51||box.y<-.51||box.bottom>innerHeight+.51)errors.push('outside viewport');
    if(host.scrollWidth>host.clientWidth+2)errors.push('horizontal overflow');
    const buttons=host.querySelectorAll('button,select[data-key]');
    for(const btn of buttons) {
      const r=btn.getBoundingClientRect();
      if(!r.width||!r.height||btn.closest('.placedWorkshop'))continue;
      const label=btn.ariaLabel||btn.innerText||btn.title||btn.dataset.do;
      if(!btn.ariaLabel&&!btn.innerText.trim()&&!btn.title)errors.push('unnamed '+label);
      if(r.width<43.9||r.height<43.9)errors.push('small '+label+' '+r.width+'×'+r.height);
      // Offscreen cards must stay inside the native horizontal scroller.
      // Check the visible part of a peeking card instead of its hidden center.
      const strip=btn.closest('.towerStrip'),clip=strip?.getBoundingClientRect();
      const left=clip?Math.max(r.left,clip.left):r.left,right=clip?Math.min(r.right,clip.right):r.right;
      if(clip&&(clip.left<-.51||clip.right>innerWidth+.51||r.top<clip.top-.51||r.bottom>clip.bottom+.51))errors.push('bad strip bounds '+label);
      if(left<-.51||right>innerWidth+.51||(!dialog&&(r.top<-.51||r.bottom>innerHeight+.51)))errors.push('clipped '+label);
      if(clip&&right-left<2)continue;
      if(!dialog&&!btn.disabled) {
        const center=document.elementFromPoint((left+right)/2,r.y+r.height/2);
                // An intentionally expanded ordinary workshop may overlay a lower map pad.
        // Only that active overlay is allowed; all uncovered pads and the closed
        // dock still obey real hit tests. Map-pointing mode may not use this exception.
        const coveredByWorkshop=btn.matches('#posts .post')&&center?.closest('#towerWorkshop')&&
          !document.querySelector('#stage.pointing')&&!!document.querySelector('#towerWorkshop>.placedWorkshop');
        const coveredByRoster=btn.matches('#posts .post')&&center?.closest('#towerTray:not([hidden])')&&
          !document.querySelector('#stage.pointing');
        if(!btn.contains(center)&&!coveredByWorkshop&&!coveredByRoster)errors.push('covered '+label);
      }
    }
    return errors;
  });
  assert.deepEqual(issues,[],t.label+' · '+stage);
}

// Convert authored world points using the *drawn* board transform, never
// the HTML hitboxes or a second copy of the renderer's camera-fit formula.
export async function paintedPads(t,id) {
  return t.p.locator('#board').evaluate((canvas,pads)=>{
    const r=canvas.getBoundingClientRect(),m=canvas.getContext('2d').getTransform();
    const sx=r.width/canvas.width,sy=r.height/canvas.height;
    return pads.map(({x,y})=>[
      r.left+(m.a*x+m.c*y+m.e)*sx,
      r.top+(m.b*x+m.d*y+m.f)*sy
    ]);
  },levels[id].pads)
}
export async function hit(t,id,number,offset=0) {
  const centers=await paintedPads(t,id),[cx,y]=centers[number-1],preferred=cx+offset;
  // When two minimum targets touch, tap the near edge only if that point
  // is physically closer to the requested pad than any of its neighbors.
  const x=centers.some(([a,b],i)=>i!==number-1&&Math.hypot(a-preferred,b-y)<Math.abs(offset)+.5)?cx:preferred;
  await t.revealPad(t.button('site','[data-id="'+(number-1)+'"]'),[x,y]);
  if(t.touch)await t.p.touchscreen.tap(x,y);else await t.p.mouse.click(x,y);
  const selected=t.p.locator('#posts [aria-pressed="true"]');
  assert.equal(await selected.count(),1,'must hit exactly one site');
  assert.equal(await selected.getAttribute('data-id'),String(number-1),'wrong site selected');
}

export async function controls(t,scan=false) {
  const p=t.p;
  const check=async stage=>{
    await p.evaluate(()=>Promise.all(document.getAnimations().filter(a=>a.effect?.getTiming().iterations!==Infinity).map(a=>a.finished.catch(()=>{}))));
    await fits(t,stage);
    if(scan)await accessibility(t,stage);
  };
  await check('home');
  await t.act('difficulty');await check('difficulty');
  assert.equal(await t.button('selectMode').count(),3);
  await t.act('dismiss');
  await t.act('audio');assert.equal((await t.log()).prefs.muted,true);
  await t.act('settings');
  await check('settings');
  for(const [key,on] of [['muted',false],['music',true],['reduced',false],['contrast',false]]) {
    const toggle=t.button('toggle',`[data-key="${key}"]`);
    assert.equal(await toggle.getAttribute('aria-checked'),String(on));
    await t.act('toggle',`[data-key="${key}"]`);
    assert.equal(await toggle.getAttribute('aria-checked'),String(!on));
  }
  await t.act('speed');await t.act('install');
  await t.offlineReady();await check('install');
  const setup=await t.panel('install').innerText();
  assert.match(setup,/Ready offline/);
  assert.match(setup,/Add to Home Screen/);assert.match(setup,/Chrome/);
  await t.act('dismiss');await t.act('dismiss');
  await t.act('guide');await check('rules');
  for(const [id,count] of [[1,16],[2,14],[0,0]]){
    await t.act('chapter',`[data-id="${id}"]`);
    const guide=t.panel('guide');
    assert.equal(await guide.locator('article').count(),count);
    if(id===2){
      for(const name of ['Breakwater Crown','Skiff','Choir Mantis','The Unmoored']){
        assert.equal(await guide.getByRole('heading',{name,exact:true}).count(),1)
      }
      await check('swimmers');
    }
    if(id===1){assert.equal(await guide.getByRole('heading',{name:/^Leviathan Keel/}).count(),1);await check('towers')}
  }
  await t.act('dismiss');
  await p.reload();await t.ready();
  assert.deepEqual((await t.log()).prefs,{muted:false,music:false,reduced:true,contrast:true,speed:2,pauseEdit:true,autoNext:false,autoDelay:3,still:false,musicVolume:42,sfxVolume:70});
  assert.ok(await p.locator('body.reduced.contrast').count());
  await t.act('chart');await check('chart');
  assert.equal(await t.button('sea').count(),4);
  const chart=[[0,1,18,2,19,3],[4,20,5,6,21,7],[8,22,9,10,23,11],[12,13,14,15,16,17]];
  for(const [i,ids] of chart.entries()){
    await t.act('sea','[data-id="'+i+'"]');
    assert.deepEqual(await t.button('island').evaluateAll(nodes=>nodes.map(b=>Number(b.dataset.id))),ids);
    await check('sea '+(i+1));
  }
  await t.act('island','[data-id="17"]');
  assert.equal(await t.button('sail').isEnabled(),false);
  await t.act('sea','[data-id="0"]');
  await t.act('island','[data-id="0"]');await t.act('sail');
  // The scene art loads asynchronously; the visible seabed deliberately
  // catches taps until the board is ready. Assert the whole board is
  // reachable after that real readiness signal, not after CSS alone.
  await p.locator('#seabed').waitFor({state:'hidden',timeout:10000});
  await check('battle');await t.act('forecast');await check('forecast');
  await t.act('guide');await t.act('dismiss');assert.ok(await t.panel('forecast').isVisible());await t.act('dismiss');
  await t.act('pick','[data-type="bomb"]');
  await hit(t,0,2,10);await check('preview');
  assert.match(await t.button('build').innerText(),/Mortar/);
  await t.screenshot('preview');
  await t.act('pick','[data-type="dart"]');await t.act('build');
  assert.equal(await t.money(),95);
  await hit(t,0,2,-11);await check('workshop');
  for(const name of ['Strong','Hunt','Last','Weak','First']){
    await t.act('aim');assert.equal(await t.button('aim').locator('[data-target-value]').innerText(),name);
  }
  await t.act('upgrade');assert.equal(await t.money(),45);
  // Verify the product's immediate focus before the geometry check deliberately
  // uses keyboard focus to reveal real branches on mobile WebKit.
  assert.equal(await p.evaluate(()=>document.activeElement.dataset.do),'cancel');
  await check('branches');
  assert.equal(await t.button('upgrade').count(),2);
  assert.equal(await t.button('upgrade','[data-id="1"]').isEnabled(),false);
  await p.getByRole('region',{name:'Tower details and upgrades'}).focus();
  let doneReachable=false;
  for(let i=0;i<8;i++){
   await p.keyboard.press('Tab');
   const where=await p.evaluate(()=>{
    const active=document.activeElement;
    return active.closest('#towerWorkshop')?(active.dataset.do||'in-workshop'):'outside'
   });
   if(where==='cancel'){doneReachable=true;break}
   if(where==='outside')break;
  }
  assert(doneReachable,'native Tab must return to Done past unavailable upgrade choices');
  await t.act('sell');assert.equal(await t.money(),140);
  await t.site(2);await t.act('pick','[data-type="dart"]');await t.act('build');
  await t.act('start');await t.button('ring').waitFor();
  await p.waitForTimeout(370);
  await hit(t,0,2);
  assert.match(await p.locator('#hud .kicker').textContent(),/Wave on hold/);
  await t.act('sell');await check('partial sale');
  assert.match(await t.button('confirmSell').innerText(),/36/);
  await t.act('unsell');await t.act('sell');await t.act('confirmSell');
  assert.equal(await t.money(),131);
  await t.site(5);await t.act('pick','[data-type="dart"]');await t.act('build');assert.equal(await t.money(),86);
  await t.act('ring');assert.equal(await t.button('ring').isDisabled(),true);
  await t.act('pause');await check('pause');
  const frozen=await t.state();assert.equal(frozen.uses,1);assert.equal(frozen.bell,0);
  await t.act('settings');await t.act('dismiss');await t.act('restart');await t.act('dismiss','.minor');
  assert.deepEqual(await t.state(),frozen);
  await t.act('chart');await t.act('home');
  assert.match(await t.button('go').innerText(),/Resume game/);
  await t.act('go');await t.panel('pause').waitFor();
  assert.deepEqual(await t.state(),frozen);
  await t.act('resume');await p.waitForTimeout(650);await t.act('pause');
  const later=await t.state();assert.ok(later.tick>frozen.tick);
  await p.reload();await t.ready();await t.act('go');
  await t.panel('pause').waitFor();
  assert.deepEqual(await t.state(),later);
  await t.act('resume');await t.act('pause');
  await t.act('restart');await t.act('replay');
  assert.equal(await t.money(),140);assert.equal((await t.state()).wave,0);
  t.noErrors();
}

export async function background(t) {
  const p=t.p;
  await t.site(2);await t.act('pick','[data-type="dart"]');await t.act('build');await t.act('start');
  await p.waitForTimeout(350);
  // Browser headless tabs may all remain 'visible'. Perform a real away/back
  // navigation and observe the application's pagehide handler, never fake hidden.
  const current=await t.state();
  assert.equal(current.id,0);
  const key=runKey(current.id,current.difficulty,current.free,current.scoreRevision,current.layout);
  await p.evaluate(key=>window.addEventListener('pagehide',()=>{
    const saved=JSON.parse(localStorage.getItem(key)).state;
    sessionStorage.setItem('qa.leave',JSON.stringify({tick:saved.tick,paused:document.querySelector('dialog').open}));
  },{once:true}),key);
  await p.goto('about:blank');
  await p.waitForTimeout(950);
  await p.goBack();
  await p.locator('#sheet[open],#home:not([hidden]) [data-do="go"]').waitFor();
  const leave=await p.evaluate(()=>JSON.parse(sessionStorage.getItem('qa.leave')));
  assert.ok(leave?.paused&&leave.tick>0);
  if(await t.button('go').isVisible())await t.act('go');
  await t.panel('pause').waitFor();
  const state=await t.state();
  assert.equal(state.tick,leave.tick);
  await p.waitForTimeout(1100);
  assert.deepEqual(await t.state(),state);
  await t.act('resume');await p.waitForTimeout(370);await t.act('pause');
  assert.ok((await t.state()).tick>state.tick);
  await t.act('restart');await t.act('replay');
}

export async function loss(t) {
  await t.speed(3);await t.act('start');
  await t.panel('empty').waitFor();await t.act('dismiss','.primary');
  await t.act('start');await t.act('launch');
  await t.finishWave(true);
  assert.equal(await t.life(),0);
  assert.match(await t.panel('report').innerText(),/Bell tower breached/);
  await fits(t,'loss');
  await t.screenshot('loss');
  await t.p.reload();await t.ready();
  assert.match(await t.button('go').innerText(),/Try again/);
  await t.act('go');await t.act('retry');
  assert.equal(await t.money(),140);assert.equal(await t.life(),6);
  assert.equal((await t.state()).mode,'plan');assert.equal((await t.state()).tick,0);
  await t.island(0);
  await t.act('next');
  assert.equal(await t.p.locator('#hud h2').innerText(),levels[1].name);
  await t.act('pause');await t.act('chart');
  assert.equal(await t.button('island','[data-id="0"]').getAttribute('aria-label'),'01 Kitewater Reach, 3 stars');
  await t.act('island','[data-id="0"]');await t.act('sail');
  await t.act('pause');await t.act('chart');await t.act('island','[data-id="1"]');await t.act('sail');
  assert.equal(await t.p.locator('#hud h2').innerText(),levels[1].name);
  t.noErrors();
}
export async function keyboard(t) {
  const p=t.p;
  await p.keyboard.press('Tab');
  assert.equal(await p.evaluate(()=>document.activeElement.dataset.do),'difficulty');
  await p.keyboard.press('Enter');await t.panel('difficulty').waitFor();
  await p.keyboard.press('Escape');await t.panel('difficulty').waitFor({state:'hidden'});
  await p.keyboard.press('Tab');
  assert.equal(await p.evaluate(()=>document.activeElement.dataset.do),'audio');
  await p.keyboard.press('Tab');await p.keyboard.press('Enter');await t.panel('settings').waitFor();
  await p.keyboard.press('Escape');await t.panel('settings').waitFor({state:'hidden'});
  await t.act('go');await p.keyboard.press('2');
  assert.equal(await t.button('pick','[data-type="bomb"]').getAttribute('aria-pressed'),'true');
  await p.keyboard.press('Escape');await t.button('start').waitFor();
  await p.locator('#board').focus();await p.keyboard.press('Tab');await p.keyboard.press('Enter');
  assert.equal(await t.button('build').count(),0,'empty site opens the roster, not a stale purchase');
  await p.keyboard.press('1');
  await t.button('build').waitFor();
  await t.button('build').focus();await p.keyboard.press('Enter');
  assert.equal(await t.money(),95);
  await p.locator('#board').focus();await p.keyboard.press('Space');await t.button('ring').waitFor();
  await p.keyboard.press('p');await t.panel('pause').waitFor();await p.keyboard.press('p');
  await t.panel('pause').waitFor({state:'hidden'});
  // The bell intentionally stays disabled until the first swimmer is in water.
  await t.button('ring',':enabled').waitFor();
  await p.locator('#board').focus();await p.keyboard.press('Space');
  assert.equal((await t.state()).uses,1);t.noErrors();
}

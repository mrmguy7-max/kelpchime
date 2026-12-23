import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {chromium,webkit} from 'playwright';

import {levels,levelFor} from '../docs/levels.js';
import {trial} from './plans.mjs';
import {runKey} from '../docs/storage.js';
import {trackFor} from '../docs/map-layout.js';
import {journey,finaleId} from '../docs/navigation.js';
import {gear,beasts} from '../docs/catalog.js';
import {COAST_SCORE,normalScore} from '../docs/scores.js';
export const phone={width:390,height:844};
export const desktop={width:1366,height:768};
export const compact={width:320,height:568};
export const iphone={width:375,height:667};
export const launchOptions={executablePath:process.env.KELP_CHROME,args:['--disable-dev-shm-usage']};
export async function launch(engine='chromium') {
  return engine==='webkit'?webkit.launch({executablePath:webkit.executablePath()}):chromium.launch(launchOptions);
}
export const options=(size,touch=size.width<900)=>({
  viewport:size,hasTouch:touch,isMobile:touch,deviceScaleFactor:1,
  locale:'en-US',timezoneId:'UTC'
});
export const contextFor=(browser,size,touch)=>browser.newContext(options(size,touch));
export async function watchPage(context,url,label,settings={}) {
  const page=await context.newPage();
  const issues=[];
  page.setDefaultTimeout(8000);
  page.on('pageerror',e=>issues.push('error '+e.message+' '+e.stack));
  page.on('console',msg=>{if(msg.type()==='error')issues.push('console '+msg.text())});
  page.on('response',r=>{if(r.status()>=400)issues.push(r.status()+' '+r.url())});
  page.on('crash',()=>issues.push('Page crashed'));
  if(settings.before)await settings.before(page);
  await page.goto(url,{waitUntil:'domcontentloaded',timeout:45000});
  const play=new Player(page,label,issues);
  await play.ready();
  return play;
}
export class Player {
  constructor(page,label,issues) {
    this.p=page;this.label=label;this.issues=issues;
    this.capture=process.env.KELP_SHOTS==='1';
  }
  async ready() {
    const p=this.p;
    await p.locator('#home:not([hidden]) [data-do="go"]').waitFor({timeout:25000});
    await p.evaluate(()=>document.fonts.ready);
    this.touch=await p.evaluate(()=>navigator.maxTouchPoints>0);
    this.noErrors();
  }
  async offlineReady() {
    await this.p.waitForFunction(()=>window.harbor?.status().cached&&navigator.serviceWorker.controller,null,{timeout:27000});
    this.noErrors();
  }
  async screenshot(name,force=false) {
    if(!this.capture&&!force)return;
    await mkdir('test-results',{recursive:true});
    try{await this.p.screenshot({path:`test-results/${this.label}-${name}.png`,animations:'disabled'})}
    catch(e){
      if(!force)throw e;
      // The original browser error remains the primary diagnostic.
      console.error('Screenshot recovery failed',this.label,name,e.message,this.issues)
    }
  }
  noErrors(){assert.deepEqual(this.issues,[],this.label+' page or console errors: '+this.issues.join('\n'))}
  button(key,attr='') {
    const selector=`button[data-do="${key}"]${attr}:visible`;
    return this.p.locator(`#sheet[open] ${selector}, body:not(:has(#sheet[open])) .screen:not([hidden]) ${selector}`);
  }
  async act(key,attr='') {
    const b=this.button(key,attr);
    try {
      if(key==='pick'&&!await b.count()) {
        if(await this.button('changeTower').count())await this.act('changeTower');
        else if(await this.button('trayOpen').count())await this.act('trayOpen');
      }
      // Reach offscreen towers with the same visible buttons as a player.
      if(key==='pick')for(let i=0;i<15;i++){
        const dir=await b.evaluate(e=>{
          const strip=e.closest('.towerStrip');
          if(!strip)return 0; // The frozen v2 edition exposes its native cards without a modern scrolling roster.
          const r=e.getBoundingClientRect(),box=strip.getBoundingClientRect();
          return r.left<box.left-.51?-1:r.right>box.right+.51?1:0
        });
        if(!dir)break;
        await this.act('browse','[data-id="'+dir+'"]')
      }
      if(key==='site'&&await b.count()===1)await this.revealPad(b);
      await b[this.touch?'tap':'click']();
      this.noErrors();
    } catch(e) {
      await this.screenshot('failure-'+key,true);
      throw new Error(`${this.label} ${key}${attr} failed · ${await this.p.locator('body').innerText()}\n${e.message}`,{cause:e});
    }
  }
  // An ordinary opened information/roster panel may intentionally overlay
  // lower pads. Reveal only through the same native Hide/Done a user presses.
  // An unexpected obstruction or a pointing-state obstruction is still a failure.
  async revealPad(button,point=null){
    await this.p.locator('#seabed').waitFor({state:'hidden'});
    for(let i=0;i<3;i++){
      const action=await button.evaluate((e,q)=>{
        const r=e.getBoundingClientRect(),hit=document.elementFromPoint(...(q||[r.x+r.width/2,r.y+r.height/2]));
        if(e.contains(hit))return 'clear';
        if(document.querySelector('#stage.pointing'))return null;
        if(hit?.closest('#towerWorkshop')&&document.querySelector('#towerWorkshop>.placedWorkshop'))return 'cancel';
        if(hit?.closest('#towerTray')&&document.querySelector('#towerTray:not([hidden])')){
          return document.querySelector('#towerTray').dataset.placing==='true'?'cancel':'trayClose'
        }
        return null
      },point);
      if(action==='clear')return;
      assert(action,'unexpected obstruction of native pad');
      await this.act(action);
      await this.p.evaluate(()=>new Promise(r=>requestAnimationFrame(r)));
    }
    assert.fail('Hide/Done did not restore native pad');
  }
  panel(name){return this.p.locator(`#sheet[open][data-panel="${name}"]`)}
  async money(){return Number(await this.p.locator('#wallet').innerText())}
  async life(){return Number(await this.p.locator('#life').innerText())}
  async state(id=0,mode,free=false,revision) {
    const selected=await this.log();
    const which=mode||selected.selected;
    const active=selected.scoreRevision??1;
    const current=revision??(which===selected.selected?active:active===COAST_SCORE?normalScore(which):which==='classic'?1:2);
    const original=runKey(id,which,free,current);
    const revised=runKey(id,which,free,current,levels[id]?.layout);
    const keys=revised===original?[original]:[revised,original];
    if(revision===undefined&&which!==selected.selected&&current===2)keys.push(runKey(id,which,free));
    return this.p.evaluate(entries=>{
      for(const k of entries){const s=JSON.parse(localStorage.getItem(k))?.state;if(s)return s}
    },keys);
  }
  async log(){
    return this.p.evaluate(coast=>{
      const book=JSON.parse(localStorage.getItem('kelpchime.v3.keeper'));
      const root=book.charts[book.selected]||{},picked=book.scoreRevision===coast?root.coastScore||{}:book.scoreRevision===2?root.extended||{}:root;
      return {...book,...picked};
    },COAST_SCORE);
  }
  // Used by layout and focused late-map tests only. Never called from campaign.mjs.
  async unlock(id,mode='classic'){
    const stars=levels.map(l=>l.ordinal<levels[id].ordinal?3:0);
    const probes={};for(const l of levels)if(l.fixture){
      (probes[l.fixture]??={stars:{}}).stars[l.id]=stars[l.id];stars[l.id]=0;
    }
    assert.equal(journey[levels[id].ordinal-1],id);
    const chart={stars,probes,last:id,passage:{version:1,through:null}};
    await this.p.evaluate(([id,selected,chart])=>localStorage.setItem('kelpchime.v3.keeper',JSON.stringify({
      schema:3,selected,charts:{[selected]:chart},prefs:{muted:true}
    })),[id,mode,chart]);
    await this.p.reload({waitUntil:'domcontentloaded',timeout:45000});await this.ready();
  }
  autoChoice(){
    return this.p.locator('#sheet[open] select[data-key="autoNext"], body:not(:has(#sheet[open])) .screen:not([hidden]) select[data-key="autoNext"]')
  }
  async pace(value){
    const home=await this.p.locator('#home:not([hidden])').count()&&!await this.p.locator('#sheet[open]').count()&&!await this.autoChoice().count();
    if(home)await this.act('settings');
    const choice=this.autoChoice();
    if(this.touch)await choice.tap();else await choice.focus();
    await choice.selectOption(value);
    assert.equal(await this.autoChoice().inputValue(),value);
    if(home)await this.act('dismiss');
    this.noErrors()
  }
  async speed(n) {
    for(let i=0;i<3;i++) {
      if((await this.button('speed').innerText()).includes(n+'×'))return;
      await this.act('speed');
    }
    throw Error('Speed switch did not reach '+n);
  }
  async site(n){return this.act('site',`[data-id="${n-1}"]`)}
  async issue(order) {
    const [op,i,arg]=order;
    await this.site(i+1);
    if(op==='build') {
      await this.act('pick',`[data-type="${arg}"]`);
      assert.match(await this.button('build').innerText(),new RegExp(gear[arg].name));
      await this.act('build');
    } else if(op==='sell') {
      await this.act('sell');
      if(await this.button('confirmSell').isVisible())await this.act('confirmSell');
    } else if(op==='upgrade') {
      await this.act('upgrade',arg===undefined?'':`[data-id="${arg}"]`);
      assert.equal(await this.button('site','[aria-pressed="true"]').getAttribute('data-id'),String(i));
      await this.act('cancel'); // Done returns to the board for the next scripted order.
    } else {
      const value=()=>this.button('aim').locator('[data-target-value]').innerText();
      for(let j=0;j<5&&(await value())!==arg;j++)await this.act('aim');
      assert.equal(await value(),arg);
      await this.act('cancel');
    }
  }
  async finishWave(final) {
    const next=final?this.panel('report'):this.p.locator('#sheet[open][data-panel="report"], #battle:not([hidden]) button[data-do="start"]');
    await next.waitFor({timeout:68000});
    this.noErrors();
  }
  // Real taps or clicks only. No page clock override or access to the running
  // game object. Compare each launch, settlement and displayed final receipt.
  async island(id,script,settings={}) {
    const {p}=this,active=await this.log();
    const mode=active.selected,revision=active.scoreRevision??1;
    const l=levelFor(id,mode,revision),expected=trial(id,mode,script,{revision});
    assert(expected.win,l.name+' certificate fails on '+mode);
    assert.equal(await p.locator('#hud h2').innerText(),l.name);
    assert.equal(await this.life(),l.hearts||6);
    await this.speed(3);
    const title='island-'+String(l.ordinal).padStart(2,'0');
    await this.screenshot(title+'-map');
    let wallet=l.bank;
    for(const [i,wave] of expected.order.entries()) {
      const note=this.label+' '+l.name+' wave '+(i+1),final=i===l.waves.length-1;
      assert.equal(await this.money(),wallet,note+' starting budget');
      assert.match(await this.button('start').innerText(),new RegExp('wave '+(i+1)));
      for(const command of wave.acts)await this.issue(command);
      assert.equal(await this.money(),wave.cash,note+' planning budget');
      if(i+1===expected.master){
        const built=(await this.state(id)).towers,slot=built.findIndex(t=>t&&t.grade>=4);
        assert.ok(slot>=0);await this.site(slot+1);
        assert.equal(await this.button('upgrade').count(),0);
        await this.screenshot(title+'-mastery');
        await this.act('cancel');
        console.log(note,'·',gear[built[slot].type].name,'mastered,',wave.cash,'left.');
      }
      if(settings.beforeWave)await settings.beforeWave(i,wave,this);
      await this.act('start');
      await this.button('ring').waitFor();
      const kind=id===finaleId&&final?(revision===COAST_SCORE?l.waves.at(-1).queue.find(q=>beasts[q.kind]?.boss)?.kind:revision===2?'unmooredB':'w'):null;
      if(kind&&settings.boss!==false){
        const tick=l.waves.at(-1).queue.find(q=>q.kind===kind).tick;
        const slot=this.prefix?this.prefix+mode+'.watch.'+id:runKey(id,mode,false,revision,l.layout);
        await p.waitForFunction(({slot,kind})=>JSON.parse(localStorage.getItem(slot))?.state?.enemies.some(e=>e.kind===kind),{slot,kind},{timeout:20000+tick*1000/90});
        await this.screenshot(title+'-boss');
        await this.act('pause');
        const before=await this.state(id);
        const boss=before.enemies.find(e=>e.kind===kind);
        const hp=expected.game.health(kind,l.waves.at(-1));
        assert.equal(boss.max,hp);
        await p.reload();await this.ready();await this.offlineReady();
        await this.act('go');await this.panel('pause').waitFor();
        assert.deepEqual(await this.state(id),before,'boss combat changed on reload');
        await this.act('resume');
        console.log(this.label,'·',kind,'retained',boss.hp,'of',hp,'health through reload');
      }else if((i===1||i===l.waves.length-2)&&this.capture){
        await p.waitForTimeout(1780);await this.screenshot(title+'-action-'+i);
      }
      await this.finishWave(final);
      if(settings.afterWave)await settings.afterWave(i,wave,this);
      wallet=wave.receipt.balance;
      assert.equal(await this.life(),wave.hp,note+' outcome');
      assert.equal(await this.money(),wallet,note+' paid balance');
      if(!final)assert.deepEqual((await this.state(id)).receipt,wave.receipt,note+' receipt');
    }
    const finish=this.panel('report');
    assert.equal(await finish.locator('#modalHeading').textContent(),id===finaleId?'The coast sings':[8,19,20,21,22,23].includes(id)?'Bell towers defended':'Bell tower defended');
    assert.equal(await this.state(id),undefined);
    const log=await this.log();
    assert.equal(log.selected,mode);
    const record=l.fixture?log.probes[l.fixture]:log;
    const track=trackFor(id,expected.game.s.layout);
    const paid=track?record[track+'Wins'][id]:record.wins[id];
    const receipt=track?log[track+'Receipt']:log.receipt;
    assert.deepEqual(receipt,{id,runId:paid.runId,...expected.game.s.receipt,...(l.fixture?{fixture:l.fixture}:{})});
    for(const key of ['bounty','award','balance','interest']){
      if(key==='interest'&&!receipt.interest)continue;
      assert.equal(Number(await finish.locator('[data-pay="'+key+'"]').textContent()),receipt[key],key);
    }
    // A recorded four-heart film defense is a two-star win. All ordinary
    // campaign routes are separately required to earn the full three.
    const earned=expected.hp===(l.hearts||6)?3:expected.hp>=3?2:1;
    assert.equal(record.stars[id],earned);
    assert.equal(paid.uses,0);assert.equal(paid.kills,expected.stops);
    await this.screenshot(title+'-won');
    console.log(this.label,'·',l.ordinal,l.name,l.waves.length,'waves',expected.hp,'hearts',expected.stops,'stops',wallet,'left, final bounty',receipt.bounty,'clear',receipt.award);
    this.noErrors();
  }
}

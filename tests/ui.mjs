import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {chromium,webkit} from 'playwright';
import {orders,scenario} from './scenario.mjs';
import {levels} from '../docs/levels.js';
import {routes} from './plans.mjs';
import {gear} from '../docs/catalog.js';
export const phone={width:390,height:844};
export const desktop={width:1366,height:768};
export const compact={width:320,height:568};
export const iphone={width:375,height:667};
export const launchOptions={executablePath:process.env.KELP_CHROME,args:['--disable-dev-shm-usage']};
export async function launch(engine='chromium') {
  return engine==='webkit'?webkit.launch():chromium.launch(launchOptions);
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
    await this.p.screenshot({path:`test-results/${this.label}-${name}.png`,animations:'disabled'});
  }
  noErrors(){assert.deepEqual(this.issues,[],this.label+' page or console errors: '+this.issues.join('\n'))}
  button(key,attr='') {
    const selector=`button[data-do="${key}"]${attr}:visible`;
    return this.p.locator(`#sheet[open] ${selector}, body:not(:has(#sheet[open])) .screen:not([hidden]) ${selector}`);
  }
  async act(key,attr='') {
    const b=this.button(key,attr);
    try {
      await b[this.touch?'tap':'click']();
      this.noErrors();
    } catch(e) {
      await this.screenshot('failure-'+key,true);
      throw new Error(`${this.label} ${key}${attr} failed · ${await this.p.locator('body').innerText()}\n${e.message}`,{cause:e});
    }
  }
  panel(name){return this.p.locator(`#sheet[open][data-panel="${name}"]`)}
  async money(){return Number(await this.p.locator('#wallet').innerText())}
  async life(){return Number(await this.p.locator('#life').innerText())}
  async state(id=0,mode) {
    return this.p.evaluate(([i,d])=>{
      const selected=d||JSON.parse(localStorage.getItem('kelpchime.v2.keeper')).selected;
      return JSON.parse(localStorage.getItem('kelpchime.v2.'+selected+'.watch.'+i))?.state;
    },[id,mode]);
  }
  async log(){
    return this.p.evaluate(()=>{
      const book=JSON.parse(localStorage.getItem('kelpchime.v2.keeper'));
      return {...book,...book.charts[book.selected]};
    });
  }
  // Used by layout and focused late-map tests only. Never called from campaign.mjs.
  async unlock(id,mode='classic'){
    await this.p.evaluate(([id,selected])=>localStorage.setItem('kelpchime.v2.keeper',JSON.stringify({
      schema:2,selected,charts:{[selected]:{stars:Array(id).fill(3),last:id}},prefs:{muted:true}
    })),[id,mode]);
    await this.p.reload();await this.ready();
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
      if(arg!=='dart')await this.act('pick',`[data-type="${arg}"]`);
      assert.match(await this.button('build').innerText(),new RegExp(gear[arg].name));
      await this.act('build');
    } else if(op==='sell') {
      await this.act('sell');
      if(await this.button('confirmSell').isVisible())await this.act('confirmSell');
    } else if(op==='upgrade') {
      await this.act('upgrade',arg===undefined?'':`[data-id="${arg}"]`);
    } else {
      for(let j=0;j<3&&(await this.button('aim').innerText())!==arg;j++)await this.act('aim');
      assert.equal((await this.button('aim').innerText()),arg);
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
  async island(id,script=routes[id]) {
    const {p}=this,l=levels[id],plan=script.split('|');
    const mode=(await this.log()).selected;
    const expected=scenario(id,script,[],true,mode);
    assert.equal(expected.s.mode,'won');
    assert.equal(await p.locator('#hud h2').innerText(),l.name);
    assert.equal(await this.life(),l.hearts||6);
    await this.speed(3);
    const title='island-'+String(id+1).padStart(2,'0');
    if([0,3,4,6,7,11,12,13,16,17].includes(id))await this.screenshot(title+'-map');
    for(const [i,wave] of expected.results.entries()) {
      const note=`${this.label} ${l.name} wave ${i+1}`;
      assert.equal(await this.money(),wave.start,note+' starting budget');
      assert.match(await this.button('start').innerText(),new RegExp('wave '+(i+1)));
      for(const command of orders(plan[i]))await this.issue(command);
      assert.equal(await this.money(),wave.reserve,note+' planning budget');
      if(id===17&&i===6&&mode==='classic'&&script===routes[17]){
        const built=(await this.state(id)).towers.filter(Boolean);
        assert.equal(built.length,6);assert.ok(built.every(t=>t.grade>=4));
        assert.equal(await this.money(),28);
        await this.site(8);
        assert.equal(await p.locator('.towerName b').innerText(),'Bonfire');
        assert.equal(await p.locator('.towerName small').innerText(),'IV');
        assert.equal(await this.button('upgrade').count(),0);
        await this.screenshot(title+'-mastered-before-final');
        await this.act('cancel');
        console.log(this.label,'· Before wave 7 of 8, six rank IV towers including Bonfire. 28 shells remain.');
      }
      await this.act('start');
      await this.button('ring').waitFor();
      if(id===levels.length-1&&i===l.waves.length-1){
        await p.waitForFunction(()=>document.querySelector('.forecast .waveName')?.textContent.includes('Soundless'));
        await p.waitForTimeout(2250);
        await this.screenshot(title+'-boss');
        await this.act('pause');
        const before=await this.state(id);
        const boss=before.enemies.find(e=>e.kind==='w');
        const hp={classic:10800,surge:12960,tempest:15120}[mode];
        assert.equal(boss.max,hp);
        await p.reload();await this.ready();await this.offlineReady();
        await this.act('go');await this.panel('pause').waitFor();
        assert.deepEqual(await this.state(id),before,'boss combat changed on reload');
        await this.act('resume');
        console.log(this.label,'· The Soundless retained',boss.hp,'of',hp,'health through reload');
      }else if([0,3,4,6,7,10,11,12,14,16,17].includes(id)&&i===1&&this.capture){
        await p.waitForTimeout(id===0?1210:2810);
        await this.screenshot(title+'-action');
      }
      await this.finishWave(i===l.waves.length-1);
      assert.equal(await this.life(),wave.life,note+' outcome');
      assert.equal(await this.money(),wave.money,note+' paid balance');
      if(i+1<l.waves.length)assert.deepEqual((await this.state(id)).receipt,wave.receipt,note+' receipt');
    }
    const finish=this.panel('report');
    assert.equal(await finish.locator('#modalHeading').textContent(),id===levels.length-1?'The coast sings':'Bell restored');
    assert.equal(await this.state(id),undefined);
    const log=await this.log();
    assert.equal(log.selected,mode);
    assert.deepEqual(log.receipt,{id,...expected.s.receipt});
    for(const key of ['bounty','award','balance','interest']){
      if(key==='interest'&&!log.receipt.interest)continue;
      assert.equal(Number(await finish.locator(`[data-pay="${key}"]`).textContent()),log.receipt[key],key);
    }
    assert.ok(log.stars[id]>0);
    if([0,6,13,14,17].includes(id))await this.screenshot(title+'-won');
    console.log(`${this.label} · ${id+1} ${l.name} · ${expected.s.life} ${l.hearts===1?'heart':'hearts'} · ${log.stars.reduce((a,b)=>a+b,0)} stars`);
    this.noErrors();
  }
}

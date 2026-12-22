import assert from 'node:assert/strict';
import {launch,contextFor,watchPage} from './ui.mjs';
import {serve} from '../tools/serve.mjs';
const [engine='chromium',mode='quick']=process.argv.slice(2),full=mode==='full';
const profiles=full?[[320,568,true],[390,757,true],[568,320,true],[740,360,true],[1366,768,false]]:[[320,568,true],[390,757,true],[1366,768,false]];
const server=await serve(0),browser=await launch(engine);
try{
 for(const [width,height,touch] of profiles){
   const label='switch-'+engine+'-'+width,context=await contextFor(browser,{width,height},touch);
   try{
    const t=await watchPage(context,server.url,label);
    await t.unlock(3);
    await t.p.evaluate(async()=>{
      const {Board}=await import('./board.js'),bind=Board.prototype.bind;
      Board.prototype.bind=function(...args){globalThis.placementBoard=this;return bind.apply(this,args)}
    });
    await t.act('go');await t.p.waitForFunction(()=>globalThis.placementBoard?.bg&&document.querySelector('#seabed').hidden);
    const frame=()=>t.p.evaluate(()=>{
      const b=globalThis.placementBoard,g=b.game;
      return {map:[b.w,b.h,b.dx,b.dy,b.zoom],tick:g.s.tick,money:g.s.money,count:g.s.towers.filter(Boolean).length,
        at:b.selection.index,type:b.selection.type,view:document.querySelector('#commands').dataset.view,
        focus:document.activeElement?.dataset.do,phase:g.s.mode};
    });
    const change=async()=>{
      const btn=t.button('changeTower');
      const box=await btn.boundingBox();
      assert(box.width>=44&&box.height>=44);
      if(touch)await t.act('changeTower');else{await btn.focus();await t.p.keyboard.press('Enter')}
    };
    const which=async type=>{
      const card=t.button('pick','[data-type="'+type+'"]');
      if(touch)await t.act('pick','[data-type="'+type+'"]');else{await card.focus();await t.p.keyboard.press('Enter')}
    };
    await t.site(2);
    const drafted=await frame();assert.equal(drafted.at,1);
    await change();
    assert.equal((await frame()).at,1);
    assert.equal((await frame()).focus,'pick');
    await which('kelp');
    assert.equal((await frame()).type,'kelp');assert.equal((await frame()).at,1);
    assert.equal((await frame()).focus,'changeTower');
    assert.match(await t.button('build').innerText(),/Build Kelp/);
    await change();
    if(touch)await t.act('trayClose');else await t.p.keyboard.press('Escape');
    assert.equal((await frame()).type,'kelp');assert.equal((await frame()).at,1);
    assert.match(await t.button('build').innerText(),/Build Kelp/);
    await change();await which('lens');
    assert.match(await t.button('build').innerText(),/Build Prism/);
    assert.equal((await frame()).money,drafted.money);
    assert.equal((await frame()).count,0);
    assert.deepEqual((await frame()).map,drafted.map);
    await t.act('build');
    assert.equal((await frame()).money,drafted.money-85);
    assert.equal((await frame()).count,1);
    await t.act('pause');await t.act('settings');await t.act('toggle','[data-key="pauseEdit"]');
    await t.act('dismiss');await t.act('resume');
    await t.act('start');await t.button('ring').waitFor();
    if(width<=359){
      if(await t.button('trayClose').count())await t.act('trayClose');
      const badge=t.p.locator('#watchForecast #count');
      await badge.waitFor({state:'visible'});
      await t.p.waitForFunction(()=>document.querySelector('#watchForecast #count')?.textContent.includes('here'));
      const name=t.p.locator('#watchForecast .waveName');
      assert((await name.boundingBox()).width<=1.1,'no truncated redundant In water label');
      assert.match(await t.button('forecast').ariaSnapshot(),/In water/,'spoken wave context is retained');
      await t.screenshot('live-forecast');
    }
    await t.site(8);await change();
    const before=await frame();assert.equal(before.phase,'sail');assert.equal(before.at,7);
    assert.equal(await t.button('build').count(),0,'reselection must not quietly buy');
    await t.p.waitForFunction(tick=>globalThis.placementBoard.game.s.tick>=tick+5,before.tick);
    await which('bomb');
    const after=await frame();assert(after.tick>before.tick);
    assert.equal(after.phase,'sail');assert.equal(after.at,7);assert.equal(after.type,'bomb');
    assert.equal(after.count,1);assert.deepEqual(after.map,before.map);
    assert.match(await t.button('build').innerText(),/Build Mortar/);
    await t.screenshot('kept-pad');t.noErrors();
    // A Tower that needs physical crossings has a real unavailable site.
    // Above we keep legal ranged placements even if current rank is short.
    await t.unlock(13);await t.act('go');await t.p.locator('#seabed').waitFor({state:'hidden'});
    await t.site(6);await change();await which('loom');
    assert.equal(await t.button('build').count(),0,'Loom with no crossing cannot purchase');
    assert.match(await t.p.locator('#towerTray').innerText(),/Needs a crossing/);
    await change();assert.equal(await t.button('pick','[data-type="keel"]').count(),0,'Keel wave lock is still enforced');
    await which('dart');assert.match(await t.button('build').innerText(),/Build Harpoon/);
    assert.equal(await t.button('site','[aria-pressed="true"]').getAttribute('data-id'),'5');
    await t.screenshot('unblocked-pad');t.noErrors();console.log(label,'same selected site, live combat unchanged, legal/blocked alternatives and Back');
   }finally{await context.close()}
 }
}finally{await browser.close();server.server.close()}

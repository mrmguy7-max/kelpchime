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
    // unlock reloads the page: install this observer in each new realm, before Go binds its Board.
    const openIsland=async(id)=>{
      await t.unlock(id);
      await t.p.evaluate(async()=>{
        const {Board}=await import('./board.js'),bind=Board.prototype.bind;
        Board.prototype.bind=function(...args){globalThis.placementBoard=this;return bind.apply(this,args)}
      });
      await t.act('go');
      await t.p.waitForFunction(expected=>{
        const b=globalThis.placementBoard;
        return !!b?.bg&&b.game?.level.id===expected&&document.querySelector('#seabed').hidden
      },id);
    };
    await openIsland(3);
    const frame=()=>t.p.evaluate(()=>{
      const b=globalThis.placementBoard;
      if(!b?.game||!b.bg)throw Error('Placement frame needs its initialized Board in this page realm');
      const g=b.game;
      return {map:[b.w,b.h,b.dx,b.dy,b.zoom],tick:g.s.tick,money:g.s.money,count:g.s.towers.filter(Boolean).length,
        at:b.selection.index,type:b.selection.type,view:document.querySelector('#commands').dataset.view,
        focus:document.activeElement?.dataset.do,phase:g.s.mode,baseDy:b.baseDy,selectedHit:b.selection.index==null?true:(()=>{const x=g.level.pads[b.selection.index],r=b.canvas.getBoundingClientRect(),n=document.elementFromPoint(r.left+b.dx+x.x*b.zoom,r.top+b.dy+x.y*b.zoom);return n?.closest('[data-do=site]')?.dataset.id===String(b.selection.index)})()};
    });
    const sameFrame=(a,b)=>{assert.deepEqual(a.map.filter((_,i)=>i!==3),b.map.filter((_,i)=>i!==3),'placement never changes map scale or x');assert(a.map[3]<=a.baseDy,'only upward temporary portrait crop');if(width>=height)assert.deepEqual(a.map,b.map);assert(a.selectedHit,'selected pad center must be reachable')};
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
    const drafted=await frame();assert.equal(drafted.at,1);assert.equal(drafted.type,undefined);
    assert.equal(await t.button('changeTower').count(),0,'empty site opens the roster directly');
    assert.equal(await t.button('build').count(),0);assert(await t.button('pick').count()>0);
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
    sameFrame(await frame(),drafted);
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
    await t.site(8);assert.equal((await frame()).type,undefined);
    const before=await frame();assert.equal(before.phase,'sail');assert.equal(before.at,7);
    assert.equal(await t.button('build').count(),0,'reselection must not quietly buy');
    await t.p.waitForFunction(tick=>globalThis.placementBoard.game.s.tick>=tick+5,before.tick);
    await which('bomb');
    const after=await frame();assert(after.tick>before.tick);
    assert.equal(after.phase,'sail');assert.equal(after.at,7);assert.equal(after.type,'bomb');
    assert.equal(after.count,1);sameFrame(after,before);
    assert.match(await t.button('build').innerText(),/Build Mortar/);
    await t.screenshot('kept-pad');t.noErrors();
    // Glass Bell, Site 6 has no fixed post. A crossing can be bought only
    // after a real independently validated custom anchor and explicit Apply.
    await openIsland(13);
    await t.site(6);assert.equal((await frame()).type,undefined);await which('loom');
    const kept=await frame();assert.equal(kept.at,5);assert.equal(kept.type,'loom');assert.equal(kept.phase,'plan');
    assert.equal(await t.button('build').count(),0,'no direct purchase without a fixed post');
    assert.match(await t.p.locator('#towerTray').innerText(),/No fixed post here/);
    const steady=({at,type,money,count,phase,map,tick})=>({at,type,money,count,phase,map,tick});
    const anchorAction=async key=>{
      const button=t.button(key),box=await button.boundingBox();
      assert(box?.width>=43.9&&box.height>=43.9,key+' stays reachable');
      if(touch)await t.act(key);else{await button.focus();await t.p.keyboard.press('Enter')}
    };
    await anchorAction('loomBuild');
    assert.equal(await t.button('loomApply').isEnabled(),false,'empty preview cannot spend');
    await anchorAction('loomHint');
    assert.match(await t.p.locator('#loomDraftStatus').innerText(),/Anchor 1: mooring/);
    assert.match(await t.button('loomApply').innerText(),/80 shells/);
    assert.equal(await t.button('loomApply').isEnabled(),true,'actual validated quote is buildable');
    const editor=await frame();
    assert.deepEqual({...steady(editor),map:kept.map},steady(kept),'preview never spends or changes selected pad');
    assert.deepEqual(editor.map.filter((_,i)=>i!==3),kept.map.filter((_,i)=>i!==3));
    assert.equal(editor.map[3],editor.baseDy,'custom anchor editor restores full map for freehand placement');
    await anchorAction('loomAbort');
    assert.equal(await t.p.locator('#loomDraftStatus').count(),0);
    assert.deepEqual(steady(await frame()),steady(kept),'cancel preserves pad, camera and funds');
    assert.equal((await frame()).focus,'loomBuild','focus returns to the clear anchor action');
    assert.equal(await t.button('build').count(),0,'cancel cannot invent a fixed post');
    console.log(label,'Glass Bell Site 6: legal custom quote canceled; no payment and same pad');
    await change();assert.equal(await t.button('pick','[data-type="keel"]').count(),0,'Keel wave lock is still enforced');
    await which('dart');assert.match(await t.button('build').innerText(),/Build Harpoon/);
    assert.equal(await t.button('site','[aria-pressed="true"]').getAttribute('data-id'),'5');
    await t.screenshot('unblocked-pad');t.noErrors();console.log(label,'same selected site, live combat unchanged, legal/blocked alternatives and Back');
   }finally{await context.close()}
 }
}finally{await browser.close();server.server.close()}

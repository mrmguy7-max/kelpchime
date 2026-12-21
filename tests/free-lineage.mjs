// Reproduce two stars → start Freeplay → replay all twelve waves for three
// stars. Two offline tabs share only this disposable test origin.
import assert from 'node:assert/strict';
import {serve} from '../tools/serve.mjs';
import {launch,contextFor,watchPage,compact} from './ui.mjs';
import {openWatch,spend,sail,clone} from './scenario.mjs';
import {Game} from '../docs/game.js';
import {runKey} from '../docs/storage.js';
import {orders} from './plans.mjs';

function twoStarApproach(){
 // Leave the opening bend undefended long enough for one escape.
 const g=new Game(),q=orders(0);g.s.runId='first-clear';
 g.start();while(g.s.mode==='sail'){if(g.s.tick===440)spend(g,q);g.step()}
 while(g.s.wave<11){spend(g,q);sail(g);assert.equal(g.s.mode,'plan')}
 spend(g,q);assert.equal(g.s.life,5);return clone(g.s)
}
const {server,url}=await serve(),b=await launch(),c=await contextFor(b,compact);
let t;
try{
 t=await watchPage(c,url,'lineage');const p=t.p;await t.offlineReady();await c.setOffline(true);
 const slot=()=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)),runKey(0,'classic',true));
 const firstIsland=async player=>{await player.act('chart');await player.act('island','[data-id="0"]')};
 await openWatch(t,twoStarApproach(),{speed:3});
 await t.act('start');await t.finishWave(true);
 const before=await t.log();assert.equal(before.stars[0],2);
 await t.act('free');await t.act('start');await p.waitForTimeout(450);await t.act('pause');
 const old=await slot();assert.equal(old.state.life,5);assert.equal(old.state.mode,'sail');
 await t.act('chart');assert.match(await t.button('free').innerText(),/Resume Freeplay/);
 const stale=await watchPage(c,url,'old-freeplay');await stale.offlineReady();
 await firstIsland(stale);await stale.act('free');await stale.panel('pause').waitFor();
 await p.bringToFront();await t.act('sail');await t.act('pause');await t.act('chart');
 assert.equal(await t.button('free').count(),0,'no previous Freeplay during a campaign replay');
 assert.deepEqual(await slot(),old,'leaving a replay does not erase a checkpoint');
 await p.reload();await t.ready();await t.offlineReady();await firstIsland(t);
 assert.equal(await t.button('free').count(),0,'no previous Freeplay after reopening the replay');
 await t.act('sail');await t.island(0);
 const after=await t.log(),win=after.wins[0];assert.equal(after.stars[0],3);
 assert.equal(win.life,6);assert.equal(win.money,120);assert.notEqual(before.wins[0].runId,win.runId);
 assert.doesNotMatch(await t.button('free').innerText(),/Resume/);
 assert.deepEqual(await slot(),old,'no surprise overwrite before opting in');
 await t.screenshot('new-win');
 await stale.p.bringToFront();await stale.act('resume');await stale.act('pause');
 assert.match(await stale.panel('pause').innerText(),/another tab/i);
 assert.deepEqual(await slot(),old,'older tab cannot write after the new victory');
 await p.bringToFront();await t.act('free');
 const fresh=await slot(),s=fresh.state;
 assert.equal(fresh.campaignRunId,win.runId);
 assert.notEqual(s.runId,old.state.runId);assert.equal(s.mode,'plan');assert.equal(s.wave,0);
 assert.equal(s.seed,[...win.runId].reduce((a,k)=>(Math.imul(a,33)+k.charCodeAt(0))>>>0,5381));
 for(const k of ['id','difficulty','money','life','towers','uid'])assert.deepEqual(s[k],win[k],k);
 await t.screenshot('new-free');await t.act('start');await p.waitForTimeout(560);await t.act('pause');
 const checkpoint=await slot();assert.equal(checkpoint.state.mode,'sail');
 await p.reload();await t.ready();await t.offlineReady();await firstIsland(t);
 assert.match(await t.button('free').innerText(),/Resume Freeplay/);
 await t.act('free');await t.panel('pause').waitFor();assert.deepEqual(await slot(),checkpoint);
 assert.deepEqual((await t.log()).wins[0],win);
 t.noErrors();stale.noErrors();
 console.log('compact offline · 2 stars,',old.state.life,'hearts,',old.state.money,'shells → 3 stars,',s.life,'hearts,',s.money,'shells · stale tab blocked, exact new formation and seed, active run resumed')
}catch(e){if(t)await t.screenshot('failed',true);throw e}
finally{await c.close();await b.close();server.close()}

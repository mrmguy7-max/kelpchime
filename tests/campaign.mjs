import assert from 'node:assert/strict';
import {serve} from '../tools/serve.mjs';
import {launch,contextFor,watchPage,phone,desktop,iphone} from './ui.mjs';
import {routes,alternatives} from './plans.mjs';

const local=process.env.KELP_URL?null:await serve();
const url=local?.url||process.env.KELP_URL;
const count=Number(process.env.KELP_LEVELS||12);
assert.ok(Number.isInteger(count)&&count>0&&count<=12);
const profiles={
  phone:{size:phone},
  desktop:{size:desktop},
  webkit:{size:iphone,engine:'webkit'}
};
async function voyage(name) {
  const {size,engine='chromium'}=profiles[name];
  const b=await launch(engine);
  let game;
  try {
    const ctx=await contextFor(b,size);
    const label=engine+'-'+name+'-'+size.width;
    game=await watchPage(ctx,url,label);
    console.log(label,'browser',b.version());
    await game.offlineReady();
    if(process.env.KELP_OFFLINE==='1') {
      await ctx.setOffline(true);await game.p.reload();await game.ready();await game.offlineReady();
    }
    await game.screenshot('home');
    await game.act('chart');await game.screenshot('chart');
    await game.act('sail');
    const plan=process.env.KELP_PLAN==='alternate'?alternatives:routes;
    for(let i=0;i<count;i++) {
      await game.island(i,plan[i]);
      if(i+1<count)await game.act('next');
    }
    await game.act('chart');await game.screenshot('chart-after');
    const stars=(await game.log()).stars;
    if(plan===routes)assert.deepEqual(stars.slice(0,count),Array(count).fill(3));
    await game.p.reload();await game.ready();
    assert.deepEqual((await game.log()).stars,stars);
    if(count===12)assert.match(await game.button('go').innerText(),/Replay finale/);
    console.log(label,'passed with no console or page errors');
  } catch (e) {
    if(game)await game.screenshot('campaign-failure',true);
    throw e;
  } finally {await b.close()}
}
try {
  const names=process.argv.length>2?process.argv.slice(2):['phone','desktop'];
  const results=await Promise.allSettled(names.map(voyage));
  for(const x of results)if(x.status==='rejected'){console.error(x.reason);process.exitCode=1}
} finally {local?.server.close()}

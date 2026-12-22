import assert from 'node:assert/strict';
import {serve} from '../tools/serve.mjs';
import {launch,contextFor,watchPage,phone,desktop,iphone} from './ui.mjs';
import {campaigns} from './plans.mjs';
import {currentRecipe} from './scenario.mjs';
import {levels} from '../docs/levels.js';
import {journey} from '../docs/navigation.js';

const local=await serve();
const url=local.url;
const count=Number(process.env.KELP_LEVELS||2);
const mode=process.env.KELP_MODE||'classic';
assert.ok(Object.hasOwn(campaigns,mode));
assert.ok(Number.isInteger(count)&&count>0&&count<=levels.length);
const profiles={
  phone:{size:phone},
  compact:{size:{width:320,height:568}},
  desktop:{size:desktop},
  tablet:{size:{width:768,height:1024}},
  webkit:{size:iphone,engine:'webkit'}
};
async function voyage(name) {
  const {size,engine='chromium'}=profiles[name];
  const b=await launch(engine);
  let game;
  try {
    const ctx=await contextFor(b,size);
    const label=engine+'-'+name+'-'+size.width+'-'+mode;
    game=await watchPage(ctx,url,label);
    console.log(label,'browser',b.version());
    await game.offlineReady();
    if(process.env.KELP_OFFLINE==='1') {
      await ctx.setOffline(true);await game.p.reload();await game.ready();await game.offlineReady();
    }
    await game.screenshot('home');
    if(mode!=='classic'){
      await game.act('difficulty');await game.act('selectMode','[data-key="'+mode+'"]');
      assert.equal((await game.log()).selected,mode);
    }
    await game.act('chart');await game.screenshot('chart');
    await game.act('sail');
    const plan=campaigns[mode];
    for(let i=0;i<count;i++) {
      const id=journey[i];await game.island(id,currentRecipe(id,mode)?.slice(0,2)??plan[id]);
      if(i+1<count)await game.act('next');
    }
    await game.act('chart');await game.screenshot('chart-after');
    const record=await game.log(),stars=record.stars;
    for(const [i,id]of journey.entries()){
      const trial=levels[id].fixture;
      assert.equal(trial?record.probes[trial].stars[id]:stars[id],i<count?3:0);
    }
    await game.p.reload();await game.ready();
    assert.deepEqual((await game.log()).stars,stars);
    assert.equal((await game.log()).selected,mode);
    if(count===levels.length)assert.match(await game.button('go').innerText(),/Replay finale/);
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

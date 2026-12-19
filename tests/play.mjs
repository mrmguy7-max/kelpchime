import {serve} from '../tools/serve.mjs';
import {launch,contextFor,watchPage,compact,desktop,iphone} from './ui.mjs';
import {controls,loss,keyboard,background} from './controls.mjs';

const local=process.env.KELP_URL?null:await serve();
const url=local?.url||process.env.KELP_URL;
const profiles={
  compact:{size:compact,scan:true,full:true},
  desktop:{size:desktop,keys:true},
  webkit:{size:iphone,engine:'webkit',full:true}
};
async function run(name) {
  const {size,engine='chromium',full,keys,scan}=profiles[name];
  const b=await launch(engine);
  const ctx=await contextFor(b,size);
  let t;
  try {
    const label=`${name}-${size.width}${size.height}`;
    t=await watchPage(ctx,url,label);
    await t.offlineReady();
    await controls(t,scan);
    console.log(name,'shared controls, economy, hold, refresh, chart and pause passed');
    await background(t);
    console.log(name,'page hide, return and resume passed');
    if(full) {
      await loss(t);
      console.log(name,'loss, reload, retry, win, next island passed');
    }
    if(keys) {
      const keyboardContext=await contextFor(b,size);
      t=await watchPage(keyboardContext,url,label+'-keyboard');
      await t.offlineReady();await keyboard(t);
      console.log(name,'keyboard passed');
    }
    t.noErrors();
  } catch(e) {
    if(t)await t.screenshot('failure',true);
    throw e;
  } finally {await b.close()}
}
try {
  const names=process.argv.length>2?process.argv.slice(2):Object.keys(profiles);
  const rows=await Promise.allSettled(names.map(run));
  for(const r of rows)if(r.status==='rejected'){console.error(r.reason);process.exitCode=1}
} finally {local?.server.close()}

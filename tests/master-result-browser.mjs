// Hosted Chrome/WebKit player regression. It uses real input and game time,
// never a page-clock override or a live game-object injection.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {beasts} from '../docs/catalog.js';
import {Game,rank} from '../docs/game.js';
import {levels} from '../docs/levels.js';
import {masterMap,masterWatch} from '../docs/master-watch.js';
import {KEY,runKey} from '../docs/storage.js';
import {modes} from '../docs/trophy-projection.private.js';
import {serve} from '../tools/serve.mjs';
import {orders} from './plans.mjs';
import {assertWorker,releaseOf} from './release-origin.mjs';
import {launch,options,phone,watchPage} from './ui.mjs';

const engine=process.argv.includes('webkit')?'webkit':'chromium';
const expanded=process.argv.includes('all-tiers');
const recipes=JSON.parse(readFileSync(new URL('./score3-shore-surface-plans.json',import.meta.url),'utf8'));
const campaign={schema:3,selected:'classic',scoreRevision:3,prefs:{muted:true,still:true,reduced:true,speed:3},
 charts:Object.fromEntries(modes.map(m=>[m,{coastScore:{stars:Array(24).fill(3),last:0}}]))};
const existing=new Game(0,undefined,'classic',{revision:3,layout:levels[0].layout});
assert(existing.build(1,'dart'));assert(existing.start());
for(let i=0;i<30;i++)existing.step();
assert.equal(existing.s.mode,'sail');
const campaignKey=runKey(0,'classic',false,3,existing.s.layout);
const campaignBytes=JSON.stringify({schema:4,state:existing.s});
const starts=()=>mast('classic');
function mast(mode,length,effects=[],breach=false){
 const map=masterMap(0,mode);
 return {id:0,mode,waves:length??map.waves.length,effects,breach};
}
const cases=[starts(),mast('classic',1,[[1,'fast'],[3,'slow']]),mast('tempest',1,[[3,'slow']],true)];
// The default runs the entire real 12-wave course, a one-wave modified win
// and a deliberate loss. For opt-in pre-release coverage of all real UI tiers:
if(expanded){
 for(const mode of modes){
  const n=masterMap(0,mode).waves.length;
  cases.push(mast(mode,n-1));
  if(mode!=='classic')cases.push(mast(mode,1),mast(mode,n));
 }
}
function planFor(spec){
 // Calculate affordable player actions with a separate model instance. The
 // browser itself will use only the normal visible button controls below.
 const storage={getItem:key=>key===KEY?JSON.stringify(campaign):null};
 const {id,mode,waves,effects,breach}=spec;
 const model=masterWatch({version:1,id,mode,waves,effects},undefined,storage);assert(model);
 const recipe=recipes[id+'/'+mode],q=breach?[]:orders(id,mode,recipe.slice(0,2),model.level.layout);
 assert(breach||recipe[2]!==true,'This UI replay has a no-Bell plan');
 const trace=[];
 for(let w=1;w<=waves;w++){
  const acts=[];
  for(;q.length;q.shift()){
   const item=q[0],[name,i,k]=item,t=model.s.towers[i];
   if(name==='build'&&t||name==='upgrade'&&t&&rank(t)===4)continue;
   if(!model[name](i,k))break;acts.push(item);
  }
  assert(model.start());
  while(model.s.mode==='sail'){model.step();assert(model.s.tick<11000)}
  trace.push({w,acts,money:model.s.money,life:model.s.life,receipt:model.s.receipt,lost:model.s.mode==='lost'});
  if(model.s.mode==='lost')break;
 }
 assert.equal(model.s.mode==='lost',breach);
 if(!breach)assert.equal(trace.length,waves);
 return {trace,bank:model.level.bank,name:model.level.name};
}
const release=await releaseOf('docs'),{server,url}=await serve(),b=await launch(engine);
try{
 for(const spec of cases){
  const {mode,waves,effects,breach}=spec,{trace,bank,name}=planFor(spec);
  const c=await b.newContext(options(phone,true));
  try{
   await c.addInitScript(([key,seed,run,bytes])=>{
    if(!localStorage.getItem(key)){
     localStorage.setItem(key,JSON.stringify(seed));localStorage.setItem(run,bytes);
     localStorage.setItem('test-unrelated-data','unchanged');
    }
   },[KEY,campaign,campaignKey,campaignBytes]);
   const t=await watchPage(c,url,'master-result-'+engine+'-'+mode+'-'+waves+(breach?'-breach':'')),p=t.p;
   await t.offlineReady();await assertWorker(t,release);await c.setOffline(true);
   await p.reload();await t.ready();await assertWorker(t,release);t.touch=true;
   const saved=()=>p.evaluate(()=>Object.entries(localStorage).sort());
   const before=await saved();
   assert.equal(before.find(([key])=>key===campaignKey)?.[1],campaignBytes);
   await t.button('go').getByText(/resume game/i).waitFor();
   await p.locator('[data-trophy-open=home]').tap();
   await p.getByRole('dialog',{name:'Trophy Chart'}).locator('[data-master-open]').tap();
   const setup=t.panel('masters');await setup.waitFor();
   await setup.getByLabel('Island').selectOption(String(spec.id));
   await setup.getByLabel('Difficulty').selectOption(mode);
   const length=setup.getByRole('slider');await length.press('Home');
   if(waves===Number(await length.getAttribute('max')))await length.press('End');
   else for(let n=1;n<waves;n++)await length.press('ArrowRight');
   assert.equal(Number(await length.inputValue()),waves);
   if(effects.length){
    await t.act('masterSites');
    for(const [i,effect] of effects){
     await t.act('masterSite','[data-id="'+i+'"]');await t.act('masterEffect','[data-key="'+effect+'"]');await t.act('masterBackMap');
    }
    await t.act('masterDone');
   }
   await t.act('takeMaster');await p.locator('#seabed').waitFor({state:'hidden'});
   assert.equal(await p.locator('#hud h2').innerText(),name);assert.equal(await t.money(),bank);
   for(const round of trace){
    for(const action of round.acts)await t.issue(action);
    await t.act('start');if(await t.button('launch').count())await t.act('launch');
    const terminal=round.lost||round.w===waves;
    const panel=t.panel(terminal?'result':'intermission');await panel.waitFor({timeout:92000});
    assert.match(await panel.locator('.kicker').innerText(),new RegExp('wave '+round.w+'$','i'));
    assert.equal(await t.life(),round.life);assert.equal(await t.money(),round.money);
    if(!terminal){
     assert.equal(await panel.getByRole('heading').innerText(),'Wave '+round.w+' defended');
     const next=panel.getByRole('button',{name:'Plan wave '+(round.w+1),exact:true});
     await next.tap();await t.button('start').waitFor();
     assert.match(await t.button('start').innerText(),new RegExp('wave '+(round.w+1)+'$','i'));
     continue;
    }
    assert.equal(await panel.getByRole('button',{name:/^Plan wave/}).count(),0);
    assert.equal(await panel.locator('[data-do=dismiss]').count(),0);
    assert.deepEqual(await saved(),before);
    if(round.lost){
     assert.equal(await panel.getByRole('heading').innerText(),'Bell tower breached');
     assert.match(await panel.innerText(),/No clear pay/);
    }else{
     assert.match(await panel.getByRole('heading').innerText(),/Master[’']s Watch cleared/);
     const {award,bounty}=round.receipt;
     assert.match(await panel.innerText(),new RegExp('Bounties \\+'+bounty+'[^\\n]*Clear pay \\+'+award+'\\b'));
    }
    if(waves===1&&!breach){
     await panel.getByRole('button',{name:'Return to campaign',exact:true}).tap();await t.ready();
    }else{
     await panel.getByRole('button',{name:'Replay this challenge',exact:true}).tap();
     await p.locator('#seabed').waitFor({state:'hidden'});
     await t.button('start').waitFor();assert.match(await t.button('start').innerText(),/wave 1$/i);
     assert.equal(await p.locator('#hud h2').innerText(),name);assert.equal(await t.money(),bank);
     assert.equal(await p.locator('#posts button[aria-label*="rank"]').count(),0);
     assert.deepEqual(await saved(),before);
     if(effects.length){
      await t.act('forecast');const text=await t.panel('forecast').innerText();
      assert.match(text,/Your site changes:/);assert.match(text,new RegExp('Slow sites: '+(effects.at(-1)[0]+1)));
      await t.act('dismiss');
     }
     await t.act('pause');await t.panel('pause').getByRole('button',{name:'Return to campaign',exact:true}).tap();await t.ready();
    }
    await t.button('go').getByText(/resume game/i).waitFor();
    assert.deepEqual(await saved(),before);t.noErrors();
   }
   console.log(release,engine,mode,waves,breach?'breach/replay':'clear/replay or return', 'actual campaign bytes unchanged');
  }finally{await c.close()}
 }
}finally{await b.close();server.close()}

// Hosted Chrome/WebKit player regression. It uses real input and game time,
// never a page-clock override or a live game-object injection.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {beasts} from '../docs/catalog.js';
import {Game,rank} from '../docs/game.js';
import {levels} from '../docs/levels.js';
import {masterMap,masterWatch} from '../docs/master-watch.js';
import {slotKey} from '../docs/master-slots.js';
import {KEY,runKey} from '../docs/storage.js';
import {modes} from '../docs/trophy-projection.private.js';
import {serve} from '../tools/serve.mjs';
import {orders} from './plans.mjs';
import {assertWorker,releaseOf} from './release-origin.mjs';
import {launch,options,phone,compact,watchPage} from './ui.mjs';
import {toll,tollOrders,tollPayments} from './watch-polish-fixture.mjs';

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
const cases=[starts(),mast('classic',1,[[1,'fast'],[3,'slow']]),mast('tempest',1,[[3,'slow']],true),
 {id:toll,mode:'classic',waves:4,effects:[],breach:false}];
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
 const interest=id===toll,recipe=recipes[id+'/'+mode],q=breach||interest?[]:orders(id,mode,recipe.slice(0,2),model.level.layout);
 assert(interest||breach||recipe[2]!==true,'This UI replay has a no-Bell plan');
 const trace=[];
 for(let w=1;w<=waves;w++){
  const acts=interest?tollOrders[w-1].slice():[];
  if(interest){
   for(const [name,i,arg] of acts)assert(model[name](i,arg));
   assert.equal(model.s.money,tollPayments[w-1].launch)
  }
  for(;q.length;q.shift()){
   const item=q[0],[name,i,k]=item,t=model.s.towers[i];
   if(name==='build'&&t||name==='upgrade'&&t&&rank(t)===4)continue;
   if(!model[name](i,k))break;acts.push(item);
  }
  assert(model.start());
  while(model.s.mode==='sail'){model.step();assert(model.s.tick<11000)}
  if(interest){const {launch,...paid}=tollPayments[w-1];assert.deepEqual(model.s.receipt,paid)}
  trace.push({w,acts,money:model.s.money,life:model.s.life,receipt:model.s.receipt,lost:model.s.mode==='lost'});
  if(model.s.mode==='lost')break;
 }
 assert.equal(model.s.mode==='lost',breach);
 if(!breach)assert.equal(trace.length,waves);
 return {trace,bank:model.level.bank,name:model.level.name};
}
const release=await releaseOf('docs'),{server,url}=await serve(),b=await launch(engine);
const polishSize=engine==='webkit'?{width:568,height:320}:compact;
async function visibleRows(locator,children='p'){
 const limit=locator.locator(children);
 for(const row of await limit.all()){
  await row.scrollIntoViewIfNeeded();
  assert(await row.evaluate(e=>{
   const sheet=e.closest('dialog').getBoundingClientRect(),box=e.getBoundingClientRect();
   const range=document.createRange();range.selectNodeContents(e);
   return [...range.getClientRects()].every(g=>g.x>=sheet.x-.7&&g.right<=sheet.right+.7&&g.right<=innerWidth+.7)&&
     box.left>=sheet.left-.7&&box.right<=sheet.right+.7
  }),'Receipt or changed-site text clipped at a compact dialog edge');
 }
}
async function slotComparison(){
 const c=await b.newContext(options(polishSize,true));
 try{
  await c.addInitScript(([key,seed])=>{if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(seed))},[KEY,campaign]);
  const t=await watchPage(c,url,'watch-compare-'+engine),p=t.p;
  await t.offlineReady();await assertWorker(t,release);await c.setOffline(true);await p.reload();await t.ready();
  const bytes=()=>p.evaluate(()=>Object.entries(localStorage).sort());
  const before=await bytes();
  await p.locator('[data-trophy-open=home]').tap();await p.getByRole('dialog',{name:'Trophy Chart'}).locator('[data-master-open]').tap();
  const setup=t.panel('masters'),shelf=t.panel('masterSlots'),dialog=t.panel('masterSlotAction');
  const changes=dialog.locator('[data-site-changes]');
  const range=setup.getByRole('slider');await range.press('Home');await range.press('ArrowRight');
  assert.equal(await range.inputValue(),'2');
  const edit=async (i,effect)=>{
   await t.act('masterSites');
   await t.panel('masterSites').locator('[name=masterSite]').selectOption(String(i));
   await t.act('masterEffect','[data-key="'+effect+'"]');await t.act('masterDone')
  };
  const commit=async()=>{await t.act('masterCommit');await shelf.waitFor()};
  const cancel=async()=>{await dialog.getByRole('button',{name:'Cancel',exact:true}).tap();await shelf.waitFor()};
  const openReplace=()=>t.act('masterReplace','[data-id="1"]');
  await edit(5,'slow');await t.act('masterSlots');await t.act('masterSave','[data-id="1"]');
  await dialog.getByLabel('Challenge name').fill('Two-wave site test');await commit();
  const original=await bytes(),originalSlot=original.find(([key])=>key===slotKey(1))[1];
  assert.deepEqual(JSON.parse(originalSlot).config.effects,[[5,'slow']]);
  await openReplace();assert.match(await changes.innerText(),/No site changes/);await cancel();
  await t.act('dismiss');
  await edit(5,'map');await edit(0,'fast');
  await t.act('masterSlots');await openReplace();await changes.waitFor();
  assert.match(await changes.innerText(),/Site 1: Map default → Fast site/);
  assert.match(await changes.innerText(),/Site 6: Slow site → Map default/);
  assert(!/Site [2-5]:/.test(await changes.innerText()));await visibleRows(changes);
  await t.screenshot('replacement-confirmation');
  await cancel();assert.deepEqual(await bytes(),original);
  await openReplace();await commit();
  const after=await bytes(),changed=after.find(([key])=>key===slotKey(1))[1];
  assert.deepEqual(JSON.parse(changed).config.effects,[[0,'fast']]);
  assert.deepEqual(after.filter(([key])=>key!==slotKey(1)),before);
  await t.act('masterLoad','[data-id="1"]');await setup.waitFor();
  await t.act('masterSites');
  assert.equal(await t.panel('masterSites').locator('[data-do=masterSite][data-id="0"]').getAttribute('data-effect'),'fast');
  assert.equal(await t.panel('masterSites').locator('[data-do=masterSite][data-id="5"]').getAttribute('data-effect'),'map');
  t.noErrors();
  console.log(release,engine,polishSize,'same-count additions/removals, readable glyphs, Cancel byte identity, real replacement and reopen');
 }finally{await c.close()}
}
try{
 await slotComparison();
 for(const spec of cases){
  const {mode,waves,effects,breach}=spec,{trace,bank,name}=planFor(spec);
  const c=await b.newContext(options(spec.id===toll?polishSize:phone,true));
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
    if(spec.id===toll){
     const itemized=panel.locator('.receipt');await itemized.waitFor();
     const {bounty,award,interest,balance}=round.receipt;
     assert.equal(await itemized.locator('[data-pay=bounty]').innerText(),'+'+bounty);
     assert.equal(await itemized.locator('[data-pay=award]').innerText(),'+'+award);
     assert.equal(Number((await itemized.locator('[data-pay=balance]').innerText()).trim()),balance);
     const credit=itemized.locator('[data-pay=interest]');
     if(interest)assert.equal(await credit.innerText(),'+'+interest);else assert.equal(await credit.count(),0);
     assert.match(await itemized.locator('strong').innerText(),new RegExp('\\+'+(bounty+award+interest)+' shells$'));
     await visibleRows(itemized,'span');
     if(round.w===1||terminal)await t.screenshot('tollwater-receipt-wave-'+round.w)
    }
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
    }else if(spec.id!==toll){
     assert.match(await panel.getByRole('heading').innerText(),/Master[’']s Watch cleared/);
     const {award,bounty}=round.receipt;
     assert.match(await panel.innerText(),new RegExp('Bounties \\+'+bounty+'[^\\n]*Clear pay \\+'+award+'\\b'));
    }else assert.match(await panel.getByRole('heading').innerText(),/Master['’]s Watch cleared/);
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

import assert from 'node:assert/strict';
import {serve} from '../tools/serve.mjs';
import {launch,contextFor,watchPage,compact,desktop,phone,iphone} from './ui.mjs';
import {accessibility,fits,hit} from './controls.mjs';
import {campaigns,tempest} from './plans.mjs';

const local=process.env.KELP_URL?null:await serve();
const url=local?.url||process.env.KELP_URL;
const tools=[
  ['dart',285,'Broadside','Needle'],['bomb',370,'Caldera','Wrecker'],
  ['kelp',300,'Stillwater','Red tide'],['lens',415,'Light fan','Daybreak'],
  ['arc',345,'Sky net','Thunderhead'],['ember',365,'Bonfire','Crucible']
];
const profiles={
  modes:{size:phone,modeCheck:true},
  ferry:{size:compact,ferry:true},
  finale:{size:phone,finale:'classic'},
  surgeFinale:{size:{width:768,height:1024},finale:'surge'},
  tempestFinale:{size:iphone,engine:'webkit',finale:'tempest'},
  compact:{size:compact,scan:true},
  keys:{size:desktop,keyboard:true},
  tablet:{size:{width:768,height:1024}},
  landscape:{size:{width:568,height:320}},
  webkit:{size:iphone,engine:'webkit'},
  webkitModes:{size:iphone,engine:'webkit',modeCheck:true}
};
async function chooseMode(t,mode) {
  await t.act('difficulty');
  const panel=t.panel('difficulty');
  for(const [key,hp,rate] of [['classic',100,80],['surge',120,70],['tempest',140,50]]){
    const text=await panel.locator('[data-key="'+key+'"]').innerText();
    assert.ok(text.includes(hp+'% enemy health')&&text.includes(rate+'%'));
  }
  await t.act('selectMode','[data-key="'+mode+'"]');
  assert.equal((await t.log()).selected,mode);
}
async function modes(t,ctx){
  assert.equal((await t.log()).selected,'classic');
  await t.act('go');await t.issue(['build',1,'dart']);await t.issue(['upgrade',1,0]);
  await t.site(2);assert.match(await t.button('sell').innerText(),/95/);await t.act('cancel');
  await t.act('pause');assert.equal(await t.button('difficulty').count(),0);await t.act('home');
  const classic=await t.state();
  await chooseMode(t,'surge');await t.act('go');assert.equal(await t.money(),100);
  await t.issue(['build',0,'dart']);await t.issue(['upgrade',0,0]);
  await t.site(1);await t.act('sell');assert.match(await t.button('confirmSell').innerText(),/66/);
  await t.act('unsell');await t.act('cancel');await t.act('pause');await t.act('home');
  const surge=await t.state();assert.equal(surge.difficulty,'surge');
  await chooseMode(t,'tempest');await t.act('go');assert.equal(await t.money(),100);
  await t.issue(['build',2,'dart']);await t.issue(['upgrade',2,0]);await t.site(3);await t.act('sell');
  await fits(t,'sale confirmation');
  assert.match(await t.button('confirmSell').innerText(),/47/);
  await t.act('confirmSell');assert.equal(await t.money(),52);
  await t.act('pause');await t.act('home');await chooseMode(t,'classic');await t.act('go');
  assert.deepEqual(await t.state(),classic);
  await t.issue(['sell',1]);assert.equal(await t.money(),100);
  await t.act('pause');await t.act('home');await chooseMode(t,'surge');
  await t.p.reload();await t.ready();await t.offlineReady();
  assert.deepEqual(await t.state(),surge);
  await t.act('go');await t.issue(['sell',0]);assert.equal(await t.money(),71);
  await t.act('pause');await t.act('home');await chooseMode(t,'tempest');
  await ctx.setOffline(true);await t.p.reload();await t.ready();await t.offlineReady();
  await t.act('go');assert.equal(await t.money(),52);
  await t.act('pause');await t.act('restart');await t.act('replay');
  // A free, resumable rewind must end the moment the wave launches.
  await t.speed(3);await t.act('start');await t.act('launch');await t.finishWave(true);
  assert.match(await t.panel('report').innerText(),/Free refit until launch/);
  await t.act('retry');await t.issue(['build',0,'dart']);await t.site(1);
  assert.match(await t.button('sell').innerText(),/45/);await t.act('sell');
  assert.equal(await t.money(),100);await t.issue(['build',0,'dart']);
  await t.p.reload();await t.ready();await t.act('go');await t.site(1);
  assert.match(await t.button('sell').innerText(),/45/);await t.act('cancel');
  await t.act('start');await t.site(1);
  assert.match(await t.button('sell').innerText(),/22/);await t.act('cancel');
  await t.act('pause');await t.act('restart');await t.act('replay');
  await t.island(0,tempest[0]);await t.act('chart');await t.act('home');
  await chooseMode(t,'classic');
  assert.equal((await t.log()).stars[0],0);assert.equal((await t.log()).charts.tempest.stars[0],3);
  await t.act('chart');await t.act('island','[data-id="1"]');
  assert.equal(await t.button('sail').isEnabled(),false);
  await t.act('home');await chooseMode(t,'tempest');await t.p.reload();await t.ready();
  assert.match(await t.button('go').innerText(),/Gullhook/);
  assert.equal((await t.log()).selected,'tempest');
  assert.equal((await t.state(0,'surge')).money,71);
  assert.equal((await t.state(0,'classic')).money,100);
  await ctx.setOffline(false);
  console.log(t.label,'independent modes · refunds, offline loss/rewind, harder win, stars and resume passed');
}
async function ferry(t,ctx) {
  await t.unlock(4,'tempest');await t.offlineReady();
  await t.act('go');await t.speed(3);
  assert.equal(await t.money(),235);
  await t.issue(['build',1,'arc']);await t.issue(['upgrade',1,0]);
  await t.site(2);assert.match(await t.button('sell').innerText(),/125/);await t.act('cancel');
  await t.act('start');await t.site(2);
  assert.match(await t.button('sell').innerText(),/62/);
  await t.act('sell');await inspect(t,'Tempest deployed sale');
  await t.act('unsell');await t.act('cancel');await t.finishWave(false);
  assert.equal(await t.money(),199);assert.equal(await t.life(),6);
  assert.equal((await t.state(4)).rewound,false);
  await ctx.setOffline(true);await t.p.reload();await t.ready();await t.act('go');
  await t.act('forecast');
  assert.match(await t.panel('forecast').innerText(),/Full refunds until launch/);
  await t.act('dismiss');await t.site(2);await t.screenshot('free-refit');
  await t.act('sell');assert.equal(await t.money(),324);
  await t.issue(['build',5,'arc']);await t.issue(['upgrade',5,0]);
  assert.equal(await t.money(),199);await t.act('start');await t.site(6);
  assert.match(await t.button('sell').innerText(),/62/);
  await t.act('sell');assert.match(await t.button('confirmSell').innerText(),/62/);
  await t.act('confirmSell');assert.equal(await t.money(),261);
  t.noErrors();console.log(t.label,'Tempest Ferry Switch · 125 in planning, 62 deployed, full refit after offline reload, 62 at relaunch');
}
async function inspect(t,stage) {
  await fits(t,stage);
  const issues=await t.p.evaluate(()=>{
    const list=document.querySelectorAll('#hud h2,#commands button,#commands .towerName,#commands .inspectRow,#commands .max,#commands .confirmSell');
    return Array.from(list).filter(e=>e.clientWidth&&(e.scrollWidth>e.clientWidth+2||e.scrollHeight>e.clientHeight+2)).map(e=>e.innerText);
  });
  assert.deepEqual(issues,[],t.label+' · '+stage+' clipped text');
}
async function workshop(t,{keyboard,scan}) {
  const p=t.p;
  await t.unlock(16);await t.offlineReady();
  if(keyboard)t.act=async(key,attr='')=>{
    const btn=t.button(key,attr);
    assert.ok(await btn.isEnabled(),key);
    await btn.focus();await p.keyboard.press('Enter');t.noErrors();
  };
  await t.act('go');assert.equal(await t.money(),450);
  const site=5;
  for(const [index,[type,cost,...names]] of tools.entries())for(const [branch,crown] of names.entries()){
    if(keyboard)await p.keyboard.press(String(index+1));
    else await t.act('pick','[data-type="'+type+'"]');
    assert.equal(await t.button('pick','[data-type="'+type+'"]').getAttribute('aria-pressed'),'true');
    if(keyboard)await t.site(site);else await hit(t,16,site,branch?13:-13);
    await inspect(t,type+' preview');
    await t.act('build');await t.site(site);
    if(type!=='kelp'){
      await t.act('aim');await t.act('aim');await t.act('aim');
      assert.equal(await t.button('aim').innerText(),['lens','ember'].includes(type)?'Strong':'First');
    }else assert.equal(await t.button('aim').count(),0);
    await t.act('upgrade');await t.site(site);
    assert.equal(await t.button('upgrade').count(),2);
    await inspect(t,type+' branches');
    await t.act('upgrade','[data-id="'+branch+'"]');await t.site(site);
    assert.equal(await t.button('upgrade').count(),1);
    assert.match(await t.button('upgrade').innerText(),new RegExp(crown));
    assert.equal(await t.button('upgrade').getAttribute('data-id'),String(branch));
    await inspect(t,type+' rank IV offer');
    if(scan&&type==='ember'&&branch)await accessibility(t,'Ember final route');
    if(type==='arc'&&branch)await t.screenshot('mastery-offer');
    await t.act('upgrade');await t.site(site);
    assert.equal(await t.button('upgrade').count(),0);
    const tower=(await t.state(16)).towers[site-1];
    assert.equal(tower.type,type);assert.equal(tower.grade,4+branch);
    assert.equal(await t.money(),450-cost);
    assert.match(await p.locator('.towerName').innerText(),new RegExp(crown));
    await inspect(t,crown);
    if(type==='ember'&&!branch)await t.screenshot('mastered');
    await t.act('sell');assert.equal(await t.money(),450);
  }
  // A selected site holds real combat, including nested pause and return.
  await t.issue(['build',4,'arc']);await t.act('start');await t.button('ring',':enabled').waitFor();
  await t.site(site);await t.act('pause');
  const hold=await t.state(16);await t.act('resume');await p.waitForTimeout(350);await t.act('pause');
  assert.deepEqual(await t.state(16),hold);await t.act('resume');
  await t.act('upgrade');await t.act('pause');
  const upgraded=await t.state(16);
  assert.equal(upgraded.towers[4].grade,1);assert.equal(upgraded.money,325);
  await t.act('resume');await t.site(site);await t.act('sell');
  assert.match(await t.button('confirmSell').innerText(),/100/);
  await t.act('unsell');await t.act('cancel');
  console.log(t.label,'all 12 branches through rank IV, aim, prices, sales and mid-wave hold passed');
}

async function run(name){
  const spec=profiles[name];assert.ok(spec,'unknown profile '+name);
  const b=await launch(spec.engine);
  let t;
  try{
    const ctx=await contextFor(b,spec.size,!spec.keyboard);
    t=await watchPage(ctx,url,'sequel-'+name);await t.offlineReady();
    if(spec.modeCheck)await modes(t,ctx);
    else if(spec.ferry)await ferry(t,ctx);
    else if(spec.finale){
      await t.unlock(17,spec.finale);await t.offlineReady();
      await t.act('go');await t.island(17,campaigns[spec.finale][17]);
      await fits(t,'finale');
      if(spec.finale==='classic')await accessibility(t,'finale');
    } else await workshop(t,spec);
    t.noErrors();
  }catch(e){
    if(t)await t.screenshot('failure',true);
    throw e;
  }finally{await b.close()}
}
try {
  for(const name of process.argv.length>2?process.argv.slice(2):['compact','keys','modes'])await run(name);
}finally{local?.server.close()}

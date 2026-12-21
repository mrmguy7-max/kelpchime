import assert from 'node:assert/strict';
import test from 'node:test';
import {Game} from '../docs/game.js';
import {levels} from '../docs/levels.js';
import {report,forecastView} from '../docs/panels.js';
import {routes,campaigns} from './plans.mjs';
import {orders} from './scenario.mjs';

const execute=(g,row)=>{
  for(const [op,site,arg] of orders(row))assert.ok(g[op](site,arg),row);
};
function finishWave(g) {
  let steps=0;
  while(g.s.mode==='sail'&&steps++<4200)g.step();
  assert.notEqual(g.s.mode,'sail');
}
function finalIsInert(game) {
  const snapshot=structuredClone(game.s);
  for(let i=0;i<90;i++)game.step();
  for(const acted of [game.start(),game.retry(),game.sell(1),game.ring()])assert.equal(acted,false);
  assert.deepEqual(game.s,snapshot);
  assert.equal(Game.restore(snapshot),null,'a completed watch cannot resume');
}

// The first four movements, routes, prices and contract in v2 are the v1
// Drydock fixture from a3c4f99. Make movement four the finale in this test only.
// These balances, launch reserves and totals are pinned independently of Game.
const dry=['b2 b6 +6 x6 d1','d7','+7','x7','','z6'];
const reserves=[20,33,41,19,77,0],kills=[29,57,99,154,213,283];
for(const waves of [4,6])test('Drydock pays exactly once over '+waves+' waves including the last',()=>{
  const notifications=[];
  const g=new Game(6,e=>{if(['rest','won'].includes(e.kind))notifications.push(g.s.money)});
  if(waves===4)g.level={...g.level,waves:g.level.waves.slice(0,4)};
  for(let w=0;w<waves;w++) {
    execute(g,dry[w]);
    assert.equal(g.s.money,reserves[w]);
    assert.match(forecastView(g),/Clear pay \+58 shells/);
    assert.equal(g.start(),true);
    finishWave(g);
    assert.equal(g.s.kills,kills[w]);assert.equal(g.s.life,6);assert.equal(g.s.uses,0);
    assert.equal(g.s.money,reserves[w]+58,'fixed pay missing or duplicated');
    assert.deepEqual(g.s.receipt,{wave:w+1,bounty:0,award:58,interest:0,balance:reserves[w]+58});
  }
  assert.equal(g.s.mode,'won');assert.deepEqual(notifications,[78,91,99,77,135,58].slice(0,waves));
  const panel=report(g,{runs:new Map()});
  assert.match(panel,/Bell uses 0/);assert.match(panel,/Final wave · \+58 shells/);
  assert.match(panel,/data-pay="bounty">\+0/);assert.match(panel,/data-pay="award">\+58/);
  assert.ok(panel.includes('</svg>'+(waves===4?77:58)+'</b>'));
  finalIsInert(g);
});

test('ordinary payout and final bounty are separate from the remaining purse',()=>{
  const g=new Game();
  // Six Blinks pay 18. The last 33 Sprats and 28 Blinks pay 117.
  const expected=[[10,18,58],[8,39,77],[7,62,99],[19,81,130],[20,117,167]];
  for(const [i,row] of ['d2 d5','+2','b4','x2','z2'].entries()) {
    const [balance,bounty,end]=expected[i];
    execute(g,row);assert.equal(g.s.money,balance);
    g.start();finishWave(g);
    assert.deepEqual(g.s.receipt,{wave:i+1,bounty,award:30,interest:0,balance:end});
    assert.equal(g.s.money,end);
  }
  assert.match(report(g,{runs:new Map()}),/Final wave · \+147 shells/);
  finalIsInert(g);
});

for(const id of [0,6,14])test('loss, retry and reload never duplicate the last settlement on '+levels[id].name,()=>{
  let g=new Game(id);
  const rows=routes[id].split('|');
  for(const row of rows.slice(0,-1)) {execute(g,row);g.start();finishWave(g)}
  execute(g,rows.at(-1));
  const start=structuredClone(g.s);
  const direct=Game.restore(g.s);direct.start();finishWave(direct);
  g.start();
  if(id===0)while(g.s.bounty===0&&g.s.mode==='sail')g.step();
  for(let i=0;i<g.s.towers.length;i++)if(g.s.towers[i])assert.ok(g.sell(i));
  finishWave(g);
  assert.equal(g.s.mode,'lost');assert.equal(g.s.receipt,null);
  if(id===0)assert.ok(g.s.bounty>0,'real bounties earned before loss');
  assert.equal(g.s.checkpoint.money,start.money);
  g=Game.restore(g.s);assert.ok(g.retry());assert.equal(g.retry(),false);
  assert.equal(g.s.money,start.money);assert.equal(g.s.bounty,0);
  assert.equal(g.s.kills,start.kills);assert.deepEqual(g.s.receipt,start.receipt);
  g.start();
  // Resume at the exact tick before the clear transition.
  for(let t=0;t<direct.s.tick-1;t++)g.step();
  assert.equal(g.s.mode,'sail');
  const before=g.s.money;
  g=Game.restore(g.s);assert.ok(g.paused);g.step();assert.equal(g.s.money,before);
  g.paused=false;g.step();
  assert.equal(g.s.mode,'won');
  assert.deepEqual(g.s,direct.s);
  finalIsInert(g);
});

test('ordinary Tempest sales lose half, rewinds restore exactly once and cannot mint shells',()=>{
  let g=new Game(0,undefined,'tempest');
  execute(g,'d2 +2');
  assert.equal(g.s.money,5);assert.equal(g.refund(1),47,'ordinary hard sale');
  for(let i=0;i<3;i++){
    assert.ok(g.start());assert.equal(g.freeRefit,false);
    assert.equal(g.refund(1),47);
    assert.ok(g.sell(1));assert.equal(g.s.money,52+g.s.bounty);
    finishWave(g);assert.equal(g.s.mode,'lost');
    assert.ok(g.retry());g=Game.restore(g.s);
    assert.ok(g.freeRefit);assert.equal(g.s.money,5);assert.equal(g.refund(1),95);
    for(let j=0;j<10;j++){
      execute(g,'-2');assert.equal(g.s.money,100);
      execute(g,'d2 +2');assert.equal(g.s.money,5);
    }
  }
  assert.ok(g.start());finishWave(g);assert.equal(g.s.mode,'plan');
  assert.equal(g.freeRefit,false);assert.equal(g.refund(1),47);
  assert.equal(g.s.money,53);
  g.start();while(g.s.mode==='sail'&&!g.s.bounty)g.step();
  assert.equal(g.s.bounty,3);assert.ok(g.sell(1));
  finishWave(g);assert.equal(g.s.mode,'lost');assert.equal(g.s.money,103);
  assert.ok(g.retry());assert.equal(g.s.money,53);assert.equal(g.s.bounty,0);
  assert.ok(g.sell(1));assert.equal(g.s.money,148);
});

test('regular swimmers and The Soundless spawn with mode HP and retain it on resume',()=>{
  for(const [mode,regular,boss] of [['classic',39,10800],['surge',47,12960],['tempest',55,15120]]){
    for(const [id,kind,max] of [[0,'b',regular],[17,'w',boss]]){
      const g=new Game(id,undefined,mode),rows=campaigns[mode][id].split('|');
      if(id)for(const row of rows.slice(0,-1)){
        execute(g,row);assert.ok(g.start());finishWave(g);
      }
      execute(g,id?rows.at(-1):rows[0]);
      assert.match(forecastView(g),new RegExp('>'+max+' HP'));
      g.start();g.step();
      assert.equal(g.s.enemies[0].kind,kind);
      assert.equal(g.s.enemies[0].max,max,'spawn HP '+mode+' '+kind);
      while(g.s.mode==='sail'&&g.s.enemies[0]?.hp===max)g.step();
      const target=g.s.enemies.find(e=>e.kind===kind);
      assert.ok(target&&target.hp<max);
      const resumed=Game.restore(JSON.parse(JSON.stringify(g.s)),undefined,mode);
      assert.ok(resumed?.paused);assert.equal(resumed.health(kind),max);
      assert.deepEqual(resumed.s.enemies,g.s.enemies);
      resumed.paused=false;finishWave(resumed);finishWave(g);
      assert.deepEqual(resumed.s,g.s);
      assert.equal(g.s.mode,id?'won':'plan');
    }
  }
});

const prices={dart:[45,50,80,110],bomb:[70,65,100,135],kelp:[55,50,80,115],
  lens:[85,80,105,145],arc:[65,60,95,125],ember:[75,65,95,130]};

test('all 339 campaign settlements reconcile with a separate price and bounty ledger',()=>{
  const bounty={b:3,s:1,f:3,c:6,j:5,m:5,r:5,o:8,h:18,w:0};
  let waves=0;
  for(const [mode,list] of Object.entries(campaigns))for(const l of levels) {
    let income=0,wallet=l.bank,sites=[];
    const g=new Game(l.id,e=>{
      if(e.kind==='pop') {
        const value=l.contract?0:bounty[e.what];
        assert.equal(e.reward,value);income+=value;
      }
    },mode);
    for(const [n,row] of list[l.id].split('|').entries()){
      assert.equal(g.s.money,wallet);
      for(const [op,i,arg] of orders(row)) {
        if(op==='build') {
          sites[i]={type:arg,rank:1};wallet-=prices[arg][0];
        }else if(op==='upgrade'){
          const t=sites[i];wallet-=prices[t.type][t.rank++];
        }else if(op==='sell'){
          // The only sales in the solution scripts are Ferry Switch refits.
          assert.equal(mode,'classic');assert.equal(l.id,4);
          const t=sites[i];wallet+=prices[t.type].slice(0,t.rank).reduce((a,b)=>a+b,0);
          sites[i]=null;
        }
        assert.ok(g[op](i,arg));assert.equal(g.s.money,wallet);
      }
      income=0;
      const interest=l.id===14?Math.min(Math.trunc(wallet*.2),40):0;
      g.start();finishWave(g);
      wallet+=income+l.stipend+interest;
      assert.deepEqual(g.s.receipt,{wave:n+1,bounty:income,award:l.stipend,interest,balance:wallet});
      assert.equal(g.s.money,wallet);waves++;
    }
    finalIsInert(g);
  }
  assert.equal(waves,339);
});

test('selling every tower, losing, reloading and rebuilding on every wave cannot create shells',()=>{
  const rates={classic:80,surge:70,tempest:50};
  const cost=t=>prices[t.type].slice(0,[1,2,3,3,4,4][t.grade]).reduce((x,y)=>x+y);
  let waves=0,sales=0;
  for(const [mode,plans] of Object.entries(campaigns))for(const [id,script] of plans.entries()){
    let game=new Game(id,undefined,mode);
    for(const [wave,row] of script.split('|').entries()){
      const label=mode+' '+levels[id].name+' wave '+(wave+1);
      execute(game,row);
      const before=structuredClone(game.s);
      const direct=Game.restore(before,undefined,mode);
      assert.ok(direct.start());finishWave(direct);

      // Sell at the ordinary deployed rate. Even on Ferry Switch, this
      // empties the board at a loss and forces a genuine defeat.
      assert.ok(game.start());
      let expected=before.money;
      for(const [i,t] of before.towers.entries())if(t){
        const value=Math.floor(cost(t)*rates[mode]/100);
        assert.equal(game.refund(i),value,label);
        assert.ok(game.sell(i));expected+=value;
        assert.equal(game.s.money,expected,label);sales++;
      }
      finishWave(game);
      assert.equal(game.s.mode,'lost',label);assert.equal(game.s.receipt,null);
      game=Game.restore(game.s,undefined,mode);
      assert.ok(game.retry());assert.ok(!game.retry());
      for(const key of ['money','wave','life','uses','kills','serial','receipt','towers'])
        assert.deepEqual(game.s[key],before[key],label+' '+key);

      // Recover the full cost, save an empty board, then rebuild the
      // identical loadout. Even launch-balance interest must be identical.
      game=Game.restore(game.s,undefined,mode);assert.ok(game.freeRefit);
      expected=before.money;
      for(const [i,t] of before.towers.entries())if(t){
        expected+=cost(t);assert.equal(game.refund(i),cost(t),label);
        assert.ok(game.sell(i));assert.equal(game.s.money,expected,label);
      }
      game=Game.restore(game.s,undefined,mode);
      for(const [i,t] of before.towers.entries())if(t){
        assert.ok(game.build(i,t.type));
        if(t.grade>0)assert.ok(game.upgrade(i));
        if(t.grade>1)assert.ok(game.upgrade(i,t.grade%2));
        if(t.grade>3)assert.ok(game.upgrade(i));
        if(t.type!=='kelp')assert.ok(game.aim(i,t.aim));
      }
      assert.equal(game.s.money,before.money,label);
      assert.ok(game.start());assert.ok(!game.freeRefit);finishWave(game);
      assert.deepEqual(game.s,direct.s,label);waves++;
    }
    assert.equal(game.s.mode,'won');
  }
  assert.equal(waves,339);assert.ok(sales>1000);
});

import assert from 'node:assert/strict';
import test from 'node:test';
import {Game} from '../docs/game.js';
import {levels} from '../docs/levels.js';
import {presets,makePracticeGame,practiceBook,practiceMenu} from '../docs/practice.js';

test('the Classic campaign drill is byte-for-byte the canonical Lace Reef wave, including payouts',()=>{
  const events=[[],[]],p=presets[0],practice=makePracticeGame(p,e=>events[0].push(e)),campaign=new Game(8,e=>events[1].push(e),'classic');
  assert.equal(practice.level,campaign.level);
  assert.equal(practice.wave,campaign.wave);
  assert.deepEqual(practice.s,campaign.s);
  for(const g of [practice,campaign]){
    assert.equal(g.s.money,285);
    assert.equal(g.build(3,'hook'),true);
    assert.equal(g.build(1,'arc'),true);
    assert.equal(g.upgrade(3,0),true);
    assert.equal(g.upgrade(1,0),true);
    assert.equal(g.start(),true);
    for(let i=0;i<15000&&g.s.mode==='sail';i++)g.step();
    assert.equal(g.s.mode,'plan');
  }
  assert.deepEqual(practice.s,campaign.s);
  assert.deepEqual(events[0],events[1]);
  assert.equal(practice.start(),false);
  assert.deepEqual(practice.s,campaign.s);
  assert.deepEqual(practice.s.receipt,{wave:1,bounty:19,award:32,interest:0,balance:81});
});
test('experiments reuse the exact documented late waves without altering campaign bank or roster',()=>{
  for(const [p,n] of presets.slice(1).map((p,i)=>[p,[22,74][i]])){
    const trial=makePracticeGame(p),base=new Game(8);
    assert.deepEqual(trial.s,{...base.s,wave:p.wave-1,money:5000});
    assert.equal(trial.level,levels[8]);
    assert.equal(trial.wave,levels[8].waves[p.wave-1]);
    assert.equal(trial.wave.queue.length,n);
    assert.equal(base.s.money,285);
    assert.equal(base.level.open.length,15);
    assert.equal(trial.build(3,'ram'),true);
    assert.equal(trial.upgrade(3,0),true);
    assert.equal(trial.upgrade(3,1),true);
    assert.equal(trial.upgrade(3,1),true);
    assert.equal(trial.s.towers[3].grade,5);
    const reset=makePracticeGame(p);
    assert.equal(reset.s.money,5000);
    assert.equal(reset.s.life,6);
    assert.ok(reset.s.towers.every(t=>t===null));
    assert.equal(reset.s.runs,undefined);
  }
});
test('the practice book has no storage or progression capability and settings are independent',()=>{
  const a=practiceBook(),b=practiceBook(),game=makePracticeGame(presets[0]);
  assert.equal(a.storage,undefined);
  for(const key of ['runs','wins','stars','canPlay','write','watchSaved'])assert.equal(a[key],undefined);
  for(const key of ['checkpoint','save','finish'])assert.equal(a[key](game),false);
  a.prefs.contrast=true;
  assert.equal(b.prefs.contrast,false);
});
test('same posts and budget can surface a real branch trade-off across presets',()=>{
  const stops=(preset,branch,stock=false)=>{
    const g=stock?new Game(8,undefined,'classic',{layout:null}):makePracticeGame(preset);
    if(stock){g.s.wave=preset.wave-1;g.s.money=preset.bank}
    const sites=g.s.layout==='portrait-coast-v1'?[7,8]:[4,6];
    for(const i of sites){
      assert(g.build(i,'dart'));
      for(const upgrade of [0,branch,branch])assert(g.upgrade(i,upgrade));
    }
    assert.equal(g.s.money,4430);
    assert(g.start());
    for(let i=0;i<15000&&g.s.mode==='sail';i++)g.step();
    // These intentionally under-defended comparisons illustrate a tradeoff,
    // not a winning plan or a ranking across the campaign.
    assert.equal(g.s.mode,'lost');
    return g.s.kills;
  };
  const compare=stock=>presets.slice(1).map(p=>[stops(p,0,stock),stops(p,1,stock)]);
  assert.deepEqual(compare(true),[[11,15],[66,50]],'preserve the exact original-layout lesson');
  const portrait=makePracticeGame(presets[1]).s.layout;
  assert.ok(portrait==null||portrait==='portrait-coast-v1','register a certificate for any new teaching geometry');
  assert.deepEqual(compare(false),portrait?[[14,17],[68,33]]:[[11,15],[66,50]],'separate exact canonical lesson: Longshaft favors armor, alternate branch handles the swarm');
});

test('practice identifies the standard roster without implying Keel can be built',()=>{
  const game=makePracticeGame(presets[0]);
  assert.equal(game.level.open.length,15);
  assert.ok(!game.level.open.includes('keel'));
  assert.match(practiceMenu(),/Guided Lace Reef drills[\s\S]*standard towers and set budgets/);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../docs/game.js';
import {report} from '../docs/panels.js';

const loss=g=>report(g,{credited:()=>false});

// Each group reaches the bell towers on one real simulation tick.
// The expected species are fixed examples, independent of the report's calculation.
function breach(hearts,...groups) {
  const g=new Game(8); // Lace Reef
  g.s.life=hearts;
  assert(g.start());
  for(const group of groups){
    for(const kind of group){
      // Flick always uses gate B, so reversing the pair reverses the gate order.
      const lane=kind==='f'||kind==='s'?1:0;
      g.spawn(kind,lane,g.level.routes[lane].length-.25);
    }
    g.step();
  }
  assert.equal(g.s.mode,'lost');
  assert.deepEqual(g.s.leaks,groups.flat());
  return g;
}

for(const [scenario,life,groups,key,name] of [
  ['one swimmer',1,[['s']],'s','Sprat'],
  ['gate A resolves before gate B',1,[['b','f']],'b','Blink'],
  ['gate B resolves before gate A',1,[['f','b']],'f','Flick'],
  ['second swimmer is fatal',2,[['b','f']],'f','Flick'],
  ['earlier leak then overkill',2,[['b'],['c','f']],'c','Ironclaw'],
  ['boss overkill',3,[['w','s']],'w','The Soundless']
]){
  test('loss report · '+scenario,()=>{
    const g=breach(life,...groups),before=structuredClone(g.s);
    const html=loss(g);
    assert.ok(html.includes(name+' took the last heart in wave 1. Wave advice: '+g.wave.cue));
    assert.ok(html.includes('data-sprite="'+key+'"'));
    assert.deepEqual(g.s,before);
    const restored=Game.restore(before);
    assert.equal(loss(restored),html);
    assert(restored.retry());
    assert.equal(restored.s.life,life);
    assert.deepEqual(restored.s.leaks,[]);
  });
}

test('an incomplete arrival history makes no species claim',()=>{
  const g=breach(2,['b','f']);
  for(const leaks of [['b'],[],['?','c']]){
    g.s.leaks=leaks;
    const html=loss(g);
    assert.match(html,/The last heart was lost in wave 1\. Wave advice:/);
    assert.doesNotMatch(html,/data-sprite=/);
  }
});

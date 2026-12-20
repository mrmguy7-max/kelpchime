import assert from 'node:assert/strict';
import {levels} from '../docs/levels.js';
import {Game,rank} from '../docs/game.js';
import {LIFE,HZ,gear} from '../docs/catalog.js';
import {scenario} from '../tests/scenario.mjs';
import {campaigns,alternatives} from '../tests/plans.mjs';
const out=[],timing={classic:0,surge:0,tempest:0};
let waves=0,perfect=0,negative=0;
for(const l of levels) {
  const {id}=l,full=l.hearts||LIFE;
  const row={island:l.name,gates:l.routes.length,sites:l.pads.length,waves:l.waves.length,bank:l.bank};
  waves+=l.waves.length;
  for(const [mode,scripts] of Object.entries(campaigns)){
    const a=scenario(id,scripts[id],[],true,mode);
    assert.equal(a.s.mode,'won',l.name+' strategy failed on '+mode);
    assert.equal(a.s.life,full,l.name+' is no longer perfect on '+mode);
    assert.equal(a.s.uses,0);perfect++;
    for(const plan of ['', 'd1']){
      assert.equal(scenario(id,plan,[],true,mode).s.mode,'lost',l.name+' too easy on '+mode);
      negative++;
    }
    const sec=a.results.reduce((v,w)=>v+w.ticks,0)/HZ;
    timing[mode]+=sec;row[mode]=a.s.life+'/'+full;
    if(mode==='classic') {
      row.seconds=Math.round(sec);
      row.nearest=Math.round(100*Math.min(...a.results.map(w=>w.pressure)))+'%';
    }
  }
  const other=scenario(id,alternatives[id]);
  assert.equal(other.s.mode,'won',l.name+' alternate route failed');
  assert.equal(other.s.life,full);
  assert.notEqual(alternatives[id].split('|')[0],campaigns.classic[id].split('|')[0]);
  out.push(row);
}
// Diagnostic only. Test whether repeating a single build order and one
// specialization at the highest-coverage sites trivializes the last eight maps.
function wreckerOnly(l,mode){
  const g=new Game(l.id,undefined,mode),range=gear.bomb.levels[0].range;
  const byCoverage=l.pads.map((p,i)=>({i,score:l.routes.reduce((n,r)=>
    n+r.samples.filter(q=>Math.hypot(q.x-p.x,q.y-p.y)<=range).length,0)})).sort((a,b)=>b.score-a.score);
  while(g.s.mode==='plan'){
    for(const {i} of byCoverage){
      if(!g.s.towers[i])g.build(i,'bomb');
      while(g.s.towers[i]&&rank(g.s.towers[i])<4){
        if(!g.upgrade(i,g.s.towers[i].grade===0?0:1))break;
      }
    }
    g.start();while(g.s.mode==='sail')g.step();
  }
  return g.s.life===g.maxLife;
}
console.table(out);
for(const mode of Object.keys(campaigns)){
  const perfect=levels.slice(10).filter(l=>wreckerOnly(l,mode));
  console.log(mode,'repeated Wrecker build ·',perfect.length,'of 8 perfect late defenses');
}
console.log('Seconds and remaining distance to the bell at closest approach refer to Classic.');
console.log(waves,'waves ·',perfect,'perfect mode/island pairs ·',levels.length,'alternate perfect openings ·',negative,'intentional defeats');
for(const [mode,seconds] of Object.entries(timing))console.log(mode,'combat only ·',Math.round(seconds),'seconds at 1× or',Math.round(seconds/3),'at 3×');

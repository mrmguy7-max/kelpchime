import test from 'node:test';
import assert from 'node:assert/strict';
import {levels,levelFor} from '../docs/levels.js';
import {normalScore} from '../docs/scores.js';
import {KEY} from '../docs/storage.js';
import {modes,trophyProjection,unlockedThisWin} from '../docs/trophy-projection.private.js';
import {masterConfig,masterMap,masterWatch} from '../docs/master-watch.js';
import {practiceBook} from '../docs/practice.js';

const chart=()=>({stars:Array(24).fill(3),last:0,passage:{version:1,through:null}});
const recorded=()=>({schema:3,charts:Object.fromEntries(modes.map(m=>[m,chart()]))});
const source=k=>({getItem:key=>key===KEY?JSON.stringify(k):null});
const config={version:1,id:0,mode:'classic',waves:1};
test('the 216 total is exactly the ordinary accepted independently earned chart',()=>{
 const all=recorded(),l=source(all),passed=trophyProjection(l);
 assert.deepEqual(passed.mastery,{stars:216,goal:216,earned:true});
 all.charts.classic.stars[4]=2;
 all.charts.classic.passage.through=17;
 all.charts.classic.probes={rescue:{stars:Array(24).fill(3)}};
 all.charts.classic.extended={stars:Array(24).fill(3)}; // no Classic extended score
 all.side={rescue:{stars:Array(24).fill(3)},bonus:{stars:Array(24).fill(3)}};
 all.mastery={earned:true};
 const blocked=trophyProjection(l);
 assert.deepEqual(blocked.mastery,{stars:215,goal:216,earned:false});
 assert.equal(masterWatch(config,undefined,l),undefined);
 assert.match(unlockedThisWin(blocked,passed),/Keeper of the Four Seas earned/);
 assert.doesNotMatch(unlockedThisWin(passed,passed),/Keeper/);
});
test('every existing matchup maps to current native waves and a validated maximum',()=>{
 const store=source(recorded());
 for(const map of levels)for(const mode of modes){
  const revision=normalScore(mode),ranked=levelFor(map.id,mode,revision);
  if(map.fixture){assert.equal(masterMap(map.id,mode),null);continue}
  const l=levelFor(map.id,mode,revision,false,1,map.layout,true);
  assert.equal(masterMap(map.id,mode),l,'exact cached course with the original side roster');
  assert.deepEqual(l.open,map.open,'cumulative ranked unlocks do not change Master’s tower restrictions');
  for(const key of ['layout','scene','routes','pads','waves','lights','bank','hearts'])
   assert.deepEqual(l[key],ranked[key],map.name+' '+mode+' native '+key);
  const opts={version:1,id:map.id,mode,waves:l.waves.length};
  const g=masterWatch(opts,undefined,store);
  assert.equal(g.level,l);assert.equal(g.s.scoreRevision??1,normalScore(mode));
  assert.equal(g.s.wave,0);assert.equal(g.s.money,l.bank);assert.equal(g.side.wave,l.waves.length);
  assert.equal(masterConfig({...opts,waves:l.waves.length+1}),null);
  assert.equal(masterWatch({...opts,waves:0},undefined,store),undefined);
 }
 for(const broken of [null,[],{...config,id:24},{...config,id:'0'},{...config,mode:'normal'},
  {...config,version:2},{...config,waves:'1'},{...config,waves:1.2},{...config,waves:Infinity}])
  assert.equal(masterWatch(broken,undefined,store),undefined);
});
test('Master’s Watch owns no ranked-save capability and stops exactly at its selected wave',()=>{
 const store=source(recorded());
 const g=masterWatch(config,undefined,store);
 assert.ok(g.build(1,'dart'));assert.ok(g.build(2,'bomb'));
 assert.ok(g.start());
 for(let i=0;g.s.mode==='sail'&&i<6000;i++)g.step();
 assert.equal(g.s.mode,'plan');assert.equal(g.s.wave,1);assert.equal(g.s.life,g.maxLife);
 assert.ok(!g.start());
 const side=practiceBook({});
 for(const method of ['save','checkpoint','finish'])assert.equal(side[method](g),false);
 assert.equal(side.storage,undefined);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {Game,stars} from '../docs/game.js';
import {gear,beasts,HZ} from '../docs/catalog.js';
import {WaveClock,NextWave,sailing} from '../docs/clock.js';
import {strike,interrupt,displace,accrue} from '../docs/tactics.js';
import {Chimes,score} from '../docs/chimes.js';
import {healthLayout} from '../docs/wake.js';
import {checkpoint} from './stock-geometry.mjs';
import {clone,sail} from './scenario.mjs';
test('fixed step, capped catch-up, freeze and resume never rewind a partial presentation step',()=>{
 assert.equal(HZ,30);
 for(const hz of [17,30,60,90,120,144])for(const speed of [1,2,3]){
  const c=new WaveClock();let n=0;
  for(let f=0;f<=hz*11;f++)c.frame(f*1000/hz,true,speed,()=>++n);
  assert.equal(n,330*speed);
  c.frame(420000,true,speed,()=>++n);
  assert.equal(n,330*speed+Math.floor(7.5*speed));
  c.reset();c.frame(0,true,1,()=>++n);c.frame(20,true,1,()=>++n);
  const held=c.fraction;c.suspend();const old=n;
  c.frame(1e7,true,speed,()=>++n);assert.equal(c.fraction,held);assert.equal(n,old);
  c.frame(1e7+200,true,speed,()=>{n++;return false});assert.equal(n,old+1)
 }
});
test('only an eligible intermission may arm the three-second cancellable launch',()=>{
 const s=checkpoint(0,2).game;
 const prefs={autoNext:true,pauseEdit:true},clock=new NextWave();
 assert.equal(clock.rest(new Game(),prefs,false,0),false);
 assert.equal(clock.update(s,prefs,false,9000),false);
 assert.equal(clock.rest(s,prefs,true,0),false);
 assert.equal(clock.rest(s,{autoNext:false},false,0),false);
 for(const [key,value] of [['rewound',true],['mode','won'],['mode','sail'],['mode','lost'],['receipt',null],['wave',0]]){
   const old=s.s[key];s.s[key]=value;assert.equal(clock.rest(s,prefs,false,0),false);s.s[key]=old
 }
 const saved=s.s.towers;s.s.towers=[];assert.equal(clock.rest(s,prefs,false,0),false);s.s.towers=saved;
 assert.ok(clock.rest(s,prefs,false,1000));assert.equal(clock.seconds,3);
 assert.equal(clock.update(s,prefs,false,1999),false);assert.equal(clock.seconds,3);
 assert.equal(clock.update(s,prefs,false,2000),false);assert.equal(clock.seconds,2);
 assert.equal(clock.update(s,prefs,false,3999),false);assert.equal(clock.seconds,1);
 assert.ok(clock.update(s,prefs,false,4000));assert.equal(clock.seconds,0);
 assert.equal(clock.update(s,prefs,false,5000),false);
 for(const block of ['paused','hidden','restore','cancelled','prefs','view','run','wave']){
   const g=Game.restore(s.s);assert.ok(clock.rest(g,prefs,false,100));
   if(block==='paused')g.paused=true;
   if(block==='cancelled'||block==='hidden')clock.cancel();
   if(block==='run')g.s.runId='else';
   if(block==='wave')g.s.wave++;
   const ptr=block==='restore'?Game.restore(s.s):g;
   assert.equal(clock.update(ptr,block==='prefs'?{autoNext:false}:prefs,block==='view',4100),false);
   assert.equal(clock.claim,null);assert.equal(clock.seconds,0)
 }
});
test('Freeplay gives three seconds between its six waves, never before or after',()=>{
 const g=new Game(0,undefined,'classic',{free:true}),clock=new NextWave(),prefs={autoNext:true};
 const won=checkpoint(0,12).game;sail(won);assert.equal(won.s.mode,'won');
 const {towers,life,money,uid}=won.s;
 Object.assign(g.s,{towers,life,money,uid,runId:'extra'});
 assert.equal(clock.rest(g,prefs,false,0),false);
 for(let i=1;i<=6;i++){
   sail(g);
   if(i===6){assert.equal(g.s.mode,'won');assert.equal(clock.rest(g,prefs,false,0),false);break}
   assert.equal(g.s.wave,i);assert.equal(clock.rest(g,{autoNext:false},false,0),false);
   assert.equal(clock.rest(g,prefs,false,0),true);
   assert.equal(clock.update(g,prefs,false,2999),false);
   assert.equal(clock.update(g,prefs,false,3000),true)
 }
});
test('Instant consumes exactly one fresh clear and discards an invalidated launch',()=>{
 const cleared=checkpoint(0,2).state,settings={autoNext:true,autoDelay:0};
 for(const action of ['allow','hold','cancel','off','delay','background','pause','retry','restore','last tower','stale','mode']){
   const clock=new NextWave(),prefs={...settings},g=Game.restore(cleared);
   assert.equal(clock.update(g,prefs,false,1),false,'restored waves stay manual');
   assert.equal(clock.rest(g,prefs,false,1),true);assert.equal(clock.countdown,0);
   if(action==='hold'||action==='cancel'){
     clock.hold(true,2);assert.equal(clock.update(g,prefs,false,5000),false);
     if(action==='cancel')clock.cancel();clock.hold(false,5000)
   }
   if(action==='off')prefs.autoNext=false;
   if(action==='delay')prefs.autoDelay=3;
   if(action==='pause')g.paused=true;
   if(action==='retry')g.s.rewound=true;
   if(action==='last tower')g.s.towers.fill(null);
   if(action==='stale')g.s.runId='new-game';
   if(action==='mode')g.s.free=true;
   const subject=action==='restore'?Game.restore(cleared):g;
   assert.equal(clock.update(subject,prefs,action==='background',5001),action==='allow'||action==='hold',action);
   assert.equal(clock.claim,null);assert.equal(clock.update(g,settings,false,5002),false)
 }
});
test('an editor holds a pending launch, never a first, restored or cancelled wave',()=>{
 const g=checkpoint(0,2).game,prefs={autoNext:true},clock=new NextWave();
 clock.hold(true,10);clock.hold(false,20);assert.equal(clock.claim,null);
 assert.ok(clock.rest(g,prefs,false,0));
 clock.hold(true,2999);assert.ok(clock.held);assert.equal(clock.update(g,prefs,false,30000),false);
 clock.hold(false,30001);assert.equal(clock.seconds,3);
 clock.hold(false,31001);assert.equal(clock.update(g,prefs,false,33000),false);
 assert.ok(clock.update(g,prefs,false,33001));assert.equal(clock.claim,null);
 assert.ok(clock.rest(g,prefs,false,0));clock.hold(true,1);clock.cancel();
 clock.hold(false,15000);assert.equal(clock.update(g,prefs,false,20000),false);
});
test('manual and system pause outrank live edits, targeting, buying and ringing',()=>{
 const g=checkpoint(8,1).game;g.start();g.step();
 for(const sel of [{type:'lens'},{index:0},{index:1,sell:{}},{index:1,aiming:true}]){
   assert.equal(sailing(g,{pauseEdit:true},sel),false);
   assert.equal(sailing(g,{pauseEdit:false},sel),true);
   assert.equal(sailing(g,{pauseEdit:false},sel,true),false);
   g.paused=true;assert.equal(sailing(g,{pauseEdit:false},sel),false);
   const snapshot=clone(g.s);g.step();
   assert.ok(!g.start()&&!g.ring()&&!g.sell(1)&&!g.aim(1,'Hunt')&&!g.build(0,'dart')&&!g.upgrade(1)&&!g.turn(1));
   assert.deepEqual(clone(g.s),snapshot);g.paused=false
 }
});
test('regular health and both phases of The Soundless retain difficulty across a resumed watch',()=>{
 for(const [m,blink,soundless]of [['classic',36,10800],['surge',43,12960],['tempest',50,15120]]){
  let g=new Game(0,undefined,m);g.start();g.step();
  assert.equal(g.s.enemies[0].max,blink);assert.equal(Game.restore(g.s).s.enemies[0].max,blink);
  g=checkpoint(17,25,m).game;g.start();g.step();
  let boss=g.s.enemies.find(e=>e.kind==='w');
  assert.equal(boss.max,soundless);
  assert.equal(Game.restore(g.s,undefined,m==='surge'?'classic':'surge'),null);
  const events=[];g=Game.restore(g.s,e=>events.push(e));assert.ok(g.paused);
  g.paused=false;boss=g.s.enemies.find(e=>e.kind==='w');assert.equal(boss.max,soundless);
  for(const phase of [1,2]){
   g.s.bell=0;g.s.enemies=[];boss.hp=soundless*(3-phase)/3;g.resolve(boss);
   assert.equal(boss.phase,phase);assert.equal(g.s.bell,1);
   assert.equal(g.s.enemies.length,5);
   assert.deepEqual(g.s.enemies.filter(e=>e!==boss).map(e=>e.lane),[1,2,1,2]);
  }
  assert.equal(events.filter(e=>e.kind==='crack').length,2)
 }
});
test('Old Hull releases both escorts, Jellypod splits, hunt prioritizes a Mender, Pearlback cannot regrow while burning',()=>{
 const g=new Game(8),h=g.spawn('h',0,230);
 h.hp=0;g.s.enemies=[];g.resolve(h);
 assert.equal(g.s.enemies.length,8);assert.ok(g.s.enemies.every(e=>e.kind==='s'));
 const j=g.spawn('j',0,90);j.hp=0;g.s.enemies=[];g.resolve(j);
 assert.deepEqual(g.s.enemies.map(e=>e.d),[90,74,58]);
 g.s.enemies=[];const shell=g.spawn('o',0,121);shell.age=89;shell.hp-=100;
 const old=shell.hp;g.move(shell);assert.equal(shell.hp,old+Math.ceil(shell.max/4));
 shell.age=89;strike(shell,{burn:4,pierce:true},12);
 const affected=shell.hp;g.move(shell);assert.equal(shell.hp,affected);
 const m=g.spawn('m',0,124);m.age=59;g.move(m);assert.equal(shell.hp,affected);
 assert(g.build(0,'dart'));assert(g.aim(0,'Hunt'));
 const first=m.hp;g.fire(g.s.towers[0],0,g.s.enemies);assert.equal(m.hp,first-10)
});
test('shared shove budget, no stun lock, no health loss for retracing marked water',()=>{
 const g=new Game(17);
 for(const [kind,max,guard]of [['w',46,74],['h',46,74],['r',96,26]]){
   const e=g.spawn(kind,0,240);
   const before=e.hp;e.traces=[{end:240,by:1,rate:50,left:100,debt:0}];
   assert.equal(displace(e,32),32);assert.equal(displace(e,80),max-32);assert.equal(displace(e,57),0);
   assert.equal(e.d,240-max);assert.equal(e.pushed,max);
   for(let d=e.d;d<=240;d+=3){e.d=d;accrue(e)}
   assert.equal(e.hp,before);
   e.d=246;accrue(e);assert.equal(e.hp,before-3);
   e.traces=[];assert(interrupt(e,12));assert.equal(e.recovery,12+guard);
   for(let i=0;i<12;i++){g.move(e);assert(!interrupt(e,12))}
   const at=e.d;for(let i=1;i<=guard;i++){g.move(e);if(i<guard)assert(!interrupt(e,42))}
   assert.ok(e.d>at);assert(interrupt(e,12))
 }
 const f=g.spawn('r',0,5);assert.equal(displace(f,57),5);
 f.age=54;g.move(f);assert.ok(f.dash);strike(f,gear.kelp.levels[0]);assert.equal(f.dash,0);
 f.age=144;g.move(f);assert.equal(f.dash,0)
});
test('crowded bars reserve boss health and never stack over another health track',()=>{
 const g=new Game(8),rows=[];
 for(let i=0;i<39;i++){
  const b=g.spawn(i===9?'h':'c',0,200+i);
  b.hp-=5;rows.push([b,{x:120+(i%3),y:151+i*.54}])
 }
 const out=healthLayout(rows,g.level,false);
 assert.equal(out[0].e.kind,'h');assert.ok(out.length<=3);
 for(let i=0;i<out.length;i++)for(let j=0;j<i;j++){
   assert.ok(Math.abs(out[i].y-out[j].y)>=9||Math.abs(out[i].x-out[j].x)>(out[i].n+out[j].n)/2)
 }
 assert.deepEqual(healthLayout([...rows].reverse(),g.level),out)
});
test('sound limiter leaves space for warnings and allows every family to sound separately',()=>{
 const gate=new Chimes();
 for(const k of [...Object.keys(gear),'impact','upgrade','ring','crack','lost','won']){
  gate.reset();assert.ok(gate.allow(k,0),k);assert.equal(gate.allow(k,.01),false)
 }
 gate.reset();
 for(const [j,key]of ['pop','tap','well','chorus'].entries())assert.ok(gate.allow(key,j*.08));
 assert(gate.allow('ring',.25));assert(gate.allow('leak',.26));
 for(let k=0;k<800;k++)for(const id of [...Object.keys(gear),'leak','ring','crack'])gate.allow(id,.28+k*.005);
 assert.ok(gate.peak<=6);gate.reset();assert.ok(gate.allow('won',0));
 gate.reset();
 for(const word of ['tap','pop','dart','impact','upgrade','build'])assert.ok(gate.allow(word,0));
 assert.equal(gate.allow('sell',.01),false);
 assert.ok(gate.allow('ring',.01));assert.equal(gate.evicted,1);
 assert.ok(gate.allow('leak',.02));assert.ok(gate.allow('crack',.03));
 assert.ok(gate.allow('lost',.04));assert.equal(gate.peak,6);
 assert.equal(gate.allow('constructor',.08),false);
 assert.equal(stars(1,1),3);assert.equal(stars(1,6),1);assert.equal(stars(3,6),2);assert.equal(stars(0,6),0)
});

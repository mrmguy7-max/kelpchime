// This test suite opts into the private encounter in this process only.
import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
globalThis.KELP_LACE=true;
const {Game}=await import('../docs/game.js');
const {gear,beasts,HZ}=await import('../docs/catalog.js');
const {levels,levelFor}=await import('../docs/levels.js');
const {maxShove,displace,settle,interception,carriageLead}=await import('../docs/tactics.js');
const {Head,footprint,pivot,direction,project,delta}=await import('../docs/rig.js');
const {SwimLayer,sampleChannel}=await import('../docs/swim.js');
const {enqueue}=await import('../docs/wake.js');
const {start,rows,legacyStroke}=JSON.parse(execFileSync(process.execPath,['tests/lace-legacy.mjs'],{encoding:'utf8',maxBuffer:8*1024*1024}));
const clone=structuredClone;
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const course=levelFor(8,'classic',1,false,1,null);assert.equal(course.reefTrial,true);
test('only Lace is opted in, with unchanged travel budget, stats and honest opening',()=>{
 assert.deepEqual(levels.map(l=>levelFor(l.id,'classic',1,false,1,null)).filter(l=>l.reefTrial).map(l=>l.id),[8]);
 assert.deepEqual(course.routes.map(r=>r.length),[736,736]);
 assert.deepEqual(course.previousRoutes.map(r=>r.length),[736,736]);
 assert.equal(HZ,30);
 const t=gear.ram.levels[0];
 assert.deepEqual([t.shove,t.power,t.delay,t.range,t.width,t.strip],[25,26,59,118,39,35]);
 assert.deepEqual([start.wave,start.life,start.money,start.kills],[2,6,184,20]);
 assert.deepEqual(start.towers.map(v=>v?.type||'-'),['-','dart','-','lens','-','-','bomb','-','-','-']);
 for(const route of course.routes){
   const arc=route.waterLength/route.length;
   for(let i=1;i<=route.length;i++){
     const a=route.samples[i-1],b=route.samples[i],d=Math.hypot(b.x-a.x,b.y-a.y);
     assert.ok(d>arc*.988&&d<arc*1.001);
     const half=sampleChannel(route,i-.5);assert.ok(Math.abs(half.x-(a.x+b.x)/2)<1e-9);
   }
 }
});
test('restoring legacy plans and rewind checkpoints has no side effects or concealed bearing',()=>{
 let recovered=0,beds=0,lock=0;
 for(const [i,state] of rows){
  const original=hash(state),s=Game.restore(state);
  const label=state.towers[i].type+' '+i+' '+state.towers[i].grade+' '+state.towers[i].link;
  assert(s,label);assert.equal(hash(state),original);assert.equal(s.s.reefCourse,1);
  assert.equal(s.s.money,state.money);assert.equal(s.s.life,state.life);
  for(const x of [s.s,s.s.checkpoint]){
    const t=x.towers[i];
    if(t.type==='ram'){
      assert.equal(t.link,null);assert(!('azimuth' in t));assert.equal(s.turn(i,{degrees:11}),false);lock++
    }else{
      assert(s.options(i,t).some(q=>q.key===t.link),label)
    }
  }
  const rest=Game.restore(s.s);assert(rest);assert.deepEqual(rest.s,s.s);
  if(state.towers[i].type==='urchin'&&i===6&&state.towers[i].grade===0){
    beds++;assert.match(rest.bearing(i).label,/Saved A|Saved Gate A/);
    assert.deepEqual(rest.s.towers[i].traps,state.towers[i].traps);
    const later=Game.restore(rest.s);later.paused=false;
    assert(later.upgrade(i,0));assert(!later.bearing(i).label.includes('Saved'));assert(Game.restore(later.s));
    rest.paused=false;assert(rest.sell(i));assert(!rest.build(i,'urchin'));
    const invalid=clone(state);invalid.towers[i].link=17;assert.equal(Game.restore(invalid),null)
  }
  recovered++
 }
 assert.equal(beds,1);assert(lock>50);assert(recovered>350);
 console.log('migrated',recovered,'paid legacy combinations, including',lock/2,'bearing saves, one inherited bed')
});
test('a launched legacy stroke resolves once with its original segment, without manual state',()=>{
 let strokes=[];
 const input=clone(legacyStroke),sim=Game.restore(input,e=>{if(e.kind==='surge')strokes.push(e)});
 const f=legacyStroke.flights.find(f=>f.type==='ram');
 assert(sim.paused);assert(!('azimuth' in sim.s.towers[f.index]));
 assert(!('azimuth' in sim.s.checkpoint.towers[f.index]));
 assert.deepEqual(input,legacyStroke);assert.deepEqual(sim.s.flights,input.flights);
 sim.paused=false;
 while(sim.s.tick<=f.due)sim.step();
 assert.equal(strokes.length,1);assert.deepEqual(strokes[0].start,f.start);assert.deepEqual(strokes[0].end,f.end);
 const bad=clone(sim.s);bad.towers[f.index].azimuth=87;assert.equal(Game.restore(bad),null);
 const future=clone(sim.s);future.reefCourse=2;assert.equal(Game.restore(future),null)
});
test('exact wave ledger, always-on autonomous acquisition and paused reload at every tick',()=>{
 for(const [pad,hp,cash,bounty,stopped,ticks,first,counts] of [[0,6,177,36,24,434,19,[1,1,1,1,4,2]],[2,5,176,35,23,510,51,[1,2,2,2,4,1]]]){
  const events=[],shots=[];
  const sim=Game.restore(start,e=>{
    if(e.kind==='surge')events.push([sim.s.tick,e]);
    if(e.kind==='shot'&&e.type==='ram')shots.push([sim.s.tick,e]);
  });
  assert(sim.build(pad,'ram'));assert.equal(sim.s.money,109);assert.equal(sim.turn(pad),false);assert(sim.start());
  let resumed=Game.restore(sim.s),elapsed=0;
  while(sim.s.mode==='sail'){
    const saved=hash(resumed.s);resumed.step();assert.equal(hash(resumed.s),saved);
    assert(resumed.paused);resumed.paused=false;
    const untouched=hash(sim.s);
    for(const i of [1,3])carriageLead(sim,i,sim.s.towers[i]);
    assert.equal(hash(sim.s),untouched);
    sim.step();resumed.step();elapsed++;
    assert.deepEqual(resumed.s,sim.s,'resume drift at '+elapsed);
    resumed=Game.restore(resumed.s);assert(resumed)
  }
  assert.equal(elapsed,ticks);assert.deepEqual([sim.s.wave,sim.s.life,sim.s.kills-start.kills,sim.s.money],[3,hp,stopped,cash]);
  assert.deepEqual(sim.s.receipt,{wave:3,bounty,award:32,interest:0,balance:cash});
  assert.equal(shots.length,6);assert.deepEqual(events.map(([n,e])=>e.changes.length),counts);
  const trace=new Map();
  events.forEach(([n,e],i)=>{
    assert.equal(n,first+59*i);assert.equal(n,shots[i][0]+10);assert.equal(shots[i][1].aim,e.victim);
    assert.deepEqual(shots[i][1].targets[0],e.meet);
    for(const m of e.changes){
      const total=(trace.get(m.id)||0)+m.d-m.after;
      assert(total<=96.00001);assert.ok(m.after<m.d);trace.set(m.id,total)
    }
  });
  const win=clone(sim.s);sim.step();assert.deepEqual(sim.s,win)
 }
});
test('a charge commits once, so a changed target cannot swing the outlet after release',()=>{
 const log=[];
 const g=Game.restore(start,e=>log.push([g.s.tick,clone(e)]));
 assert(g.build(0,'ram'));assert(g.start());
 while(!g.s.flights.length)g.step();
 const f=clone(g.s.flights[0]);assert.equal(f.type,'ram');assert.equal(g.s.tick,9);
 const fee=g.s.money,lead=g.s.enemies.find(x=>x.id===f.victim);assert(lead);
 assert(lead.d>=25);assert(g.ring());assert.equal(g.s.money,fee);
 assert(!g.turn(0,{degrees:10}));assert.deepEqual(f,g.s.flights[0]);
 while(g.s.tick<f.due)g.step();
 const actual=log.filter(([,e])=>e.kind==='surge');
 assert.equal(actual.length,1);
 assert.deepEqual(actual[0][1].meet,f.meet);assert.deepEqual(actual[0][1].end,f.end);
 assert.equal(actual[0][1].changes.length,0);
 const fx=[];enqueue(fx,actual[0][1]);assert.equal(fx.length,0)
});
test('a healthy boss and a capped swimmer take the attack without a false displacement cue',()=>{
 const log=[];
 const g=new Game(8,e=>log.push(e),'classic',{layout:null});assert(g.build(0,'ram'));
 const a=g.s.towers[0],r=g.level.routes[0],d=150;
 const p=g.level.pads[0],q=r.samples[d],e=g.spawn('b',0,d),boss=g.spawn('h',0,d);
 const hp=e.hp,hpb=boss.hp;e.pushed=maxShove(e.kind);
 g.s.flights=[{due:0,index:0,start:p,end:q,type:'ram',uid:a.uid,grade:0,meet:q,victim:e.id}];
 settle(g);const surge=log.find(e=>e.kind==='surge');assert(surge);
 assert.deepEqual(surge.changes,[]);assert(e.hp<hp&&boss.hp<hpb);assert.equal(e.d,d);assert.equal(boss.d,d);
 assert.equal(displace(e,25),0);
 const healthy=g.spawn('f',0,d-36);
 assert.equal(interception(g,0,a).id,healthy.id);
 const f=[];enqueue(f,surge);assert.equal(f.length,0)
});
test('actual-socket registration covers all directions and both attack sides without moving the pier',()=>{
 let worst=0,n=0;
 for(const site of [0,2,3])for(const key of ['ram','dart','lens']){
  const foot=Object.freeze(footprint(course,site)),p=pivot(foot,key),seen=new Set();
  for(let half=0;half<720;half++){
   const a=half*Math.PI/360,dest={x:p.x+100*Math.cos(a),y:p.y+100*Math.sin(a)};
   const pose=project(foot,key,direction(foot,key,dest));
   assert.strictEqual(pose.foot,foot);assert.deepEqual(pose.p,p);seen.add(pose.view);
   const lateral=Math.abs((pose.tip.x-p.x)*Math.sin(a)-(pose.tip.y-p.y)*Math.cos(a));
   worst=Math.max(worst,lateral);assert(lateral<1.14);n++
  }
  assert.equal(seen.size,key==='ram'?96:144)
 }
 console.log('sampled',n,'latched sockets. Worst perpendicular deviation at lip',worst.toFixed(3),'board units');
 const foot=footprint(course,0),k='ram',p=pivot(foot,k),calls=[];
 const h=new Head(foot,k,Math.PI-.03,16),q={x:p.x-90,y:p.y-1};
 const event={grade:0,uid:16,kind:'shot',type:k,charge:true,targets:[q]};
 const release=e=>calls.push(e);
 h.aim(event,release);const start=h.yaw;
 for(let i=0;i<20;i++)h.advance(1/60,release);
 assert(Math.abs(delta(h.yaw-start))<.09);assert.equal(calls.length,0);
 const slow=h.wheelSpeed;
 h.aim({...event,kind:'surge',charge:false,changes:[{id:26}]},release);
 assert.equal(calls.length,1);assert(h.wheelSpeed>slow);
 const original=clone(calls[0]);q.x+=42;
 for(let i=0;i<90;i++)h.advance(1/60,release);
 assert(h.wheelSpeed<1);assert.deepEqual(calls[0],original);
 const still=new Head(foot,k,0,16);
 still.aim(event,release,true);still.advance(.2,release,true);
 assert.equal(still.wheel,0);assert.equal(still.yaw,direction(foot,k,q))
});
test('interpolated swimmer follows each bend, with immediate shove, removal and rewind reset',()=>{
 for(const lane of [0,1]){
   const r=course.routes[lane];
   const layer=new SwimLayer((lane,d)=>sampleChannel(course.routes[lane],d),{look:13,rate:6,maxOffset:4.3});
   const feed=(d,clear=false)=>layer.sync([1,2].map(id=>({id,lane,distance:d+(id-1)*4,radius:12})),1/30,clear);
   let last=null;
   for(let d=0;d<r.length-5;d+=91/30){
    feed(d);
    for(const a of [.5,1]){
      const p=layer.sample(1,a),q=sampleChannel(r,p.d);
      assert.equal(p.baseX,q.x);assert.equal(p.baseY,q.y);
      assert(Math.hypot(p.x-q.x,p.y-q.y)<4.301);
      if(last)assert(Math.abs(delta(last.angle-p.angle))<=.10001);
      last=p
    }
   }
   feed(257);assert.equal(layer.sample(1,.01).d,257);
   feed(146,true);assert.equal(layer.sample(1,0).d,146);
   layer.sync([],1/30);assert.equal(layer.sample(1),null);
   feed(0);assert.equal(layer.sample(1,0).d,0)
 }
});

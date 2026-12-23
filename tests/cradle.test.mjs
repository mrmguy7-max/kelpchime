// Independent known answers are from the private d7fb7d8 game modules,
// the same paid intermission and the unmodified 30 Hz simulation.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {stock,shield} from '../tools/tidewatch.mjs';
globalThis.KELP_LACE=true;
const {data:art}=stock();
globalThis.KELP_CRAFT=art;
const {Game}=await import('../docs/game.js');
const {Board}=await import('../docs/board.js');
const {project,footprint,defaultAim,delta,direction,Head,contactOnly}=await import('../docs/rig.js');
const {socketRack}=await import('../docs/mechanisms.js');
const {enqueue,limits}=await import('../docs/wake.js');
const s=shield(Game);
const level=Game.restore(s).level;
const tau=2*Math.PI;
// The historical renderer digest predates tower defeat and burn-owner metadata.
 // Preserve the original simulation oracle (including global kills) byte-for-byte;
 // the live cold-restore equality below and tower-kills.test cover the new fields.
 const legacySimulationView=x=>{
   const s=structuredClone(x);
   for(const line of [s.towers,s.checkpoint?.towers||[]])for(const t of line)if(t)delete t.kills;
   for(const e of s.enemies)delete e.burnBy;
   return s
 };
 const hash=x=>createHash('sha256').update(JSON.stringify(legacySimulationView(x))).digest('hex');
const cash=[233,153,43];
const known=[
 '6a77f93286d0d8eeb4bd5c8ad294a7c3d2f79cc35f1f06439c5d591d9e70d563',
 '78d33e5b95e9cabac7b1dfaa18406d3bbe1b92545af7956420475bc4f00b35e2'
];
test('Shield wall starts from earned resources and six paid posts',()=>{
 assert.equal(hash(s),'3d62748dac4304e46dca2fe4800d1ff457f59bb9d36f49e6616817f2172f44fa');
 assert.deepEqual([s.money,s.wave,s.life,s.uses,s.free],[233,14,6,0,false]);
 const sales=Game.restore(s);
 [248,45,248,75,228,95].forEach((price,i)=>{
   assert.equal(sales.refund(i),price);assert(sales.sell(i))
 });
 assert.equal(sales.s.money,1172);
 assert(sales.start());
 while(sales.s.mode==='sail')sales.step();
 assert.equal(sales.s.mode,'lost');assert.equal(sales.s.life,0)
});
for(const branch of [0,1])test('mastery '+branch+' · full state trace matches the previous renderer, including restores',()=>{
 const g=Game.restore(s),digest=createHash('sha256');
 assert.equal(g.s.money,cash[0]);
 for(let i=1;i<=2;i++){
   assert(g.upgrade(5,branch));
   assert.equal(g.s.towers[5].grade,2*i+branch);
   assert.equal(g.s.money,cash[i]);
 }
 assert(g.start());let n=0;
 while(g.s.mode==='sail'){
   const snapshot=JSON.parse(JSON.stringify(g.s));
   const copy=Game.restore(snapshot);assert(copy?.paused);
   copy.step();assert.deepEqual(copy.s,snapshot,'frozen until deliberate resume');
   copy.paused=false;
   g.step();copy.step();
   assert.deepEqual(copy.s,g.s,'restore at tick '+n);
   digest.update(JSON.stringify(legacySimulationView(g.s)));assert(++n<750)
 }
 assert.deepEqual([n,g.s.wave,g.s.money,g.s.kills-s.kills,g.s.life],[583,15,163,54,6]);
 assert.deepEqual(g.s.receipt,{wave:15,bounty:88,award:32,interest:0,balance:163});
 assert.equal(digest.digest('hex'),known[branch]);
 const check=Game.restore(g.s);check.step();assert.deepEqual(check.s,g.s)
});
test('the paid review uses one rotor and disjoint fragment rectangles within the phone texture budget',()=>{
 assert.equal(art.rows.wheel.length,1);assert.equal(art.rows.shoe.length,1);
 assert.equal(art.rows.mast.length,1);assert.equal(art.rows.crystal.length,144);
 assert(art.decoded<35*1048576);
 const dims=art.files.map(file=>{
   const {width,height}=JSON.parse(readFileSync(new URL('../study/cradle/'+file.split('/').pop().replace('.webp','.json'),import.meta.url)));
   assert(width<4096&&height<4096);
   return [width,height]
 });
 assert.equal(art.decoded,dims.reduce((n,[w,h])=>n+4*w*h,0));
 assert(!Object.keys(art.rows).some(k=>k.startsWith('direct')));
 for(const [part,frames]of Object.entries(art.rows)){
   if(part!=='crystal'&&frames.length>1)assert.equal(frames.length,72);
   for(const rect of frames)if(rect){
     for(let j=5;j<rect.length;j+=6){
       const [sx,sy,w,h,x,y]=rect.slice(j,j+6),[sw,sh]=dims[rect[0]];
       assert(sx>0&&sy>0&&sx+w<sw&&sy+h<sh);
       for(let k=5;k<j;k+=6){
         let [,,a,b,c,d]=rect.slice(k,k+6);
         assert(x+w<=c||x>=a+c||y+h<=d||y>=b+d,'duplicate ink '+part)
       }
     }
   }
 }
});
test('all ten real placements · every bearing and grade registers on the same planted contact',()=>{
 for(const [i]of level.pads.entries()){
  const f=footprint(level,i),base=structuredClone(f);
  for(let grade=0;grade<6;grade++)for(const key of ['ram','dart']){
    let seen=new Set();
    for(let j=0;j<720;j++){
      const a=j*tau/720-Math.PI;
      const pose=project(f,key,a,grade);seen.add(pose.view);
      assert(Math.abs(delta(direction(f,key,pose.tip)-a))<.076);
      assert.equal(pose.p.x,base.x);
      assert(Math.abs(pose.p.y-(base.y-base.u*(key==='ram'?69:109)*Math.sqrt(1-.58**2)))<1e-8);
      assert(Math.abs(Math.hypot(pose.tip.x-pose.p.x,pose.tip.y-pose.p.y)-pose.length)<1e-8);
      assert(contactOnly(pose,pose.p));
      if(key==='ram'){
        assert(art.rows['sluice'+grade+'A'][pose.view]||art.rows['sluice'+grade+'B'][pose.view])
      }else assert(art.rows['shaft'+grade][pose.view]);
    }
    assert.equal(seen.size,72);assert.deepEqual(f,base)
  }
 }
});
test('opposite contacts get independent rail tips and a later shot cannot drag an earlier bolt',()=>{
 const f=footprint(level,4),h=new Head(f,'dart',Math.PI-.01,23);
 const rays=[[0,-140],[-150,-60],[140,70]];
 const p=project(f,'dart',-.5,4).p;
 const targets=rays.map(([x,y],i)=>({id:i,x:p.x+x,y:p.y+y}));
 const releases=[],fire=e=>releases.push(e);
 const wind={kind:'shot',type:'dart',grade:4,uid:23,targets};
 h.aim(wind,fire);for(let i=0;i<20;i++)h.advance(1/60,fire);
 assert.equal(releases.length,1);
 const snapshot=structuredClone(releases[0]);
 assert.equal(new Set(releases[0].rack.from.map(a=>a.slot)).size,3);
 for(const [i,port]of snapshot.rack.from.entries()){
   const t=targets[i];
   assert(Math.abs(delta(Math.atan2(t.y-port.p.y,t.x-port.p.x)-port.yaw))<.076)
 }
 targets[0].x=-500;
 h.aim({...wind,targets:[targets[2]]},fire);for(let i=0;i<20;i++)h.advance(1/60,fire);
 assert.equal(releases.length,2);assert.notEqual(releases[1].from,releases[0].from);
 assert.deepEqual(releases[0],snapshot);
 const twin=socketRack(project(f,'dart',-Math.PI/2,2),2,snapshot.targets.slice(0,2));
 assert.equal(twin.parts.length,2);assert.equal(twin.from.length,2)
});
for(const [speed,motion]of [[1,true],[1,false],[3,true]])test('actual Board and Head handoff at '+speed+'× '+(motion?'normal':'reduced')+' · one release per useful attack',()=>{
 const b=Object.create(Board.prototype);
 const g=Game.restore(s,e=>b.emit(e));
 const perPad=[0,0,0,0,0,0],pending=[];
 let tick=0,rails=0,pushed=0;
 // Skip the canvas only. The real board still manages events, charging,
 // look-ahead, pose changes, salvo queues, recoil, cooldowns and release.
 Object.assign(b,{motion,game:g,swim:{sync(){}},effects:[],maxFX:0,
   slots:g.level.pads.map((q,i)=>({foot:footprint(g.level,i),target:defaultAim(g.level,i)}))});
 b.fire=e=>{
   if(e.charge)return;
   const h=b.slots[e.index].head;
   assert.equal(project(h.foot,h.type,h.yaw,e.grade).view,e.pose.view);
   if(e.kind==='surge'){
      assert(e.changes.length>0);
      assert(e.changes.every(q=>q.after<q.d));
      assert.deepEqual(e.from,e.pose.tip);pushed++
   }else{
      assert.deepEqual(e.from,e.rack.from[0].tip);
      assert.equal(e.rack.from.length,e.targets.length);
      assert.equal(new Set(e.rack.from.map(q=>q.slot)).size,e.targets.length);
      for(const [j,m]of e.rack.from.entries()){
        const t=e.targets[j];
        assert(Math.abs(delta(Math.atan2(t.y-m.p.y,t.x-m.p.x)-m.yaw))<.076);
        rails++
      }
   }
   enqueue(b.effects,e);perPad[e.index]++;pending.push(e)
 };
 b.sync(true);g.upgrade(5,1);g.upgrade(5,1);g.start();
 for(let frame=1;frame<1500;frame++){
   while(tick<Math.floor(frame*speed/2)&&g.s.mode==='sail'){tick++;g.step();b.sync()}
   b.advance(speed/60);
   for(const e of pending){
     const h=b.slots[e.index].head;
     assert.equal(project(h.foot,h.type,h.yaw,e.grade).view,e.pose.view,'frame '+frame);
     if(e.rack)assert.deepEqual(h.rack,e.rack);
     if(!motion)assert.equal(h.wheel,0)
   }
   pending.length=0;
   for(const [kind,max]of Object.entries(limits))assert(b.effects.filter(e=>e.group===kind).length<=max);
   if(g.s.mode==='plan'&&b.effects.length===0)break
 }
 assert.deepEqual(perPad,[12,43,10,9,37,54]);
 assert.deepEqual([tick,rails,pushed,g.s.money,g.s.life],[583,156,31,163,6]);
 assert(b.maxFX<=10)
});

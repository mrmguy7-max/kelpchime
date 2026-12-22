import test from 'node:test';
import assert from 'node:assert/strict';
import {Game,stats} from '../docs/game.js';
import {levels} from '../docs/levels.js';
import {levels as stock} from './stock-geometry.mjs';
import {loomContacts} from '../docs/loom-preview.js';
import {preview} from '../docs/board.js';
import {sampleChannel} from '../docs/swim.js';
import {beasts} from '../docs/catalog.js';
import {WIDTH,HEIGHT,channel} from '../docs/routes.js';
import {savedLink} from '../docs/tactics.js';

// Geometric oracle: first locate a crossing by signed distances of both
// lane endpoints from the tether line, then project onto the actual tether.
// Keep the authored endpoint and neighboring-sample tolerances.
function expected(l,i,j,grade) {
 const a=l.pads[i], b=l.pads[j],vx=b.x-a.x,vy=b.y-a.y,len2=vx*vx+vy*vy;
 const r=stats({type:'loom',grade}).range*(l.id===8?1.21:1);
 if(i===j||len2>r*r)return [];
 const side=p=>vx*(p.y-a.y)-vy*(p.x-a.x);
 return l.routes.flatMap((route,lane)=>{
  const result=[];let last=-Infinity;
  for(let k=1;k<=route.length;k++){
   const c=route.samples[k-1],d=route.samples[k],s=side(c),denom=s-side(d);
   if(Math.abs(denom)<1e-7)continue;
   const u=s/denom;
   if(u<-.000001||u>1.000001)continue;
   const x=c.x+(d.x-c.x)*u,y=c.y+(d.y-c.y)*u,t=((x-a.x)*vx+(y-a.y)*vy)/len2;
   if(t>.015&&t<.985&&k-last>16){result.push({lane,d:k-1+u});last=k}
  }
  return result
 })
}
function placed(id,i,grade,layout) {
 const g=new Game(id,undefined,'classic',{layout});g.s.runId='loom-grid';g.s.money=500;
 if(!g.build(i,'loom'))return null;
 if(grade>=1)assert(g.upgrade(i));
 const b=grade%2;
 if(grade>=2)assert(g.upgrade(i,b));
 if(grade>=4)assert(g.upgrade(i,b));
 return g
}
function offeredByGeometry(l,i,grade){
 const origin=l.pads[i],broad=stats({type:'loom',grade}).strands===2;
 const regular=l.pads.map((post,key)=>({key,len:Math.hypot(origin.x-post.x,origin.y-post.y),cuts:expected(l,i,key,grade)})).filter(q=>q.cuts.length);
 const follow=cuts=>broad?cuts.filter(c=>c.d+28<l.routes[c.lane].length):[];
 // Independently find a distinct match for every contact, not just a
 // vaguely intersecting lane or a similar count. 8 is under one-third
 // of the two-strand offset; widen only with comparable play evidence.
 function match(a,b){
  if(!a.length)return true;
  const [c,...rest]=a;
  return b.some((x,j)=>x.lane===c.lane&&Math.abs(x.d-c.d)<=8&&match(rest,b.filter((_,k)=>k!==j)))
 }
 const fresh=[];
 for(const c of regular.toSorted((a,b)=>a.len-b.len||a.key-b.key)){
  if(!fresh.some(q=>c.len-q.len>=36&&q.len/c.len<=.8&&match(c.cuts,q.cuts)&&match(follow(c.cuts),follow(q.cuts))))fresh.push(c)
 }
 return {raw:regular.toSorted((a,b)=>b.cuts.length-a.cuts.length||a.key-b.key),
   fresh:fresh.toSorted((a,b)=>b.cuts.length-a.cuts.length||a.key-b.key)};
}
const name=(l,i,grade,j)=>`${l.name} site ${i+1} grade ${grade} post ${j+1}`;
for(const [maps,layout] of [[stock,null],[levels,undefined]])test((layout===null?'Stock':'Latest')+' every map, grade and Loom anchor matches geometry, saved play and actual hits',t=>{
 const m={maps:levels.length,availableMaps:0,unavailableMaps:0,posts:0,offeredPosts:0,unavailablePosts:0,
   offeredNoBaseCrossing:0,offeredNoGradeCrossing:0,geometryWhenUnbuildable:0,choices:0,invalid:0,self:0,
   withheldUnavailable:0,unreachableWhenUnbuildable:0,restore:0,rewind:0,alternate:0,preview:0,
   fresh:0,legacy:0,legacyUpgrade:0,oneOptionRetarget:0,defaultChanges:[],
   marks:0,badges:0,leaders:0,realDamage:0,noHit:0,blockedSites:[],byGrade:Array.from({length:6},()=>({legal:0,geometric:0,invalid:0,fresh:0,legacy:0}))};
 for(const l of maps){
  const offered=l.open.includes('loom');
  if(offered)m.availableMaps++;else m.unavailableMaps++;
  for(let i=0;i<l.pads.length;i++){
   m.posts++;
   if(!offered){
    m.unavailablePosts++;
    const no=new Game(l.id,undefined,'classic',{layout});no.s.money=500;
    for(let j=0;j<l.pads.length;j++){
     const before=structuredClone(no.s);assert.equal(no.build(i,'loom',j),false,name(l,i,0,j));
     assert.deepEqual(no.s,before);m.withheldUnavailable++;
    }
    continue
   }
   m.offeredPosts++;
   const base=placed(l.id,i,0,layout);
   if(!base){
    m.offeredNoBaseCrossing++;m.blockedSites.push([l.name,i+1]);
    const no=new Game(l.id,undefined,'classic',{layout});no.s.money=500;
    assert.equal(no.build(i,'loom'),false)
   }
   for(let grade=0;grade<6;grade++){
    const template=placed(l.id,i,grade,layout);
    const g=template||new Game(l.id,undefined,'classic',{layout}),fake={type:'loom',grade},opts=g.options(i,fake);
    const a=stats(fake),{raw,fresh}=offeredByGeometry(l,i,grade);
    assert.deepEqual(opts.map(x=>x.key),fresh.map(x=>x.key),name(l,i,grade,i)+' distinct fresh options');
    if(template&&raw[0].key!==fresh[0].key){
     const cleared=Game.restore(template.s);assert(cleared);
     assert(cleared.turn(i,fresh[0].key)||cleared.bearing(i).key===fresh[0].key);
     if(grade===0)assert.equal(template.bearing(i).key,fresh[0].key);
     m.defaultChanges.push([l.name,i+1,grade,raw[0].key+1,fresh[0].key+1]);
    }
    if(!opts.length)m.offeredNoGradeCrossing++;
    for(let j=0;j<l.pads.length;j++){
     const context=name(l,i,grade,j),seq=expected(l,i,j,grade),q=savedLink(g,i,{...fake,link:j}),current=opts.some(q=>q.key===j);
     assert.equal(!!q,!!seq.length,context+' geometrically legal anchor');
     if(q){
      m.byGrade[grade].geometric++;
      assert.deepEqual(q.end,l.pads[j],context+' actual endpoint');
      assert.equal(q.crossings.length,seq.length,context+' crossing count');
      for(const [k,c] of q.crossings.entries()){
       assert.equal(c.lane,seq[k].lane,context);
       assert(Math.abs(c.d-seq[k].d)<1e-8,context+' arc length')
      }
     }
     if(j===i)m.self++;
     if(!template){
      m.unreachableWhenUnbuildable++;if(q)m.geometryWhenUnbuildable++;continue
     }
     if(!q){
      const before=structuredClone(template.s);
      assert.equal(template.turn(i,j),false,context);assert.deepEqual(template.s,before,context);
      before.towers[i].link=j;
      assert.equal(Game.restore(before),null,context+' invalid geometry is never grandfathered');
      m.invalid++;m.byGrade[grade].invalid++;continue
     }
     m.choices++;m.byGrade[grade].legal++;
     const shots=[],state=structuredClone(template.s);
     if(!current){
      m.legacy++;m.byGrade[grade].legacy++;
      assert(!template.turn(i,j),context+' duplicate is not newly selectable');
      if(grade===0){
       const newBuild=new Game(l.id,undefined,'classic',{layout});newBuild.s.money=500;
       assert(!newBuild.build(i,'loom',j),context+' duplicate is not a fresh build');
       assert.equal(preview(newBuild,{index:i,type:'loom',link:j}).aim.key,opts[0].key,context+' new preview never shows duplicate');
      }
      state.towers[i].link=j; // Earlier public builds allowed this valid wire.
     }else{m.fresh++;m.byGrade[grade].fresh++}
     const game=Game.restore(state,e=>shots.push(e));assert(game,context);
     if(current&&game.s.towers[i].link!==j)assert(game.turn(i,j),context);
     const tower=game.s.towers[i],view=preview(game,{index:i});
     assert(view.legal&&view.aim.key===j,context+' selected preview');
     assert.equal(view.options.some(p=>p.key===j),current,context+' saved is not a fresh option');
     if(!current&&grade<4){
      const upgrade=Game.restore(state);
      assert(upgrade.upgrade(i,grade<2?0:grade%2));
      assert.equal(upgrade.bearing(i).key,j,context+' existing wiring is stable on upgrade');
      m.legacyUpgrade++;
     }
     assert.deepEqual(view.options.map(x=>x.key),opts.map(x=>x.key),context+' visible endpoint list');
     m.preview++;
     const badges=loomContacts(l,view.aim,a.strands),ids=new Set();
     for(const [k,b] of badges.entries()){
      const {bx:x,by:y,r}=b,id=+b.label.replace(/[^0-9]/g,'');
      assert.equal(id,k+1,context+' semantics do not reuse any badge number');
      assert(!ids.has(id));ids.add(id);
      const cut=b.members.some(m=>m.kind==='cut'),follow=b.members.some(m=>m.kind==='follow');
      assert.equal(b.label,cut?(id+(follow?'*':'')):'+'+id,context+' cue matches real contact composition');
      assert(x>=r&&x+r<=WIDTH&&y>=r&&y+r<=(l.height||HEIGHT),context+' badge inside map');
      for(const p of l.pads)assert(Math.hypot(p.x-x,p.y-y)>=r+13,context+' badge stays clear of pad tap symbol');
      for(const prior of badges.slice(0,k))assert(Math.hypot(prior.bx-x,prior.by-y)>=prior.r+r,context+' useful visual gap');
      const d=Math.hypot(b.x-x,b.y-y);
      assert(d<=65,context+' leader connects back to actual contact');
      m.badges++;if(d>0)m.leaders++;
     }
     const contacts=badges.flatMap(s=>s.members);
     for(const [k,c] of seq.entries()){
      const actual=contacts.filter(h=>h.index===k);
      const plus=a.strands===2&&c.d+28<l.routes[c.lane].length;
      assert.equal(actual.length,plus?2:1,context+' display contact count');
      for(const h of actual){
       const route=l.routes[c.lane],atDistance=c.d+(h.kind==='follow'?28:0);
       assert(Math.abs(h.d-atDistance)<1e-8&&h.lane===c.lane,context);
       const pixel=sampleChannel(route,atDistance);
       assert(Math.hypot(pixel.x-h.x,pixel.y-h.y)<1e-7,context+' marker location')
      }
     }
     m.marks+=contacts.length;
     const saved=Game.restore(game.s);
     assert(saved&&saved.bearing(i).key===j,context+' planning reload');
     m.restore++;
     assert(saved.start(),context);
     const alt=opts.find(x=>x.key!==j);
     if(alt){
      assert(saved.turn(i,alt.key),context);m.alternate++;
      if(!current){
       if(opts.length===1)m.oneOptionRetarget++;
       assert(!saved.turn(i,j),context+' cannot newly select the old duplicate after a voluntary switch')
      }
     }
     saved.step();
     const active=Game.restore(saved.s);assert(active,context+' active reload');
     assert.equal(active.bearing(i).key,alt?.key??j,context+' active chosen post');
     assert.equal(active.s.checkpoint.towers[i].link,j,context+' original launch post');
     active.paused=false;
     // Give the genuine engine a one-heart exit event; successful retry must
     // restore the original link, including when changed during the wave.
     active.s.life=1;
     active.spawn('b',0,l.routes[0].length);
     active.step();
     assert.equal(active.s.mode,'lost',context+' controlled loss');
     assert(active.retry(),context+' retry');
     assert.equal(active.bearing(i).key,j,context+' rewind to launch post');
     assert.equal(active.s.towers[i].grade,grade,context+' rewind grade');
     m.rewind++;
     for(const h of contacts){
      const closest=Math.min(...contacts.filter(k=>k!==h&&k.lane===h.lane)
        .map(k=>Math.abs(k.d-h.d)).filter(n=>n>1e-8),1);
      // Isolate the marked contact from nearby but distinct markers.
      const e0=Math.min(.12,closest/4,h.d/3);
      if(contacts.some(k=>k!==h&&k.lane===h.lane&&Math.abs(k.d-h.d)<=1e-8))continue;
      for(const kind of ['b','h']){
       game.s.enemies=[];shots.length=0;
       const e=game.spawn(kind,h.lane,h.d-e0),before=e.hp;
       const power=h.kind==='follow'?Math.round(a.power*.8):a.power;
       const expectedDamage=Math.max(1,Math.round(Math.max(1,power-(a.pierce?0:beasts[kind].armor||0))*(kind==='h'?(a.heavy||1):1)));
       e.high=e.d=h.d-e0/2;game.fire(tower,i,game.s.enemies);
       assert.equal(e.hp,before,context+' not hit before mark');
       e.lastHigh=e.high;e.high=e.d=h.d+e0/2;game.fire(tower,i,game.s.enemies);
       assert.equal(before-e.hp,expectedDamage,context+' damage from visible mark');
       assert.equal(e.slow,a.slow||0,context+' slow modifier');
       assert.equal(shots.length,1,context+' exactly one attack');
       const event=shots[0].targets[0];
       assert.equal(event.id,e.id,context+' event swimmer');
       assert.deepEqual(shots[0].follow??[],h.kind==='follow'?[e.id]:[],context+' visual strike kind');
       assert(Math.hypot(event.x-h.x,event.y-h.y)<.75,context+' attack at displayed crossing');
       const after=e.hp;
       e.lastHigh=e.high;e.d=h.d-e0;game.fire(tower,i,game.s.enemies);
       assert.equal(e.hp,after,context+' no second hit due to a shove');
       m.realDamage++;m.noHit+=2
      }
     }
    }
   }
  }
 }
 t.diagnostic(JSON.stringify(m));
 assert.equal(m.maps,24);assert.equal(m.availableMaps,10);
 const authoredPosts=maps.filter(l=>l.open.includes('loom')).reduce((n,l)=>n+l.pads.length,0);
 assert.equal(m.offeredPosts,layout===null?81:authoredPosts);
 if(layout===null){
  assert.equal(m.byGrade[5].geometric,444);assert.equal(m.byGrade[5].legal,437);
  assert.equal(m.legacy,95);assert.equal(m.fresh,2002);assert.equal(m.defaultChanges.length,5);
 }else{
  // Unlike the stock oracle, these placements are mathematically remapped.
  // Every displayed hit and every retarget/outcome above still must match.
  assert(m.byGrade[5].legal>=405,'variations still leave abundant distinct late-game wiring');
  assert(m.realDamage>4000&&m.fresh+m.legacy===m.choices,'mapped tactical possibilities remain real, not decorative');
 }
 assert(m.oneOptionRetarget>0);
 assert.deepEqual(m.blockedSites,[['Glass Bell',6],['The Last Peal',6]]);
 assert.equal(m.choices,m.restore);assert.equal(m.choices,m.rewind);assert.equal(m.choices,m.preview);
});

test('unseen future map uses the same geometry and rejects same-side, self and far posts',()=>{
 const g=new Game(2);g.s.money=432;
 const pads=[{x:30,y:110},{x:170,y:100},{x:190,y:25},{x:22,y:145},{x:390,y:160},{x:271,y:100},{x:302,y:184}];
 const lanes=[channel([100,20,100,200]),channel([136,200,138,110,160,35])];
 g.level={...g.level,id:901,name:'Unseen square',pads,routes:lanes};
 g.s.towers=pads.map(()=>null);
 const base=preview(g,{index:0,type:'loom'});
 assert.deepEqual(base.options.map(q=>q.key).sort(),[1,2]);
 for(const i of [0,3,4,5,6])assert.equal(g.build(0,'loom',i),false);
 assert(g.build(0,'loom',1));
 assert(g.upgrade(0));assert(g.upgrade(0,1));assert(g.upgrade(0,1));
 const opts=g.options(0);
 assert.deepEqual(opts.map(q=>q.key).sort(),[1,2,6]);
 assert(savedLink(g,0,{type:'loom',grade:5,link:5}),'short equivalent suppresses long only as a fresh choice');
 assert(!g.turn(0,5),'unique long option survives, duplicate long option does not');
 for(const q of opts){
  assert(g.s.towers[0].link===q.key||g.turn(0,q.key));
  const v=preview(g,{index:0});
  assert.equal(v.aim.key,q.key);
  const expectedCuts=expected(g.level,0,q.key,5);
  assert.equal(loomContacts(g.level,v.aim,2).flatMap(x=>x.members).length,
    expectedCuts.length+expectedCuts.filter(c=>c.d+28<g.level.routes[c.lane].length).length);
 }
 assert(!g.turn(0,0)&&!g.turn(0,3)&&!g.turn(0,4));
});

test('fast swimmers cannot receive a downstream hit at or beyond the bell line',()=>{
 for(const delta of [-.25,0,.25]){
  const attacks=[],g=new Game(2,e=>{if(e.kind==='shot')attacks.push(e)});
  const route=channel([100,0,100,180]),cut=152+delta;
  g.level={...g.level,id:912,name:'Exit boundary',pads:[{x:30,y:cut},{x:190,y:cut}],routes:[route]};
  g.s.towers=[null,null];g.s.money=432;
  assert(g.build(0,'loom',1));assert(g.upgrade(0));assert(g.upgrade(0,1));assert(g.upgrade(0,1));
  const q=g.bearing(0);assert.equal(q.crossings[0].d+28,route.length+delta);
  assert.equal(loomContacts(g.level,q,2).flatMap(m=>m.members).filter(h=>h.kind==='follow').length,delta<0?1:0);
  assert(g.start());g.s.next=g.wave.queue.length;
  const e=g.spawn('f',0,178);
  g.step();
  assert(e.d>route.length);
  assert.equal(attacks.length,delta<0?1:0);
  assert.equal(g.s.life,delta<0?6:5);
  assert.deepEqual(g.s.leaks,delta<0?[]:['f']);
  assert.equal(g.s.kills,delta<0?1:0);
 }
});

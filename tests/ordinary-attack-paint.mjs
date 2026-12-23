import assert from 'node:assert/strict';
import {Game} from '../docs/game.js';
import {gear} from '../docs/catalog.js';
import {blank} from './ram-checkpoint-fixture.mjs';
import {registeredLoomAtlas} from '../docs/loom-atlas.js';
import {options,watchPage} from './ui.mjs';

// A normal paid checkpoint after 29 waves. Every purchase and grade uses
// ordinary commands. No injected currency or enemy, fake hit, or expanded reach.
function paidAttacks(){
 const seed=blank(16,'classic',30).s,rows=[];
 for(const type of Object.keys(gear).filter(t=>t!=='keel'))for(let grade=0;grade<6;grade++){
  let good;
  for(let site=0;site<seed.towers.length&&!good;site++){
   const g=Game.restore(seed);g.paused=false;if(!g.build(site,type))continue;
   if(grade){assert(g.upgrade(site));for(let n=0;n<Math.floor(grade/2);n++)assert(g.upgrade(site,grade%2));}
   if(['buoy','chorus'].includes(type))for(let j=0;j<seed.towers.length;j++)if(j!==site&&!g.s.towers[j])g.build(j,'dart');
   assert.equal(g.s.towers[site].grade,grade);const state=structuredClone(g.s);let event;
   g.emit=e=>{if(e.type===type&&e.index===site&&(type==='ram'?e.kind==='surge'&&e.changes.length:e.kind==='shot'&&!e.charge)&&!event)event={...e,tick:g.s.tick}};
   assert(g.start());while(g.s.mode==='sail'&&!event&&g.s.tick<500)g.step();
   if(event)good={type,grade,site,state,event};
  }
  assert(good,type+' '+grade+' real attack missing');rows.push(good);
 }
 // The current custom Wide Weave / Cast Net uses independent wires.
 // Use known legal Iron Narrows bank witnesses and normally earned funds;
 // wait for actual enemies to cross each wire, rather than spawn test fish.
 const customSeed=blank(2,'classic',12).s,atlas=registeredLoomAtlas(Game.restore(customSeed).level);
 const pair=[{x:139,y:393},{x:177,y:393}],site=1;
 for(const grade of [3,5]){
  const g=Game.restore(customSeed,undefined,'classic',atlas);g.paused=false;
  assert(g.build(site,'loom'));assert(g.upgrade(site));assert(g.upgrade(site,1,pair));if(grade===5)assert(g.upgrade(site,1,pair));
  const state=structuredClone(g.s),events=new Map();
  g.emit=e=>{if(e.type==='loom'&&e.wire?.length)for(const wire of e.wire)if(!events.has(wire)&&e.wire.every(w=>w===wire))events.set(wire,{...e,tick:g.s.tick});};
  assert(g.start());while(g.s.mode==='sail'&&g.s.tick<1600&&events.size<2)g.step();assert.equal(events.size,2);
  for(const [wire,event] of events)rows.push({type:'loom',grade,site,state,event,custom:true,wire});
 }
 return rows;
}

// The actual paid event is passed through the production release rig and
// native canvas painter without manually moving endpoints or substituting
// a canvas. This supplements real ongoing board/UI and paid attack tests.
export async function verifyOrdinaryAttackPaint(browser,url){
 const ctx=await browser.newContext(options({width:390,height:757}));
 try{
  const player=await watchPage(ctx,url,'ordinary-attack-paint');const rows=paidAttacks();assert.equal(rows.length,94);
  const proof=await player.p.evaluate(async(rows)=>{
   const {gesture,enqueue}=await import('./wake.js'),{Head,direction,footprint}=await import('./rig.js'),{Game}=await import('./game.js'),{registeredLoomAtlas}=await import('./loom-atlas.js');
   const c=document.createElement('canvas');c.width=600;c.height=500;const g=c.getContext('2d',{willReadFrequently:true});
   const checks=[];
   for(const row of rows){
    const atlas=row.custom?registeredLoomAtlas(new Game(row.state.id,undefined,'classic',{revision:row.state.scoreRevision}).level):null;
    const game=Game.restore(row.state,undefined,'classic',atlas),l=game.level,ev=row.event,foot=footprint(l,row.site);
    const yaw=direction(foot,row.type,ev.targets[0]),h=new Head(foot,row.type,yaw,ev.uid);let f;
    if(row.type==='ram')h.aim({...ev,targets:[{...(ev.meet||ev.end)}]},q=>f=q,true);
    else if(row.type==='shoal'&&ev.from&&ev.aim==null)f=ev;else h.aim(ev,q=>f=q,true);
    const queue=[];enqueue(queue,f);const e=queue[0];if(!e)throw Error(row.type+' missing latched release');
    const src=e.from??l.pads[row.site],targets=e.targets||[],xs=[src.x,...targets.map(z=>z.x)],ys=[src.y,...targets.map(z=>z.y)];
    const center={x:(Math.min(...xs)+Math.max(...xs))/2,y:(Math.min(...ys)+Math.max(...ys))/2};
    const stable=JSON.stringify([e.from,e.targets,e.ends,e.wire,e.pose,e.changes]);
    for(const [motion,contrast,age] of [[true,false,.11],[true,false,.36],[true,true,.24],[false,true,.24]]){
     g.resetTransform();g.clearRect(0,0,600,500);g.translate(300-center.x,250-center.y);e.age=e.ttl*age;
     const transform=g.getTransform().toString();gesture(g,e,l,motion,contrast);
     const pixels=g.getImageData(0,0,600,500).data,visible=pixels.some((v,i)=>i%4===3&&v>0);
     // Same paid grade must have a visible signature, and the six actual
     // rank/branch renders must not collapse into identical pixel results.
     let signature=2166136261;
     for(let i=0;i<pixels.length;i+=4)if(pixels[i+3]){
       signature=Math.imul(signature^(i+pixels[i]*3+pixels[i+1]*5+pixels[i+2]*7+pixels[i+3]*11),16777619);
     }
     let wireProof=true;
     if(row.custom){
      const p=l.pads[row.site],alpha=(end,u)=>g.getImageData(Math.round(p.x+(end.x-p.x)*u+300-center.x)-1,Math.round(p.y+(end.y-p.y)*u+250-center.y)-1,3,3).data.some((v,i)=>i%4===3&&v>20);
      wireProof=[.32,.67].every(u=>alpha(e.ends[row.wire-1],u)&&!alpha(e.ends[2-row.wire],u));
     }
     checks.push({type:row.type,grade:row.grade,motion,contrast,age,visible,signature,custom:!!row.custom,wireProof,stable:JSON.stringify([e.from,e.targets,e.ends,e.wire,e.pose,e.changes])===stable,
      state:g.globalAlpha===1&&g.getTransform().toString()===transform&&g.getLineDash().length===0});
    }
   }
   return checks
  },rows);
  assert.equal(proof.length,376);
  for(const row of proof)assert(row.visible&&row.wireProof&&row.stable&&row.state,JSON.stringify(row));
  for(const type of Object.keys(gear).filter(t=>t!=='keel')){
   const frames=proof.filter(r=>r.type===type&&!r.custom&&r.motion&&!r.contrast&&r.age===.11);
   assert.equal(frames.length,6,type+' six distinct native grade samples');
   assert.equal(new Set(frames.map(f=>f.signature)).size,6,type+' duplicate rendered grade signature');
  }
  player.noErrors();console.log('Ordinary attack paint: 90 paid releases across 15 towers and six grades; 376 native normal/reduced/high-contrast frames, including both actual custom wires at both ranks, preserve targets, transforms and alpha.');
 }finally{await ctx.close()}
}

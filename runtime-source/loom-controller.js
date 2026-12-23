import {anchorDraft} from './anchor-draft.js';
import {quoteAnchorPointers} from './anchor-engine-bridge.js';
import {rank} from './game.js';
import {gear} from './catalog.js';
import {reach} from './tactics.js';

const wide=grade=>grade===3||grade===5;
export const customLoom=(g,sel)=>!!g?.loomExperiment&&sel?.index!=null&&g.s.mode==='plan'&&
  (sel.type==='loom'||g.s.towers[sel.index]?.type==='loom');
const notice={
 'in-trail':'Choose outside the swim lane.','objective-clearance':'Leave room by the Bell or gate.',
 'out-of-reach':'Too far from the Loom.','near-pad':'Move away from tower pads.',
 'off-bank':'Choose a bank or mooring.','obstacle':'Choose away from the marked obstacle.','board-edge':'Leave room at the map edge.',
 'duplicate-crossing':'Cross a different stretch of trail.',
 'no-crossing':'The wire must cross a swim lane.','needs-second':'Choose the second anchor.',
 'stale':'Watch changed. Reopen anchors.'
};
const key=(g,i,price)=>[g.s.runId,g.s.wave,g.s.mode,g.s.towers[i]?.uid,g.s.towers[i]?.grade,
 g.s.money,price,g.level.id].join('|');
export function openLoomDraft(g,sel,action,branch=0){
 if(!customLoom(g,sel)||!['build','move','upgrade'].includes(action))return;
 const i=sel.index,t=g.s.towers[i];
 if(action==='build'?t||sel.type!=='loom':t?.type!=='loom')return;
 if(action==='upgrade'&&(![0,1].includes(branch)||rank(t)>=4||t.grade===0&&branch||rank(t)===3&&t.grade%2!==branch))return;
 const grade=action==='build'?0:action==='move'?t.grade:rank(t)===3?4+branch:t.grade+1+branch;
 const price=()=>action==='build'?g.buildCost('loom'):action==='upgrade'?g.s.towers[i]?g.upgradeCost(g.s.towers[i]):Infinity:0;
 const stamp=key(g,i,price()),initial=t?.loomV1?.points;
 const options={pad:i,grade,edition:g.loomExperiment,allowMooring:g.loomExperiment.allowMooring,partial:true};
 const quote=points=>quoteAnchorPointers(g,{...options,points});
 const draft=anchorDraft({wide:wide(grade),stamp,initial,evaluate:quote,commit:q=>{
   if(action==='build')return g.build(i,'loom',{anchors:q.points});
   if(action==='upgrade')return g.upgrade(i,branch,q.points);
   return g.setLoomAnchors(i,q.points)
 }});
 // Finite, real legal spots sampled once per draft. They are conveniences,
 // not a restriction on freehand placement. The same quote validates every
 // spot and the final purchase; no separate geometric approximation.
 const samePoint=(a,b)=>a&&b&&Math.hypot(a.x-b.x,a.y-b.y)<.75;
 const cutKey=a=>a.cuts.map(c=>c.lane+':'+Math.round(c.d/24)).join('/');
 let pool,densePool,spotsKey,spots=[],last=initial?.[0]??null;
 function samplePool(dense=false){
  if(dense?densePool:pool)return dense?densePool:pool;
  const p=g.level.pads[i],rows=[],angles=dense?68:22,limit=Math.min(350,reach(g.level,gear.loom.levels[grade])+2);
  for(let r=dense?24:28;r<=limit;r+=dense?6:15)for(let j=0;j<angles;j++){
   const t=j*Math.PI*2/angles,v={x:Math.round(p.x+r*Math.cos(t)),y:Math.round(p.y+r*Math.sin(t))};
   const q=quote([v]),a=q.code==='needs-second'?q.first:q.code==='legal'?q.anchors[0]:null;
   if(a)rows.push({point:a.point,flight:a,signature:cutKey(a)});
  }
  rows.sort((a,b)=>b.flight.activeLanes.length-a.flight.activeLanes.length||b.flight.contacts.length-a.flight.contacts.length||a.flight.length-b.flight.length||a.point.y-b.point.y||a.point.x-b.point.x);
  const seen=new Set(),out=rows.filter(q=>{if(seen.has(q.signature))return false;seen.add(q.signature);return true}).slice(0,64);if(dense)densePool=out;else pool=out;
  return out;
 }
 function legalSpots(st){
  const phase=st.active,other=st.count===2?st.points[1-phase]:undefined,k=[phase,other?.x,other?.y].join('/');
  if(k===spotsKey)return spots;
  spotsKey=k;
  const source=st.points.slice();
  const filter=candidates=>candidates.filter(({point})=>{
   const pair=source.slice();pair[phase]=point;
   const q=quote(pair);
   if(q.code==='legal')return true;
   // Avoid cycling anchor 1 to a dead-end which cannot support anchor 2.
   return q.code==='needs-second'&&candidates.some(c=>!samePoint(c.point,point)&&quote([point,c.point]).code==='legal');
  }).slice(0,16).map(c=>c.point);
  spots=filter(samplePool());if(spots.length<2){const dense=filter(samplePool(true));spots=[...spots,...dense.filter(p=>!spots.some(q=>samePoint(q,p)))].slice(0,16)}
  return spots
 }
 return {i,action,grade,
  state:()=>{const st=draft.view();return {...st,spots:legalSpots(st),price:price(),stale:stamp!==key(g,i,price()),action,grade}},
  choose(point){if(point)last=point;return draft.candidate(point)},
  step(n){last=draft.step(n).points[n];return draft.view()},
  clear(){last=null;return draft.clear()},
  abort(){return draft.cancel()},
  apply(){return draft.apply(key(g,i,price()))},
  nudge(dx,dy){const q=last||g.level.pads[i];return this.choose({x:q.x+dx,y:q.y+dy})},
  suggest(){
   const st=draft.view(),list=legalSpots(st),current=st.points[st.active];
   if(!list.length)return false;
   const at=list.findIndex(p=>samePoint(p,current)),next=list[(at+1)%list.length];
   if(samePoint(next,current))return false;
   this.choose(next);return true;
  }
 }
}
export const loomDraftText=(st)=>{
 const q=st.quote;
 if(st.stale)return notice.stale;
 if(q?.code==='legal')return q.anchors.map((a,i)=>'Anchor '+(i+1)+': '+(a.surface==='mooring'?'mooring':'solid bank')+
  (a.warning?' (quiet)':'')).join(' · ') + '.';
 return notice[q?.code]??'Choose a point across the trail.';
}
export const loomDraftView=(g,d)=>{
 const st=d.state(),choose=st.price>g.s.money,needed=st.quote?.code!=='legal'||st.stale||choose;
 const next=st.action==='build'?'Build Loom':st.action==='upgrade'?'Upgrade Loom':'Move anchors';
 return '<div class="workshopBody placedWorkshop loomDraftBody" tabindex="0" role="region" aria-label="Set Tidal Loom anchors">'+
  '<div class="orders loomSteps"><button class="minor" data-do="loomStep" data-id="0" aria-pressed="'+(st.active===0)+'">Anchor 1</button>'+
  (st.count===2?'<button class="minor" data-do="loomStep" data-id="1" aria-pressed="'+(st.active===1)+'" '+(!st.points.length?'disabled':'')+'>Anchor 2</button>':'')+
  '<button class="minor" data-do="loomHint" aria-label="Cycle legal anchors">Cycle</button><button class="minor" data-do="loomClear" aria-label="Clear draft">Clear</button></div>'+
  '<p><b>'+next+'</b> · Green dots: suggestions. Cycle or tap/drag.</p></div>'+
  '<div class="workshopFooter loomDraftFooter"><div class="workshopHints"><output id="loomDraftStatus" aria-live="polite">'+loomDraftText(st)+'</output><small class="workshopScrollCue" aria-hidden="true">Scroll for more</small></div>'+
  '<div class="orders"><button data-do="loomAbort" class="minor">Cancel</button>'+
  '<button id="loomDraftApply" data-do="loomApply" class="primary" '+(needed?'disabled':'')+'>'+ (st.price?'Apply · '+st.price+' shells':'Apply')+'</button></div></div>'
}
export const loomTitle=grade=>grade>=4?gear.loom.crowns[grade%2]:grade>=2?gear.loom.branches[grade%2]:'Tidal Loom';







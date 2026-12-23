import {anchorDraft} from './anchor-draft.js';
import {quoteAnchorPointers} from './anchor-engine-bridge.js';
import {rank} from './game.js';
import {gear} from './catalog.js';

const wide=grade=>grade===3||grade===5;
export const customLoom=(g,sel)=>!!g?.loomExperiment&&sel?.index!=null&&g.s.mode==='plan'&&
  (sel.type==='loom'||g.s.towers[sel.index]?.type==='loom');
const notice={
 'in-trail':'Choose outside the swim lane.','objective-clearance':'Leave room by the Bell or gate.',
 'out-of-reach':'Too far from the Loom.','near-pad':'Move away from tower pads.',
 'off-bank':'Choose a bank or mooring.','obstacle':'Choose away from the obstacle.',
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
 let last=null;
 return {i,action,grade,
  state:()=>({...draft.view(),price:price(),stale:stamp!==key(g,i,price()),action,grade}),
  choose(point){if(point)last=point;return draft.candidate(point)},
  step(n){last=draft.step(n).points[n];return draft.view()},
  clear(){last=null;return draft.clear()},
  abort(){return draft.cancel()},
  apply(){return draft.apply(key(g,i,price()))},
  nudge(dx,dy){const q=last||g.level.pads[i];return this.choose({x:q.x+dx,y:q.y+dy})},
  suggest(){
   const st=draft.view(),phase=st.active,template=st.points.slice();
   const acceptable=point=>{
    const candidate=template.slice();candidate[phase]=point;
    const state=quote(candidate);
    return state.code==='legal'||state.code==='needs-second'
   };
   for(let r=28;r<=348;r+=15)for(let j=0;j<22;j++){
    const t=j*Math.PI*2/22,p=g.level.pads[i],
      v={x:Math.round(p.x+r*Math.cos(t)),y:Math.round(p.y+r*Math.sin(t))};
    if(acceptable(v)){this.choose(v);return true}
   }
   return false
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
  '<button class="minor" data-do="loomHint" aria-label="Find spot">Find</button><button class="minor" data-do="loomClear" aria-label="Clear draft">Clear</button></div>'+
  '<p><b>'+next+'</b> · Tap or drag on the map, or use arrow keys.</p></div>'+
  '<div class="workshopFooter loomDraftFooter"><div class="workshopHints"><output id="loomDraftStatus" aria-live="polite">'+loomDraftText(st)+'</output><small class="workshopScrollCue" aria-hidden="true">Scroll for more</small></div>'+
  '<div class="orders"><button data-do="loomAbort" class="minor">Cancel</button>'+
  '<button id="loomDraftApply" data-do="loomApply" class="primary" '+(needed?'disabled':'')+'>'+ (st.price?'Apply · '+st.price+' shells':'Apply')+'</button></div></div>'
}
export const loomTitle=grade=>grade>=4?gear.loom.crowns[grade%2]:grade>=2?gear.loom.branches[grade%2]:'Tidal Loom';

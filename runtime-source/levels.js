import {laceStudy,fairway} from './reef.js';
import {channel,points} from './routes.js';
import {HZ,beasts} from './catalog.js';
import {islands} from './islands.js';
import {scripts} from './scripts.js';
import {trials} from './trials.js';
import {additions} from './additions.js';
import {mediaFor} from './media.js';
import {stop,journey} from './navigation.js';
import {longerScore,scoreAllowed} from './scores.js';
import {COAST_SCORE,coastWaves,pressurePilot,pressurePilotV2} from './coast-scores.js';
import {twinId,twinCove,coveHeight,covePainting,covePads,coveRoutes} from './twin-cove.js';
import {hasLayout,reshape} from './map-layout.js';
import {portraitLayout,portraitMaps} from './portrait-coast.js';

// A score is read left to right. Whitespace starts a new wave, a slash
// switches gates and a dot delays the next formation on the same gate.
// Each voice is [species, count, first second, gap] with no runtime randomness.
const packs={
 F:['East lanterns',['b',3,0,2.20]],
 G:['East rush',['f',3,1.2,1.25]],
 a:['First light',['b',6,0,1.24]],
 b:['Lantern parade',['b',7,0,.94],['s',5,4,.35]],
 c:['Copper shells',['c',3,0,2.19],['b',4,.5,1.21]],
 d:['Slipstream',['f',5,0,.86],['s',7,3.9,.35]],
 e:['Glass beads',['j',3,0,1.86],['b',5,1.1,.91]],
 f:['Red sails',['f',7,0,.81]],
 g:['Shield wall',['c',4,0,1.81],['m',2,.62,3.62],['b',4,4,.81]],
 h:['Old Hull',['h',1,0],['s',6,3,.52]],
 i:['Breakwater',['b',8,0,.73],['c',3,3.2,1.28]],
 j:['Jelly bloom',['j',5,0,1.44],['s',8,1,.42]],
 k:['Squall line',['r',4,0,1.69],['f',4,3.8,.57]],
 l:['Blue flash',['f',3,0,.36],['f',3,2.67,.4],['f',3,5.8,.34]],
 m:['Mending song',['b',5,0,1.34],['m',2,.82,3.1],['f',3,4,.59]],
 n:['Needlefish',['s',11,0,.32],['f',4,3.72,.52]],
 o:['Pearl divers',['o',3,0,2.32],['c',2,1,2.85]],
 p:['Plates and pearls',['o',3,0,2.45],['m',2,.65,3.27],['c',3,1.4,2.3]],
 q:['Foam crowns',['b',4,0,1.5],['f',4,2,.68]],
 r:['Razor run',['r',5,0,1.55]],
 s:['Little shoal',['s',12,0,.32]],
 t:['Two currents',['j',3,0,1.7],['r',3,3.6,1.21],['m',1,3.14]],
 u:['Broken ranks',['c',3,0,2.8],['r',3,1.16,2.72],['f',4,4.14,.72]],
 v:['Pearl wake',['o',2,0,3.3],['j',3,.73,2.14],['m',2,1.78,3.63]],
 w:['The Soundless',['w',1,0],['j',4,2,2.24],['r',4,11,2.1]],
 x:['Crown of spines',['c',5,0,1.33],['j',3,1,2.3]],
 y:['Lighthouse keepers',['h',1,0],['o',2,1.3,4.14],['m',2,1.87,4.03]],
 z:['Violet bloom',['j',5,0,1.75],['o',3,1.07,2.82],['r',5,6.47,1.28]],
 B:['Broadside',['b',10,0,.71],['s',12,2.12,.26],['f',5,5.1,.75]],
 C:['Iron tide',['c',6,0,1.47],['f',6,1.05,1.15],['m',2,3,4.4]],
 H:['Twin hulls',['h',2,0,5.24],['c',3,1.2,2.8],['j',3,4.14,2.34]],
 J:['Nursery',['j',6,0,1.59],['s',9,2.6,.38],['m',2,1.86,4.49]],
 M:['Triage',['m',3,.46,3.53],['b',7,0,1.33],['r',5,2.07,1.72]],
 O:['Crown jewels',['o',5,0,1.97],['m',3,.37,3.4],['c',5,1.36,2.09]],
 P:['Silent knives',['r',6,0,1.68],['c',6,.37,1.68],['f',7,4,.88]],
 R:['Outriders',['r',7,0,1.41],['j',4,1.73,2.1],['m',2,4.3,3.67]],
 S:['Bait ball',['s',12,0,.29],['f',6,3.1,.63],['s',11,6.12,.35]],
 T:['Red moon',['h',1,0],['c',5,1,1.9],['o',2,2.9,4],['r',4,5,1.45]],
 V:['Ghost lanterns',['j',5,0,2.19],['o',4,1.1,2.16],['m',3,2.8,3.1]],
 X:['White water',['c',5,0,1.94],['j',4,3.03,1.67],['s',14,5.3,.29],['r',4,6.64,1.42]]
};
const tips={
 w:'Each shell crack calls reinforcements and refills a peal. Guard gates B and C.',
 h:'Old Hull costs six hearts. Use heavy shots and leave splash behind it to catch the released Sprats.',
 o:'Pearlbacks heal every three seconds. Use Ember or a concentrated burst.',
 m:'Menders patch their neighbors. Use Hunt or spread burning across the group.',
 r:'Razorfins dash. Interrupt the burst with Kelp or Ring Bell.',
 c:'Plates block eight damage each hit. A heavy blast or piercing shot gets through.',
 j:'Jellypods split into three. Leave room for splash beyond the first hit.',
 f:'Flicks travel fast. Short attacks or a slowing pulse help.',
 s:'Small Sprats bunch together. A wide attack catches several at once.',
 b:'Blinks follow the current. Cover the channel on both sides of a bend.'
};
export function warning(wave){return Object.keys(tips).find(k=>wave.queue.some(q=>q.kind===k))}
function movement(island,notation,i,count,scale,free=false,timing=0,tempoCount=count){
  const queue=[],names=[];
  const tempo=1.06-.14*Math.min(1,i/(tempoCount-1))-.019*island.tempo;
  notation.split('/').forEach((seq,lane)=>{
    if(seq==='-')return;
    if(lane>=island.routes.length)throw Error('Unknown gate on '+island.name);
    let offset=lane?(.37+((i+lane*3+island.offset)%4)*.48+timing):0;
    for(const letter of seq) {
      if(letter==='.'){offset+=1.13;continue}
      const [name,...parts]=packs[letter];names.push(name);
      let end=0;
      for(const [kind,n,first,gap] of parts) {
        if(!beasts[kind])throw Error('Unknown school');
        for(let k=0;k<n;k++) {
          const time=first+k*(gap||0);
          end=Math.max(time,end);
          queue.push({kind,lane,tick:Math.round((offset+time)*HZ*tempo)});
        }
      }
      offset+=end+.62;
    }
  });
  queue.sort((a,b)=>a.tick-b.tick);
  const warningKind=warning({queue});
  const lanes=[...new Set(queue.map(q=>q.lane))].sort();
  const headline=names.sort((a,b)=>a.length-b.length).at(-1);
  return {queue,lanes,scale:+scale.toFixed(4),cue:tips[warningKind],
    name:free?['Afterglow','The undertow','Turning point','Strange company','Second wind','Far horizon'][i]:
      i===count-1?island.finale:headline};
}
// Changes to the itinerary must never re-index a save, change a seeded
// lane delay, or turn the last item in a file into the campaign finale.
const catalogue=[...islands.map(def=>({...def,...scripts[def.id]})),...additions,...trials].sort((a,b)=>a.id-b.id);
if(catalogue.length!==journey.length)throw Error('Chart and course registry disagree');
export const levels=catalogue.map((def,id)=>{
  if(id!==def.id||!stop(id))throw Error('Missing or repeated encounter '+id);
  const {region,scene,track}=mediaFor(id);
  const list=def.score.trim().split(/\s+/),encore=def.encore.trim().split(/\s+/);
  if(list.length<2||encore.length!==6||!def.finale)throw Error('Incomplete score for '+def.name);
  const l={...def,scene,track,region,tempo:def.tempo??0,offset:def.offset??0,
    ordinal:stop(id).ordinal,chapter:stop(id).chapter,encore,strength:def.hp,
    pads:points(def.pads),routes:def.routes.map(channel)};
  // Actual terminal count can differ from gate and ability counts.
  if(id===8&&laceStudy){l.reefTrial=true;l.previousRoutes=l.routes;l.routes=l.routes.map((r,j)=>fairway(j))}
  l.bellTowers=new Set(l.routes.map(r=>{const p=r.knots.at(-1);return p.x+','+p.y})).size;
  l.defense=id===0?'the lower-right bell tower':l.bellTowers>1?'both bell towers':'the bell tower';
  l.waves=list.map((str,i)=>{
    const f=i/(list.length-1);
    const crest=1+(def.peak/def.hp-1)*(.28*f+.72*Math.pow(f,1.24));
    return movement(l,str,i,list.length,crest)
  });
  if(def.retired){
    l.retiredRoutes=def.retired.map(channel);
    l.retiredWaves=l.waves;
  }
  if(def.entryDelay)l.waves=l.waves.map(w=>({...w,queue:
    w.queue.map(q=>({...q,tick:q.tick+(def.entryDelay[q.lane]||0)}))
      .sort((a,b)=>a.tick-b.tick)
  }));
  const seen=new Set();
  for(const wave of l.waves){
    const kind=warning(wave);
    if(beasts[kind]?.boss&&!seen.has(kind))wave.alert=beasts[kind].name+' · Boss';
    else if(kind&&region<2&&!seen.has(kind)&&!['b','s'].includes(kind))wave.alert=beasts[kind].name+' · New';
    for(const q of wave.queue)seen.add(q.kind);
  }
  if(def.lights)l.lights=list.map((_,n)=>def.lights[n%def.lights.length]);
  return l;
});
// Keep the complete older map and painting as a playable geometry, not just an
// archive of coordinates. New watches use the cove; restored watches ask for
// their own layout. Score length, economy, music and star identity do not move.
const stock=levels.slice(),oldTwin=stock[twinId];
// Portable tower access comes from the first authored offer in chart order.
// Keep original local lists for archive scores and deliberate side watches.
const coastRoster=[],introduced=new Set();
for(const id of journey){
 for(const type of stock[id].open)introduced.add(type);
 coastRoster[id]=Object.freeze([...introduced])
}
for(const l of stock)if(l.id!==twinId)levels[l.id]=reshape(l);
levels[twinId]={...oldTwin,layout:twinCove,height:coveHeight,
  scene:{...oldTwin.scene,painting:covePainting},pads:points(covePads),routes:coveRoutes.map(channel),
  intro:'Both inlets feed the same cove. Cover the join and leave a defense at the lower bend.',
  tip:'A and B merge above the cove. The last stand covers the sweep into the bell.',shortTip:'Guard join & bend.'};
const reviewedMaps=levels.slice();
for(const [key,p] of Object.entries(portraitMaps)){
 const i=Number(key),l=reviewedMaps[i],routes=p.routes.map(channel);
 // The meaningful swimming lane can reach deeper than an inward-facing Bell.
 const activeBottom=routes.reduce((y,r)=>r.samples.reduce((v,q)=>Math.max(v,q.y),y),Math.max(p.bellBottom,p.activeBottom??0));
 levels[i]={...l,layout:portraitLayout,height:p.height,
   portrait:{bellBottom:p.bellBottom,ports:p.ports,activeBottom},
   transform:undefined,pads:points(p.pads),routes,
   scene:{...l.scene,painting:p.painting},...p.copy};
}
// The stored seed drives the six optional waves. No new campaign credit.
export function freeWaves(id,seed=1,l=stock[id]) {
  let r=seed>>>0;
  const next=()=>((r=(Math.imul(r,1664525)+1013904223)>>>0)/4294967296);
  return l.encore.map((notation,i)=>{
    const variant=notation.replace(/([A-Za-z])~([A-Za-z])/g,(_,a,b)=>next()>.5?a:b);
    const wave=movement(l,variant,i,6,l.waves.at(-1).scale*(.925+i*.042),true,next()*.88);
    return wave
  });
}

const longCourses=new Map();
export function levelFor(id,mode,revision=1,free=false,seed=1,layout=levels[id]?.layout,localRoster=false,pressureV1=true,pressureV2=true){
 const newest=levels[id],prior=reviewedMaps[id];
 const base=layout===null?(hasLayout(id)?stock[id]:newest):
   layout===newest?.layout?newest:layout===prior?.layout?prior:null;
 if(!base||!scoreAllowed(mode,revision))return null;
 // Keep authored Gate A Crown timing and enemy mixes. A board can move
 // arrival times through real distance, not silently write a new score.
 const score=stock[id];
 if(revision===1)return free?{...base,waves:freeWaves(id,seed,score),lights:base.lights?.slice(0,6)}:base;
 const coast=revision===COAST_SCORE,cumulative=coast&&!localRoster&&!base.fixture;
 const legacyPressure=pressurePilot(id,mode,revision,free)&&!pressureV1;
 const newPressure=pressureV2&&pressurePilotV2(id,mode,revision,free);
 const key=revision+':'+mode+':'+id+':'+(base.layout??1)+(coast&&localRoster?':local':'')+(legacyPressure?':stock-pressure':'')+(newPressure?':pursuit2':'');
 if(!free&&longCourses.has(key))return longCourses.get(key);
 if(coast&&base!==newest)return null;
 const waves=coast?coastWaves(base,score,mode,free,seed,movement,!legacyPressure,newPressure):longerScore(score,mode,seed,s=>freeWaves(id,s,score),free);
 if(!waves)return null;
 const counterpoint=id===17&&(!coast||mode!=='classic')?(free?{
  intro:'Six more waves. Your formation and remaining hearts carry over.',
  tip:'Cover the final bends. Check the forecast before each encore wave.',
  shortTip:'Watch the three routes into the last bell.'
 }:{
  intro:'One bell tower left. Hold against The Unmoored and watch for two surges.',
  tip:'The Unmoored turns its weak point and surges twice. Any angle still deals damage.',
  shortTip:'Watch the weak point. This boss will not refill Ring Bell.'
 }):{};
 const fresh=coast?{
   16:{intro:'Armored schools approach from three gates. Cover the heavy shells and the fast chase.',tip:'Burn or isolate the Menders. All three gates cross the middle passage.',shortTip:'Three gates. Burn the healers.'},
   17:mode==='classic'?{intro:'Three currents converge at the last bell. Hold the shared lower bend.',tip:'Cover the lower turns and leave room for splash beyond the first hit.',shortTip:'Watch all three gates.'}:null,
   18:{tip:'The upper steps reward interception. The lower turns reward overlapping fire.'}
 }[id]:null;
 const course={...base,...counterpoint,...fresh,open:cumulative?coastRoster[id]:base.open,waves,lights:base.lights&&waves.map((_,i)=>base.lights[i%base.lights.length])};
 if(!free)longCourses.set(key,course);
 return course
}

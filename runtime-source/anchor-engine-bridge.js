// Isolated proof against real Kelpchime Game objects, outside the shipped module graph.
import {buildAnchorGeometry} from './anchor-geometry.js';
import {WIDTH,HEIGHT} from './routes.js';
import {reach} from './tactics.js';
import {stats} from './game.js';

const memo=new WeakMap();
const bands=(wave)=>Array.isArray(wave?.lanes)?wave.lanes:
  [...new Set((wave?.queue??[]).map(q=>q.lane))].sort((a,b)=>a-b);
const layout=l=>l.layout??null;
function mapper(level,edition){
  if(edition?.id!==level.id||edition.layout!==layout(level)||edition.painting!==level.scene?.painting||
    !Array.isArray(edition.bank)||!edition.bank.length&&!edition.moorings?.length)return null;
  let variants=memo.get(level);
  if(!variants){variants=new WeakMap();memo.set(level,variants)}
  if(variants.has(edition))return variants.get(edition);
  const allBells=level.routes.map(r=>r.samples.at(-1));
  const model=buildAnchorGeometry({width:WIDTH,height:level.height||HEIGHT,bells:allBells,
    polygons:edition.bank,moorings:edition.moorings,obstacles:edition.obstacles,pads:level.pads,routes:level.routes,
    clearance:edition.clearance??18});
  variants.set(edition,model);return model;
}
function crossingsFor(first,second){
  // Exact same lane/short distance means one event, even if projections span ticks.
  // Retain distinct distant revisits to the same world cell on a looping lane.
  const primary=first.cuts.map(q=>({...q,wire:1}));
  const side=(second?.cuts??[]).filter(c=>!primary.some(d=>c.lane===d.lane&&
    (Math.abs(c.d-d.d)<16||Math.abs(c.d-d.d)<28&&Math.hypot(c.x-d.x,c.y-d.y)<3)));
  return primary.concat(side.map(q=>({...q,wire:2}))).sort((a,b)=>a.lane-b.lane||a.d-b.d||a.wire-b.wire);
}
export function quoteAnchorPointers(g,{pad,grade,edition,points,wave='current',allowMooring=false,partial=false}){
  if(!Number.isInteger(grade)||grade<0||grade>5||!Array.isArray(points))return {code:'invalid'};
  const model=mapper(g.level,edition);
  if(!model)return {code:'unregistered-bank'};
  const wide=grade===3||grade===5,count=wide?2:1;
  if(points.length!==count&&!(partial&&wide&&points.length===1))return {code:'wrong-anchor-count',count};
  const active=bands(wave==='next'?g.level.waves[g.s.wave+1]:g.wave);
  const limit=reach(g.level,stats({type:'loom',grade}));
  const [first,second]=points.map(point=>model.probe({pad,point,reach:limit,active,allowMooring}));
  if(first.code!=='legal')return {...first,anchor:1};
  if(partial&&wide&&!second)return {code:'needs-second',first};
  if(second&&second.code!=='legal')return {...second,anchor:2,first};
  if(second){
    const paired=model.pair(first,second);
    if(paired.code!=='legal')return {...paired,anchor:2,first};
  }
  return {code:'legal',pad,grade,points:second?[first.point,second.point]:[first.point],
    onMap:active,anchors:second?[first,second]:[first],hits:crossingsFor(first,second),wave};
}
export function plannedWireVictims(quote,enemies){
  if(quote?.code!=='legal')return [];
  const result=[];
  for(const e of enemies){
    if(e.hp<=0)continue;
    const hits=quote.hits.filter(q=>q.lane===e.lane&&e.lastHigh<q.d&&e.high>=q.d);
    if(!hits.length)continue;
    const q=hits.find(d=>d.wire===1)||hits[0];
    result.push({id:e.id,wire:q.wire,lane:q.lane,d:q.d});
  }
  return result;
}

// Private prototype. Geometry shared for preview and validation; not public runtime.
// Contract: coordinates are world units; authored bank polygons are required.
const E=1e-7, CELL=32;
const vec=(a,b)=>[b.x-a.x,b.y-a.y];
const cross=([x,y],[a,b])=>x*b-y*a;
const sq=(x)=>x*x;
const dist2=(a,b)=>sq(a.x-b.x)+sq(a.y-b.y);
const bound=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
const finite=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y);
const side=(n)=>n>E?1:n<-E?-1:0;
const tile=(x,y)=>x+':'+y;
function segmentDistance2(p,a,b){
  const dx=b.x-a.x,dy=b.y-a.y,s=dx*dx+dy*dy;
  if(!s)return dist2(p,a);
  const t=bound(((p.x-a.x)*dx+(p.y-a.y)*dy)/s,0,1);
  return sq(p.x-a.x-t*dx)+sq(p.y-a.y-t*dy);
}
function insideBank(p,ring){
  let inside=false;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const a=ring[j],b=ring[i];
    if(segmentDistance2(p,a,b)<=sq(1.25))return false;
    if((a.y>p.y)!==(b.y>p.y) && p.x < a.x+(p.y-a.y)*(b.x-a.x)/(b.y-a.y))inside=!inside;
  }
  return inside;
}
function query(grid,x1,y1,x2,y2){
  const result=new Set();
  for(let y=Math.floor(y1/CELL);y<=Math.floor(y2/CELL);y++)
    for(let x=Math.floor(x1/CELL);x<=Math.floor(x2/CELL);x++)
      for(const s of grid.get(tile(x,y))||[])result.add(s);
  return result;
}
const endpoint=p=>({x:Math.round(p.x*2)/2,y:Math.round(p.y*2)/2});
const fail=(code,point)=>({code,point});
const physical=(a,b)=>dist2(a,b)<sq(3);
const notDistinct=(a,b)=>dist2(a,b)<sq(16)||a.lane===b.lane&&Math.abs(a.d-b.d)<28;
function group(cuts){
  const groups=[];
  for(const c of cuts){
    // Compare a stable representative; don't chain arbitrary proximity together.
    let g=groups.find(x=>physical(x,c));
    if(!g){g={x:c.x,y:c.y,members:[]};groups.push(g)}
    g.members.push(c);
  }
  return groups;
}
function crossing(origin,wire,reach,route,s,rel){
  const dir=vec(s.a,s.b),det=cross(wire,dir);
  if(Math.abs(det)<E || Math.abs(det)/Math.sqrt(reach*dir.reduce((n,d)=>n+d*d,0))<.30)return;
  const t=cross(rel,dir)/det,u=cross(rel,wire)/det;
  // A point ending on trail isn't a valid wire; non-terminal also blocks near-origin artifacts.
  if(t<=.015||t>=.985||u < -E||u>1+E)return;
  const d=s.index+bound(u,0,1);
  // A vertex touched from one side without leaving that side isn't a crossing.
  // Only inspect adjacent samples until a non-collinear side appears.
  const samples=route.samples;
  const seek=(i,direction)=>{
    for(let n=0;n<6&&i>=0&&i<samples.length;i+=direction,n++){
      const z=side(cross(wire,vec(origin,samples[i])));
      if(z)return z;
    }
    return 0;
  };
  if(seek(Math.floor(d+E),-1)*seek(Math.ceil(d-E),1)!==-1)return;
  return {lane:s.lane,d,x:origin.x+wire[0]*t,y:origin.y+wire[1]*t};
}
export function buildAnchorGeometry({width,height,polygons=[],moorings=[],obstacles=[],pads,routes,bell,bells=finite(bell)?[bell]:[],clearance=18}){
  const grid=new Map(), issued=new WeakSet();
  const entrances=routes.flatMap(r=>r.samples.length?[r.samples[0]]:[]);
  const rings=polygons.filter(r=>Array.isArray(r)&&r.length>=3&&r.every(finite));
  const bays=moorings.filter(r=>Array.isArray(r)&&r.length>=3&&r.every(finite));
  const blockers=obstacles.filter(r=>Array.isArray(r)&&r.length>=3&&r.every(finite));
  const blocker=(q,r)=>insideBank(q,r)||r.some((a,i)=>segmentDistance2(q,a,r[(i+1)%r.length])<=sq(6));
  routes.forEach((route,lane)=>{
    for(let index=0;index<route.samples.length-1;index++){
      const a=route.samples[index],b=route.samples[index+1];
      if(dist2(a,b)<E)continue;
      const segment={a,b,lane,index};
      for(let y=Math.floor(Math.min(a.y,b.y)/CELL);y<=Math.floor(Math.max(a.y,b.y)/CELL);y++)
        for(let x=Math.floor(Math.min(a.x,b.x)/CELL);x<=Math.floor(Math.max(a.x,b.x)/CELL);x++){
          const k=tile(x,y),bucket=grid.get(k);
          if(bucket)bucket.push(segment);else grid.set(k,[segment]);
        }
    }
  });
  function probe({pad,point,reach,active,allowMooring=false}){
    if(!Number.isInteger(pad)||!finite(pads[pad])||!finite(point)||!Number.isFinite(reach)||reach<=0)return fail('invalid');
    const q=endpoint(point), p=pads[pad];
    if(q.x<8||q.x>width-8||q.y<8||q.y>height-8)return fail('board-edge',q);
    const len=dist2(p,q);
    if(len>sq(reach)+E)return fail('out-of-reach',q);
    for(const s of query(grid,q.x-clearance,q.y-clearance,q.x+clearance,q.y+clearance))
      if(segmentDistance2(q,s.a,s.b)<sq(clearance))return fail('in-trail',q);
    if(bells.some(v=>finite(v)&&dist2(v,q)<sq(43))||entrances.some(v=>dist2(v,q)<sq(34)))return fail('objective-clearance',q);
    if(pads.some(v=>dist2(q,v)<sq(22)))return fail('near-pad',q);
    if(blockers.some(r=>blocker(q,r)))return fail('obstacle',q);
    const surface=rings.some(r=>insideBank(q,r))?'bank':allowMooring&&bays.some(r=>insideBank(q,r))?'mooring':null;
    if(!surface)return fail('off-bank',q);
    const wire=vec(p,q), cuts=[];
    const candidates=query(grid,Math.min(p.x,q.x),Math.min(p.y,q.y),Math.max(p.x,q.x),Math.max(p.y,q.y));
    for(const s of candidates){
      const found=crossing(p,wire,len,routes[s.lane],s,vec(p,s.a));
      if(found)cuts.push(found);
    }
    cuts.sort((a,b)=>a.lane-b.lane||a.d-b.d);
    const separated=cuts.filter((c,i)=>!i||c.lane!==cuts[i-1].lane||c.d-cuts[i-1].d>=16);
    if(!separated.length)return fail('no-crossing',q);
    const lanes=[...new Set(separated.map(c=>c.lane))],activeLanes=Array.isArray(active)?lanes.filter(l=>active.includes(l)):lanes;
    const result={code:'legal',surface,pad,point:q,cuts:separated,contacts:group(separated),lanes,activeLanes,length:Math.sqrt(len),
      warning:activeLanes.length?null:'inactive-routes'};
    issued.add(result);
    return result;
  }
  function pair(first,second){
    if(!issued.has(first)||!issued.has(second)||first.pad!==second.pad)return fail('invalid');
    // Both wires need to earn their slot; if a whole wire duplicates the other,
    // do not convert an expensive upgrade into a misleading nearly-parallel copy.
    const separate=(p,q)=>p.cuts.some(c=>!q.cuts.some(d=>notDistinct(c,d)));
    if(!separate(first,second)||!separate(second,first))return fail('duplicate-crossing',second.point);
    return {code:'legal',points:[first.point,second.point],contacts:group(first.cuts.concat(second.cuts))};
  }
  return {probe,pair};
}

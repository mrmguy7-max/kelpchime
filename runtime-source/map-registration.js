// Private shared strip registration. See README for the paired art witnesses.
// Never use this for an original checkpoint; select the original level first.
const finite=Number.isFinite;
export function registration(oldHeight,newHeight,bands,protectedSpans=[],interpolation='line'){
 if(!finite(oldHeight)||!finite(newHeight)||oldHeight<=0||newHeight<=0||
    !Array.isArray(bands)||bands.length<2||bands.length>24||
    !bands.every(row=>row?.length===2&&row.every(finite))||
    bands[0].some(x=>x!==0)||bands.at(-1)[0]!==oldHeight||bands.at(-1)[1]!==newHeight)
  throw Error('Warp endpoints must be [0,0] and [sourceHeight,destinationHeight]');
 if(interpolation!=='line'&&interpolation!=='ease')throw Error('Unknown strip interpolation');
 const strips=bands.slice(0,-1).flatMap(([y0,b0],i)=>{
  const [y1,b1]=bands[i+1],length=y1-y0,rise=b1-b0,scale=rise/length;
  if(length<1||rise<1||scale<.55||scale>2.55)throw Error('Fold, vanishing band, or unsupported strip ratio at '+y0);
  if(interpolation==='line'||Math.abs(rise-length)<1e-8)return [{y0,y1,b0,b1,scale}];
  // Bounded polyline approximation keeps basis, art rows and route points
  // exactly in phase. Easings begin/end at slope 1 next to protected objects.
  const n=Math.min(10,Math.max(3,Math.ceil(length/7)));
  const f=u=>b0+length*u+(rise-length)*u*u*(3-2*u);
  return Array.from({length:n},(_,k)=>{
   const a=k/n,b=(k+1)/n,z0=y0+length*a,z1=y0+length*b,d0=f(a),d1=f(b);
   return {y0:z0,y1:z1,b0:d0,b1:d1,scale:(d1-d0)/(z1-z0)}
  })
 });
 for(const span of protectedSpans){
  const [first,last]=span;
  if(!finite(first)||!finite(last)||first<0||last>oldHeight||last<=first)
    throw Error('Invalid protected source feature');
  if(strips.some(s=>s.y1>first&&s.y0<last&&Math.abs(s.scale-1)>1e-8))
    throw Error('Protected Bell/landmark/pad feature would stretch at '+first)
 }
 const slot=(v,from)=>strips.find(s=>v<s[from])||strips.at(-1);
 const y=v=>{const s=slot(v,'y1');return s.b0+(v-s.y0)*s.scale};
 const source=v=>{const s=slot(v,'b1');return s.y0+(v-s.b0)/s.scale};
 const point=p=>({...p,y:y(p.y)});
 return {oldHeight,newHeight,strips,y,source,point,
   cuts:strips.slice(1).map(s=>s.y0)}
}
export function routeFor(route,warp){
 // Transform the renderer-compatible old samples instead of rerounding newly
 // mapped control knots: each old point stays centered on the transformed art.
 const line=[warp.point(route.samples[0])];
 for(let i=1;i<route.samples.length;i++){
  const a=route.samples[i-1],b=route.samples[i],dy=b.y-a.y;
  if(dy)for(const cut of dy>0?warp.cuts:[...warp.cuts].reverse()){
   if(cut<=Math.min(a.y,b.y)||cut>=Math.max(a.y,b.y))continue;
   const f=(cut-a.y)/dy;line.push({x:a.x+(b.x-a.x)*f,y:warp.y(cut)});
  }
  line.push(warp.point(b))
 }
 let total=0;const samples=[];
 for(let i=1;i<line.length;i++){
  const a=line[i-1],b=line[i],dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy),heading=Math.atan2(dy,dx);
  if(d<1e-8)continue;
  while(samples.length<total+d){
   const f=(samples.length-total)/d;samples.push({x:a.x+dx*f,y:a.y+dy*f,heading})
  }
  total+=d
 }
 if(!samples.length)throw Error('Warped route has no length');
 const knots=route.knots.map(warp.point),end=knots.at(-1);
 samples.push({x:end.x,y:end.y,heading:samples.at(-1).heading});
 return {knots,samples,length:samples.length-1}
}
export function paintRegistered(ctx,img,w,warp){
 const aw=img.naturalWidth||img.width,ah=img.naturalHeight||img.height;
 const p=ah/warp.oldHeight;
 for(const {y0,y1,b0,b1} of warp.strips)
  ctx.drawImage(img,0,y0*p,aw,(y1-y0)*p,0,b0,w,b1-b0)
}

// A world feature can reserve fixed screen room without jumping the camera at
// disclosure. Call only after computing one conservative overlay top for all
// states of that viewport/profile; it must not read the currently open tray.
export function edgeForObjectives(edge,height,{overlayTop,stageTop=0,bellBottom=0,deepestPad=0,margin=8,targetRadius=22}){
 const clear=overlayTop-stageTop-margin;
 const bell=bellBottom?height*clear/bellBottom:Infinity;
 const pad=deepestPad?height*(clear-targetRadius)/deepestPad:Infinity;
 return Math.max(1,Math.min(edge,bell,pad))
}

// One private encounter. The full campaign keeps the recovered routes.
// Shoreline anchors are [x,y] in the supplied 420 x 688 painting. The two
// channels have different widths and obstructions, so neither mirrors the other.
export const laceStudy=globalThis.KELP_LACE===true;
export const banks=[
 [[69,9],[64,21],[75,39],[98,62],[117,91],[128,119],[134,150],[133,171],[122,191],[102,210],[77,232],[58,260],[43,293],[35,326],[35,345],[45,372],[67,398],[88,424],[110,460],[123,490],[125,510],[118,538],[98,563],[78,586],[66,613],[67,641]],
 [[337,9],[334,27],[322,52],[300,85],[285,115],[279,145],[282,174],[292,197],[309,221],[339,251],[365,282],[378,309],[384,336],[380,351],[365,374],[352,391],[339,406],[318,443],[306,475],[301,501],[303,526],[315,559],[336,593],[350,620],[353,641]]
];
// Evaluate a continuous Hermite curve before resampling by arc length. The
// designer works in image rows. Game steps, arrow spacing and swimmers use
// uniform arc distance, never those row numbers or the spline parameter.
export function fairway(lane){
 const k=banks[lane],pts=[];
 const tangent=j=>{
  const a=k[Math.max(0,j-1)],b=k[Math.min(k.length-1,j+1)];
  return (b[0]-a[0])/(b[1]-a[1])
 };
 let length=0;
 for(let i=1;i<k.length;i++){
  const [x,y]=k[i-1],[X,Y]=k[i],dy=Y-y;
  const m=tangent(i-1)*dy,n=tangent(i)*dy;
  const count=Math.ceil(dy*3);
  for(let j=i===1?0:1;j<=count;j++){
   const t=j/count,v=1-t;
   const a=x*v*v*(1+2*t)+m*t*v*v+X*t*t*(1+2*v)-n*v*t*t,b=y+t*dy;
   const last=pts.at(-1);
   if(last)length+=Math.hypot(a-last.x,b-last.y);
   pts.push({x:a,y:b,d:length})
  }
 }
 // Keep both original travel budgets for v3 saves and the wave clock.
 // Samples are evenly spaced in physical arc length on each new curve.
 const samples=[],cost=736;
 let j=1;
 for(let u=0;u<=cost;u++){
   const d=u*length/cost;
   while(j<pts.length-1&&pts[j].d<d)j++;
   const a=pts[j-1],b=pts[j],r=(d-a.d)/(b.d-a.d);
   samples.push({x:a.x+r*(b.x-a.x),y:a.y+r*(b.y-a.y),heading:Math.atan2(b.y-a.y,b.x-a.x)});
 }
 return {length:cost,waterLength:length,knots:k.map(([x,y])=>({x,y})),samples}
}

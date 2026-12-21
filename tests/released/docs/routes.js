// Shared geometric model for simulation, aiming and painting. No pixel-space collision tests.
export const WIDTH = 420, HEIGHT = 450;
export const distance = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);
const mix = (a,b,f) => ({x:a.x+(b.x-a.x)*f, y:a.y+(b.y-a.y)*f});
export function points(flat) {
  const out = [];
  for (let i=0;i<flat.length;i+=2) out.push({x:flat[i], y:flat[i+1]});
  return out;
}

// Round the joints, then precompute a lookup table by arc length. All lanes have the
// same physical unit, even through hairpins. A bell pushes back along the same curve.
export function channel(flat) {
  const knots = points(flat);
  const segments = [knots[0]];
  for(let i=1; i<knots.length-1; ++i) {
    const [p,m,n] = knots.slice(i-1,i+2);
    const r = Math.min(49,distance(p,m)*.4,distance(m,n)*.4);
    const a = mix(m,p,r/distance(p,m)), b = mix(m,n,r/distance(m,n));
    segments.push(a);
    for(let j=1;j<=16;++j) {
      const f=j/16;
      segments.push(mix(mix(a,m,f),mix(m,b,f),f));
    }
  }
  segments.push(knots.at(-1));
  let length=0;
  const samples=[];
  for(let i=1;i<segments.length;i++) {
    const a=segments[i-1], b=segments[i], d=distance(a,b);
    const heading=Math.atan2(b.y-a.y,b.x-a.x);
    while(samples.length<length+d) {
      samples.push({...mix(a,b,(samples.length-length)/d),heading});
    }
    length+=d;
  }
  samples.push({...knots.at(-1),heading:samples.at(-1).heading});
  return {length:samples.length-1,knots,samples};
}
export function at(route, travelled) {
  return route.samples[Math.max(0,Math.min(route.length,Math.round(travelled)))];
}
export function nearest(route,p) {
  let best=Infinity;
  for(const q of route.samples) best=Math.min(best,distance(p,q));
  return best;
}

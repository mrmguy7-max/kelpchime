// Disposable presentation state. No counters, targeting or coordinates in the game
// model are writable here. Advances once per sim tick; draw() may run at any Hz.
const cap=(x,n)=>Math.max(-n,Math.min(n,x));
const normalise=a=>Math.atan2(Math.sin(a),Math.cos(a));
export class SwimLayer {
  constructor(point, {scale=1,maxOffset=4,gaps=30,look=12,rate=5.8}={}) {
    this.point=point;
    this.history=new Map();
    this.scale=scale;this.maxOffset=maxOffset;this.gaps=gaps;this.look=look;this.rate=rate;
  }
  clear(){this.history.clear()}
  sync(items,dt,clear=false){
    if(clear)this.clear();
    const keep=new Set();
    const grouped=new Map();
    for(const e of items) {
      if(!grouped.has(e.lane))grouped.set(e.lane,[]);
      grouped.get(e.lane).push(e);
    }
    for(const list of grouped.values()) {
      list.sort((a,b)=>a.distance-b.distance||a.id-b.id);
      for(let i=0;i<list.length;i++) {
        const {id,lane,distance:d,radius=0}=list[i];
        keep.add(id);
        const gap=this.gaps,push=[0,0];let rank=0;
        for(let j=i-1;j>=0&&d-list[j].distance<gap;j--) {
          const f=1-(d-list[j].distance)/gap;
          push[+(id>list[j].id)]+=f*f*(3-2*f);rank++;
        }
        for(let j=i+1;j<list.length&&list[j].distance-d<gap;j++) {
          const f=1-(list[j].distance-d)/gap;
          push[+(id>list[j].id)]+=f*f*(3-2*f);rank++;
        }
        const room=typeof this.maxOffset==='function'?this.maxOffset(lane,d,radius):this.maxOffset;
        const desired=cap((push[0]-push[1])*1.25,1)*room;
        let o=this.history.get(id);
        const newBody=!o||lane!==o.lane;
        if(newBody){o={lane,d,start:d,n:0,oldN:0,pace:0};this.history.set(id,o)}
        // A shove is a discontinuity. Rewind and spawn never inherit an old pose.
        const shove=d<o.d-1e-5,jump=shove||Math.abs(d-o.d)>this.gaps*.60;
        o.start=jump?d:o.d;o.d=d;
        o.oldN=jump?0:o.n;
        if(jump){o.n=0;o.pace=0}
        // Analytic critical damping, followed by a lane-coverage clamp.
        const a=14*dt,h=Math.exp(-a),err=o.n-desired,k=(o.pace+14*err)*dt;
        o.pace=(o.pace-14*k)*h;
        o.n=cap(desired+(err+k)*h,room);
        const before=this.point(lane,d-this.look),after=this.point(lane,d+this.look);
        const angle=Math.atan2(after.y-before.y,after.x-before.x);
        o.prevAngle=newBody||jump?angle:o.angle;
        o.angle=o.prevAngle+cap(normalise(angle-o.prevAngle),dt*this.rate);
      }
    }
    for(const id of this.history.keys())if(!keep.has(id))this.history.delete(id);
  }
  sample(id,alpha=1) {
    const o=this.history.get(id);if(!o)return null;
    const t=Math.max(0,Math.min(1,alpha));
    const d=o.start+(o.d-o.start)*t;
    // Interpolate distance first. Never cut a chord through the inside of a turn.
    const p=this.point(o.lane,d);
    const h=o.prevAngle+(o.angle-o.prevAngle)*t,n=o.oldN+(o.n-o.oldN)*t;
    return {x:p.x-Math.sin(h)*n,y:p.y+Math.cos(h)*n,angle:h,d,offset:n,baseX:p.x,baseY:p.y};
  }
}
// A fractional read of the game's existing arc-length table. The simulation's
// integer lookup and all combat distances stay unchanged.
export function sampleChannel(route,d){
  d=Math.min(route.length,Math.max(0,d));const i=Math.floor(d),u=d-i;
  const a=route.samples[i],b=route.samples[Math.min(i+1,route.length)];
  return {x:a.x+(b.x-a.x)*u,y:a.y+(b.y-a.y)*u};
}

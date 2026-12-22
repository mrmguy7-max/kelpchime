// Presentation-only aim. The pad, painterly contact and light stay planted.
// yaw is a projected screen bearing. Foreshortening changes length, never
// the ray to the target. Rear layers are painted underneath the housing.
import {hub,register,socketRack,equipped} from './mechanisms.js';
import {nearest} from './routes.js';
export const delta=a=>Math.atan2(Math.sin(a),Math.cos(a));
export const swivel={ram:[4,-50,63,.70],dart:[7,-81,73,.59],lens:[0,-63,46,.78],
  hook:[-2,-48,54,.64],buoy:[6,-57,46,.71],ember:[0,-49,43,.69]};
const fixed={bomb:[7,-66],kelp:[0,-23],kiln:[0,-97],arc:[1,-109],loom:[5,-33],
  chorus:[-5,-29],shoal:[9,-62],urchin:[0,-23],well:[0,-25],keel:[0,-34]};
// The calibrated plate is projected in a fixed light about the mount's
// vertical axle. Latch the physical lip from the very same indexed pose.
// [spatial bearing count, forward distance, height]
const decks={ram:[96,53,64],dart:[144,67,100],lens:[144,23,95]};
const foreshorten=.58,up=Math.sqrt(1-foreshorten**2);
export const footprint=(level,i)=>({
 ...(level.reefTrial?{study:true}:level.open?.includes('ram')?{ramKit:true}:{}),x:level.pads[i].x,y:level.pads[i].y,u:(level.id===8?[.604,.625,.615,.532,.566,.566,.533,.542,.616,.542][i]:[.503,.507,.523,.526][level.region])
});
export function pivot(foot,type){
 const axis=hub(foot,type);if(axis)return axis;
 if(foot.study&&decks[type])return {x:foot.x,y:foot.y-foot.u*up*decks[type][2]};
 const [x,y]=swivel[type]||fixed[type];
 return {x:foot.x+foot.u*x,y:foot.y+foot.u*y}
}
export function direction(foot,type,point){
  const p=pivot(foot,type);
  return Math.atan2(point.y-p.y,point.x-p.x)
}
export function project(foot,type,yaw,grade=0){
 const fitted=register(foot,type,yaw,grade);if(fitted)return fitted;
 const p=pivot(foot,type),arm=swivel[type],dx=Math.cos(yaw),dy=Math.sin(yaw);
 if(foot.study&&decks[type]){
   const [n,L]=decks[type];
   const view=(Math.round(Math.atan2(dy/foreshorten,dx)*n/(2*Math.PI))+n)%n;
   const theta=2*Math.PI*view/n;
   const x=foot.u*L*Math.cos(theta),y=foot.u*L*foreshorten*Math.sin(theta);
   return {foot,type,p,yaw:Math.atan2(y,x),view,length:Math.hypot(x,y),back:y<0,tip:{x:p.x+x,y:p.y+y}}
 }
 // A nearly vertical rear projection must clear the painted crest. The arm
 // telescopes over the back of that crest without flipping the housing.
 const clearance=({lens:32,ember:27,buoy:47,hook:24,dart:20,ram:8}[type]||0)*Math.max(0,-dy)**4;
 const extra=clearance+(grade>=4?6:grade>=2?3:0);
 const length=arm?foot.u*(arm[2]+extra)/Math.hypot(dx,dy/arm[3]):0;
 return {foot,type,p,yaw,length,back:dy<0,tip:{x:p.x+length*dx,y:p.y+length*dy}}
}
export const goal=(foot,type,aim,grade)=>project(foot,type,direction(foot,type,aim),grade);
export function defaultAim(level,i){
  const p=level.pads[i];
  let q=level.routes[0].samples[0],length=Infinity;
  for(const r of level.routes){
   if(nearest(r,p)>length)continue;
   for(let j=0;j<r.length;j+=5){
    const t=r.samples[j],d=Math.hypot(p.x-t.x,p.y-t.y);
    if(d<length){q=t;length=d}
   }
  }
  return {x:q.x,y:q.y}
}
// A contact under a projected barrel is an impact, never a backwards bolt.
// Forked shots that go into a different lane keep their own destinations.
export function contactOnly(pose,target){
  if(!pose?.length)return false;
  const dx=target.x-pose.p.x,dy=target.y-pose.p.y;
  return dx*dx+dy*dy<=(pose.length+3)**2
}
// Pivot Twinshot and Broadside's existing rails independently. Assign
// target two the nearer side and keep any unused rail facing forward.
function splitRack(pose,grade,targets){
 if(grade!==2&&grade!==4)return;
 const {foot,yaw,p}=pose,dx=-Math.sin(yaw),dy=Math.cos(yaw),second=targets[1];
 const side=second&&dx*(second.x-p.x)+dy*(second.y-p.y)<0?-1:1;
 const parts=(grade===2?[-4,4]:[0,8,-8]).map((slot,i)=>{
   const shift=slot*side*foot.u;
   const mount={...foot,x:foot.x+shift*dx,y:foot.y+shift*dy};
   const dest=targets[i],angle=dest?direction(mount,'dart',dest):yaw;
   return {...project(mount,'dart',angle,grade),rail:true,active:!!dest}
 });
 return {parts,from:parts.slice(0,targets.length)}
}
// Each retarget interpolates on the shortest arc. At release latch an
// immutable socket and independent destinations. A subsequent release cannot
// move the old effect. The timeline is visual only and never delays a hit.
export class Head {
  constructor(foot,type,yaw=0,uid=0){
    this.type=type;this.uid=uid;this.foot=foot;this.yaw=yaw;this.queue=[];this.recoil=0;
    this.charge=0;this.wheel=0;this.pulse=0;this.wheelSpeed=0;
  }
  steer(to,instant=false){
    const start=this.queue.at(-1)?.angle??this.yaw;
    const angle=start+delta(direction(this.foot,this.type,to)-start);
    // Keep a spread battery open for nearby follow-up shots.
    if(this.rack&&!this.foot.study){
      if(!instant&&Math.abs(delta(angle-this.yaw))<.35)return;
      this.rack=null
    }
    if(instant){this.yaw=angle;this.queue.length=0}
    else if(Math.abs(start-angle)>.0001){
     const last=this.queue.at(-1);
     if(last&&!last.event)this.queue.pop();
     this.queue.push({angle})
    }
  }
  aim(e,release,still=false) {
    const to=e.targets[0];if(!to)return;
    const angle=direction(this.foot,this.type,to);
    const pose=project(this.foot,this.type,angle,e.socketGrade??e.grade);
    const frozen={...e,from:pose.tip,targets:e.targets.map(p=>({...p})),pose};
    if(this.type==='dart'){
      const rack=pose.view==null?splitRack(pose,e.grade,e.targets):socketRack(pose,e.grade,e.targets);
      if(rack){frozen.rack=rack;frozen.from=rack.from[0].tip}
    }
    if(e.charge)this.charge=10/30;
    if(this.type==='ram'&&(this.foot.study||e.charge&&e.aim!=null||e.kind==='surge'&&e.victim!=null)){
      this.swing=null;
      if(e.charge&&!still){
        this.queue.length=0;
        this.swing={base:this.yaw,arc:delta(angle-this.yaw),age:0};
        // Charging is a pose, never a discharge or a second sound.
        return
      }
    }
    if(e.kind==='surge')this.charge=0;
    if(!swivel[this.type]||still||e.kind==='surge'){
      // A ten-tick windup already turned the Ram. An in-flight charge owns
      // the release pose even when the next bearing was selected meanwhile.
      if(e.kind==='surge'||still)this.queue.length=0;
      this.yaw=angle;this.pulse=e.charge?0:.19;
      if(e.kind==='surge'){this.latch=.078;this.wheelSpeed=Math.max(equipped||this.foot.ramKit?5.4:this.foot.study?6.6:8,this.wheelSpeed)}
      if(frozen.rack){this.rack=frozen.rack;this.rackGrade=e.grade;this.coast=.275}
      release(frozen);
      return;
    }
    if(this.queue.length&&!this.queue.at(-1).event)this.queue.pop();
    this.queue.push({angle,event:frozen});
    // If a producer overloads the visual queue, discard the oldest stale
    // gesture. Releasing it from a different bearing would show a false hit.
    if(this.queue.length>5)this.queue.shift();
  }
  advance(dt,release,still=false){
    const speed=this.foot.study&&decks[this.type]?18:39;
    this.recoil=Math.max(0,this.recoil-dt);
    this.pulse=Math.max(0,this.pulse-dt);
    if(this.coast>0)this.coast=Math.max(0,this.coast-dt);
    this.charge=Math.max(0,this.charge-dt);
    // Independent wheel acceleration at the real discharge, followed by coast.
    const drive=equipped||this.foot.ramKit&&this.type==='ram'?(this.pulse>0?6.52:this.charge>0?2.27:.43):this.foot.study?(this.pulse>0?10:this.charge>0?2.22:.36):(this.pulse>0?18:1.6);
    this.wheelSpeed+=(drive-this.wheelSpeed)*Math.min(1,dt*(this.pulse>0?11:5.5));
    this.wheelSpeed=Math.min(18,this.wheelSpeed);
    if(!still)this.wheel=(this.wheel+(this.foot.study||this.foot.ramKit&&this.type==='ram'?Math.min(.304,dt*this.wheelSpeed):dt*this.wheelSpeed))%(Math.PI*2);
    if(this.swing){
      const s=this.swing;
      const u=still?1:Math.min(1,(s.age+=dt)/.28);
      this.yaw=s.base+s.arc*u*u*(3-2*u);
      if(u===1)this.swing=null;
      return
    }
    // Preserve the outlet pose long enough for a real presented frame even
    // when a player gives another order during the wind-up at 3×.
    if(this.latch>0&&!still){this.latch=Math.max(0,this.latch-dt);return}
    // A planted carriage can swing into position while the next bolt
    // loads. Never delay combat for that motion.
    const preparing=this.foot.study&&this.queue.length&&!this.queue[0].event;
    let limit=still?Infinity:dt*(preparing?13.5:speed);
    while(this.queue.length){
      const head=this.queue[0],d=delta(head.angle-this.yaw);
      if(Math.abs(d)>limit+1e-6){this.yaw+=Math.sign(d)*limit;break}
      this.yaw+=d;limit-=Math.abs(d);this.queue.shift();
      if(head.event) {
        if(!head.event.charge){this.recoil=.088;this.pulse=.13}
        if(head.event.rack){this.rack=head.event.rack;this.rackGrade=head.event.grade;this.coast=.275}
        release(head.event);
        if(!still)break;
      }
    }
    this.yaw=delta(this.yaw)
  }
}

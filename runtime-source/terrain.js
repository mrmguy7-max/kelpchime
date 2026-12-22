import {brush,grain,pine,rng,ink,cream,tau,sparkle} from './ink.js';
import {distance,WIDTH,HEIGHT} from './routes.js';
import {letter} from './game.js';
import {beacon} from './sprites.js';

export const palettes=[
  {water:['#137289','#168998','#08657c'],shallow:'#32b8af',light:'#99f2d8',lane:'#054c6b',foam:'#b9ffe4',rock:'#77483e',edge:'#bb7141',sand:'#ffd688',turf:'#9fb943',leaf:'#277557',pine:'#0a5250',tip:'#79bc55',flower:'#ff7b44',sky:'#ffd254'},
  {water:['#164c71','#257589','#245975'],shallow:'#369ca2',light:'#8edaca',lane:'#133757',foam:'#aaf1e9',rock:'#673951',edge:'#b75351',sand:'#ffae6b',turf:'#e6795d',leaf:'#a2424c',pine:'#762e50',tip:'#f77868',flower:'#ffe289',sky:'#ffac6b'},
  {water:['#192955','#214b74','#102544'],shallow:'#316e91',light:'#75ddcb',lane:'#0a1c41',foam:'#92f9f1',rock:'#282743',edge:'#6c5a8c',sand:'#adc7e6',turf:'#7aa8ce',leaf:'#576cab',pine:'#2b3670',tip:'#8de8e3',flower:'#f5a0fb',sky:'#74efdf'},
  {water:['#2d2152','#315070','#2a2249'],shallow:'#34628b',light:'#64c7d5',lane:'#120f32',foam:'#c1efe9',rock:'#361e47',edge:'#9c4973',sand:'#f49c8e',turf:'#d6759a',leaf:'#6c396b',pine:'#25214c',tip:'#6bdace',flower:'#ffdd7b',sky:'#ffb669'}
];
export function sea(ctx,x,y,w,h,region=0,seed=1) {
  const {rect,grad,poly,oval}=brush(ctx),c=palettes[region],r=rng(33+seed);
  rect(x,y,w,h,grad(0,y,22,y+h,...c.water));
  ctx.save();
  ctx.globalAlpha=.13;
  for(let i=0;i<w*h/1250;i++) {
    const a=x+r()*w,b=y+r()*h,t=5+r()*46;
    poly([a-t,b,a-t*.11,b-1.2,a+2,b-3.2,a+t,b-3,a+t*.24,b-2,a,b+.6],i%3?c.light:c.lane);
  }
  for(let i=0;i<w*h/310;i++) {
    const a=x+r()*w,b=y+r()*h;
    oval(a,b,.5+r()**4*8,.35+r()*.75,i%2?c.light:c.lane);
  }
  ctx.restore();
}

function contour(r,rx,ry,n) {
  let pts=[];
  for(let i=0;i<n;i++) {
    const a=tau*i/n,k=.83+.22*r();
    pts.push({x:rx*k*Math.cos(a),y:ry*k*Math.sin(a)});
  }
  return pts;
}
function blob(sh,scale=1,dy=0) {return sh.flatMap(p=>[p.x*scale,p.y*scale+dy])}

function coral(ctx,x,y,h,c,t) {
  const {at,line,oval}=brush(ctx);
  at(x,y,h/30,()=>{
    line('M0 0V-25M0 -9Q-10 -9 -10 -18M0 -6Q9 -6 10 -13M-2 -16Q5 -16 5 -24',c,5);
    line('M-1 0V-23M0 -8Q-10 -8 -10 -17M0 -5Q11 -7 9 -13',t,2.7);
    for(let [a,b] of [[0,-25],[-10,-18],[10,-13],[5,-24]])oval(a,b,2.3,2.7,t);
  });
}

// Lantern Deep has luminous bladder kelp in place of conifers.
function lantern(ctx,x,y,h,c) {
  const {at,line,oval,path,glow}=brush(ctx);
  at(x,y,h/36,()=>{
    for(const side of [-1,1])at(0,0,side,()=>{
      path('M0 0C-8 -5 -12 -4 -11 -20Q-4 -17 0 0Z',c.pine,c.rock,1);
      line('M-3 -4Q-7 -10 -8 -15',c.tip,1.7);
    },0,1);
    line('M0 0Q-1 -15 3 -25',c.pine,4.3);
    line('M1 -5Q-1 -15 3 -25',c.tip,1.2);
    glow(3,-26,14,['#ffd37e97','#ffd37e00']);
    path('M3 -18Q-6 -23 4 -35Q12 -24 3 -18Z',c.flower,c.pine,1.7);
    oval(3,-26,2,3,'#fff6c4');
  });
}
export function island(ctx,x,y,size,region,seed,post=false) {
  const {at,poly,oval,line,rect}=brush(ctx),r=rng(seed),c=palettes[region];
  const shrub=(a,b,h)=>region===3?lantern(ctx,a,b,h,c):region===1?coral(ctx,a,b,h,c.pine,c.tip):pine(ctx,a,b,h,c.pine,c.tip);
  at(x,y,size,()=>{
    const sh=contour(r,39,27,18);
    ctx.save();ctx.globalAlpha=.45;
    poly(blob(sh,1.44,5),c.shallow);
    poly(blob(sh,1.24,6),c.light);
    ctx.restore();
    poly(blob(sh,1.11,6),c.foam);
    poly(blob(sh,1.01,7),ink,ink,1);
    for(let i=0;i<9;i++) {
      const a=sh[i],b=sh[i+1];
      poly([a.x,a.y-9,b.x,b.y-9,b.x,b.y+6,a.x,a.y+6],i%3===2?c.rock:c.edge,c.rock,1.2);
      if(i%3!==2)poly([a.x,a.y-5,b.x,b.y-7,a.x+1,a.y+3],c.sand);
    }
    poly(blob(sh,1,-5),c.sand,c.rock,1.2);
    poly(blob(sh,.89,-7),c.turf);
    poly(blob(sh,.77,-8),c.leaf);
    for(let i=0;i<8;i++){
      const q=r()*tau,xx=31*Math.cos(q),yy=19*Math.sin(q)-6;
      oval(xx,yy,3.5,2.3,r()>.54?c.turf:c.leaf);
      oval(xx+1,yy-1.3,1.3,.9,c.sand);
    }
    const side=r()>.5?1:-1;
    if(post) {
      shrub(side*24,-11,21+r()*15);
      shrub(side*29,-6,15+r()*5);
      for(let i=0;i<4;i++) {
        const a=-side*(22+r()*6),b=r()*12-6;
        oval(a,b,4,4,c.leaf);oval(a,b-1.8,2.8,2.5,i%2?c.tip:c.turf);
        oval(a,b-2,1.4,1.4,c.flower);
      }
      if(seed%4===2) {
        for(let i=0;i<4;i++)rect(-9,15+i*3,18,3,i%2?c.edge:'#f0b965',.5,c.rock,.7);
        rect(-9,15,2,14,c.rock);rect(7,15,2,14,c.rock);
      }
    } else {
      for(let i=-2;i<=2;i++)shrub(i*10,-9,22+r()*18+20*(2-Math.abs(i))*.5);
      shrub(4,5,30);
      for(let i=0;i<5;i++){
        const a=-17+r()*34;
        oval(a,9,6,4,c.leaf);oval(a,7,4,3,c.turf);
      }
    }
    for(let i=0;i<13;i++){
      const a=r()*tau,d=1.04+r()*.3;
      oval(38*d*Math.cos(a),24*d*Math.sin(a)+7,1.2+r()*2,.85,c.foam);
    }
    line('M-9 37h14M8 36h5',c.foam,1.2);
  });
}
function cutter(ctx,x,y,scale) {
  const {poly,line,at,oval}=brush(ctx);
  at(x,y,scale,()=>{
    oval(0,0,17,4,'#06344988');
    poly([-15,-4,15,-4,8,2,-9,2],'#9c503c',ink,1.5);
    line('M-3 -34V-6',ink,2);
    poly([-1,-31,13,-8,-1,-8],cream,ink,1);
    poly([-6,-26,-17,-8,-6,-8],'#ffa345',ink,1);
    poly([-2,-38,10,-34,-2,-31],'#fa563c');
    line('M-10 5h9M4 5h10',cream,1.2);
  },.13);
}
function gate(ctx,x,y,label,lit,color) {
  const {at,oval,line,path,rect}=brush(ctx);
  at(x,y,1,()=>{
    if(!lit)ctx.globalAlpha=.63;
    oval(0,2,16,10,color,ink,1.8);
    oval(0,2,11,6,ink);
    line('M-12 11Q-1 16 11 10M-19 4q1 4 4 5',cream,1.5);
    rect(-12,-21,24,26,lit?'#f66541':'#43697b',9,ink,2);
    path('M-5 4L0 10L5 4',ink);
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#fffde2';
    ctx.font='bold 17px "DM Sans",sans-serif';ctx.fillText(label,0,-7.7);
  });
}
export function gatePoint(route) {
  const {x,y}=route.samples[0];
  return {x:Math.max(20,Math.min(WIDTH-20,x)),y:Math.max(27,Math.min(HEIGHT-20,y))};
}
function compass(ctx,x,y,s,c) {
  const {at,oval,line,poly}=brush(ctx);
  at(x,y,s,()=>{
    ctx.globalAlpha=.29;
    oval(0,0,40,40,null,c,1.7);oval(0,0,35,35,null,c,.8);
    for(let i=0;i<16;i++)at(0,0,1,()=>line('M0 -35V-40',c,1),i*tau/16);
    for(let i=0;i<8;i++)at(0,0,i%2?.56:1,()=>{
      poly([-8,-6,0,-50,8,-6,0,1],c);
      poly([0,-49,8,-6,0,0],ink);
    },i*tau/8);
    oval(0,0,5,5,c);
  });
}

export function terrain(ctx,level,w,h) {
  const ox=(WIDTH-w)/2,oy=(HEIGHT-h)/2,r=rng((level.id+3)*761);
  const region=level.region,c=palettes[region];
  const {line,oval,poly,at}=brush(ctx);
  const goal=level.routes[0].knots.at(-1);
  const gates=level.routes.map(gatePoint);
  sea(ctx,ox,oy,w,h,region,level.id);
  const cells=[];
  const tracks=level.routes.flatMap(route=>route.samples.filter((_,i)=>i%10===0));
  // Scenic islets fit the empty spaces without obscuring slots, channels or the goal.
  for(let i=0;i<440;i++){
    const p={x:ox+r()*w,y:oy+r()*h};
    const margin=p.x<0||p.x>WIDTH||p.y<0||p.y>HEIGHT;
    const scale=margin?.67+r()*.87:.4+r()*.43;
    const radius=scale*40;
    if(level.pads.some(q=>distance(q,p)<radius+46)||distance(goal,p)<radius+60||
       distance({x:goal.x,y:goal.y-43},p)<radius+43||gates.some(q=>distance(q,p)<radius+32)||
       tracks.some(q=>distance(q,p)<radius+33)||cells.some(q=>distance(q,p)<radius+q.radius+55))continue;
    const cap=Math.ceil(w*h/24200);
    if(cells.length>=cap) break;
    cells.push({...p,radius});
    if(cells.length%6===0) cutter(ctx,p.x,p.y,scale*1.13);
    else if(cells.length%8===0) compass(ctx,p.x,p.y,scale,c.light);
    else island(ctx,p.x,p.y,scale,region,3267*i+238);
  }
  for(let i=0;i<24;i++) {
    const x=ox+r()*w,y=oy+r()*h;
    if(tracks.some(q=>distance(q,{x,y})<32)||level.pads.some(q=>distance(q,{x,y})<45))continue;
    ctx.save();ctx.globalAlpha=.23;
    for(let j=0;j<5;j++){
      const a=x+17*r(),b=y+r()*14;
      oval(a,b,4,1.4,ink);poly([a+2,b,a+6,b+2,a+6,b-2],ink);
    }
    ctx.restore();
  }
  ctx.save();ctx.translate(ox,oy);grain(ctx,w,h,.075);ctx.restore();
  // Draw each coat across every route so shared stretches read as one channel.
  const d=level.routes.map(r=>new Path2D('M'+r.samples.filter((_,i)=>i%4===0).map(p=>[p.x,p.y]).join('L')));
  for(const [color,t] of [[c.light+'49',40],[c.shallow,37],[c.lane,32],[c.lane,23]])for(let p of d)line(p,color,t);
  for(let q of level.routes){
    for(let i=0;i<q.length;i+=7+Math.floor(r()*14)) {
      const p=q.samples[i],s=r()>.5?-1:1;
      at(p.x,p.y,1,()=>{
        oval(0,s*(13+r()*2),1+r()*3,.7,c.light+'85');
        oval(2,s*(11+r()*2),.64,.5,c.foam);
      },p.heading);
    }
  }
  level.pads.forEach((p,i)=>island(ctx,p.x,p.y,1,region,level.id*857+i*247,true));
  island(ctx,goal.x,goal.y,1.06,region,level.id*725+18,true);
}
export function currents(ctx,level,lanes) {
  const {at,path,line,oval}=brush(ctx),c=palettes[level.region];
  const marks=[];
  for(let i of lanes) {
    const route=level.routes[i];
    const stroke=new Path2D('M'+route.samples.filter((_,j)=>j%4===0).map(p=>[p.x,p.y]).join('L'));
    line(stroke,c.shallow+'48',24);
    for(let j=46;j<route.length-37;j+=24) {
      const p=route.samples[j];
      if(marks.some(q=>distance(p,q)<17))continue;
      marks.push(p);
      at(p.x,p.y,1,()=>{
        if((j-46)%72===0) path('M-5 -6L4 0L-5 6L-2 0Z',c.foam);
        else oval(0,0,1.65,1.65,c.foam+'cf');
      },p.heading);
    }
  }
  level.routes.forEach((q,i)=>{
    const p=gatePoint(q);
    gate(ctx,p.x,p.y,letter(i),lanes.includes(i),c.light);
  });
  const goal=level.routes[0].knots.at(-1);
  beacon(ctx,goal.x,goal.y,1);
}
export function pad(ctx,p,selected,gilded) {
  const {at,oval,line}=brush(ctx);
  at(p.x,p.y,1,()=>{
    oval(0,3,21,19,'#543e39',ink,2);
    oval(0,-1,21,19,selected?'#fff4b7':gilded?'#ffb439':'#ffe8a4',ink,2);
    oval(0,-1,17,15,selected?'#e47a36':gilded?'#ffa52d':'#ffe8ac',gilded?'#9e491c':'#c68846',1.4);
    const color=selected?'#fff6ce':ink;
    line('M-7 -1H7M0 -8V6',color,4.2);
    if(gilded)for(let x of [-17,17])sparkle(ctx,x,-12,5.1,'#fff6ac');
  });
}

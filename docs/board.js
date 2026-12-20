import {brush,ink,cream,gold,tau,rng,sparkle} from './ink.js';
import {gear,beasts} from './catalog.js';
import {WIDTH,HEIGHT,distance} from './routes.js';
import {terrain,currents,pad,palettes} from './terrain.js';
import {stats} from './game.js';
import {swimmer,tower} from './sprites.js';

const layer=()=>document.createElement('canvas');
export class Board {
  constructor(canvas,holder) {
    this.canvas=canvas;
    this.holder=holder;
    this.terrain=layer();
    this.base=layer();
    this.ctx=canvas.getContext('2d',{alpha:false});
    this.motion=true;
    this.contrast=false;
    this.effects=[];
    this.clock=0;
    this.selection={};
    this.resize();
  }
  bind(game) {
    this.game=game;
    this.ready=false;
    this.effects.length=0;
    this.angles=game.level.pads.map((_,i)=>i%2?-.79:-2.35);
    this.kick=game.level.pads.map(()=>0);
    this.resize();
  }
  resize() {
    const {clientWidth:w,clientHeight:h}=this.canvas;
    if(!this.game||!w||!h) return;
    const ratio=Math.min(3,window.devicePixelRatio||1,Math.sqrt(3700000/(w*h)));
    this.w=w;this.h=h;this.dpr=ratio;
    this.zoom=Math.min(w/WIDTH,h/HEIGHT);
    this.dx=(w-this.zoom*WIDTH)/2;this.dy=(h-this.zoom*HEIGHT)/2;
    const floor=(v)=>Math.max(1,Math.round(v*ratio));
    for(const l of [this.canvas,this.terrain,this.base]) {
      l.width=floor(w);l.height=floor(h);
    }
    const ctx=this.terrain.getContext('2d');
    this.transform(ctx);
    terrain(ctx,this.game.level,w/this.zoom,h/this.zoom);
    this.key=null;
    this.ready=true;
    this.game.level.pads.forEach(({x,y},i)=>{
      const el=this.holder.children[i];
      if(!el) return;
      const k=Math.max(44,this.zoom*54);
      el.style.cssText=`left:${this.dx+x*this.zoom}px;top:${this.dy+y*this.zoom}px;width:${k}px;height:${k}px;`;
    });
    this.draw(0);
  }
  transform(ctx) {
    ctx.setTransform(this.zoom*this.dpr,0,0,this.zoom*this.dpr,this.dx*this.dpr,this.dy*this.dpr);
    ctx.lineCap='round';ctx.lineJoin='round';
  }
  emit(e) {
    const g=this.game;
    if(e.kind==='shot') {
      const p=g.level.pads[e.index],q=e.targets[0];
      this.angles[e.index]=Math.atan2(q.y-p.y,q.x-p.x);
      this.kick[e.index]=.13;
    }
    if(!this.motion&&e.kind!=='shot'&&e.kind!=='ring')return;
    const ttl={build:.4,upgrade:.47,sell:.3,shot:.18,pop:.34,leak:.52,ring:.75,heal:.42,crack:.64}[e.kind];
    if(ttl) {
      if(this.effects.length>=110)this.effects.shift();
      this.effects.push({...e,age:0,ttl});
    }
  }
  draw(dt) {
    if(!this.ready) return;
    const ctx=this.ctx,g=this.game,l=g.level,s=g.s;
    const {oval,path,rect,at,line,poly}=brush(ctx),palette=palettes[l.region];
    this.clock+=dt;
    const time=this.motion?this.clock:0;
    const lanes=g.wave.lanes;
    const key=lanes.join();
    if(key!==this.key){
      this.key=key;
      const q=this.base.getContext('2d');
      q.resetTransform();q.drawImage(this.terrain,0,0);
      this.transform(q);currents(q,l,lanes);
    }
    ctx.resetTransform();ctx.drawImage(this.base,0,0);
    this.transform(ctx);
    if(this.motion) {
      let rnd=rng(3411);
      for(let i=0;i<22;i++) {
        const x=(rnd()*WIDTH),y=rnd()*HEIGHT;
        const k=Math.sin(i*7+time*1.7);
        if(k>.5) sparkle(ctx,x,y,3.2*(k-.5),palette.foam);
      }
      if(s.mode==='plan')for(let id of lanes) {
        const q=l.routes[id];
        for(let j=(time*36)%144+39;j<q.length-36;j+=144) {
          const p=q.samples[Math.floor(j)];
          at(p.x,p.y,1,()=>line('M-4 -5L2 0L-4 5',cream,2.2),p.heading);
        }
      }
    }
    const {index,type}=this.selection;
    const selected=l.pads[index],built=s.towers[index];
    if(selected) {
      const k=built?.type||type,attr=built?stats(built):gear[k].levels[0];
      const color=gear[k].color;
      const r=attr.range;
      ctx.save();
      oval(selected.x,selected.y,r,r,color+'28','#052137ae',3.4);
      ctx.setLineDash([6,5]);
      oval(selected.x,selected.y,r,r,null,cream,1.75);
      ctx.setLineDash([]);
      for(const i of lanes) {
        let last=false,d=new Path2D();
        for(const p of l.routes[i].samples) {
          if(distance(p,selected)>r){last=false;continue}
          if(!last)d.moveTo(p.x,p.y);else d.lineTo(p.x,p.y);
          last=true;
        }
        line(d,color+'88',12);line(d,cream,1.8);
      }
      ctx.restore();
    }
    for(let i=0;i<l.pads.length;i++) {
      const p=l.pads[i],t=s.towers[i],isGold=g.gold.includes(i);
      if(isGold)oval(p.x,p.y,27,22,null,'#ffdb47',2.5);
      if(!t) {
        if(i!==index)pad(ctx,p,!!type,isGold);
        if(this.contrast&&i!==index)oval(p.x,p.y-1,23,21,null,'#fff',2.5);
        if(i===index||(!type&&l.id===0&&!s.towers.some(Boolean)&&i===1)) {
          const k=this.motion?Math.sin(time*4)*3:0;
          oval(p.x,p.y-1,26+k,25+k,null,'#fffaad',2.6);
          if(!type) {
            const a=p.x,b=p.y-42-k;
            poly([a-10,b,a-4,b,a-4,b-10,a+4,b-10,a+4,b,a+10,b,a,b+11],gold,ink,2.4);
          }
        }
      }
      if(index===i)oval(p.x,p.y,25,22,null,cream,2.9);
      if(t||index===i) {
        ctx.save();ctx.translate(p.x,p.y);
        if(!t)ctx.globalAlpha=.79;
        const kick=this.motion?this.kick[i]*28:0;
        tower(ctx,t?.type||type,t?.grade||0,this.angles[i],kick);
        if(isGold) {
          sparkle(ctx,19,-18,6,ink);
          sparkle(ctx,19,-18,4.6,'#fff371');
        }
        ctx.restore();
        this.kick[i]=Math.max(0,this.kick[i]-dt);
      }
    }
    const arriving=[];
    for(const e of s.enemies) {
      const {x,y,heading}=g.point(e),info=beasts[e.kind],r=info.size;
      const bob=this.motion?Math.sin(time*5.3+e.id)*1.1:0;
      oval(x+1,y+r*.59,r+.5,r*.48,'#04182d8a');
      const dir=Math.cos(heading)<-.06?-1:1;
      if(this.motion&&!e.stun)at(x,y,1,()=>{
        ctx.globalAlpha=.62;
        line(`M${-r} ${r*.52}l-7 2M${-r} ${-r*.46}l-9 -2`,palette.foam,1.5);
        if(e.dash)line(`M-8 0h-30 M-7 4h-19`,cream,2);
      },heading);
      if(e.chill)oval(x,y+2,r+2,r*.82,null,'#64ffcb',2);
      if(e.mark)oval(x,y,r+3,r*.97,null,'#fff28d',1.5);
      if(this.contrast)oval(x,y,r+2,r+1,'#ffffee',ink,1.7);
      swimmer(ctx,e.kind,x,y+bob,r,dir,this.motion&&(Math.floor(time*4+e.id)%2)?1:0);
      if(e.burn)at(x-dir*r*.8,y+r*.35+bob,.85,()=>{
        const h=13+Math.sin(time*9+e.id)*2;
        path(`M0 4Q-9 2 -5 -7L-2 -4L1 ${-h}Q13 3 0 4Z`,'#ff6b31',ink,1.7);
        oval(0,0,2.7,3.6,e.strip?'#f4fcff':'#ffe571');
      });
      if(e.stun)sparkle(ctx,x+r*.73,y-r,4.3,'#ffe451');
      if(e.hp<e.max||info.boss||this.contrast)arriving.push({e,x,y,r});
    }
    for(const z of arriving) {
      const {e,x,y,r}=z;
      const w=beasts[e.kind].boss?51:r*1.86;
      // Reserve space for the crown and shell. Anchor to the channel, so
      // idle bobbing can never flip a bar between the top and bottom.
      const above=y-(e.kind==='w'?39:e.kind==='h'?42:r+8);
      const a=Math.min(WIDTH-w-2,Math.max(2,x-w/2));
      const b=above<2-this.dy/this.zoom?y+r+8:above;
      rect(a-1,b-1,w+2,6,dark,2);
      rect(a,b,w,4,'#542936',1);
      rect(a,b,Math.max(1,w*e.hp/e.max),4,e.hp/e.max<=.25?'#ff825a':'#aeef62',1);
      if(beasts[e.kind].boss)for(let j=1;j<3;j++)rect(a+w*j/3,b,1,4,dark);
    }
    for(const e of this.effects) {
      e.age+=dt;
      const f=Math.min(1,e.age/e.ttl),inv=1-f;
      ctx.save();ctx.globalAlpha=inv;
      const p=l.pads[e.index];
      if(e.kind==='shot') {
        const c=gear[e.type].color;
        if(e.type==='kelp')oval(p.x,p.y,e.range*(this.motion?.35+.65*f:1),e.range*(this.motion?.35+.65*f:1),c+'17',c,2.8);
        else if(e.type==='arc') {
          const trace=new Path2D();
          let x=p.x,y=p.y-24;
          trace.moveTo(x,y);
          for(const q of e.targets) {
            const dx=q.x-x,dy=q.y-y;
            trace.lineTo(x+.36*dx+.065*dy,y+.36*dy-.065*dx);
            trace.lineTo(x+.58*dx-.055*dy,y+.58*dy+.055*dx);
            trace.lineTo(q.x,q.y);
            x=q.x;y=q.y;
            if(this.motion)sparkle(ctx,x,y,6*inv,'#dbffff');
          }
          line(trace,'#33abef',4.6);line(trace,'#dcffff',1.9);
        }
        else for(const q of e.targets) {
          const x=p.x,y=p.y-9;
          const trace=`M${x} ${y}L${q.x} ${q.y}`;
          if(e.type==='lens') {line(trace,c,5);line(trace,'#fff',1.85)}
          if(e.type==='ember') {
            const a=this.motion?Math.min(1,f*1.8):1,b=Math.max(0,a-.28);
            const xx=x+(q.x-x)*a,yy=y+(q.y-y)*a;
            line(`M${x+(q.x-x)*b} ${y+(q.y-y)*b}L${xx} ${yy}`,'#ff6c31',5);
            oval(xx,yy,4.1,4.1,'#fff3a3','#ff743f',1.5);
            if(e.range<100&&a===1)oval(q.x,q.y,e.range*(this.motion?f:1),e.range*(this.motion?f:1),'#ff66311a','#ffbf6c',2.7);
          }
          if(e.type==='dart') {
            const a=this.motion?Math.min(1,f*1.6):1,b=Math.max(0,a-.24);
            line(`M${x+(q.x-x)*b} ${y+(q.y-y)*b}L${x+(q.x-x)*a} ${y+(q.y-y)*a}`,c,3);
          }
          if(e.type==='bomb') {
            if(f<.4) {
              const pct=f/.4;
              const dx=x+(q.x-x)*pct,dy=y+(q.y-y)*pct-24*Math.sin(Math.PI*pct);
              oval(dx,dy,4.5,4.5,ink,cream,1.6);
            } else {
              const rr=e.range*(this.motion?f:1);
              oval(q.x,q.y,rr,rr,'#ffb94655','#ff9232',4);
              sparkle(ctx,q.x,q.y,12*inv,cream);
            }
          }
        }
      } else if(e.kind==='ring') {
        const home=l.routes[0].knots.at(-1);
        if(this.motion)for(let i of [0,1,2]){
          const r=Math.max(1,640*f-33*i);
          oval(home.x,home.y,r,r,null,i?'#ffd36e':'#fff6cd',3+i);
        }
        else oval(home.x,home.y-32,32,32,null,cream,3);
      } else if(e.kind==='leak'||e.kind==='crack'||e.kind==='heal'){
        const c=e.kind==='heal'?'#6affb9':e.kind==='leak'?'#ff5b30':'#fff49d';
        const r=(e.kind==='heal'?74:54)*f;
        oval(e.x,e.y,r,r,null,c,3);
        if(e.kind==='heal')line(`M${e.x-6} ${e.y-19}h12 M${e.x} ${e.y-25}v12`,c,3);
      } else if(e.kind==='pop') {
        for(let i=0;i<6;i++) {
          const x=e.x+(5+f*17)*Math.cos(i*1.047),y=e.y+(4+f*13)*Math.sin(i*1.047)-f*5;
          oval(x,y,2,2,i%2?cream:palette.light);
        }
        if(e.reward>0) {
          ctx.font='bold 13px "DM Sans",sans-serif';ctx.textAlign='center';ctx.strokeStyle=ink;ctx.lineWidth=3;
          ctx.strokeText('+'+e.reward,e.x,e.y-10-f*18);ctx.fillStyle='#ffe598';ctx.fillText('+'+e.reward,e.x,e.y-10-f*18);
        }
      } else if(p) {
        for(let i=0;i<8;i++)sparkle(ctx,p.x+Math.cos(i*tau/8)*(21+f*16),p.y+Math.sin(i*tau/8)*(21+f*16),4*inv,gold);
      }
      ctx.restore();
    }
    this.effects=this.effects.filter(e=>e.age<e.ttl);
  }
}
const dark='#061e32';

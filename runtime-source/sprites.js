import {brush,sparkle,ink,cream,gold,red} from './ink.js';
import {gear} from './catalog.js';
import {bell} from './poster.js';

const dark='#071f36', brass='#c2742d', ivory='#fff4d0';
export function beacon(ctx,x,y,scale=1,lit=true) {
  const {at,glow,oval,line,rect,poly,path}=brush(ctx);
  at(x,y,scale,()=>{
    oval(0,3,26,9,'#05323e72');
    poly([-19,1,-13,-34,13,-34,19,1,7,6,-10,6],ivory,ink,2.5);
    poly([-17,-13,-15,-24,15,-24,17,-13,7,-15,-10,-15],red);
    poly([7,6,5,-32,14,-33,19,1],'#30324155');
    rect(-4,-9,8,14,ink,4);rect(-4,-28,6,9,ink,3);
    line('M0 -60V-80',ink,2.5);
    path('M1 -79Q11 -84 23 -75L1 -69Z',red,ink,1.9);
    rect(-13,-56,26,22,'#7f4324',1,ink,3);
    if(lit) glow(0,-46,30,['#ffe78f','#ffd142be','#ff973200']);
    at(0,-46,.147,()=>bell(ctx));
    poly([-20,-54,-7,-63,0,-70,6,-63,20,-54,20,-51,0,-53,-20,-51],'#ef4f31',ink,2.2);
    poly([-10,-56,0,-66,-2,-56],gold);
    rect(-18,-36,36,5,brass,2,ink,2);
    line('M-16 -43V-35M16 -43V-35M-17 -42H17',ink,1.6);
    if(lit) {
      line('M-29 -51L-22 -49M-30 -41L-23 -43 M29 -51L22 -49M30 -41L23 -43',ivory,2.5);
      sparkle(ctx,-10,-49,3.4,ivory);
    }
  });
}
export function tower(ctx,type,grade=0,angle=-.72,kick=0) {
  const {oval,at,rect,poly,line,path,grad,glow}=brush(ctx),c=gear[type].color;
  const master=grade>=4,split=grade===2||grade===4;
  const trim=master?'#fff88f':grade>1?'#ffca55':grade===1?'#e7f6e2':'#d59e54';
  oval(1,11,21,9,'#012a3b80');
  poly([-20,9,-15,-9,15,-9,20,9,12,16,-12,16],grad(-18,2,16,5,ivory,'#ddb676','#876242'),ink,2.3);
  poly([-19,9,-6,12,6,12,19,9,14,14,6,17,-11,16],c,ink,1.7);
  rect(-3,2,6,10,ink,2);
  for(const s of [-1,1]){
    poly([s*13,-3,s*19,9,s*13,12,s*9,0],brass,ink,1.3);
    if(grade>1)poly([s*16,5,s*23,-12,s*10,-7],split?gold:'#90fff4',ink,1.6);
    if(master){
      poly([s*16,7,s*26,-1,s*23,7,s*13,13],gold,ink,1.5);
      oval(s*18,6,2.9,3,split?'#e45532':'#156dbd',dark,1);
    }
  }
  oval(0,-6,19,9,trim,ink,2.3);
  oval(0,-7,15,6,ink);
  const facing=angle+Math.PI/2;
  if(type==='dart') at(0,-9,1,()=>{
    oval(0,0,10,10,'#b56527',dark,2);
    line('M-17 6L0 11 17 6',ivory,2);
    path('M-18 8Q-17 -7 -3 -10L3 -10Q17 -7 18 8L13 6Q4 -8 -12 5Z','#ffb41f',dark,2);
    rect(-3,-14+kick,6,28,brass,2,dark,2);
    const arrow=x=>{
      at(x,kick,1,()=>{
        line('M0 8V-17',ivory,3);
        poly([-6,-14,0,-25,6,-14,0,-15],cream,ink,1.8);
        poly([-4,8,0,4,4,8,4,14,0,11,-4,14],red,ink,1.3);
      });
    };
    if(split) {arrow(-6);arrow(6);if(master)arrow(0)} else arrow(0);
  },facing);
  if(type==='bomb') at(0,-10,1,()=>{
    oval(0,2,14,13,'#d7512a',dark,2.3);
    rect(-10,-18+kick,20,24,'#49616b',3,dark,2.5);
    rect(-8,-15+kick,4,18,'#9caeab',2);
    rect(-12,-20+kick,24,9,grade>1?gold:c,2,dark,2);
    oval(0,-18+kick,11,5,red,dark,2);
    oval(0,-18+kick,7.5,3.5,dark);
    if(split)line('M-10 -7H10','#ffbd4c',3);
    if(master)oval(0,-18+kick,5,1.8,split?'#ff9740':'#88ecff');
    rect(-9,-3+kick,18,4,'#243c4d',1);
    oval(0,6,5,4,'#ffaf3c',dark,1.5);
  },facing);
  if(type==='kelp') {
    const leaf=(x,rot,h,shade)=>at(x,-5,h,()=>{
      path('M0 3Q-12 -2 -8 -19L-3 -16Q-4 -27 6 -32Q4 -25 9 -16L11 -19Q13 -5 0 3Z',shade,dark,2.5);
      line('M0 0Q-3 -10 2 -21','#e4ffc6',1.7);
    },rot);
    const blossom=grade>=3&&!split;
    leaf(-4,-.85,.78,blossom?'#e75171':'#1fbb89');leaf(4,.77,.84,blossom?'#ff7995':'#27db90');leaf(0,0,.97,blossom?'#ffbacb':c);
    oval(0,-9,7,7,'#3bd9bc',ink,2);
    oval(-1,-11,3,3,ivory);
  }
  if(type==='lens') {
    poly([-3,-3,-14,-11,-18,-27,-13,-25,-5,-13,5,-13,13,-25,18,-27,14,-11,4,-3],gold,dark,2);
    poly([0,-5,-11,-21,0,-40,11,-21],'#895be2',dark,2.5);
    poly([0,-8,0,-37,9,-21],c);
    poly([-9,-21,0,-36,0,-19],'#fcf3ff');
    line('M-7 -21L0 -19 7 -21','#a86cd3',1.8);
    sparkle(ctx,7,-29,4.6,ivory);
    if(split)for(const s of [-1,1])poly([s*14,-8,s*10,-15,s*14,-22,s*18,-15],c,ink,1.6);
    if(master&&!split)sparkle(ctx,0,-22,8,ivory);
  }
  if(type==='arc') {
    // Two copper induction coils suspend a shard of ball lightning.
    for(const s of [-1,1])at(0,0,s,()=>{
      path('M6 -2Q21 -4 20 -26L13 -25Q14 -13 2 -11Z',brass,dark,2.3);
      line('M7 -8Q17 -13 16 -23',gold,2.3);
      line('M11 -16L21 -12 M13 -21L22 -18',dark,2.1);
      oval(16,-26,5.2,5.2,split?cream:'#78edff',dark,2.2);
      oval(14,-28,1.8,1.8,ivory);
    },0,1);
    rect(-8,-12,16,10,'#0f689e',3,dark,2);
    line('M-6 -9H6 M-5 -5H5',c,2);
    glow(0,-24,20,['#bffbff','#56c1ff77','#2491ff00']);
    at(0,-22+kick*.46,master?1.16:1,()=>{
      poly([0,-15,-9,3,0,1,-2,12,10,-5,2,-4,7,-15],c,dark,2.3);
      line('M3 -12L-3 -1L4 -2L0 5',ivory,2.3);
      if(split)for(const s of [-1,1])sparkle(ctx,s*10,-10,4,ivory);
    });
  }
  if(type==='ember') {
    // A sea-glass brazier with a pale wick and split flames for the Flare path.
    path('M-17 -19L-11 -4Q0 2 11 -4L17 -19Z','#a7352b',dark,2.5);
    for(const s of [-1,1])line(`M${s*8} -5L${s*10} -15`,gold,2.8);
    oval(0,-18,18,6,brass,dark,2);
    glow(0,-22,20,['#ffef7877','#ff841950','#ff622300']);
    at(0,-15,1,()=>{
      const flank=grade>=3&&!split;
      path('M1 5Q-18 3 -12 -14L-7 -9C-10 -21 3 -18 0 -24Q11 -22 9 -11L14 -15Q17 2 1 5Z',flank?'#e34269':'#ff5a25',dark,2.2);
      path('M0 3Q-10 -2 -4 -9L-1 -6Q1 -10 3 -16Q13 -2 0 3Z',flank?'#ffbf98':'#ffca41');
      path('M0 2Q-3 -1 2 -7Q6 -1 0 2Z',ivory);
      if(split)for(const s of [-1,1])oval(s*15,-18,2.2,3.5,gold,dark,1.5);
    },0,1-kick*.055);
    line('M-12 -12Q0 -8 12 -12',trim,2.3);
  }
  if(grade) {
    const length=master?4:grade>1?3:2;
    rect(-5*length,11,10*length,10,dark,4);
    for(let i=0;i<length;i++)sparkle(ctx,(i-(length-1)/2)*9,16,3.4,trim);
  }
}

// Draw at a common nominal body radius of 15. Face the direction of motion but keep eyes upright.
function creature(ctx,k,frame) {
  const {oval,rect,line,poly,path,at,grad}=brush(ctx);
  const lift=frame?1.6:-1.6;
  function eyes(y=0,size=1,c='#ffb93d',angry=false) {
    at(3,y,size,()=>{
      for(const x of [-5.3,5.3]) {
        oval(x,0,5.1,6.4,dark);
        oval(x,.3,3.8,4.9,c);
        oval(x+.8,-.7,2.1,3.3,dark);
        oval(x-.35,-2,1.3,1.5,'#fffbe5');
        if(angry) line(`M${x+(x>0?5:-5)} -6L${x+(x>0?-4:4)} -2`,dark,2.4);
      }
    });
  }
  if(k==='b'||k==='w') {
    if(k==='w') {
      for(let s of [-1,1])at(0,0,s,()=>{
        const d=`M6 8Q21 13 22 ${-6+lift}Q21 -16 16 -12Q12 -8 17 -6`;
        line(d,dark,7);line(d,'#654a93',4);
        line(`M10 8Q20 9 20 ${-3+lift}`,'#f78b57',2);
      },0,1);
    }
    for(let i=0;i<4;i++)line(`M${-10+i*6} 5q-2 9 ${-3+(i%2)*5} ${8+lift*(i%2?1:-1)}`,dark,4);
    oval(0,0,14,13,grad(0,-14,0,8,k==='w'?'#ae5cd5':'#6062ad','#232852','#101934'),dark,2);
    line('M-10 -6Q-8 -10 -3 -10','#a4a4f5',2.4);
    if(k==='w'){
      poly([-11,-9,-11,-17,-4,-13,0,-18,5,-13,11,-17,10,-9],gold,dark,1.8);
      oval(0,-11.5,2,2,red);
    } else {
      line('M-2 -12Q0 -22 9 -17',dark,2);
      oval(10,-16,3.5,3.5,gold,dark,1.5);
    }
    eyes(1,k==='w'?1:.96,gold,k==='w');
  }
  if(k==='s') {
    poly([-7,0,-22,-11,-19,1,-22,11],'#fb7244',dark,2.6);
    oval(0,0,15,11,'#ffb936',dark,2.8);
    path('M-11 -4Q-1 -14 11 -3L0 -4Z',ivory);
    oval(7,-1,6,6,dark);oval(8,-3,2,2,ivory);
  }
  if(k==='f'||k==='r') {
    const razor=k==='r',c=razor?'#4278bb':'#ff6347',fin=razor?'#ed4c59':'#ffb54a';
    poly([-8,2,-24,-10+lift,-20,0,-23,10+lift],fin,dark,2.2);
    if(razor) poly([-12,-4,-9,-19,7,-7],fin,dark,2.2);
    path('M-16 -2Q-5 -18 11 -9L21 1L9 10Q-6 13 -16 -2',c,dark,2.1);
    path('M-11 2Q6 5 17 0Q6 16 -11 2',ivory);
    poly([-3,1,-15,11+lift,-15,3],fin,dark,1.6);
    line('M-10 -4L-3 -6',ivory,2.2);
    oval(7,-3,4.5,5,dark);oval(8,-4,1.7,1.7,ivory);
    if(razor)line('M0 -8L11 -5 M6 4L9 6 12 3 14 5',dark,1.8);
  }
  if(k==='c'||k==='h') {
    const large=k==='h';
    for(let s of [-1,1])at(0,0,s,()=>{
      for(let i=0;i<3;i++)line(`M7 ${i*3}L${15+i} ${3+i*3+lift}L${14+i} ${6+i*3+lift}`,dark,2);
      path('M9 2Q26 -1 20 -12L16 -6 12 -12Q7 -10 9 2',red,dark,2);
    },0,1);
    oval(0,0,14,12,'#d94a36',dark,2);
    poly([-14,-3,-11,-12,0,-17,11,-12,14,-3,0,-6],large?'#9960a7':'#8ab1c3',dark,1.9);
    poly([-11,-5,-8,-11,0,-14,-3,-8],'#e3fcff');
    line('M0 -14V-8L9 -6','#334b67',2);
    if(large) {
      oval(-3,-10,11,11,'#e3884c',dark,1.8);
      line('M-12 -7Q-6 -23 3 -14C9 -5 -5 -3 -4 -11Q-3 -14 0 -10',ivory,2.6);
    }
    eyes(4,.86,ivory,true);
  }
  if(k==='j') {
    for(let i=0;i<4;i++){
      const d=`M${-10+i*6} 2q-5 6 ${(i%2?1:-2)+lift} ${10+(i%2?0:4)}`;
      line(d,dark,4.5); line(d,'#ff96d9',2);
    }
    path('M-15 4Q-15 -16 0 -16Q15 -15 15 4Q2 10 -15 4',grad(0,-15,0,4,'#ffa8d4','#fa5eab','#ad319b'),dark,2.1);
    line('M-10 -6Q-8 -12 -2 -12',ivory,2.3);
    eyes(-2,.74,cream);
    for(let x of [-8,0,8])oval(x,5,2.5,2.4,gold,dark,1.1);
  }
  if(k==='m') {
    path(`M-9 -4Q-16 ${-20+lift} -23 ${-12+lift}Q-21 5 -11 8L-17 14L3 10Q19 8 15 -5Q13 -14 0 -11Z`,'#46e3bd',dark,2);
    path('M-7 0Q-14 -10 -18 -7Q-18 5 -11 6Z','#1399a6');
    eyes(1,.83,cream);
    rect(-8,-20,7,14,ivory,1.5,dark,2.2);rect(-11,-16,13,6,ivory,1,dark,2.2);rect(-6.5,-18,4,10,ivory);
  }
  if(k==='o') {
    // A half-open, fluted shell. The pearl reads even when the tiny fins fold.
    for(let s of [-1,1])at(0,0,s,()=>{
      path(`M8 6Q18 ${2+lift} 21 ${9+lift}L10 13Z`,'#ef78bf',dark,1.9);
    },0,1);
    path('M-14 5Q-23 -6 -15 -11Q-13 -18 -7 -16Q0 -24 7 -16Q14 -19 15 -11Q22 -7 14 5Z',
      grad(0,-20,0,3,'#fff4cd','#cf83ed','#7145a8'),dark,2);
    line('M-13 -10L-7 0 M-6 -14L-4 -5 M7 -14L4 -5 M14 -10L9 0','#774090',1.5);
    oval(-1,-9,6.5,6.5,grad(-3,-15,1,-3,'#fffffb','#b2ffff','#71bcdb'),dark,1.7);
    sparkle(ctx,-4,-12,3.7,ivory);
    oval(0,5,14,9,'#8d4fa3',dark,2);
    eyes(4,.78,'#a6ffff');
    path('M-16 6Q-1 11 16 6Q9 21 -6 15Z','#ffabd4',dark,2);
    line('M-9 10Q-5 13 2 12',ivory,1.6);
  }
}


// Rasterize the small painted swimmers once at high density, reused through a wave.
const atlas=new Map();
export function swimmer(ctx,k,x,y,r,facing=1,frame=0) {
  const id=k+frame;
  if(!atlas.has(id)) {
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=216;
    const c=canvas.getContext('2d');c.translate(108,108);c.scale(4,4);
    creature(c,k,frame);atlas.set(id,canvas);
  }
  const w=3.6*r;
  ctx.save();ctx.translate(x,y);ctx.scale(facing,1);
  ctx.drawImage(atlas.get(id),-w/2,-w/2,w,w);ctx.restore();
}
export function portrait(canvas,key,grade=0) {
  const ctx=canvas.getContext('2d');
  canvas.width=canvas.height=160;
  if(gear[key]) {ctx.translate(80,103);ctx.scale(2.39,2.39);tower(ctx,key,grade)}
  else swimmer(ctx,key,80,87,46);
}

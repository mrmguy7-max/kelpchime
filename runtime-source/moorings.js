import {brush,sparkle,tau,grain,raster} from './ink.js';
import {paintWorks} from './mechanisms.js';
import {project,swivel} from './rig.js';
import {artwork,actors,filtered,latePicture,loadLate} from './artwork.js';
import {isLateBoss,keelArt,paintedKeel} from './late-art.js';
import {types,gear} from './catalog.js';
const oval=(c,x,y,rx,ry,col)=>{c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fillStyle=col;c.fill()};
const port=(c,x,y,r,light)=>{
 const o=c.createRadialGradient(x-.12*r,y-.08*r,0,x,y,r*1.9);
 o.addColorStop(0,'#ffffff');o.addColorStop(.26,light);o.addColorStop(.56,light+'70');o.addColorStop(1,light+'00');
 oval(c,x,y,2*r,2*r,o);
};
export function seat(c,sprite,loc,focus=false) {
 const {x,y,u}=loc;
 c.save();c.translate(x,y);c.scale(u,u);
 // A short contact penumbra on the pad. Restore the original stone lip by
 // masking the mount against the *inside* of the forged rim.
 c.beginPath();c.moveTo(-95,-154);c.lineTo(106,-154);c.lineTo(106,0);c.lineTo(41,0);
 c.ellipse(0,0,41,24,0,0,Math.PI);c.lineTo(-95,0);c.closePath();c.clip();
 c.save();c.scale(1,.53);
 const sh=c.createRadialGradient(0,7,4,0,7,44);
 sh.addColorStop(0,'#151124ea');sh.addColorStop(.59,'#1b1220c8');sh.addColorStop(.86,'#1b102657');sh.addColorStop(1,'#13091500');
 oval(c,0,7,45,45,sh);c.restore();
 c.drawImage(sprite.image,...sprite.frame,-88,-152,192,184);
 if(focus)port(c,0,-23,18,'#ffe5a3');
 c.restore();
}

const coal='#32252a',pale='#ffebae',bronze='#a15128',dark='#112637';
export function urchin(ctx,x,y,r,grade,reserve=false){
 const {at,path,line,oval,grad}=brush(ctx);
 const thorn=grade===2||grade===4,cluster=grade===3||grade===5;
 at(x,y,r/10,()=>{
  const count=cluster?9:thorn?12:10;
  const spike=thorn?(grade===4?17:14):cluster?9.3:11.5;
  const glaze=grad(-5,-7,4,6,'#a7ccdd','#3a4964','#090f22');
  for(let i=0;i<count;i++){
   const reach=spike+(i%2?.6:-1);
   path('M-2.7 -4 L0 -'+reach+' L2.7 -4Z',thorn?'#e5b2ba':'#ecd6a1','#271d35',.84);
   if(thorn)line('M0 -'+(reach-4)+'L0 -'+reach,i%2?'#ef91b1':'#b8aaff',1.5);
   ctx.rotate(tau/count)
  }
  oval(0,0,6.5,6.5,glaze,dark,.82);
  if(!reserve)for(let i=0;i<5;i++){
    line('M-2 -2L-3 -4','#e8ddd393',.76);ctx.rotate(tau/5)
  }
  if(cluster){
    oval(5,4,3.7,3.4,glaze,'#d0ffe0',.95);oval(-3,6.8,2.4,2.2,glaze,'#d0ffe0',.83)
  }
 })
}
// A separately moving emitter rides a *fixed* joint. Keep the brass rim
// at the latched projection even in recoil, which moves only the slide.
function nozzle(ctx,pose,t,head,still){
 const {at,oval,line,grad,path,poly,rect}=brush(ctx);
 const {type,p,yaw,foot,length,back}=pose;
 if(!swivel[type])return;
 const u=foot.u,L=length/u,k=t.grade,fork=k>=2?k%2:-1,master=k>=4;
 const trigger=still?0:Math.min(1,head.recoil*12);
 at(p.x,p.y,u,()=>{
  const brass=grad(0,-8,0,9,'#5b3323','#ffe6a2','#d08a42','#572923','#e7ac56');
  const casing=grad(0,-7,0,7,'#052d48','#549baa','#236278','#0b2c43');
  const tube=(y,r,n)=>{
    const bent='M0 0 Q'+(L*.2)+' '+(y-13)+' '+(L*.51)+' '+y+' L'+(L-3)+' '+y;
    line(bent,coal,2*r+4);line(bent,brass,2*r+2);line(bent,casing,2*r-2);
    ctx.save();ctx.translate(0,-r*.49);line(bent,'#ebca9490',1.45);ctx.restore();
    line(bent,t.type==='ember'?'#ffc051':head.charge>0?'#d8ffff':'#93e4ec',1.9);
    for(const x of [L*.54,L*.68,L-7]){line('M'+x+' '+(y-r)+'v'+2*r,'#593824',4.5);line('M'+(x-.65)+' '+(y-r)+'v'+2*r,pale,1.9)}
    oval(L-1,y,4.6,n+1,brass,coal,2.2);oval(L,y,3.3,n-.9,casing,'#f8d38e',1.25);
    const depth=grad(L-1,y-n,L+1,y+n,'#1d3136',type==='ember'?'#fc6c37':'#40939e',type==='ember'?'#ffdf83':'#a0f2ee');
    oval(L,y,2.5,n-2.5,head.charge>0?'#dfffff':depth);oval(L+.4,y+n*.48,1.05,1.55,head.charge>0?'#fff9c7':pale)
  };
  if(type==='ram'){
    const r=fork===0?9:fork===1?5.4:7;
    tube(0,r,fork===0?14:fork===1?6:9);
    if(master&&fork===0)for(const sign of [-1,1])line('M'+(L-13)+' '+(sign*6)+'l10 '+(sign*8),pale,2.4);
    if(master&&fork===1)poly([L-19,-6,L-7,-12,L-12,-5],pale,bronze,1.5);
    oval(0,0,10,10,brass,coal,2);oval(0,0,5,5,casing,pale,1.5)
  }else if(type==='dart'){
    const amount=fork===0&&!pose.rail?(master?3:2):1;
    const thick=fork===1?1.23:1;
    for(let j=0;j<amount;j++){
      const dy=(j-(amount-1)*.5)*8;
      at(0,dy,1,()=>{
        rect(-10-5*trigger,-4*thick,Math.max(14,L*.56),8*thick,brass,2,coal,1.8);
        line('M-6 0L'+(L-7)+' 0',coal,5*thick);line('M-6 -1L'+(L-4)+' -1','#ffdb8c',2.8*thick);
        if(k>0)line('M13 0L'+(L-8)+' 0','#ecfcfa',1.4);
        poly([L-15,-5*thick,L,0,L-15,5*thick,L-12,0],master?'#fff6c6':brass,coal,1.3)
      })
    }
    oval(1,0,9,10,brass,coal,1.7);oval(1,0,4,4,casing,pale,1.5);
    if(fork===1)line('M4 -7L'+(L*.74)+' -6','#ffd17c',2.4)
  }else if(type==='hook'){
    line('M0 0H'+(L-10),coal,5);
    line('M0 -1H'+(L-10),pale,2.2);
    at(L-9,0,fork===1?1.16:1,()=>{
      path('M-15 -33Q26 -21 6 10Q-1 24 -32 22Q10 11 -15 -33Z',grad(-2,-27,6,20,pale,'#924e24','#ffcc8c','#91704b'),coal,1.9);line('M-14 -32Q23 -20 3 10L-19 21',pale,1.44)
    })
  }else if(type==='lens'||type==='buoy'){
    const wide=type==='buoy'?9:fork===1?8.6:6.8;
    line('M2 -4Q'+(L*.56)+' -8 '+(L-4)+' 0',coal,6.3);
    line('M2 -5Q'+(L*.56)+' -9 '+(L-4)+' -1','#e5995e',3.3);
    line('M4 -5Q'+(L*.56)+' -8 '+(L-4)+' -2',pale,1.25);
    const glass=type==='buoy'?'#a9ffaf':'#c4fcff';
    oval(L-3,0,7,wide+3.6,brass,coal,2);oval(L-1,0,4.8,wide,'#338b8f',pale,1.25);
    oval(L,0,3,wide-2.1,glass);
    if(fork===0)for(let m of [-1,1])oval(L-4,m*10,3.3,4.7,glass,bronze,1.5)
    if(master)port(ctx,L,0,5,glass)
  }else if(type==='ember')tube(0,fork===1?5:6.5,fork===0?11:7);
  if(head.pulse>.055&&pose.active!==false)port(ctx,L,0,still?5:8,type==='ember'?'#ff8f35':'#f8edb8')
 },yaw);
}

// Branch silhouettes. Every grade-II hull gets a second metal band and
// fittings. Grade III adds a distinct assembly. Grade IV extends that form.
function rigging(ctx,t,foot,front,time) {
 const k=t.grade,master=k>=4,A=k%2===0;
 if(!k)return;
 const {at,oval,grad,line,poly,path}=brush(ctx);
 at(foot.x,foot.y,foot.u,()=>{
  const brass=grad(-52,-103,56,-3,'#4d2920','#ffd690','#a35b2f','#64351c','#e39743','#512e28');
  const silver=grad(-18,-114,20,-58,'#f2ffff','#9adcef','#37849d','#fff4ac');
  const enamel=grad(0,-80,12,0,'#264256','#167080','#063949','#082235');
  const tine=(x,y,v,r=1,mat=silver)=>at(x,y,r,()=>{
    path('M-5 5L-9 -25L0 -49L9 -25L5 5Z',mat===silver?grad(-8,0,8,0,'#1c3852','#96e5ff','#23485b','#4a8b9a','#cee7ed'):mat,coal,2);path('M0 -49L9 -25L5 5L0 0Z','#15102266');
    line('M-4 -3L0 -46L3 -23','#fffbd9',1.7);
    line('M-7 -4L6 -4',bronze,4);line('M-6 -6L6 -6',pale,1.5)
  },v);
  const bell=(x,y,v,s=1)=>at(x,y,s,()=>{
    path('M-9 0L-5 -21Q0 -30 6 -21L10 0Z',brass,coal,2.1);
    oval(0,0,10,4,dark,pale,1.3);oval(0,2,2.8,2.8,pale)
  },v);
  const tube=(d,w=8)=>{
    line(d,coal,w+2.6);line(d,brass,w);line(d,'#804530',w*.49);ctx.save();ctx.translate(-w*.18,-.45);line(d,'#ffdf98',Math.max(.84,w*.145));ctx.restore()
  };
  const lens=(x,y,r=9)=>{
   oval(x,y,r+2,r+2,brass,coal,2.5);oval(x,y,r,r,enamel,pale,1.5);
   port(ctx,x-1,y-1,r*.62,gear[t.type].color);
  };
  if(front){
   const d='M-37 1Q0 23 37 1';
   line(d,'#4e2c25',6.6);line(d,brass,4.1);line('M-35 0Q0 21 35 0',pale,1.35);
   if(k>1){
    for(let j=0;j<(master?3:2);j++){
      const x=(j-(master?1:.5))*12;
      poly([x-5,10,x,5,x+5,10,x,16],A?'#fbdd94':'#bdfbff','#3f2727',1.7)
    }
   }else{lens(0,10,4.7);line('M-13 6L-10 12M13 6L10 12',pale,2.4)}
   if(t.type==='urchin'&&k>=2){
    const points=A?[[-20,-26],[0,-37],[21,-25]]:[[-19,-27],[4,-36],[24,-24],[-7,-18]];
    for(const [x,y] of points)urchin(ctx,x,y,A?master?12:9:7,k,true);
   }
   if(t.type==='ram'&&A&&k>1){for(const s of [-1,1])tube('M'+s*32+' -5L'+s*39+' -21',6)}
   return
  }
  const paired=fn=>{for(const s of [-1,1])at(0,0,s,()=>fn(s),0,1)};
  if(k===1){
   // First refit. Give each family recognizably useful equipment even
   // before it specializes. These fittings never become aiming sockets.
   const strut=(x,y)=>tube('M26 -4L'+x+' '+y,6);
   const brace=()=>{tube('M22 -4Q42 -3 42 -24',6);lens(42,-22,5)};
   switch(t.type){
    case 'dart':
      paired(()=>{strut(37,-43);at(36,-41,1,()=>{
        oval(0,0,12,13,brass,coal,2);oval(0,0,9,9,enamel,pale,1.2);
        for(let j=-1;j<=1;j++)line('M-8 '+(j*4)+'h16','#d7aa77',1.75);
        oval(0,0,3.1,3.1,pale,bronze,1.3)
      })});break;
    case 'bomb':
      paired(()=>{strut(43,-33);oval(43,-28,10,14,brass,coal,2);oval(43,-33,8.5,9,dark,pale,1.4);
        oval(40,-36,3.3,3,'#b0dfe3');line('M34 -22L51 -25',pale,1.5)});break;
    case 'kelp':
      paired(()=>{path('M18 0Q34 -8 57 -45Q57 -2 18 0Z',grad(16,-18,51,-41,'#145d52','#89af43','#f5da80'),dark,2);
       line('M26 -4Q45 -13 52 -32','#cfe385',1.5)});break;
    case 'lens':
      paired(()=>{strut(40,-42);at(41,-46,1,()=>{
        poly([-9,1,-1,-22,9,-1,0,9],silver,dark,2);
        poly([0,-19,0,7,8,-1],'#148398');line('M-5 0L0 -17','#effff1',2.4)
      },.17)});break;
    case 'arc':
      paired(()=>{strut(40,-27);tube('M40 -27L35 -46',5);
        for(let j=0;j<3;j++)oval(39-j,-28-6*j,10-j,4,j===2?brass:silver,dark,1.7)
      });break;
    case 'ember':tube('M23 -4L42 -29V-61',14);tube('M32 -60H52',7);
      for(let j=0;j<3;j++)line('M37 '+(-39-j*5)+'H47','#ffc263',1.8);break;
    case 'buoy':
      paired(()=>{path('M19 -4L32 -37L53 -18L45 -6Z',brass,coal,2);
        path('M28 -9L32 -32L49 -17L40 -10Z',enamel,pale,1.5);lens(42,-17,5)});break;
    case 'chorus':
      paired(()=>{tube('M25 -4Q55 -6 49 -41',5);
        bell(50,-22,.12,.76);oval(49,-42,4.2,4.2,pale,coal,1.6)});break;
    case 'hook':
      paired(()=>{path('M18 -6Q50 -12 52 -48Q66 -8 18 -2Z',brass,coal,2);
        line('M36 -9Q53 -18 53 -35',pale,1.6)});break;
    case 'urchin':
      paired(()=>{strut(45,-26);oval(47,-20,13,8,brass,coal,2);urchin(ctx,48,-27,8,1,true)});break;
    case 'shoal':
      paired(()=>{path('M20 2Q22 -26 50 -54Q56 -19 20 2Z',grad(42,-48,35,-3,'#fffdb1','#579090','#356975'),dark,2);
        line('M30 -10L46 -44M39 -29L47 -34',pale,1.6)});break;
    case 'loom':
      paired(()=>{strut(36,-21);at(36,-29,1,()=>{
        path('M-8 -17L8 -17L6 8L-6 8Z',enamel,dark,2);
        for(let j=0;j<5;j++)line('M-7 '+(-12+4*j)+'h14',j%2?'#d3c4f2':'#7e74ba',3);
        tube('M-11 -18H11',5);tube('M-9 7H9',5)
      },.13)});break;
    case 'kiln':
      paired(()=>{tube('M22 -5Q51 -7 51 -35L32 -52',10);lens(51,-28,6)});break;
    case 'ram':
      paired(()=>{tube('M24 -3L44 -16V-40',9);tube('M36 -33H52',6);oval(44,-13,5,5,silver,bronze,1.4)});break;
    case 'well':
      paired(()=>{tube('M22 -3Q64 -2 54 -39',7);
        at(54,-39,.92,()=>{oval(0,0,11,14,brass,coal,1.8);
         oval(0,0,8.9,12,enamel,pale,1.6);port(ctx,0,-1,6.1,'#bca0ff')
        },.3)});break;
    default:paired(brace)
   }
   return
  }
  const r=master?1.15:.87;
  switch(t.type){
   case 'dart':
    if(A)paired(()=>{tube('M16 -9L44 -32L43 -77',8);bell(43,-60,-.12,r);if(master)bell(43,-37,-.1,.85)});
    else {tube('M-24 1Q-53 -68 -15 -108');tine(0,-104,.12,master?.91:.65);lens(-40,-74,9);if(master){tube('M-36 -55L-54 -81',7);lens(-52,-83,9)}}
    break;
   case 'bomb':
    if(A)paired(()=>{tube('M21 -3L46 -27L45 -50',10);bell(44,-38,.38,r);if(master)tine(43,-49,.39,.66,brass)});
    else{paired(()=>{tube('M21 0L37 -34L31 -75',12);lens(33,-73,8)});tine(0,-79,-.26,r,brass)}
    break;
   case 'kelp':
    if(A)paired(()=>{for(let i=0;i<(master?3:2);i++)at(23+i*8,-18,r,()=>{
     path('M0 0Q-17 -31 4 -53Q13 -79 0 -101Q29 -74 16 -39Q2 -26 0 0Z',grad(-3,0,9,-94,'#0e393a','#0f5747','#609936','#a3b448','#ffe58c'),'#193739',2);
     path('M0 -4Q-2 -31 6 -51Q15 -70 6 -92Q28 -64 12 -30Q5 -18 0 -4Z','#24382a72');
     line('M0 -6Q-3 -32 6 -50Q15 -65 8 -85','#ffe69b',1.5);
     line('M1 -31Q8 -35 13 -45M4 -45Q1 -50 4 -57M9 -58L15 -67','#f7df838e',1.1)
    },-.27+i*.18)});
    else paired(()=>{tube('M12 -11Q52 -26 39 -64',5);for(let j=0;j<(master?4:2);j++){let x=38+8*Math.sin(j*1.7),y=-54-j*11;oval(x,y,9,8,brass,coal,1.5);port(ctx,x,y,6,'#ff8d70')}});
    break;
   case 'lens':
    if(A)paired(()=>{tine(35,-48,.19,r);if(master)tine(46,-30,.41,.67)});
    else {paired(()=>{tube('M20 1Q66 -67 9 -110',5);tine(19,-88,.12,master?.99:.5,brass)});tine(0,-97,0,r)}
    break;
   case 'arc':
    if(A){paired(()=>{tine(43,-44,.2,r);if(master)tine(49,-25,.42,.65)});line('M-49 -84Q0 -48 49 -84','#bfffff',2.2)}
    else {tube('M0 -4V-89',11);for(let i=0;i<(master?5:3);i++)oval(0,-57-i*11,17,6,brass,coal,2);lens(0,master?-114:-92,11)}
    break;
   case 'ember':
    if(A)paired(()=>{tumblers(38,-13,r);if(master)tine(39,-48,.28,.66,brass)});
    else{tube('M-18 -20L-24 -107',17);tube('M-36 -108L-13 -108');if(master){tube('M24 -19L22 -93',14);bell(22,-91,.11,.78)}}
    break;
   case 'buoy':
    if(A)paired(()=>{tube('M20 -7Q36 -21 45 -62',6);lens(45,-64,master?13:9);if(master)lens(41,-39,7)});
    else{paired(()=>{tube('M19 0L36 -89L7 -103',6)});tine(0,-104,0,r*.74);lens(0,-116,10);
     if(master)paired(()=>{tube('M8 -109Q29 -94 45 -101',5);lens(44,-102,7)})}
    break;
   case 'chorus':
    if(A)paired(()=>{tube('M26 0Q56 -33 51 -65',5);bell(51,-37,.12,r);if(master)bell(54,-15,-.28,.75)});
    else{paired(()=>{tine(30,-25,.23,r,brass);tine(19,-68,.14,r)});if(master)tine(0,-89,0,.89,brass)}
    break;
   case 'hook':
    if(A){tube('M-25 0Q-62 -71 -16 -107');tine(-12,-89,.34,r*.9);if(master)tine(-39,-69,-.2,.84)}
    else paired(()=>{path('M18 6Q81 -32 47 -87Q58 -39 16 -19Z',silver,coal,2);if(master){tine(49,-55,.12,.69,brass);lens(49,-53,8)}});
    break;
   case 'urchin':
    if(A)for(let j=-2;j<=2;j++)tine(j*18,-17,j*.23,r*(j%2?.92:1.14),grad(0,-53,0,5,'#ef96c0','#805780','#24293f'));
    else paired(()=>{oval(39,-25,18,17,brass,coal,2);oval(39,-28,15,10,enamel,pale,2);urchin(ctx,40,-34,9,k,true);if(master){tube('M39 -36L48 -51',4);urchin(ctx,47,-55,10,k,true)}});
    break;
   case 'shoal':
    if(A)paired(()=>{tube('M10 0Q60 -7 42 -52');lens(43,-39,8);if(master)lens(43,-60,8)});
    else paired(()=>{path('M28 0Q17 -36 51 -103Q57 -39 28 0Z',silver,coal,2);if(master){tine(40,-49,.43,.86);path('M37 -38Q54 -51 66 -66L53 -34Z',brass,coal,2)}});
    break;
   case 'loom':
    if(A){tine(29,-25,.08,r*1.6);tube('M31 -39L6 -47',3);if(master)tine(-18,-74,-.25,.92)}
    else{for(let j=0;j<(master?3:2);j++){const x=20+j*13;tube('M'+x+' -5v-'+(59-j*6),6);lens(x,-65+j*6,6)}}
    break;
   case 'kiln':
    if(A)paired(()=>{tube('M19 -7L36 -84',9);bell(37,-77,.22,r);if(master)tine(18,-84,.16,.71)});
    else paired(()=>{tumblers(38,-24,r*1.28);if(master)lens(41,-69,9)});
    break;
   case 'ram':
    if(A)paired(()=>{tube('M30 -6Q65 -54 25 -75',10);if(master)tube('M40 -15Q72 -62 26 -85',7)});
    else{tube('M26 -5L32 -94',10);tine(33,-87,.14,r*.82);lens(33,-86,8);if(master)tine(17,-72,-.16,r*.83,brass)}
    break;
   case 'well':
    if(A){paired(()=>{tine(43,-32,-.15,r*1.43,grad(0,-57,0,0,'#b1d3ff','#635991','#09273e'))});if(master){tine(0,-57,.05,1.42);paired(()=>lens(39,-91,7))}}
    else paired(()=>{for(let i=0;i<(master?3:2);i++){const x=30+i*13;tube('M'+x+' -7v-'+(67-i*13),5);lens(x,-70+i*13,8)}})
  }
  function tumblers(x,y,r){at(x,y,r,()=>{
    oval(0,-20,14,25,brass,coal,2);oval(0,-20,10,21,enamel,pale,1.5);
    line('M-13 -33H13M-13 -9H13',brass,4);port(ctx,0,-20,7,'#ffe481')
  })}
 })
}
function rotor(ctx,t,foot,head,still){
 const {at,oval,grad}=brush(ctx);
 at(foot.x-16*foot.u,foot.y-32*foot.u,foot.u,()=>{
  at(0,0,.66,()=>{
   at(0,0,1,()=>ctx.drawImage(artwork().wheel,-28,-28,56,56),still?0:-head.wheel);
   oval(0,0,28,28,null,grad(-24,-27,12,34,pale,bronze,'#de914a',coal),3.2);
   oval(0,0,7.9,7.9,bronze,pale,1.8);oval(0,0,3.8,3.8,dark);
   if(head.charge>0||head.pulse>0)oval(0,0,23,23,null,'#c5ffff',2.4);
   if(!still)at(0,0,1,()=>oval(0,-24,2.4,3.4,pale),-head.wheel)
  },-.09,1)
 })
}

// Cache housings at atlas resolution for this set of images only.
const tile={x:96,y:164,u:1};
const W=204,H=200,res=1.5;
function plate(t,region,part) {
 const src=raster();src.width=W*res;src.height=H*res;
 const g=src.getContext('2d');g.scale(res,res);g.lineCap=g.lineJoin='round';
 if(part===0)rigging(g,t,tile,false);
 else{
   if(part===1)seat(g,artwork()[t.type],tile);
   if(part===2||t.type!=='ram')rigging(g,t,tile,true)
 }
 // Match the water under the housing and a warm grazing light over it.
 // Source-atop preserves the original transparency and the rim occlusion.
 g.globalCompositeOperation='source-atop';
 const bounce=['#34b4a82b','#339ada32','#43d7cd28','#739af347'][region];
 const wash=g.createLinearGradient(0,5,0,176);
 wash.addColorStop(0,region===3?'#b6d5ff25':'#ffdf9a2b');wash.addColorStop(.46,'#ffe3a600');
 wash.addColorStop(.76,'#76caff00');wash.addColorStop(1,bounce);
 g.fillStyle=wash;g.fillRect(0,0,W,H);
 grain(g,W,H,part===1?.032:.093);
 return {image:src,frame:[0,0,src.width,src.height]}
}
function cast(t,region){
 const metalCache=artwork().plates;
 const key=t.type+'-'+t.grade+'-'+region;
 let value=metalCache.get(key);
 if(value)metalCache.delete(key);
 else{
   value=[t.grade?plate(t,region,0):null,plate(t,region,1),t.type==='ram'&&t.grade?plate(t,region,2):null];
   if(metalCache.size>=19)metalCache.delete(metalCache.keys().next().value)
 }
 metalCache.set(key,value);return value
}
function imprint(ctx,foot,src){
 if(!src)return;
 const q=filtered(src,foot.u*(foot.scale||1.5)/res);
 ctx.drawImage(q.image,...q.frame,foot.x-tile.x*foot.u,foot.y-tile.y*foot.u,W*foot.u,H*foot.u)
}

// Each new head gets a fresh tile, including after a redraw.
const deckTiles=new WeakMap();
function assembly(head,image,i,cols,w,h){
 let tile=deckTiles.get(head);
 if(!tile){
   const frame=raster();
   frame.width=w;frame.height=h;
   const g=frame.getContext('2d',{alpha:true,willReadFrequently:true});
   g.globalCompositeOperation='copy';
   deckTiles.set(head,tile={frame,g,index:-1})
 }
 if(tile.index!==i){
   tile.g.drawImage(image,i%cols*w,Math.floor(i/cols)*h,w,h,0,0,w,h);
   tile.index=i
 }
 return tile.frame
}

// Multi-view models replace the complete old housing in this watch.
// Keep the foot, shadow and axis fixed. Project depth and light per view.
// The wheel, both bearing plates and spillway are part of the same casting.
function deck(ctx,t,foot,pose,head,still,image){
 const {u,x,y}=foot,ram=t.type==='ram';
 const phase=ram&&!still?Math.round(head.wheel*80/tau)%10:0;
 const i=ram?pose.view*10+phase:pose.view,cols=ram?32:12;
 const w=ram?128:144,h=ram?128:152,axis=ram?103:125;
 ctx.save();ctx.translate(x,y);ctx.scale(u,u);
 ctx.save();ctx.scale(1,.56);
 const sh=ctx.createRadialGradient(0,5,6,0,4,44);
 sh.addColorStop(0,'#171222f0');sh.addColorStop(.62,'#161223d5');
 sh.addColorStop(.8,'#15112677');sh.addColorStop(1,'#11122a00');
 oval(ctx,0,4,44,44,sh);ctx.restore();
 ctx.drawImage(assembly(head,image,i,cols,w,h),-w/2,-axis,w,h);
 ctx.restore();
 if(t.grade)rigging(ctx,t,foot,true,0);
 if(ram&&head.charge>0){
   const lift=1-Math.min(1,head.charge*3);
   port(ctx,pose.tip.x,pose.tip.y,(3.6+5.3*lift)*u,'#94f8ff')
 }else if(head.pulse>0){
   port(ctx,pose.tip.x,pose.tip.y,(still?5:5+head.pulse*19)*u,t.type==='dart'?'#fff1b4':'#bcf8ff')
 }
}

// The integration build uses a schematic marker until the reviewed sprite is ready.
function keelMarker(ctx,{x,y,u},grade) {
 const {at,oval,path}=brush(ctx);
 at(x,y,u,()=>{
  oval(0,2,42,24,'#172d3c','#102936',3);
  path('M-35-4L-28-23-16-27-15-64 0-90 15-64 16-27 28-23 35-4Q1 19-35-4Z','#467984','#172d3c',4);
  path('M-34-3L0 7 34-3M-17-43L0-48 17-43',null,'#d9fbf1',3.6);
  for(const j of grade>=4?[-15,15]:[0])oval(j,-14,7.2,5.8,'#baf5ee','#213e4b',2.8);
 })
}
export function mount(ctx,t,foot,head,still,time=0,region=2) {
 if(t.type==='keel')return paintedKeel(ctx,t,foot,latePicture(keelArt(t.grade)))||keelMarker(ctx,foot,t.grade);
 const art=artwork();if(!art)return;
 const pose=project(foot,t.type,head.yaw,t.grade);
 if(foot.ramKit&&t.type==='ram'&&art.campaignRam){
   paintWorks(ctx,art.campaignRam,t,foot,head,pose,still);
   return
 }
 if(pose.view!=null&&art.pieces){
   paintWorks(ctx,art.pieces,t,foot,head,pose,still);
   if(t.type==='lens'&&t.grade)rigging(ctx,t,foot,true,0);
   return
 }
 if(pose.view!=null&&art.deck?.[t.type])return deck(ctx,t,foot,pose,head,still,art.deck[t.type]);
 const turn=swivel[t.type];
 const [rear,main,ledge]=cast(t,region);
 imprint(ctx,foot,rear);
 const arms=head.rackGrade===t.grade&&head.rack?.parts||[pose];
 if(turn)for(const arm of arms)if(arm.back)nozzle(ctx,arm,t,head,still);
 imprint(ctx,foot,main);
 if(t.type==='ram')rotor(ctx,t,foot,head,still);
 imprint(ctx,foot,ledge);
 if(turn)for(const arm of arms)if(!arm.back)nozzle(ctx,arm,t,head,still);
 if(t.type==='bomb'&&head.pulse>0)port(ctx,pose.p.x,pose.p.y,8*foot.u,'#fff1a2');
 if(t.type==='kiln'){
  const f=(t.charge||0)/gear.kiln.levels[t.grade].tank;
  if(f>0)port(ctx,foot.x,foot.y-35*foot.u,foot.u*(5+10*f),'#ff9a3e')
 }
 if(t.type==='buoy'||t.type==='ember'||t.type==='lens'||t.type==='well'||t.window>0){
  const v=still?0:Math.cos(time*(t.type==='ember'?7.4:3)+foot.x);
  port(ctx,pose.p.x,pose.p.y,(t.window?16:7+1.3*v)*foot.u,gear[t.type].color)
 }
 if(t.type==='arc'){
  const p=pose.p;
  brush(ctx).line('M'+(p.x-21*foot.u)+' '+p.y+'q7 5.6 12 1l4 2.5l5 -4.8',head.pulse?'#edfcff':'#c3eeffbc',head.pulse?2:1);
 }
}
export function portrait(canvas,key,grade=0){
 if(!artwork())return actors().then(()=>portrait(canvas,key,grade)).catch(()=>{});
 const boss=isLateBoss(key),asset=key==='keel'?keelArt(grade):boss?key:null;
 const row=asset?latePicture(asset):artwork()[key];
 if(asset&&!row)return loadLate(asset).then(found=>{if(found&&canvas.isConnected)portrait(canvas,key,grade)});
 if(!row)return;
 const c=canvas.getContext('2d'),size=canvas.width;
 c.clearRect(0,0,size,size);
 c.save();c.scale(size/160,size/160);c.lineJoin=c.lineCap='round';
 if(types.includes(key)){
   const h={yaw:-.35,pulse:0,recoil:0,wheel:0,charge:0};
   mount(c,{type:key,grade},{x:77,y:126,u:grade>0?.87:.99,study:globalThis.KELP_LACE===true},h,true);
 }else if(boss){
  const w=148,h=row.frame[3]*w/row.frame[2];
  c.drawImage(row.image,...row.frame,(160-w)/2,(160-h)/2,w,h)
 }else c.drawImage(row.image,...row.frame,0,8,160,146);
 c.restore();
}

// Kelpchime key art. A hand-drawn coastal print assembled once, offline, in canvas.
import {brush,rng,grain,pine,sparkle,tau} from './ink.js';

const shadow='#062d39', night='#061f32', ivory='#fff0b6', amber='#ffb92f';
export function bell(ctx) {
  const {oval,line,path,grad,rect}=brush(ctx);
  oval(0,-53,10,16,amber,shadow,4);
  oval(0,-53,4,9,shadow);
  oval(0,46,13,16,'#cf6520',shadow,4);
  oval(-3,45,8,12,amber);
  path('M-48 36 Q-36 24 -32 -11 C-29 -57 27 -57 32 -11 Q36 24 48 36Z',
    grad(-44,0,44,0,'#ef871a',ivory,'#ffc321','#ed8112','#8c3d15'),shadow,5);
  path('M-27 13L-22 -16Q-19 -30 -8 -32L-11 14Z','#fff8c6');
  line('M-36 16Q2 10 36 16 M-30 -21Q0 -27 30 -21','#8a361b',3);
  line('M-34 19Q2 14 34 19',ivory,2);
  rect(-55,28,110,15,amber,6,shadow,4);
  line('M-48 32H16',ivory,3);
  line('M26 38H46','#de6c13',4);
}
function beacon(ctx) {
  const {path,poly,rect,grad,glow,line,oval,at}=brush(ctx);
  const r=rng(921);
  const wall='M-79 324L78 324 119 674 -108 674Z';
  const shape=path(wall,grad(-100,0,90,0,'#ffe091','#fff2bd','#ffecaf','#d6b584'),shadow,7);
  ctx.save();ctx.clip(shape);
  for(let y=388;y<670;y+=135) {
    path(`M-126 ${y}q112 -31 259 0v77q-114 -32 -259 0Z`,grad(-70,0,80,0,'#fd6124','#f74a1c','#bd2925'));
  }
  for(let i=0;i<120;i++) {
    const x=r()*215-110,y=355+r()*290;
    rect(x,y,5+r()*13,2+r()*6,i%4?'#5d473122':'#fff5c23d',1);
  }
  path('M30 316Q62 420 26 670L161 687 139 292Z','#11344863');
  path('M-118 304L130 291 95 411 57 386 -108 364Z','#4c2a2c7a');
  ctx.restore();
  for(const [x,y] of [[-28,386],[0,516],[59,442],[82,569]]) {
    rect(x,y,17,30,shadow,7,'#9a562c',3);rect(x+3,y+3,6,23,'#4a5860',2);
    line(`M${x-3} ${y+29}h24`,shadow,5);
  }
  path('M-113 312Q0 290 113 312L86 350Q3 329 -88 350Z','#8b4b28',shadow,7);
  for(let x=-90;x<=93;x+=30) line(`M${x} 312l${-x*.11} 32`,shadow,10);
  path('M-95 200Q-8 164 95 200V305Q0 282 -95 305Z','#854b29',shadow,7);
  glow(0,244,143,['#fffed2','#ffcd4c','#ffb92b00']);
  for(let x of [-91,-67,67,91]) {
    rect(x-6,190,12,111,shadow);
    rect(x-3,195,3,95,'#ba7a36');
  }
  at(0,246,.79,()=>bell(ctx));
  for(let x=-113;x<=115;x+=19) rect(x,278+17*(x/113)**2,4,31,shadow);
  line('M-119 296Q0 261 119 296',shadow,7);
  line('M-119 316Q0 284 119 316',night,17);
  line('M-113 312Q-20 288 65 303',amber,4);
  line('M0 108V13',shadow,5);
  path('M3 25C49 6 70 62 157 30C110 70 73 58 52 58Q20 61 2 76Z','#db3520',shadow,4);
  path('M6 31Q38 21 56 42L7 52Z','#ff8932');
  oval(0,14,9,9,amber,shadow,4);
  path('M-132 189Q-56 156 -17 87L17 87Q46 153 132 189Q0 151 -132 189Z',
     grad(-123,144,114,189,'#fb6326','#ff8a28','#c2281a','#8f3121'),shadow,6);
  path('M9 91Q38 158 106 180L52 171Z','#7b2e27');
  path('M-32 118Q-49 150 -91 172L-60 168Z','#ffd053');
  line('M-6 96Q-19 147 -54 167 M7 97Q22 144 58 167 M0 94V165','#853421',3);
  path('M-136 187Q-23 144 135 187L127 201Q0 167 -129 202Z','#762f20',shadow,6);
  line('M-122 187Q-31 158 77 176','#ffb837',4);
  oval(0,85,18,9,'#ec6b26',shadow,4);oval(0,71,10,12,amber,shadow,4);
  for(const side of [-1,1])for(let i=0;i<3;i++){
    const x=(121+i*22)*side,dy=30+i*14;
    line(`M${x} ${243-dy}q${(23+i*10)*side} ${dy} 0 ${2*dy}`,ivory,9-i*2);
  }
}
function cabin(ctx) {
  const {rect,path,line,poly}=brush(ctx);
  rect(-67,-100,17,41,'#8c4834',0,shadow,4);
  poly([-95,0,-95,-51,5,-51,5,0],'#b03421',shadow,6);
  for(let i=0;i<5;i++)line(`M-90 ${-10-i*9}h78`,'#872e1e',2);
  path('M-107 -46L-72 -89H22L-12 -46Z','#b2311b',shadow,6);
  for(let i=0;i<3;i++)line(`M${-99+8*i} ${-53-10*i}h79`,'#ff7730',4);
  path('M-10 0V-46L23 -88 61 -48V0Z','#f75c2b',shadow,5);
  line('M-14 -39L24 -89 66 -43',ivory,5);
  rect(14,-34,23,34,shadow,3);
  for(let i=0;i<2;i++){
    rect(-84+36*i,-38,22,25,amber,0,ivory,3);
    line(`M${-73+36*i} -38v24m-10 -12h20`,shadow,2);
  }
  rect(16,-60,14,15,amber,2,ivory,3);
}
function swell(ctx,r,x,y,s,fill,edge) {
  const {at,path,line,oval}=brush(ctx);
  at(x,y,s,()=>{
    path('M-160 39C-66 34 -61 -54 -10 -58Q25 -67 42 -33C18 -39 -2 -18 23 -1Q55 28 144 20L131 114 -148 113Z',fill);
    path('M-174 40C-69 36 -74 -57 -11 -62Q24 -70 45 -31C30 -38 30 -18 20 -23C-2 -8 42 16 78 18C24 17 -8 -7 1 -24Q12 -40 21 -36Q-22 -68 -56 -12L-51 -27Q-73 -5 -102 15L-91 11Q-112 33 -174 40',edge);
    path('M-104 40Q-74 30 -44 -9Q-30 -24 -9 -32Q-33 -17 -26 -9L-46 22L-40 6Q-54 25 -104 40','#4dc5b694');
    line('M-31 36Q-15 3 -13 -6Q-6 14 23 22',edge,3);
    line('M-66 50Q-45 41 -33 22 M-20 19Q-8 30 24 32',edge,2);
    for(let i=0;i<12;i++) {
      const q=r(),t=r()*4+.6;
      oval(-84+q*112,-23-Math.sin(q*2.9)*43-r()*18,t*.8,t,edge);
    }
  });
}
function watcher(ctx) {
  const {path,oval,line,grad,at,glow}=brush(ctx);
  const violet='#324476';
  line('M92 54C216 -7 215 -120 148 -123S91 -61 124 -75',night,52);
  line('M100 50C217 -10 208 -114 145 -116S91 -61 124 -75',violet,31);
  line('M116 31C175 -26 188 -99 141 -99Q104 -101 124 -75','#fe814c',21);
  for(const [x,y,s] of [[123,-80,6],[126,-96,7],[146,-97,8],[164,-82,9],[168,-57,9],[168,-33,9],[158,-10,10],[145,13,10]]){
    oval(x,y,s,s,'#ffbf74');oval(x+1,y+1,s*.6,s*.6,'#a83934');
  }
  path('M-136 57C-136 -42 -100 -113 6 -107C108 -104 148 -3 120 82Z',
    grad(0,-110,0,44,'#424990','#232e5a','#0a2039'),night,8);
  path('M-109 -37Q-55 -133 64 -84Q31 -109 -27 -100Q-97 -87 -109 -37','#9593cf');
  for(let i=0;i<6;i++)oval(51+i*9,-63+i*i*1.6,6-i*.45,4,'#635ca8');
  line('M-7 -96C-30 -172 -101 -164 -123 -121',night,10);
  line('M-9 -103C-31 -162 -95 -164 -120 -123','#7366a5',4);
  glow(-127,-113,54,['#fff7ac','#ffb43c88','#ff9f1000']);
  oval(-127,-113,11,15,'#fff9bd','#ffa42e',5,.46);
  at(-2,4,1,()=>{
    for(const x of [-67,31]){
      oval(x,-2,44,52,night,night,6);
      oval(x,-6,35,43,grad(0,-52,0,33,'#ffc53b','#ff8124',ivory),night,4);
      oval(x-9,-21,22,27,night);
      oval(x-19,-34,10,9,'#fffbed');
      oval(x+2,-14,5,5,'#ffddb5');
      line(`M${x-19} 16q14 18 35 3`,ivory,4);
    }
  },.09);
}
export function poster(canvas) {
  if(canvas.dataset.painted) return;
  canvas.dataset.painted='yes';
  canvas.width=1800;canvas.height=1200;
  const ctx=canvas.getContext('2d',{alpha:false});
  const {oval,line,poly,path,grad,rect,at,glow}=brush(ctx);
  const r=rng(5813);
  ctx.scale(1.2,1.2);
  rect(0,0,1500,1000,grad(0,0,0,620,'#e85433','#ff9244','#ffe479'));
  glow(1024,276,590,['#ffeb7a','#ffb93e99','#f4742000']);
  oval(1024,276,239,239,grad(0,27,0,525,'#ffda55','#ffe592','#fff1aa'));
  for(let i=0;i<44;i++) {
    const x=1960*r()-290,y=30+540*r(),w=80+330*r(),h=3+17*r();
    poly([x-w,y+h,x-w*.41,y-h*.3,x-w*.58,y-h*.36,x-w*.15,y-h,x-w*.04,y-h*1.4,x+w*.37,y-h*1.65,x+w,y-h*2.5,x+w*.26,y-h*.74,x+w*.4,y-h*.86,x+w*.08,y],i%3?'#fff0a455':'#fff6d09f');
  }
  for(const [x,y,s,a] of [[651,142,1,-.14],[585,232,.73,.18],[733,260,.54,-.4],[1252,290,.51,.08],[1312,247,.75,-.23]])at(x,y,s,()=>{
    path('M-71 -21Q-24 -24 1 2Q23 -28 68 -22Q31 -16 9 8L16 11L9 13Q-9 14 -16 11L-6 6Q-27 -11 -71 -21Z',ivory,shadow,2);
    path('M-71 -20L-43 -19L-33 -10ZM67 -22L46 -20L36 -11Z',shadow);
  },a);
  for(let i=0;i<3;i++) {
    const pts=[-30,648],c=['#69968a','#337777','#105061'][i];
    for(let x=-25;x<1550;x+=18) {
      const y=581+i*13-Math.sin(x*.009+2*i)*34-Math.sin(x*.018+i)*20-r()*19;
      pts.push(x,y);
      if(i>0&&r()>.26)pine(ctx,x,y+4,5+r()*19,c);
    }
    pts.push(1530,645);poly(pts,c);
  }
  rect(0,611,1500,389,grad(0,600,0,1000,'#469e95','#147e82','#055265','#083446'));
  for(let i=0;i<870;i++){
    const x=r()*1660-80,y=611+r()**2*386,len=(r()*38+3)*(1+(y-611)/170);
    const c=Math.abs(x-955)<r()*(y-600)+153&&r()>.44?'#ffde88c7':(i%2?'#95e6c45c':'#06395059');
    oval(x,y,len,1+r()*2.7,c,null,0,Math.sin(y*.22)*.079);
  }
  for(let i=0;i<11;i++)pine(ctx,763+i*34,615,74+r()*99,i%2?'#11424a':'#15584e','#889241');
  at(1055,12,.96,()=>beacon(ctx));
  for(let [x,h] of [[754,109],[838,134],[808,184],[785,94],[922,120],[962,86],[1179,148],[1220,104],[1252,66]])
    pine(ctx,x,619,h,shadow,'#66833c');
  at(904,590,.91,()=>cabin(ctx));
  const island='M555 702L635 662 719 640 785 598 869 580 953 595 1014 589 1100 605 1194 611 1307 675 1418 713Z';
  path(island,'#183c41',shadow,6);
  path('M614 676L742 625 771 632 847 602 811 649 754 669 788 646 701 676Z M845 660L906 604 977 609 925 626 870 690Z M1032 662L1080 617 1124 623 1148 673 1105 646 1099 669Z','#b86f34');
  path('M696 646L818 597 881 603 822 618 806 640 820 614Z M849 671L914 602 964 604 928 615Z M1000 661L1037 616 1093 610 1064 637 1061 624Z','#ffb94a');
  path('M716 640Q813 562 930 591L984 584 1035 590 1129 604 1201 620 1252 643Q1196 632 1155 625L1180 640 1094 611 1056 619 974 599 935 609 872 592 818 605 829 609Z','#a6ad37');
  line('M784 609Q834 581 903 590M954 592L999 589 1083 604',ivory,4);
  for(let i=0;i<23;i++) {
    const x=r()*1500;
    oval(x,699+r()*28,12+r()*47,3+r()*3,ivory);
    oval(x,719+r()*17,4+r()*29,2,'#fff8d1');
  }
  for(const [x,y,s] of [[689,708,1.1],[977,745,.8],[1403,706,1.2],[523,728,.58]])
    swell(ctx,r,x,y,s,'#117482',ivory);
  path('M0 151L114 213 203 335 260 350 344 454 398 549 473 637 561 694 647 845 0 929Z','#074554');
  path('M0 140L70 194 95 276 166 303 233 385 282 413 259 433 358 557 372 620 473 673 565 807 0 918Z',shadow);
  for(let i=0;i<19;i++) {
    const x=i*26-15;
    pine(ctx,x,200+x*1.23,34+150*r(),i%3?'#07313d':'#093b46');
  }
  pine(ctx,56,373,405,night);pine(ctx,194,485,258,night);
  path('M0 315L185 507 265 538 300 618 389 692 447 726 587 900 0 936Z',night);
  for(const [x,y,s] of [[81,820,1.75],[499,793,1.51],[803,803,1.16],[1061,918,1.3],[1445,899,1.43]])swell(ctx,r,x,y,s,'#075263','#84d5bb');
  at(1205,817,1,()=>watcher(ctx));
  path('M0 820Q171 753 423 867T918 890Q1078 820 1255 867T1500 828V1000H0Z','#073f50');
  path('M926 888 Q1088 797 1242 855T1510 815L1500 864Q1443 883 1385 876L1403 884Q1300 894 1234 867T1079 848L1122 858Q1011 845 926 888Z',ivory);
  for(const [x,y,s] of [[750,957,1.75],[205,1005,1.45],[1017,994,1.22],[1452,962,1.48]]) swell(ctx,r,x,y,s,'#042b39',ivory);
  for(let i=0;i<66;i++){
    const x=590+r()*910,y=626+r()*365;
    if(y<707||x<1022||y>881) sparkle(ctx,x,y,1+r()*5,ivory);
  }
  grain(ctx,1500,1000,.13);
}

// A second, smaller print for the end of the voyage. Twelve lights trace the
// path back to the first bell, with the watcher now swimming in still water.
export function coda(canvas) {
  canvas.width=1200;canvas.height=360;
  const ctx=canvas.getContext('2d'),r=rng(9274);
  const {rect,line,path,oval,poly,grad,glow,at}=brush(ctx);
  ctx.scale(2,2);
  rect(0,0,600,180,grad(0,0,0,113,'#112049','#31548c','#ff976e','#ffe39a'));
  for(let i=0;i<230;i++){
    const x=i*3-40,y=26+Math.sin(x/80)*19+Math.cos(x/45)*12;
    poly([x,y,x-28,y-68,x+4,y-75,x+2,y],grad(x,y-70,x,y,'#6ad0fb00','#63f5d51a'));
  }
  for(let i=0;i<73;i++)oval(r()*600,r()*87,.45+r(),.8,'#dff9fa9a');
  glow(145,88,109,['#fff8df','#ffbd61a1','#ff904100']);
  oval(145,88,54,54,ivory);
  for(let i=0;i<3;i++){
    const a=[-10,130];
    for(let x=-10;x<=620;x+=10)a.push(x,102+i*8+Math.sin(x/60+i)*9-r()*10);
    a.push(620,130);
    poly(a,['#796384','#36426a','#133b56'][i]);
  }
  rect(0,116,600,64,grad(0,116,0,180,'#59969a','#12576f','#072d46'));
  for(let i=0;i<190;i++){
    const x=r()*600,y=116+r()**2*64;
    oval(x,y,2+r()*23,.45+r(),Math.abs(x-145)<70+r()*30?'#ffe29acd':'#bcffea42');
  }
  for(let i=0;i<18;i++)pine(ctx,30+i*12,117,11+r()*32,shadow,'#5c8874');
  at(144,3,.169,()=>beacon(ctx));
  at(107,113,.22,()=>cabin(ctx));
  path('M8 131L56 117 90 110 146 108 173 112 220 115 256 133Z',night);
  path('M42 124L62 115 109 107 154 107 193 112 218 114 239 126 192 116 135 114 74 118Z','#e6a44f');
  line('M10 133Q124 129 261 134',ivory,2);
  at(431,147,.396,()=>watcher(ctx));
  path('M0 160Q100 147 236 159T412 156Q484 146 528 156T600 159V180H0Z','#092c45');
  line('M337 161Q420 155 461 154T521 157T611 157','#8af5dc',2);
  for(let i=0;i<18;i++){
    const x=207+i*21,y=36+Math.sin(i*.65)*15+9*Math.cos(i*.4);
    glow(x,y,16,['#ffeba2bb','#ffc15500']);
    sparkle(ctx,x,y,i%3===2?8:5,ivory);
  }
  grain(ctx,600,180,.125);
}

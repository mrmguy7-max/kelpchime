// Score III: independent Reef/Abyss score data. Geometry is intentionally absent.
// Id order on chart: 8,22,9,10,23,11 | 12,13,14,15,16,17.
import {islands} from './islands.js';
import {scripts} from './scripts.js';
import {additions} from './additions.js';

const scores={
 // Lace: rehearse single-gate changes, then make the paired bell fronts trade the lead.
 8:{
  classic:'g.P/f.l j/n.J r.O/c.u x.V/e.M',
  surge:'S/- -/R.V x/n c.M/g r/p V.e/u.k C.l/x P.t/R.m u.n/X -',
  tempest:'-/C.z S.R/- x.M/g.P n.i/v.c z/g.O P.n/k.J C.m/j.d O.R/e.V X.i/C.x P.S/R.C',
  free:'u/n g.j/x l.M/c.O c.R/j.V V.n/o.P X.k/T.P',
 },
 // Countercurrent: opposing waves meet at the arch; use late reverse-gate rushes.
 22:{
  classic:'k.J/c.R P.g/e.l d.M/x.v n.x/u.R',
  surge:'e.p/r.o g.l/P.q j.M/x.d c.k/R.l p.v/d.j R.o/V.i u.x/J.m O.e/r.g P.q/x.l -',
  tempest:'R.m/i.C g.v/P.k n.C/J.r x.b/C.e O.m/R.n v.r/u.J C.P/n.i l.O/P.x J.x/M.r X.v/C.R',
  free:'l.r/c.k e.V/n.M J.x/u.v p.l/x.R c.P/z.n J.R/O.X',
 },
 // Spiral: a sparse shell lead is followed by a fast staggered chase around the same loop.
 9:{
  classic:'o.q.R c.M.l P.v.n p.J.X',
  surge:'S.u p.d.m g.o.l n.J.R x.C.f v.P u.d.O R.C.k B.p.l -',
  tempest:'M.R.X d.J.C o.S.u O.r.k g.C.l J.d.O v.R.P m.X.C P.p.n O.J.X.C',
  free:'n.C.p f.V.r x.M.J P.e.C S.p.R l.X.O',
 },
 // Sisters: all three lanes matter; the wrong focus alternately concedes the short or wide approach.
 10:{
  classic:'p/g.l/r d.j/x/O.e V/r.u/J k.x/B/p.M',
  surge:'S/-/j -/n.P/c k/r/x o.g/e/o.b l/u.J/d C/R.c/i m.X/p/g.f v.e/x.R/P P.l/O.j/d.g -',
  tempest:'e.J/S.o/c.m X.p/r.n/C.l O.k/J.x/p.l v.R/u.M/x.C C.l/X.e/p.R S.k/g.O/l.J m.X/r.P/J.u O.j/B.v/C.r P.g/R.d/c.J X.c.X/J.P/M.C',
  free:'p/f.R/k.m j.C/x/p.r B/j.p/o.R O.u/r.x/m.l V.r/c.M/J.d l.P/O.n/J.X',
 },
 // Nursery: the short east plume cannot be treated as a continuation of the long nursery lane.
 23:{
  classic:'n.j/- J.m/F g.p/f x.V/c.O',
  surge:'S.J/- R/u l.C/d k.p/f.j J.e/n c.M/q.x V.m/o P.l/g.f v.O/r.n -',
  tempest:'R.C/l d.J/g.m p.S/r.u u.C/p.i x.P/e.J n.V/c.r O.M/d.k g.R/v.c C.X/k.o V.J.X/o.m.n',
  free:'e.g/l n.J/x.u p.P/c.l M.r/j.g v.O/P.r J.X/n.C',
 },
 // Pearl Beds: use healing coverage and burn timing rather than firing over one plain dense queue.
 11:{
  classic:'p.r.m n.o.C l.M.V o.P.x',
  surge:'p.J o.x.g j.M.R l.p.C v.r.o x.O.n M.c.V P.p.u C.O.f -',
  tempest:'O.r.J n.p.M P.v.C l.J.p x.O.R u.C.M V.R.x o.p.J S.V.C -',
  free:'p.R.x e.P.M V.n.C j.O.l P.x.J C.M.O',
 },
 // Sunken Kiln: slow armor behind fast probes changes where the furnace is useful.
 12:{
  classic:'r.n/p j.g/f.M p.C/J o.R/x.v C.X/v.J',
  surge:'r.d/p J/o.l p.C/j.m u.v/R j.X/P.e o.g/M.n R.m/c.P V.x/u.J x.O/J.l -',
  tempest:'S.m/P.u g.O/J.r P.R/X.e j.C/o.r O.u/v.M X.c/P.J O.k/S.p k.O/M.r X.R/V.P O.J.r/X.v.M',
  free:'p.u/d.J c.M/P.n R.x/o.V n.J/O.r v.C/P.l P.X/O.J',
 },
 // Glass Bell: allow preparation on both lanes; one heart means a cheap straggler still matters.
 13:{
  classic:'l.O/g.r x.V/o.k j.R/m.C P.g/J.x m.X/O.C',
  surge:'l.R/r.c v.P/n.x g.o/J.m p.M/f.l n.V/C.x O.j/v.r X.P/m.C v.J/C.l P.x/M.e -',
  tempest:'R.o/l.S m.O/r.C v.P/c.J X.n/M.x g.C/O.r o.X/j.P R.P/V.m X.R/C.O O.M/P.n X.O.r/J.V.x',
  free:'v.c/r.n n.C/o.M x.R/J.l v.X/C.o l.O/M.x J.P/O.R',
 },
 // Tollwater: lower rewards from kills are intentional on this chart; alternate the short toll bend.
 14:{
  classic:'c.R/p/- p/d/g.x J.m/v/r C.l/m.j/x R.u/O/P.k',
  surge:'g.m/c.r/- g.l/-/p -/n.J/h.r V.x/o/r.p M.c/R.o/l.j p.X/k.l/V.r C.u/O.j/x P.r/J.x/e.m O.d/x.V/J.n -',
  tempest:'n.R/P.o/g x.C/v.M/j.S P.u/O.e/g.r R.J/M.x/p.c R.g/J.O/X.l X.P/g.l/x.J c.O/P.R/O.j j.X/v.M/c.R C.R/l.V/O.x V.P/O.X/J.C',
  free:'p/n.M/j.k O.r/j/p.x V.u/l.C/o.x C.P/m.R/u.p o.J/V.g/R.x P.X/O.n/J.V',
 },
 // Echo: quick gate C pressure gets its own answer while long gate A is still building.
 15:{
  classic:'p.c/r/j.P v.n/o/x R.C/J/l V.m/R.p/g v.V/u.e/X.k',
  surge:'j.p/l/x r.v/p.l/n O.j/R/n.C p.g/j.S/r.x V.o/P.e/d P.l/O.j/J.r J.M/R.x/u O.P/m.C/g.r v.X/J.u/l.r -',
  tempest:'p.R/o.n/C.x O.v/X.c/r.n C.P/M.r/J.x V.x/R.O/P.l m.O/X.r/J.e P.R/o.X/g.J C.X/p.S/j.k U.R/V.P/x.j V.O/J.X/k.g X.O/R.P/J.c',
  free:'p.k/R/j.n C.l/v.P/r.g o.J/R.m/x.c P.n/O.v/J.g V.R/m.C/O.x C.X/J.P/o.j',
 },
 // Stormwall: triple fronts stagger instead of dumping contemporaneous payloads onto the merge.
 16:{
  classic:'V.r/O.j/x k.P/z/C V.C/P.r/L g.O/j.P/x.R p.X/R.C/V.m',
  surge:'r.x/o/p.J C.P/R.x/j O.x/J.M/c.r P.O/v.l/C.j n.X/O.r/J.m V.x/C.P/o.k r.P/X.j/M.v J.C/O.p/R.d V.O/P.o/C.n -',
  tempest:'O.M/C.n/R.x P.J/O.v/X.r R.O/n.C/V.m X.P/V.j/C.O u.C/R.X/O.p C.O/V.X/P.j P.R/O.x/C.V X.M/R.J/O.r O.X/M.P/R.C V.X/P.O/C.R.M',
  free:'p.R/V.l/C.n e.C/O.r/V.P P.l/R.j/J.o X.m/P.O/x.r R.C/o.J/P.g V.x/P.f/j.c',
 },
 // Last Peal: lower intercepts stay relevant while Unmoored telegraphs a surge on the long main channel.
 17:{
  classic:'R.v/C.j/P.u P.X/O.m/J.R X.l/J.o/R.k O.V/R.x/P.c C.X/V.O/J.R',
  surge:'V.P/x.C/m.r C.O/P.j/R.n P.v/O.R/J.x X.g/V.m/R.C J.O/P.n/X.r O.u/C.R/J.c P.C/O.x/J.M R.X/V.j/P.c O.X/J.P/R.C -',
  tempest:'X.J/P.O/R.c O.R/X.C/J.n P.O/R.V/M.x V.X/O.J/P.r O.R/X.k/j.k O.X/P.n/J.k X.P/j.C/C.k O.M/n.x/l.P O.R/c.X/J.C -',
  free:'p.R/v.P/J.x O.v/X.n/C.r V.O/P.C/J.M X.C/O.R/v.P J.O/V.X/R.c P.X/J.O/R.C',
 },
};
const rows=s=>s.trim().split(/\s+/);
// Retain the tuned opening and most of its escalation, without legacy boss flags.
const safe=s=>s.replace(/[hHTwyLU]/g,c=>({h:'o',H:'v.c',T:'u.o',w:'x.o',y:'p',L:'l',U:'u'}[c]));
const round=v=>+v.toFixed(4);
const sparse={
 8:['x.o/p.j','Counterpoint'],
 22:['r.c/o.l','From either side'],
 9:['o.p.r.j','Spiral crossing'],
 10:['r/o/j','Three voices'],
 23:['V.C/o.f','Last bloom'],
 12:['r.c/o.j','Furnace watch'],
 13:['o.r/c.j','Two delicate bells'],
 14:['c/p/r','Last toll'],
 15:['x.C/j.R/c.u','Straights apart'],
 16:['o/j/r','Still standing'],
};
const titles=[
 ['Cross-current','The crowded bend','A clean window','Voices in relay','Held against the glass','A delayed surge','A second front','Through the arch','Pressure test','The closing reef'],
 ['First signal','Split the convoy','The narrow passage','Brush with the deep','Faster on the flank','Held below the light','Chase through the rift','An armored wake','Break the formation','The last approach']
];
function showcase(ch,pressure,scale){
 const tempest=pressure===2,boss=ch?'unmooredB':'mantisB';
 // Slow leader, then fast escorts catch it early enough to interact.
 const voices=ch?[
   [boss,0,1,0,0],['o',0,tempest?4:3,2.1,2.5],['m',0,tempest?5:3,3.0,2.5],
   ['j',1,tempest?8:6,3.7,1.7],['r',1,tempest?9:7,7.6,1.25],
   ['c',2,tempest?8:6,4.2,1.3],['f',2,tempest?12:9,8.4,.62],
   ['o',2,tempest?4:3,15.2,2.6],['r',0,tempest?8:6,13.1,.9],
 ]:[
   [boss,0,1,0,0],['c',0,tempest?9:7,.7,1.2],['m',0,tempest?5:3,1.9,2.5],
   ['o',0,tempest?5:3,3.5,3.1],['r',0,tempest?9:7,9,1.1],
   ['j',0,tempest?8:6,12.4,1.55],['f',0,tempest?12:9,14.7,.56],
 ];
 return {voices,scale,name:ch?'The Unmoored':'Choir Mantis'};
}
const originals=new Map([...islands.map(i=>({...i,...scripts[i.id]})),...additions].map(i=>[i.id,i]));
export const reefAbyss=Object.fromEntries(Object.entries(scores).map(([key,data])=>{
 const id=Number(key), original=originals.get(id), abyss=id>=12&&id<=17?1:0;
 const base=rows(original.score).map(safe), more=rows(data.classic).map(safe), crest=original.peak/original.hp;
 // The earlier capstone moves into the last third. Each new shape is inserted where it escalates organically.
 const start=base.slice(0,-1);
 const middle=start.splice(start.length-(abyss?7:6));
 const s=[...start,...middle.slice(0,2),more[0],...middle.slice(2,4),more[1],
   ...middle.slice(4,5),more[2],...middle.slice(5),...more.slice(3),base.at(-1)];
 const endClassic=id===17?'p.C/V.r/J.g':id===15?'o.X/P.c/J.n':id===14?'H.R/T/P.k':null;
 if(endClassic)s[s.length-1]=safe(endClassic);
 const common=s.map((notation,i)=>({notation,scale:round(1+(crest-1)*(.28*i/(s.length-1)+.72*(i/(s.length-1))**1.24)),
  ...(i===s.length-1?{name:id===17?'The last crossing':original.finale}:{})}));
 const tiers=[common], boss=id===11||id===17;
 for(const [j,phase] of [data.surge,data.tempest].entries()){
  const p=j+1, list=rows(phase), previous=tiers.at(-1);
  // A promoted finale remains in the curriculum, but never smuggles a regional boss into an earlier wave.
  const lead=previous.slice();
  if(p===2&&boss)lead[lead.length-1]={notation:id===17?'O.C/J.V/R.n':'J.O.x.M',name:'The deep escort',scale:round(crest*1.06)};
  const block=list.map((raw,i)=>{
   const last=i===list.length-1;
   const scale=round(crest*(1+.013*p+.018*i+.046*j));
   if(last&&boss)return showcase(abyss,p,scale);
   let notation=safe(raw),name=titles[abyss][i];
   if(last&&p===1){[notation,name]=sparse[id]}
   return {notation,name,scale};
  });
  tiers.push([...lead,...block]);
 }
 return [id,tiers.map((campaign,tier)=>({campaign,free:rows(data.free).map((row,i)=>({
   notation:safe(row),scale:round(crest*(1+(.045+.07*tier)+i*.025)),
   pace:[1,.98,.94][tier],
  }))}))];
}));

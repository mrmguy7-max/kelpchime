// A small, deterministic score of event gestures. Values are MIDI pitch,
// decay, peak, delay, harmonic family and final/initial frequency.
const signatures={
 dart:[[81,.11,.046,0,1,.39],[51,.07,.029,.014,1,.7]],
 bomb:[[52,.22,.09,0,1,.47],[73,.18,.033,.022,0,1.7]],
 impact:[[44,.36,.14,0,1,.48],[65,.21,.043,.02,1,.36],[83,.1,.035,.04,0,.29]],
 kelp:[[64,.28,.057,0,0,1.5],[71,.23,.037,.052,0,.84]],
 lens:[[85,.17,.05,0,0,.61],[74,.25,.037,.016,0,.75]],
 arc:[[86,.11,.055,0,1,.37],[79,.12,.028,.044,0,1.86]],
 ember:[[56,.24,.061,0,1,.58],[70,.14,.031,.028,1,.39]],
 buoy:[[79,.22,.031,0,0,1.12],[86,.21,.02,.074,0,1.02]],
 chorus:[[74,.45,.043,0,0,1],[81,.5,.04,.077,0,1]],
 hook:[[72,.24,.052,0,1,.42],[58,.22,.035,.28,0,1.99]],
 urchin:[[68,.084,.036,0,1,.3],[77,.13,.024,.016,1,.67]],
 shoal:[[77,.12,.026,0,0,1.4],[79,.14,.024,.042,0,1.3],[74,.15,.024,.09,0,1.4]],
 loom:[[62,.33,.041,0,0,.91],[69,.37,.037,.018,0,1.06]],
 kiln:[[48,.4,.091,0,1,.32],[83,.18,.025,.027,0,.29]],
 ram:[[51,.37,.084,0,1,1.71],[64,.32,.052,.055,1,.39],[81,.29,.024,.09,0,.33]],
 keel:[[45,.38,.070,0,1,.57],[62,.28,.054,.039,0,.73],[74,.22,.027,.074,0,.49]],
 well:[[58,.68,.067,0,0,.58],[65,.37,.045,.06,0,.81]],
 tap:[[74,.107,.045,0,0,.73]],pop:[[64,.12,.038,0,0,1.73]],
 leak:[[45,.56,.124,0,1,.48],[38,.53,.091,.14,1,.73]],
 ring:[[62,2.3,.174],[74,1.8,.081],[81,1.48,.054],[87.5,1.28,.033]],
 keeperRing:[[55,1.72,.139,0,1],[67,1.30,.076,.071],[74,.99,.041,.157]],
 crack:[[42,1.12,.12,0,1,.47],[50,.45,.071,.04,1,.45],[78,.27,.054,.09,1,.78]]
};
for(const [k,notes] of Object.entries({build:[55,62,71],sell:[76,69,65],upgrade:[67,74,79,86],
  sail:[50,57,62],rest:[67,71,74],won:[62,69,74,77,81,86],lost:[65,62,57,50],complete:[62,74,81,86,81,89,86]})){
 const big=['complete','won','lost'].includes(k);
 signatures[k]=notes.map((n,j)=>[n,big?.97:.48,big?.106:.078,j*(big?.119:.066)]);
}
const priority=new Set(['ring','keeperRing','crack','leak','rest','won','complete','lost','upgrade','sail','build','sell']);
const critical=new Set(['ring','keeperRing','crack','leak']);
const ending=new Set(['won','complete','lost']);
const shotKeys=new Set(['dart','bomb','kelp','lens','arc','ember','buoy','chorus','hook','urchin','shoal','loom','kiln','ram','well','keel']);
export function score(ctx,bus,key,at=ctx.currentTime){
 const voices=[];
 for(const [note,decay,vol,delay=0,triangle=0,bend=1] of signatures[key]||[]){
   const t=at+delay,hz=440*2**((note-69)/12);
   const osc=ctx.createOscillator(),env=ctx.createGain();
   osc.type=triangle?'triangle':'sine';
   osc.frequency.setValueAtTime(hz,t);
   if(bend!==1)osc.frequency.exponentialRampToValueAtTime(hz*bend,t+decay*.8);
   env.gain.setValueAtTime(.00001,t);
   env.gain.exponentialRampToValueAtTime(vol,t+Math.min(.013,decay*.15));
   env.gain.exponentialRampToValueAtTime(.00001,t+decay);
   osc.connect(env);env.connect(bus);osc.start(t);osc.stop(t+decay+.022);
   voices.push({osc,env,end:t+decay+.022});
 }
 return voices;
}
export class Chimes {
  constructor(){this.reset()}
  reset(){this.last={};this.until=[];this.nextShot=-1;this.peak=0;this.serial=0;this.evicted=null}
  allow(key,t){
    this.evicted=null;
    if(!Object.hasOwn(signatures,key))return false;
    const shot=shotKeys.has(key);
    const urgent=priority.has(key);
    if(shot&&this.nextShot>t)return false;
    if(t-(this.last[key]??-10)<(key==='pop'?.145:shot?.138:urgent?.08:.066))return false;
    this.until=this.until.filter(x=>x.end>t);
    // Keep ordinary chatter below four slots. During a burst of purchases
    // or leaks, fade the oldest less important gesture for a warning or win.
    const weight=ending.has(key)?3:critical.has(key)?2:urgent?1:0;
    if(this.until.length>=(urgent?6:4)){
      if(weight<2)return false;
      const quietest=this.until.reduce((a,b)=>a.weight<=b.weight?a:b);
      if(quietest.weight>=weight)return false;
      this.evicted=quietest.serial;
      this.until.splice(this.until.indexOf(quietest),1)
    }
    this.last[key]=t;
    if(shot)this.nextShot=t+.074;
    this.until.push({serial:++this.serial,weight,end:t+Math.max(...signatures[key].map(q=>q[1]+(q[3]||0)+.024))});
    this.peak=Math.max(this.peak,this.until.length);
    return true
  }
}

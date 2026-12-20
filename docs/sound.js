// All sounds are synthesized locally. A six-note signature ties the chime to the score.
const hz=n=>440*2**((n-69)/12);
const bars=[
  [50,62,69,74,77,74,69,64], [46,65,69,72,74,72,69,65],
  [48,60,67,71,74,71,67,64], [45,64,69,72,76,72,69,64],
  [43,62,67,70,74,70,67,62], [46,65,70,74,77,74,70,65],
  [48,64,67,72,79,76,72,67], [50,62,69,74,81,77,76,69]
];

export class Sound {
  constructor(prefs) {this.prefs=prefs;this.beat=0;this.last={};this.live=false;this.quiet=false}
  wake() {
    if(this.prefs.muted||this.quiet)return;
    try {
      if(!this.ctx) {
        const Context=window.AudioContext||window.webkitAudioContext;
        if(!Context)return;
        this.ctx=new Context();
        this.master=this.ctx.createGain();
        this.master.gain.value=.54;this.master.connect(this.ctx.destination);
      }
      if(this.ctx.state!=='running') this.ctx.resume().catch(()=>{});
      this.master.gain.setTargetAtTime(.54,this.ctx.currentTime,.012);
    } catch {this.quiet=true}
  }
  hush() {
    if(this.ctx) {
      this.master.gain.setTargetAtTime(0,this.ctx.currentTime,.012);
      this.ctx.suspend().catch(()=>{});
    }
  }
  note(midi,duration=.15,volume=.07,offset=0,type='sine',bend=1) {
    const a=this.ctx;
    if(!a||this.prefs.muted||this.quiet||document.hidden)return;
    const osc=a.createOscillator(),out=a.createGain(),t=a.currentTime+offset;
    osc.type=type;osc.frequency.value=hz(midi);
    if(bend!==1)osc.frequency.exponentialRampToValueAtTime(hz(midi)*bend,t+duration*.8);
    out.gain.setValueAtTime(.00001,t);
    out.gain.exponentialRampToValueAtTime(volume,t+Math.min(.016,duration*.18));
    out.gain.exponentialRampToValueAtTime(.00001,t+duration);
    osc.connect(out);out.connect(this.master);
    osc.start(t);osc.stop(t+duration+.02);
  }
  play(name,variant) {
    if(!this.ctx||this.prefs.muted||document.hidden)return;
    const time=this.ctx.currentTime;
    if(['shot','pop','tap','leak'].includes(name)&&time-(this.last[name]??-1)<(name==='shot'?.1:.06))return;
    this.last[name]=time;
    const notes=(keys,span=.084,d=.53,v=.088)=>keys.forEach((n,i)=>this.note(n,d,v,span*i));
    switch(name) {
      case 'tap':this.note(74,.1,.046,0,'sine',.72);break;
      case 'build': notes([55,62,71],.048,.29);break;
      case 'sell':notes([76,69,65],.045,.22);break;
      case 'upgrade':notes([67,74,79,86],.06);break;
      case 'sail':notes([50,57,62],.09,.62,.1);break;
      case 'pop':this.note(64,.108,.037,0,'sine',1.73);break;
      case 'leak':this.note(45,.44,.125,0,'triangle',.48);break;
      case 'crack':notes([36,45,48,51],.045,1.56,.107);break;
      case 'shot': {
        if(variant==='bomb')this.note(47,.23,.091,0,'triangle',.28);
        if(variant==='lens')this.note(82,.19,.037,0,'sine',.4);
        if(variant==='kelp')this.note(67,.23,.038,0,'sine',1.58);
        if(variant==='dart')this.note(72,.084,.027,0,'triangle',.35);
        if(variant==='arc') {this.note(86,.092,.029,0,'triangle',.49);this.note(79,.076,.019,.028,'sine',1.5)}
        if(variant==='ember')this.note(57,.21,.056,0,'triangle',.55);
        break;
      }
      case 'ring':
        for(const [n,v] of [[62,.20],[74,.1],[81,.052],[87.5,.035],[93,.021]])this.note(n,2.48,v);
        break;
      case 'rest':notes([67,71,74]);break;
      case 'won':notes([62,69,74,77,81,86],.104,.98,.13);this.note(50,2,.145,.38);break;
      case 'chorus':
        [77,76,74,69,70,74,77,81,79,76,74,86].forEach((n,i)=>this.note(n,1.52,.078,.86+i*.157));
        [50,57,62,66].forEach(n=>this.note(n,2,.079,2.59));
        break;
      case 'lost':notes([65,62,57,50],.145,1.09,.12);break;
    }
  }
  music(running) {
    if(!this.ctx||!this.prefs.music||this.prefs.muted||!running||document.hidden)return;
    const now=this.ctx.currentTime;
    if(now<(this.next||0))return;
    const bar=bars[Math.floor(this.beat/8)%bars.length],i=this.beat%8;
    this.note(bar[i],i===0?2.14:1.0,i===0?.061:.028,0,i%2?'sine':'triangle');
    if(!i)this.note(bar[0]+12,2.6,.021);
    if(i===2||i===5)this.note(bar[i]-12,1.6,.025,.18);
    this.beat++;
    this.next=now+.39;
  }
}

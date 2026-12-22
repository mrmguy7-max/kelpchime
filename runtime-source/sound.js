import {Chimes,score} from './chimes.js';
import {trackURL} from './artwork.js';

// One decoded arrangement at a time, with a separate cursor per stable map ID.
export class Sound {
 constructor(prefs){
   this.prefs=prefs;this.chimes=new Chimes();this.track=null;this.running=false;
   this.offsets=Object.create(null);this.loadId=0;this.voices=[];this.paused=false
 }
 wake(){
   if(this.prefs.muted||document.hidden)return;
   try{
     if(!this.ctx){
      const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return;
      const ctx=this.ctx=new Audio();
      this.master=ctx.createGain();this.fx=ctx.createGain();this.bed=ctx.createGain();
      const limit=ctx.createDynamicsCompressor();
      limit.threshold.value=-8;limit.knee.value=8;limit.ratio.value=9;limit.attack.value=.003;
      this.fx.connect(this.master);this.bed.connect(this.master);this.master.connect(limit);limit.connect(ctx.destination);
      this.bed.gain.value=0;this.master.gain.value=0;
     }
     if(this.ctx.state!=='running')this.ctx.resume().catch(()=>{});
     this.levels()
   }catch{this.disabled=true}
 }
 set(node,value,d=.023){
  if(!node||this.disabled)return;
  const now=this.ctx.currentTime;
  node.gain.cancelScheduledValues(now);node.gain.setTargetAtTime(value,now,d)
 }
 levels(){
  const p=this.prefs;if(!this.ctx||this.disabled)return;
  this.set(this.master,p.muted||document.hidden?0:.86);
  this.set(this.fx,p.sfxVolume/100);
  this.set(this.bed,p.music&&this.running?p.musicVolume/135:0,.08);
  if(!p.music||p.muted){this.running=false;this.stopTrack()}
 }
 hush(){
   if(!this.ctx||this.disabled)return;
   this.running=false;this.stopTrack();this.set(this.master,0,.007);
   for(const v of this.voices)try{v.osc.stop()}catch{}
   this.voices=[];this.chimes.reset();
   this.ctx.suspend().catch(()=>{})
 }
 stopTrack(){
  const song=this.song;if(!song)return;
  const i=song.track.id;
  this.offsets[i]=((this.offsets[i]||0)+this.ctx.currentTime-song.begin)%song.buffer.duration;
  song.source.stop();song.source.disconnect();this.song=null
 }
 async load(i){
   const token=++this.loadId;
   this.busy=i;
   try{
    const res=await fetch(trackURL(i));
    if(!res.ok)throw Error('Missing audio');
    const buffer=await this.ctx.decodeAudioData(await res.arrayBuffer());
    if(token!==this.loadId||!this.running||this.track?.source!==i)return;
    this.buffer=buffer;this.decoded=i;this.failed=-1;
   }catch{
    if(token===this.loadId&&this.running&&this.track?.source===i){this.failed=i;this.onError?.(i)}
   }finally{
    if(token===this.loadId){this.busy=null;this.music(this.running,this.track)}
   }
 }
 music(running,track=this.track){
   const active=!!(running&&track?.source&&!this.prefs.muted&&this.prefs.music&&!document.hidden&&this.ctx&&!this.disabled);
   if(active!==this.running||track!==this.track){
    if(track!==this.track||!active)this.stopTrack();
    this.running=active;this.track=track;
    this.levels()
   }
   const path=track?.source;
   if(!active||this.song||this.busy===path||this.failed===path)return;
   if(this.decoded!==path)return void this.load(path);
   const source=this.ctx.createBufferSource();source.buffer=this.buffer;source.loop=true;
   source.connect(this.bed);source.start(0,this.offsets[track.id]||0);
   this.song={source,buffer:this.buffer,track,region:track.palette,begin:this.ctx.currentTime};
   this.set(this.bed,this.prefs.musicVolume/135,.14)
 }
 play(key){
   const c=this.ctx,p=this.prefs;
   if(!c||this.disabled||p.muted||p.sfxVolume===0||document.hidden)return;
   const now=c.currentTime;
   if(!this.chimes.allow(key,now))return;
   this.voices=this.voices.filter(v=>v.end>now);
   if(this.chimes.evicted!==null){
    for(const v of this.voices){
     if(v.group!==this.chimes.evicted)continue;
     v.env.gain.cancelScheduledValues(now);v.env.gain.setTargetAtTime(.00001,now,.003);
     v.osc.stop(now+.014);v.end=now+.014
    }
   }
   for(const v of score(c,this.fx,key,now)){v.group=this.chimes.serial;this.voices.push(v)}
   if(this.running&&['ring','keeperRing','leak','crack','won','complete','lost'].includes(key)){
    this.set(this.bed,p.musicVolume/390,.018);
    this.bed.gain.setTargetAtTime(p.musicVolume/135,now+.36,.29)
   }
 }
 event(e){
   if(e.charge||e.home)return;
   if(e.kind==='surge'){if(e.changes.length)this.play('ram');return}
   this.play(e.kind==='ring'&&this.bellSkin==='keeper-bell'?'keeperRing':e.kind==='crest'?'keel':e.kind==='shot'?e.type:e.kind)
 }
}

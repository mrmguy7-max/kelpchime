import {trophyTrial} from './trophy-challenge.private.js';
import {playerStorage,trophyProjection} from './trophy-projection.private.js';
import {levels,levelFor} from './levels.js';
import {difficulties,types} from './catalog.js';
import {journey} from './navigation.js';
import {normalScore} from './scores.js';
import {Game} from './game.js';
import {icon,statusAmount} from './icons.js';
import {minor,receipt,topOfSheet} from './panels.js';

const reef=levels[8];
export const presets=Object.freeze([
  {key:'opening',label:'Campaign drill',name:'Lace Reef opening',wave:1,bank:reef.bank,hint:'Gate A · Normal campaign budget'},
  {key:'armor',label:'Experiment',name:'Armored escort',wave:12,bank:5000,hint:'A + B · Ironclaws, Pearlbacks and Menders'},
  {key:'swarm',label:'Experiment',name:'Swarm under pressure',wave:17,bank:5000,hint:'A + B · Fast schools and splitting Jellypods'}
].map(Object.freeze));
const rescue=Object.freeze({key:'rescue',label:'Rescue Watch',wave:5,name:'Breakwater Mouth',advice:Object.freeze([
  'Cover the marked route from Gate B to the right Bell.',
  'Flicks rush in from Gate B. Jellypods split at Gate A.'
])});
// A completed drill may never start the following campaign wave, even
// if a future result screen leaves its controls reachable.
class Drill extends Game {
  start(){return this.s.wave<this.side.wave&&super.start()}
}
export function makePracticeGame(preset,emit){
  if(!presets.includes(preset))throw new RangeError('Unknown practice preset');
  const g=new Drill(reef.id,emit,'classic',{revision:1});
  g.side=preset;
  g.s.wave=preset.wave-1;g.s.money=preset.bank;
  return g;
}

const baseSetup=Object.freeze({id:journey[0],difficulty:'classic',wave:1,free:false});
const sandboxLevel=({id,difficulty,free})=>journey.includes(id)&&Object.hasOwn(difficulties,difficulty)
 ?levelFor(id,difficulty,normalScore(difficulty),free,1):null;
export function clampSandbox(config=baseSetup){
 const wave=Number.isInteger(config.wave)?config.wave:1,l=sandboxLevel(config);
 return l?{id:config.id,difficulty:config.difficulty,wave:Math.min(l.waves.length,Math.max(1,wave)),free:!!config.free}:{...baseSetup}
}
class Sandbox extends Drill {
 get open(){return types}
}
export function sandboxPractice(config,emit,store=playerStorage()){
 if(!config||!trophyProjection(store).unlocks.practice)return;
 const {id,difficulty,wave,free}=clampSandbox(config);
 const g=new Sandbox(id,emit,difficulty,{revision:normalScore(difficulty),free});
 const mode=free?'Freeplay wave ':'Wave ';
 g.side={key:'sandbox',label:'Practice Sandbox',sandbox:true,wave,name:g.level.name,
   mode,config:{id,difficulty,wave,free},hint:'All towers. Free builds and upgrades. No stars.'};
 g.s.wave=wave-1;g.s.money=0;
 return g
}
const option=(value,title,selected)=>`<option value="${value}" ${selected?'selected':''}>${title}</option>`;
export function sandboxWaveChoices(draft){
 return [false,true].map(free=>{
  const tag=free?'Freeplay':'Campaign';
  const l=sandboxLevel({...draft,free});
  return `<optgroup label="${tag}">${l.waves.map((_,i)=>option((free?'f':'')+(i+1),
    (free?'Freeplay wave ':'Wave ')+(i+1),draft.free===free&&draft.wave===i+1)).join('')}</optgroup>`
 }).join('')
}

// Watch the actual gate each swimmer used, including Jellypod children. Keep
// the tally outside Game.s so no new fields enter the campaign save format.
class Rescue extends Game {
  start(){
    if(this.s.wave>=6||!super.start())return false;
    this.gates=[{stops:0,leaks:0},{stops:0,leaks:0}];
    return true
  }
  resolve(e){
    const {kills,leaks}=this.s,n=leaks.length;
    super.resolve(e);
    this.gates[e.lane].stops+=this.s.kills-kills;
    this.gates[e.lane].leaks+=leaks.length-n
  }
}
export function rescueWatch(emit=()=>{}){
  // An authored reserve buys two western towers. Play the real preceding
  // wave silently so their age, refund rights and post-wave state are exact.
  const g=new Rescue(19,undefined,'surge',{revision:1});
  g.s.money=476;g.s.wave=3;
  g.build(0,'lens');g.upgrade(0,0);
  g.build(2,'bomb');g.upgrade(2,0);g.upgrade(2,0);
  g.start();
  while(g.s.mode==='sail'&&g.s.tick<6000)g.step();
  if(g.s.wave!==4||g.s.life!==3||g.s.money!==130)throw Error('Invalid rescue opening');
  g.side=rescue;
  g.before=g.s.kills;
  g.emit=emit;
  return g
}

// Only accessible preferences and audio choices carry in. All edits here
// expire on exit. This object has no storage adapter or campaign ledger.
export function practiceBook(settings={},challenge=false,trial=null){
  const prefs={muted:false,music:true,contrast:false,speed:1,pauseEdit:true,still:false,
    musicVolume:42,sfxVolume:70,reduced:false,...settings,autoNext:false};
  return {
    side:true,current:trial?.s.id??(challenge?19:reef.id),difficulty:trial?.s.difficulty??(challenge?'surge':'classic'),
    prefs,chart:{receipt:null},checkpoint:()=>false,save:()=>false,finish:()=>false
  }
}
export function exercise(key,emit,store=playerStorage()){
  if(typeof key==='string'&&key.startsWith('reward:'))return trophyTrial(key,emit,store);
  const p=key==='rescue'?rescue:presets.find(p=>p.key===key);
  if(!p||!trophyProjection(store).unlocks[p===rescue?'rescue':'practice'])return;
  return p===rescue?rescueWatch(emit):makePracticeGame(p,emit)
}

const tile=p=>`<button type="button" class="choice" data-do="drill" data-key="${p.key}">
  <span><b>${p.name}</b><strong>${p.label} · W${p.wave} · ${p.bank.toLocaleString('en-US')} shells</strong>
  <small>${p.hint}</small></span>${icon('next')}</button>`;
const action=(key,label)=>'<button class="primary" data-do="'+key+'">'+label+'</button>';
const exit=()=>minor('home','home','Return to campaign');
const startPractice=()=>minor('exercises','left','Practice menu');
export function practiceMenu(config){
  const draft=clampSandbox(config);
  return topOfSheet('Practice','Unranked')+`<section class="inset stack drills">
    <h3>Sandbox</h3><p>Try all 16 towers, including Leviathan Keel, on any island. Builds and upgrades are free. Practice one wave at a time without earning stars or changing campaign saves.</p>
    <div class="sandboxFields">
      <label>Island <select id="sandboxIsland">${journey.map(i=>option(i,levels[i].ordinal+' · '+levels[i].name,draft.id===i)).join('')}</select></label>
      <label>Difficulty <select id="sandboxDifficulty">${Object.entries(difficulties).map(([key,v])=>option(key,v.name,draft.difficulty===key)).join('')}</select></label>
      <label>Wave <select id="sandboxWave">${sandboxWaveChoices(draft)}</select></label>
    </div>${action('sandboxStart','Plan selected wave')}
    <h3>Guided Lace Reef drills</h3><p>Try the island's standard towers and set budgets.</p>${presets.map(tile).join('')}
    ${minor('dismiss','left','Return to campaign')}</section>`
}
export function rescueBrief(){
  return topOfSheet('Rescue Watch','Breakwater Mouth · Surge')+`<section class="inset stack drills">
    <div class="statusline"><b>${icon('heart')} 3 hearts</b>${statusAmount('shell',130,'shells')}<b>2 waves</b></div>
    <p>Save both bell towers through waves 5 and 6. Take your time. Each wave starts on your tap.</p>
    <div class="dispatch"><strong>East · Gate B is exposed</strong>
    <p>Three Flicks slipped past. ${rescue.advice[0]} A tight school comes first, then a Flick rush.</p></div>
    <p><b>West · Gate A</b> has a Prism and a Mortar. Ironclaws arrive first, then Jellypods that split. Selling returns 70%.</p>
    <small class="note">A separate challenge. No saves or campaign rewards.</small>
    ${action('takeWatch','Plan the rescue')}${minor('dismiss','left','Return to campaign')}</section>`
}
export function sidePause(g){
  return topOfSheet('Paused',g.side.label+' · '+g.rules.name)+`<section class="inset stack">
    <div class="statusline"><span>${g.side.mode||'Wave '}${g.s.wave+1}</span>${statusAmount('heart',g.s.life,'hearts')}${g.side.sandbox?'<b>Free builds</b>':statusAmount('shell',g.s.money,'shells')}</div>
    ${action('resume','Resume')}
    ${minor('forecast','wave','Watch rules and wave forecast')}
    <div class="twocol">${minor('guide','book','Field guide')}${minor('settings','options','Settings')}</div>
    ${minor('reset','restart',g.side.reward||g.side.master?'Reset watch':g.gates?'Reset rescue':'Reset practice')}
    <small class="note">Leaving ends this attempt. No campaign progress is affected.</small>
    ${(g.gates||g.side.reward||g.side.master)?'':startPractice()}${exit()}</section>`
}
export function sideReport(g){
  const s=g.s,fail=s.mode==='lost',wave=fail?s.wave+1:s.receipt.wave;
  const next=s.mode==='plan'&&(g.gates&&wave===5||g.side.master&&wave<g.side.wave);
  const label=g.side.reward||g.side.master?g.side.label:g.gates?'Rescue Watch':'Practice';
  const title=fail?'Bell tower breached':next?'Wave '+wave+' defended':g.gates?'Both towers saved':g.side.master?'Master’s Watch cleared':g.side.reward?'Unranked watch cleared':'Practice wave cleared';
  const gates=g.gates?.map(({stops,leaks},i)=>
    '<p><b>'+['A · West','B · East'][i]+'</b> · '+stops+' stopped · '+leaks+' escaped</p>').join('');
  const itemize=!fail&&g.side.master&&g.level.interest;
  const lines=g.side.sandbox?'<p>Try another setup or choose a different wave.</p>':
    itemize?receipt(s.receipt,'Wave '+wave):'<p>'+(fail?'No clear pay. Reset to try a new defense.':
    'Bounties +'+s.receipt.bounty+' · Clear pay +'+s.receipt.award)+'</p>';
  return topOfSheet(title,label+' · '+(g.side.mode||'Wave ')+wave,next?'dismiss':null)+`<section class="inset stack drills">
    <div class="statusline"><span>${s.kills-(g.before||0)} stopped</span>${statusAmount('heart',s.life,'hearts')}${g.side.sandbox?'<b>Free builds</b>':itemize?'':statusAmount('shell',s.money,'shells')}</div>
    ${gates?'<div class="dispatch"><strong>This wave</strong>'+gates+'</div>':''}
    ${lines}
    ${g.badgeResult==='earned'||g.badgeResult==='kept'?'<p role="status" class="note">'+g.side.label+' completion badge '+(g.badgeResult==='earned'?'earned.':'already earned.')+'</p>':g.badgeResult==='changed'?'<p class="note">Progress changed. No completion badge was recorded.</p>':g.badgeResult==='unsaved'?'<p class="note">The completion badge could not be saved.</p><button class="minor" data-do="retryBadge">Retry saving badge</button>':''}
    ${next?'<p>'+(g.gates?rescue.advice[1]:'Keep your towers and shells. Start the next wave when ready.')+'</p>'+action('dismiss','Plan wave '+(wave+1)):
      '<small class="note">'+(g.side.reward?'Completion badges save separately. No campaign stars or progress change.':'No campaign rewards or changes to campaign saves.')+'</small>'+action('reset',g.gates?'Try the rescue again':g.side.master?'Replay this challenge':'Try the same wave')}
    ${(g.gates||g.side.reward||g.side.master)?'':startPractice()}${exit()}</section>`
}

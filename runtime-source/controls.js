import {gear,beasts,HZ,linked,directed,partners} from './catalog.js';
import {newBosses} from './bosses.js';
import {rank,branchOf,letter,stats,titleOf,invested,priorityOf} from './game.js';
import {number,coin,icon,sprite} from './icons.js';
import {reach,autoRam,ramTrailMask} from './tactics.js';
import {preview} from './board.js';

import {keelBuy,keelOutlets,keelChoices,keelChoiceIndex,keelDelay,keelPower,keelMatches,keelRestriction,keelReason,pressureQuote,keelPressureBlock} from './keel.js';
import {loomContacts,loomUpgrade} from './loom-preview.js';
import {loomDraftView} from './loom-controller.js';
import {currentLoomQuote} from './loom-experiment.js';
import {control,minor,price,autoChoice} from './panels.js';

// Placement notices describe initial reach, never purchase eligibility or a hit guarantee.
const placementDistances=new WeakMap();
function routeDistances(level,i) {
 let distances=placementDistances.get(level);
 if(!distances)placementDistances.set(level,distances=[]);
 return distances[i]??=level.routes.map(({samples})=>{
  const p=level.pads[i];let best=Infinity;
  for(const q of samples)best=Math.min(best,(p.x-q.x)**2+(p.y-q.y)**2);
  return best
 })
}
function outletStatus(g,i,t) {
 const paths=keelOutlets(g,i,t),groups=paths.map(p=>p.lanes.map(letter).join('+'));
 return {paths,count:groups.length?groups.length+' outlet'+(groups.length>1?'s':''):'No active outlet',gates:groups.join(' / ')}
}
function keelNote(g,paths){
 const open=g.wave.lanes,quiet=g.level.routes.flatMap((_,i)=>open.includes(i)?[]:[letter(i)]);
 const unserved=open.filter(i=>!paths.some(p=>p.lanes.includes(i))).map(letter);
 const names=a=>a.join('+');
 return (paths.length?'Arrows show crest travel, not swimmer push.':'No reachable channel this wave.')+
  (unserved.length&&paths.length?' Not covered: '+names(unserved)+'.':'')+
  (quiet.length?' Not scheduled: '+names(quiet)+'.':'')
}
export function placementNotice(g,{i,t,type,aim,legal}) {
 if(!legal)return '';
 if(type==='keel'){
  const {count,gates}=outletStatus(g,i,t);
  return gates?count+' · '+gates:count
 }
 const scheduled=g.wave.lanes;
 if(type==='loom')return aim?.crossings.some(q=>scheduled.includes(q.lane))?'':'No scheduled crossing at this post.';
 if(type==='urchin')return aim&&scheduled.includes(aim.lane)?'':'Trap gate not in this wave forecast.';
 if(type==='ram')return ramWarning(g,t,i);
 const relay=partners.includes(type);
 if(!relay&&type!=='kelp'&&type!=='kiln')return '';
 const d=routeDistances(g.level,i),limit=a=>reach(g.level,a)**2,r=limit(stats(t));
 if(scheduled.some(lane=>d[lane]<=r))return '';
 if(d.some(q=>q<=r))return 'No scheduled lane in '+(relay?'direct ':'')+'reach.';
 const next=gear[type].levels.findIndex((a,n)=>n>t.grade&&
  (t.grade<2||n%2===t.grade%2)&&d.some(q=>q<=limit(a)));
 const hint=next<0?'':' Rank '+['I','II','III','IV'][rank({grade:next})-1]+' can reach.';
 return 'No '+(relay?'direct ':'')+'route in reach.'+hint
}

function cancelAuto(seconds,editorWave,held){
  const left=`<span id="autoLeft">${seconds}</span>s`;
  if(editorWave)return `<button class="minor stopAuto" data-do="stopAuto"><span>Wave ${editorWave} ${held?'on hold':seconds?'in '+left:'next'}</span>Cancel auto-start</button>`;
  if(!seconds)return '<button data-do="stopAuto" class="primary stopAuto">Cancel auto-start</button>';
  return `<button data-do="stopAuto" class="primary stopAuto">${icon('close')}Cancel<span class="sr"> auto-start in </span> <span>${left}</span></button>`
}
export function hud(g,prefs,editorSeconds=null,held=false) {
  const s=g.s,l=g.level;
  const heading=editorSeconds!==null?cancelAuto(editorSeconds,s.wave+1,held):`<span class="kicker">${s.free?'Freeplay':l.fixture?'Test':g.rules.name} ${number(l.ordinal)} · <span class="waveOrdinal">Wave ${s.wave+1}/${l.waves.length}</span></span>
    <h2${l.name.length>=15?' class="longTitle"':''}>${l.name}</h2>`;
  return `<div class="heading">${heading}<span class="bossReadout" hidden><b></b><small class="bossTell" hidden></small></span></div>
    <div class="assets">
      <span class="life" aria-label="${s.life} ${s.life===1?'heart':'hearts'}">${icon('heart')}<b id="life">${s.life}</b></span>
      <span class="wallet" aria-label="${g.side?.sandbox?'Free builds in Practice':s.money+' shells'}">${g.side?.sandbox?'<b>Free builds</b><span id="wallet" hidden>'+s.money+'</span>':icon('shell')+'<b id="wallet">'+s.money+'</b>'}</span>
    </div>
    <button type="button" class="round hudForecast" data-do="forecast" aria-haspopup="dialog" aria-controls="sheet" aria-label="Wave forecast and tactical tips" hidden>${icon('info')}<small>Forecast</small></button>
    ${control('pause','pause','Pause game')}`;
}
export function situation(g,sel,prefs) {
  const s=g.s,l=g.level,building=sel.type||sel.index!=null;
  let label=l.fixture?'Private layout test':l.scene.painting?l.scene.title:'Survey art';
  let text=s.wave===0&&s.mode==='plan'&&l.intro?l.intro:l.tip;
  if(!l.id&&!s.wave&&s.mode==='plan'&&s.towers.some(Boolean)) text='Start the wave. Use Ring Bell to push swimmers back.';
  if(g.side){
    label=g.side.label+' · '+g.rules.name;
    text=g.gates?g.side.advice[s.wave===4?0:1]:(g.side.hint||l.tip);
  }
  if(s.mode==='sail') {
    const profile=g.wave.queue.find(q=>Object.hasOwn(newBosses,q.kind));
    text=g.noBell?'Bell disabled. '+(prefs.pauseEdit?'Tap a site to pause and build.':'The wave keeps moving while you edit.'):
      profile?newBosses[profile.kind].info:g.wave.queue.some(q=>q.kind==='w')?'The shell cracks twice. Each crack brings escorts and recharges Ring Bell.':
      'Use Ring Bell '+(g.peals>1?'twice':'once')+' this wave to push every swimmer back. '+(prefs.pauseEdit?'Tap a site to pause and build.':'The wave keeps moving while you edit.');
    label='Wave in progress';
  }
  if(building) {
    const t=s.towers[sel.index];
    const type=t?.type||sel.type;
    if(!type)return '<span class="kicker">Site '+(sel.index+1)+'</span>Choose which tower to build.';
    label=t?titleOf(t)+' · Rank '+rank(t):gear[type].name+' · '+gear[type].tag;
    text=t?.grade>=2?gear[type].notes[branchOf(t)]:gear[type].info;
    if(t?.grade>=4) {
      const total=invested(t),back=g.refund(sel.index);
      label=gear[type].name+' · Mastered';
      text=g.side?.sandbox?'Free to replace in Practice.':total+' shells invested. '+(g.freeRefit?'Full refunds until the wave starts.':
        back===total?'Sell before launch for a full refund.':'Sell now to recover '+back+' shells.');
    }
  }
  if(sel.type==='keel'&&g.s.towers.some(t=>t?.type==='keel'))text='Only one Leviathan Keel at a time.';
  if(sel.type==='keel'&&s.mode==='sail')text='Build or upgrade the Keel between waves.';
  return `<div class="kicker">${label}</div><p>${text}</p>`;
}
export function waveForecast(g) {
  const s=g.s,l=g.level,w=g.wave,counts={};
  for(let q of w.queue)counts[q.kind]=(counts[q.kind]||0)+1;
  const label=Object.entries(counts).map(([k,n])=>n+' '+beasts[k].name).join(', ');
  const active=s.mode==='sail';
  const lanes=w.lanes.map(letter).join('+');
  const head=g.side?g.noBell?'Bell disabled':'Watch rules':active?'In water':w.alert||w.name;
  return `<button type="button" class="forecast${g.side?' watchRules':''}" data-do="forecast" title="${g.side?'Watch rules · ':''}Wave ${s.wave+1} · ${w.name}" aria-describedby="wave-details">
    <span class="forecastKey">${g.side?'Rules':'Forecast'}</span><span class="gates">${lanes}</span><span class="inlineTip"></span>
    <span class="waveName">${head}</span><span class="queueSize">${w.queue.length} swimmers</span>
    <span class="swimmers">${active?'<span id="count"></span>':Object.entries(counts).map(([k,n])=>`<span>${sprite(k)}${n}</span>`).join('')}</span>${icon('info')}
    ${active?'<i id="progress"></i>':''}
    </button><span id="wave-details" hidden>Wave ${s.wave+1} forecast. Gates ${lanes}. ${label}</span>`;
}
export function summary(t,g,i,note=false){
 const a=stats(t),pace=g.reloadScale(i),gold=pace<1;
 const period=(Math.round(a.delay*pace)/HZ).toFixed(2);
 const extra=a.shots?'×'+a.shots:a.links?'×'+a.links:a.burn?' + burn':' hit';
 let hit=({buoy:'Relay',chorus:'Echo',urchin:a.spots+' traps',well:a.power+'/100',kiln:'Pressure',loom:a.power+' cut',shoal:a.visits+' visits'})[t.type]||a.power+extra;
 if(t.type==='keel'){
  if(note)return keelPower(g,t)+' damage · '+a.cap+' per crest';
  const {paths}=outletStatus(g,i,t),d=keelDelay(g,t)/HZ,detail=paths.map((q,j)=>(j+1)+' · Gate '+q.lanes.map(letter).join('+')).join(' / ');
  return `<span class="stats keelStats" id="keelCoverage">${i==null?'One at a time':detail||'No active channel'}<small>${a.cap} hits per crest · ${d.toFixed(2)}s recovery</small>${t.uid?'<small class="keelNote">'+keelNote(g,paths)+'</small>':''}</span>`;
 }
 let rest=t.type==='loom'?'':t.type==='urchin'?' · '+a.stock+' stock':' · '+period+'s';
 if(note)return hit+' · '+Math.round(reach(g.level,a))+' reach';
 return `<span class="stats">${hit} · ${Math.round(reach(g.level,a))} reach${rest}${gold?' ★':pace>1&&t.type!=='loom'?' ▼':''}</span>`
}
function loomSummary(g,t,i) {
 const a=stats(t),aim=g.bearing(i,t),n=g.options(i,t).length;
 if(t.loomV1){
  const q=currentLoomQuote(g,i,t),w=q?.points.length??0,c=q?.hits.length??0;
  return `<span class="stats loomStats">${a.power} base cut · ${w} ${w===1?'wire':'wires'}<small>${c} ${c===1?'route contact':'route contacts'}</small></span>`;
 }
 const marks=loomContacts(g.level,aim,a.strands),cuts=aim?.crossings.length??0;
 const follow=marks.flatMap(q=>q.members).filter(x=>x.kind==='follow').length;
 const legend=marks.some(m=>m.label.endsWith('*'))?'# Cut · + Next · * Both':follow?'Cut # · + Follow-up':'Numbers mark the cuts';
 const info=cuts+' '+(cuts===1?'crossing':'crossings')+(follow?' and '+follow+' possible follow-ups':'')+' on one tether';
 return `<span class="stats loomStats">${a.power} base cut · ${n} ${n===1?'post':'posts'}<small>${legend}</small><span id="loomCoverage" class="sr">${info}.</span></span>`;
}
function loomMastery(g,t,i,branch) {
 const next=4+branch,{added}=loomUpgrade(g,i,t,next),after=stats({...t,grade:next});
 if(t.loomV1)return `${after.power} base cut · ${branch?'Both wires slow swimmers at each cut.':'Single wire slices heavily armored swimmers.'}`;
 return `${stats(t).power}→${after.power} base cut · ${branch?'Adds a slow':'60% extra on heavy swimmers'}<br>${added?('+'+added+' '+(added===1?'post':'posts')+' here'):'No new posts here'}`;
}
function turnControl(g,t,i) {
 const q=g.bearing(i,t),list=g.options(i,t);
 const k=t.type;
 if(k==='ram'&&g.level.reefTrial)return '<span class="passive">Auto-aim</span>';
 if(k==='ram'&&q&&autoRam(g,t))return '<button class="minor" data-do="point" aria-label="Tide Ram auto-aim. Set a fixed direction">Auto-aim</button>';
 if(k==='ram'&&q){
  const ctr=g.level.pads[i];
  const degrees=q?Math.round((Math.atan2(q.end.y-ctr.y,q.end.x-ctr.x)*180/Math.PI+450)%360):0;
  return `<button class="minor" data-do="point" aria-label="${degrees}° · Set Tide Ram direction">${icon('aim')}${degrees}°</button>`
 }
 if(linked.includes(k)||directed.includes(k)) {
   if(!q)return `<span class="passive">${linked.includes(k)?'No link':'Out of reach'}</span>`;
   const label=linked.includes(k)?'Link '+(q.key+1):q.label;
   if(k==='loom'){
    const detail=g.s.towers[i]!==t?'': ' aria-describedby="loomCoverage"';
    const name=(list.some(p=>p.key===q.key)?'':'Saved ')+label,change=list.some(p=>p.key!==q.key);
    return `<button class="minor" data-do="turn" aria-label="${name} · ${q.crossings.length} ${q.crossings.length===1?'crossing':'crossings'} · ${change?'Change post':'Only available post'}"${detail} ${change?'':'disabled'}>${icon('aim')}${name}</button>`
   }
   return `<button class="minor" data-do="turn" aria-label="${label} · ${list.length>1?'Change':'Selected'} target, ${q.label}" ${list.length<2?'disabled':''}>${icon('aim')}${label}</button>`
 }
 return '';
}
const aimNotes={
 First:'Shortest route left to its Bell.',
 Strong:'Highest max health; then First.',
 Hunt:'Menders first; then First.',
 Last:'Most route left to its Bell.',
 Weak:'Lowest current health; then First.'
};
const targetCopy=(kind,value,note='')=>'<span class="targetCopy"><small>Targeting · '+kind+'</small> <b data-target-value>'+value+'</b>'+
 (note?' <span id="targetNote">'+note+'</span>':'')+'</span>';
function targetRow(kind,value,note,key,label){
 const copy=targetCopy(kind,value,note);
 // Use the visible wording as the button's native name, including the action.
 return key?'<button type="button" class="targeting minor targetCycle" data-do="'+key+'">'+copy+
  ' <span class="targetAction">'+label+' <span aria-hidden="true">›</span></span></button>':
  '<div class="targeting targetRead">'+copy+'</div>'
}
function ramDegrees(g,t,i){
 const p=g.bearing(i,t)?.end??g.level.pads[i],ctr=g.level.pads[i];
 return t.azimuth??Math.round((Math.atan2(p.y-ctr.y,p.x-ctr.x)*180/Math.PI+450)%360)%360
}
function ramWarning(g,t,i){
 const mask=ramTrailMask(g,i,t);
 if(mask===null||g.wave.lanes.some(lane=>mask&(1<<lane)))return '';
 if(!mask)return 'No trail in this direction.';
 const gates=g.level.routes.flatMap((_,i)=>mask&(1<<i)?[letter(i)]:[]);
 return (gates.length===1?'Gate '+gates[0]+' is quiet this wave':'Quiet gates this wave: '+gates.join(' + '))+'.'
}
export function ramDialNote(g,t,i){
 const warning=ramWarning(g,t,i);
 return {warning:!!warning,text:warning||(!t?.uid?'Preview until Build.':autoRam(g,t)?'Auto until you choose.':'Fixed · applies live.')+' 0° is up.'}
}
function placedTarget(g,t,i){
 const type=t.type;
 if(type==='ram'){
  const hint='Tracks swimmers to valid intercepts.';
  if(g.level.reefTrial||!g.bearing(i,t))return targetRow('Aiming mode','Auto · Intercept',hint);
  if(autoRam(g,t))return targetRow('Aiming mode','Auto · Intercept',hint,'point','Set fixed');
  const warning=ramWarning(g,t,i);
  return '<div class="targeting targetRam">'+targetCopy('Aiming mode','Fixed · '+ramDegrees(g,t,i)+'°',warning?'':'Holds its direction.')+
   '<span>'+minor('trackRam','aim','Auto')+'<button class="minor" data-do="point">Adjust direction</button></span>'+
   (warning?'<span id="targetNote" class="ramTrailWarn">'+warning+'</span>':'')+'</div>'
 }
 if(type==='keel'){
  const {count,gates}=outletStatus(g,i,t),planning=g.s.mode==='plan',choices=planning?keelChoices(g,i,t):[],idx=planning?keelChoiceIndex(g,i,t):-1;
  const q=t.keelAim,preferred=q?'Gate '+letter(q.lane)+' · '+Math.round(100*q.point/g.level.routes[q.lane].length)+'%':'';
  const fallback=q&&(planning?idx<0:!keelOutlets(g,i,t).some(p=>keelMatches(p,q)));
  const value=q?preferred:count+(gates?' · Gates '+gates:'');
  const note=fallback?'Unavailable; Auto this wave.':q?(planning?'Along route · '+count:'Changes between waves.'):planning?'Updates each wave.':'Locked this wave.';
  return '<div class="keelDuty">'+targetRow(q?'Manual':'Auto',value,note,planning&&(choices.length>1||choices.length&&g.level.routes.length>1||q)?'turn':null,'Cycle')+'</div>'
 }

 if(type==='kelp'||type==='kiln'){
  const note=placementNotice(g,{i,t,type,legal:true});
  return targetRow('Automatic',type==='kelp'?'Area pulse':'Pressure vent',note||(type==='kelp'?'Slows swimmers in its radius.':'Charges and vents in reach.'))
 }
 if(linked.includes(type)||type==='loom'||type==='urchin'){
  const q=g.bearing(i,t),list=g.options(i,t),cycle=q&&list.some(p=>p.key!==q.key);
  const choices=q?(list.filter(p=>p.key!==q.key).length):0;
  const alternatives=choices?choices+' other '+(choices===1?'choice.':'choices.'):'No other legal choice.';
  if(type==='loom'){
   if(t.loomV1)return targetRow('Tether',t.loomV1.points.length+' custom '+(t.loomV1.points.length===1?'anchor':'anchors'),g.s.mode==='plan'?'Cycle or tap bank.':'Move between waves.',g.s.mode==='plan'?'loomMove':null,'Anchors');
   const set=g.loomExperiment&&g.s.mode==='plan'?'<button class="minor loomOpen" data-do="loomMove">Set anchor</button>':'';
   if(!q)return targetRow('Tether','No post in reach','Needs an anchor across the route.')+set;
   const n=q.crossings.length,post=(list.some(p=>p.key===q.key)?'':'Saved ')+q.label;
   return targetRow('Tether',post+' · '+n+(n===1?' cut':' cuts'),alternatives,cycle?'turn':null,'Cycle')+set
  }
  if(type==='urchin'){
   const gate=q&&(/Saved/.test(q.label)?q.label:'Gate '+letter(q.lane)+' · Bend '+(q.label.match(/(\d+)$/)?.[1]??1));
   return targetRow('Trap location',gate||'No bend in reach',cycle?
    (g.s.mode==='sail'?'Clears traps and stock. Reload restarts.':'Changing bend resets traps.'):alternatives,
    cycle?'turn':null,'Cycle')
  }
  const note=type==='buoy'?'Relays its partner’s shots.':'Supports its partner’s attacks.';
  const partner=q&&g.s.towers[q.key];
  const label=partner?gear[partner.type].name+' · Site '+(q.key+1):'No partner in range';
  return targetRow('Partner link',label,partner?note+(cycle?'':' Only partner.'):note,cycle?'turn':null,'Cycle')
 }
 const aim=priorityOf(t);
 return targetRow('Automatic',aim,aimNotes[aim],'aim','Next')
}
function compassView(g,t,i){
 const d=ramDegrees(g,t,i),note=ramDialNote(g,t,i);
 return `<div class="inspectRow"><b>Tide Ram · Direction</b><output for="azimuth" id="degrees">${d}°</output></div>
 <label class="dial"><span id="ramAimHint"${note.warning?' class="ramTrailWarn"':''} aria-live="polite">${note.text}</span><input type="range" min="0" max="360" step="1" value="${d}" id="azimuth" aria-label="Tap or drag to aim. 0° points up. Direction in degrees" aria-describedby="ramAimHint"></label>
 <div class="orders">${minor('trackRam','aim','Auto')}${minor('turn','aim','Gate')}<button class="primary" data-do="aimDone">Done</button></div>`
}
function pressureStory(q,name='Keel'){
 return 'Wave '+q.wave+' '+name+': '+q.before+' → '+(q.after||'no outlets')+'.'
}
function pressurePanel(g,i,sel){
 const q=pressureQuote(g,i,sel.pressure.branch),cash=g.s.money;
 if(!q?.zero&&!q?.lostChoice)return `<div class="pressureQuote"><b>Keel coverage changed</b><span>Review this upgrade again.</span></div><div class="orders pressureActions"><button data-do="keepPressure" class="minor">Back</button></div>`;
 const impact=q.zero?(q.safe?'Quick vent keeps coverage.':'The Keel cannot fire on that wave.'):'Selected stretch unavailable; Keel uses Auto.';
 return `<div class="pressureQuote" id="pressureTerms"><b>${pressureStory(q,'Leviathan Keel')}</b><span>${q.live?'This wave is unchanged. ':''}${impact}</span>${sel.autoCancelled?'<span>Auto-start cancelled for this wave.</span>':''}${sel.pressureRefreshed?'<b>Forecast changed. Confirm again.</b>':''}</div>
 <div class="orders pressureActions"><button data-do="keepPressure" class="minor">Keep rank ${q.name==='Reservoir'?'II':'III'}</button>${price('confirmPressure','<span>'+(sel.pressureRefreshed?'Confirm ':g.side?.sandbox?'Choose ':'Buy ')+q.name+'</span>',q.price,cash,'primary','aria-describedby="pressureTerms"')}</div>`
}
function workshop(g,t,i,sel) {
  const s=g.s,k=gear[t.type],refund=g.refund(i),cash=s.money,next=k.levels[1],full=invested(t)===refund,b=branchOf(t);
  if(sel.aiming)return compassView(g,t,i);
  if(sel.pressure)return pressurePanel(g,i,sel);
  if(sel.sell)return `<div class="inspectRow"><strong>Sell ${titleOf(t)}?</strong>${coin(refund)}</div>
    <div class="confirmSell">${sprite(t.type,t.grade)}<span>${full?'Full refund':g.rules.refund+'% of '+(t.credit?'earlier costs':'total cost')}<small>${full?'All '+refund+' shells back.':(t.credit?'New spending returned in full. ':'')+'Lose '+(invested(t)-refund)+' shells.'}${sel.autoCancelled?' Auto-start cancelled.':''}</small></span></div>
    <div class="orders">${minor('unsell','left','Keep')}<button class="primary" data-do="confirmSell">Sell for ${coin(refund)}</button></div>`;
  const target=b=>`data-id="${b}" data-uid="${t.uid}" data-grade="${t.grade}"`;
  const lock=t.type==='keel'&&s.mode!=='plan',cost=g.upgradeCost(t);
  const risk=t.type==='kiln'&&pressureQuote(g,i,1),hint=risk&&pressureStory(risk);
  const upgrade=lock?'<p class="note">Refit Keel between waves.</p>':rank(t)===1?
    price('upgrade',`${icon('arrow')}<span>Upgrade<small>${summary({...t,grade:1},g,i,true)}</small></span>`,cost,cash,'step',target(0)):
    rank(t)===2?k.branches.map((name,b)=>price('upgrade',`<span>${name}<small${b&&hint?' class="pressureHint"':''}>${b&&hint||(b&&t.type==='loom'&&g.loomExperiment?'Place two wires that cover different parts of the trail.':k.notes[b])}</small></span>`,cost,cash,'branch',target(b))).join(''):
    rank(t)===3?price('upgrade',`<span>IV · ${k.crowns[b]}<small${hint?' class="pressureHint"':''}>${hint||(t.type==='loom'?loomMastery(g,t,i,b):k.perks[b])}</small></span>`,cost,cash,'step crown',target(b)):
    `<p class="max"><b>Top rank</b><span>${k.perks[b]}</span></p>`;
  const aim=placedTarget(g,t,i),keel=t.type==='keel',loom=t.type==='loom';
  return `<div class="workshopBody placedWorkshop" role="region" aria-label="Tower details and upgrades" tabindex="0">
    <div class="workshopLead${loom?' loomLead':''}"><div class="inspectRow targetTitle"><span class="towerName">${sprite(t.type,t.grade)}<b>${titleOf(t)}</b><small>Rank ${['I','II','III','IV'][rank(t)-1]}</small></span>
      ${t.type==='loom'?loomSummary(g,t,i):t.type==='keel'?'<span class="stats">'+summary(t,g,i,true)+'</span>':summary(t,g,i)}<small class="towerTally" title="Finishing blows tracked since this update. Support can help without a defeat.">Defeats: <span data-tower-kills>${t.kills||0}</span> · Final hits since update</small></div>
    ${keel?summary(t,g,i):loom?'<div class="loomTargets">'+aim+'</div>':aim}</div>
    <div class="upgrades">${upgrade}</div></div>
    <div class="workshopFooter"><div class="workshopHints">${keel?aim:''}<small class="workshopScrollCue" aria-hidden="true">Scroll for more</small></div>
    <div class="orders tools">
      ${lock?'':`<button data-do="sell" class="minor"${g.side?.sandbox?'':' aria-label="Sell '+refund+' shells"'}>${g.side?.sandbox?'Remove':'Sell '+coin(refund)}</button>`}
      <button data-do="cancel" class="primary">Done</button>
    </div></div>`;
}
export function waveActions(g,prefs,seconds=null){
  const s=g.s;
  const launch=seconds!==null?cancelAuto(seconds):`<button class="primary" data-do="start">${icon('play')}Start wave ${s.wave+1}</button>`;
  const peal=g.noBell?'<span class="placement" data-bell-off>Bell disabled</span>':`<button class="primary peal" data-do="ring" aria-label="Ring Bell, ${s.bell} ${s.bell===1?'charge':'charges'} left. Push swimmers back." ${s.bell&&s.enemies.length?'':'disabled'}>${icon('bell')}${s.bell?'Ring Bell'+(g.peals>1?' · '+s.bell:''):'Ring Bell · 0'}</button>`;
  return `<button class="minor speed" data-do="speed" aria-label="${prefs.speed}× speed">${icon('fast')}${prefs.speed}×</button>${g.side?'<button class="minor pace" data-do="reset">'+icon('restart')+'Reset</button>':autoChoice(prefs)}${s.mode==='plan'?launch:peal}`
}
export function controls(g,sel,prefs,seconds=null) {
  const s=g.s,i=sel.index,t=s.towers[i],type=sel.type;
  if(sel.loomDraft)return {panel:loomDraftView(g,sel.loomDraft)};
  if(sel.aiming)return {panel:compassView(g,t||preview(g,sel).t,i)};
  if(t)return {panel:workshop(g,t,i,sel)};
  let title=waveForecast(g);
  if(type) {
    const k=gear[type],previewed=preview(g,sel),pace=g.reloadScale(i);
    title=`<div class="inspectRow"><b>${i==null?'Tap a + for ' + k.name:pace!==1?(pace>1?'Slow site ':'Fast site ')+(i+1):'Site '+(i+1)+' · '+k.tag}</b>${previewed&&(linked.includes(type)||directed.includes(type))?turnControl(g,previewed.t,i):summary({type,grade:0,...(type==='keel'?{keelCadenceV1:1}:{})},g,i)}</div>`;
  }
  let action,notice;
  if(i!=null&&!type)return {title,action:control('cancel','close','Cancel placement','minor closePick')};
  if(i!=null) {
    const info=gear[type],cost=g.buildCost(type),low=cost>s.money,coverage=preview(g,sel),can=coverage.legal;
    const close=control('cancel','close','Cancel placement','minor closePick');
    const set=type==='loom'&&g.loomExperiment&&s.mode==='plan'?'<button class="minor loomOpen" data-do="loomBuild">Set anchor</button>':'';
    if(!can&&set)return {title,action:close+set,notice:'No fixed post here. Set a custom anchor.'};
    if(!can)return {title,action:`${close}<span class="placement">${type==='keel'?(keelReason[keelRestriction(g)]||keelPressureBlock(g,i)||'No reachable outlet'):type==='loom'?'Needs a crossing':'No lane in reach'}</span>`};
    notice=placementNotice(g,coverage);
    action=`${close}${price('build','<span data-build>'+(low?'Need '+(cost-s.money)+' more':'Build '+info.name)+'</span>',cost,s.money,'primary',notice?'aria-describedby="placeCoverage"':'')}${set}`;
  } else if(type) {
    action=`${minor('cancel','close','Cancel')}<span class="placement">${gear[type].name} · ${gear[type].tag}</span>`;
  } else {
    action=waveActions(g,prefs,seconds)
  }
  return {title,action,notice};
}
export function quickUpdate(g,sel) {
  const s=g.s;
  const tally=document.querySelector('[data-tower-kills]'),kills=String(s.towers[sel?.index]?.kills||0);
  if(tally&&tally.textContent!==kills)tally.textContent=kills;
  const hud=document.getElementById('hud');
  if(hud.querySelector('#life').textContent!==String(s.life)){
    hud.querySelector('#life').textContent=s.life;
    hud.querySelector('.life').setAttribute('aria-label',s.life+(s.life===1?' heart':' hearts'));
  }
  if(hud.querySelector('#wallet').textContent!==String(s.money)){
    hud.querySelector('#wallet').textContent=s.money;
    if(!g.side?.sandbox)hud.querySelector('.wallet').setAttribute('aria-label',s.money+' shells');
    for(const btn of document.querySelectorAll('.pick'))btn.classList.toggle('dim',g.buildCost(btn.dataset.type)>s.money);
  }
  if(s.mode!=='sail')return;
  const remain=g.wave.queue.length-s.next;
  const count=document.getElementById('count'),bar=document.getElementById('progress');
  const creatures=s.enemies.length;
  const boss=s.enemies.find(e=>Object.hasOwn(newBosses,e.kind))||s.enemies.find(e=>beasts[e.kind].boss);
  const txt=boss?creatures+' here':creatures+' here · '+remain+' next';
  const label=document.querySelector('.forecast .waveName');
  const title=boss?(boss.kind==='w'?'Soundless':beasts[boss.kind].name)+' '+Math.ceil(boss.hp*100/boss.max)+'%':'In water';
  const fallback=hud.querySelector('.bossReadout');
  if(fallback){
    if(fallback.hidden===!!boss)fallback.hidden=!boss;
    const name=fallback.firstElementChild;
    if(boss&&name.textContent!==title)name.textContent=title;
  }
  if(label&&label.textContent!==title)label.textContent=title;
  if(count&&count.textContent!==txt)count.textContent=txt;
  if(bar) {
    bar.classList.toggle('boss',!!boss);
    bar.style.transform='scaleX('+(boss?boss.hp/boss.max:s.next/g.wave.queue.length)+')';
  }
  const ring=document.querySelector('[data-do="ring"]');
  if(ring)ring.disabled=!s.bell||!creatures;
}


import {levels,levelFor} from './levels.js';
import {normalScore} from './scores.js';
import {newBosses} from './bosses.js';
import {gear,beasts,regions} from './catalog.js';
import {Game,rank,aimCycle,priorityOf,titleOf,invested} from './game.js';
import {WaveClock,NextWave,sailing,editing,quote,confirm} from './clock.js';
import {raster,resetRasters} from './ink.js';
import {resetArt} from './artwork.js';
import {Board,preview} from './board.js';
import {plot} from './chart.js';
import {chapters,stop,preceding,following,finaleId} from './navigation.js';
import {poster,coda} from './poster.js';
import {portrait} from './moorings.js';
import {icon,number,ratingStars,sprite} from './icons.js';
import {Sound} from './sound.js';
import {KEY,openBook,progressResetKey,runKey} from './storage.js';
import {practiceBook,exercise,practiceMenu,rescueBrief,sidePause,sideReport,sandboxPractice,clampSandbox,sandboxWaveChoices} from './practice.js';
import {playerTrophies,unlockedThisWin} from './trophy-projection.private.js';
import {awardTrophyTrial} from './trophy-challenge.private.js';
import {masterMap,masterWatch} from './master-watch.js';
import {MasterEditor} from './master-editor.js';
import {registeredLoomAtlas} from './loom-atlas.js';
import {restoreLoomWatch} from './loom-custody.js';
import {loomDraftText,openLoomDraft,loomTitle} from './loom-controller.js';
import {hud,controls,situation,quickUpdate,waveActions,waveForecast,ramDialNote} from './controls.js';
import {hotkeys,towerPicker} from './picker.js';
import {keelOffered,keelRestriction,keelReason,pressureQuote} from './keel.js';
import {readDrawer,saveDrawer,stageScenery,acknowledgeKeel} from './tower-drawer.js';
import {control,minor,soundControl,paceControls,activitiesView,topOfSheet,pauseView,optionsView,installView,guideView,paintingView,forecastView,difficultyView,courseName,report,progressIssue,watchConflict,reloadProgress,saveBlockedView} from './panels.js';

const $=id=>document.getElementById(id);
let campaign=openBook(),book=campaign,prefs=book.prefs,resetting=null,sandboxDraft=clampSandbox();
const audio=new Sound(campaign.prefs);
function useBook(next){
  book=next;
  audio.prefs=prefs=book.prefs;
  applyPrefs()
}
const board=new Board($('board'),$('posts')),clock=new WaveClock(),nextWave=new NextWave();
const sheet=$('sheet');
let screen='home',game=null,selected=book.current,sel={},chapter=0;
let painting='',galleryTop=0,master;
let picker,tray,acknowledged=false,lastCash=-1,saveAtRisk=false,saveBlock='';
let stack=[],returnScroll=0,returnVolumes=false,lastDraw=0,lastSave=0,bannerTimer,noticeTimer;
function reprice(){
 if(!game||!sel.sell)return;
 const now=quote(game,sel.index);
 if(!now.uid||now.uid!==sel.sell.uid){choose();return}
 if(now.cash!==sel.sell.cash||now.free!==sel.sell.free||now.wave!==sel.sell.wave){
  sel.sell=now;sel.changed=true;notice('Wave ended. Review the updated refund before selling.');
 }
}
function turnPoint(degrees){
 if(!sel.aiming||!Number.isFinite(degrees))return;
 const i=sel.index,t=game.s.towers[i];
 if(t){
  if(game.turn(i,{degrees})){
    if(!writeWatch())return;
    board.turn(i,prefs.pauseEdit&&game.s.mode==='sail');
  }
 }else sel.azimuth=degrees%360;
 const a=$('azimuth');if(a&&+a.value!==degrees)a.value=degrees;
 if($('degrees'))$('degrees').textContent=degrees%360+'°';
 const hint=$('ramAimHint');
 if(hint){
   const {text,warning}=ramDialNote(game,t||preview(game,sel)?.t,i);
   if(hint.textContent!==text)hint.textContent=text;
   hint.classList.toggle('ramTrailWarn',warning)
 }
 board.draw(0)
}
function adjustAt(e){
 const i=sel.index;if(!sel.aiming||i==null)return;
 const p=board.locate(e.clientX,e.clientY),q=game.level.pads[i];
 if(Math.hypot(p.x-q.x,p.y-q.y)>5)turnPoint(Math.round((Math.atan2(p.y-q.y,p.x-q.x)*180/Math.PI+450)%360));
}
function turn(){
 const i=sel.index,t=game.s.towers[i];
 if(t){
  if(game.turn(i)){
   if(!writeWatch())return;
   board.turn(i,prefs.pauseEdit&&game.s.mode==='sail');renderWatch();
   announce('Targeting: '+($('towerWorkshop').querySelector('[data-target-value]')?.textContent||game.bearing(i).label))
  }
  return;
 }
 const z=preview(game,sel);if(!z?.options.length)return;
 const next=z.options[(z.options.findIndex(x=>x.key===z.aim.key)+1)%z.options.length];
 choose({...sel,link:next.key,azimuth:undefined});announce('Target '+next.label)
}
function stopNext(render=true){
 if(!nextWave.claim)return;
 nextWave.cancel();
 if(render&&game){renderWatch();announce('Auto-start cancelled')}
}
board.onRelease=e=>audio.event(e);
board.onLoading=waiting=>{
  if(!waiting){
    clock.reset();decorate(document);
    if(picker&&!picker.root.isConnected)decorate(picker.root);
    if(stack.at(-1)==='failedArt'){
      stack.pop();if(stack.length)panelBody();else closePanels()
    }
  }
  $('seabed').hidden=!waiting
};
board.onError=()=>{if(game&&!stack.includes('failedArt')&&!stack.includes('saveBlocked'))openPanel('failedArt')};
audio.onError=()=>notice('Music unavailable. Sound effects still work. Toggle music to retry.');
function decorate(root) {
  root.querySelectorAll('canvas[data-sprite]').forEach(c=>portrait(c,c.dataset.sprite,+c.dataset.grade));
  const finale=root.querySelector('#coda');
  if(finale)coda(finale);
}
function set(id,html) {
  $(id).innerHTML=html;decorate($(id));
}
function announce(msg) {$('announce').textContent=msg}
// A live toast stays outside the HUD/dock and, where possible, off the playable
// route and pad hit targets. Re-evaluate only when the visible layout changes.
function layoutNotice(){
 const n=$('notice');
 if(screen!=='battle'||!game){n.removeAttribute('data-board');n.removeAttribute('data-no-room');n.removeAttribute('style');return}
 if(n.hidden)return;
 n.setAttribute('data-board','');n.removeAttribute('data-no-room');
 const gap=7,areas=[$('stage'),$('dock')].map((e,i)=>{const r=e.getBoundingClientRect();return {left:Math.max(0,r.left)+gap,top:Math.max(0,r.top)+gap,right:Math.min(innerWidth,r.right)-gap,bottom:Math.min(innerHeight,r.bottom)-gap,dock:i}});
 const boxes=sel=>[...document.querySelectorAll(sel)].filter(e=>!e.hidden&&getComputedStyle(e).visibility!=='hidden').map(e=>e.getBoundingClientRect()).filter(r=>r.width&&r.height);
 const hitPads=boxes('#posts .post'),hard=[...boxes('#hud,#commands>*:not([hidden]),#situation,#dockLinks,#banner:not([hidden]):not(.relocated)')],pads=hitPads.map(r=>({left:r.left-5,right:r.right+5,top:r.top-Math.max(12,board.zoom*38||0),bottom:r.bottom+5}));
 const path=[];
 if(board.zoom){const r=$('board').getBoundingClientRect(),z=board.zoom,x=r.left+board.dx,y=r.top+board.dy;
  for(const route of game.level.routes)for(let i=1;i<route.knots.length;i++){
   const a=route.knots[i-1],b=route.knots[i],steps=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.y-a.y)*z/18));
   for(let j=0;j<=steps;j++)path.push([x+(a.x+(b.x-a.x)*j/steps)*z,y+(a.y+(b.y-a.y)*j/steps)*z,(i===1&&j===0||i===route.knots.length-1&&j===steps)?4:1])
  }
 }
 const overlap=(x,y,w,h,r)=>Math.max(0,Math.min(x+w,r.right)-Math.max(x,r.left))*Math.max(0,Math.min(y+h,r.bottom)-Math.max(y,r.top));
 let best,score=Infinity;
 for(const area of areas)for(const cap of [320,260,210,165,145,125,110]){
  if(area.right-area.left<125||area.bottom-area.top<40)continue;
  n.style.maxWidth=Math.min(cap,area.right-area.left)+'px';
  const w=n.offsetWidth,h=n.offsetHeight;
  if(w>area.right-area.left||h>area.bottom-area.top)continue;
  const axis=(lo,hi,size,first,last)=>{
   const v=[lo,hi-size,(lo+hi-size)/2,lo+(hi-lo-size)/4,lo+3*(hi-lo-size)/4];
   for(const r of [...hard,...pads])v.push(r[first]-size-gap,r[last]+gap); for(const r of hitPads)v.push(r[first]-size,r[last]);
   return [...new Set(v.map(q=>Math.round(Math.max(lo,Math.min(hi-size,q)))))]
  };
  for(const x of axis(area.left,area.right,w,'left','right'))for(const y of axis(area.top,area.bottom,h,'top','bottom')){
   if(hard.some(r=>overlap(x-3,y-3,w+6,h+6,r)))continue; if(hitPads.some(r=>{const cx=(r.left+r.right)/2,cy=(r.top+r.bottom)/2;return cx>=x&&cx<=x+w&&cy>=y&&cy<=y+h}))continue;
   const padCost=pads.reduce((sum,r)=>sum+overlap(x-3,y-3,w+6,h+6,r),0)+100*hitPads.reduce((sum,r)=>sum+overlap(x,y,w,h,r),0);

   const laneCost=path.reduce((sum,[px,py,k])=>sum+k*Number(px>=x-10&&px<=x+w+10&&py>=y-10&&py<=y+h+10),0);
   const cost=padCost*100+laneCost*10+(320-cap)*.04+(y-area.top)*.008-Number(area.dock)*5;
   if(cost<score){best={x,y,cap,area};score=cost}
  }
 }
 if(!best){n.setAttribute('data-no-room','');return}
 n.style.maxWidth=Math.min(best.cap,best.area.right-best.area.left)+'px';n.style.left=best.x+'px';n.style.top=best.y+'px';
}
function notice(msg,quiet=false) {
  clearTimeout(noticeTimer);
  $('notice').setAttribute('aria-hidden',String(quiet));
  $('notice').textContent=msg;$('notice').hidden=false;layoutNotice();
  noticeTimer=setTimeout(()=>$('notice').hidden=true,3300);
}
function updateSaveCue(){
  const button=$('hud').querySelector('[data-do="pause"]');
  if(!button)return;
  const label=button.querySelector('#watch-save');
  if(saveAtRisk&&!label){
    button.insertAdjacentHTML('beforeend','<small id="watch-save">Not saved</small>');
    button.setAttribute('aria-describedby','watch-save');
  }else if(!saveAtRisk&&label){
    label.remove();button.removeAttribute('aria-describedby')
  }
}
function holdWatch(verify=false){
  if(!game||book.side)return false;
  const {id,free,layout}=game.s,epoch=book.progressStatus();
  if(epoch==='current'&&game.s.mode==='won'&&(free?acknowledged:book.credited(game)))return false;
  if(verify&&epoch==='current')book.protected(id,free,layout??null);
  const key=runKey(id,book.difficulty,free,book.revision,layout??null);
  const message=epoch==='pending'||epoch==='changed'?progressIssue(epoch):
    book.conflict(id,free,layout??null)?watchConflict:
    book.newer||book.bad.has(key)?'This save belongs to a newer edition. Its data is protected.':'';
  if(!message)return false;
  stopNext(false);
  const changed=saveBlock!==message;saveBlock=message;
  if(stack.at(-1)!=='saveBlocked')openPanel('saveBlocked');
  else {
    if(changed)panelBody(true);
    if(!sheet.open)sheet.showModal()
  }
  return true
}
function writeWatch(){
  if(!game||book.side||game.s.mode==='won')return true;
  if(book.checkpoint(game)){
    if(saveAtRisk){saveAtRisk=false;updateSaveCue()}
    return true
  }
  if(holdWatch(true))return false;
  if(!saveAtRisk){
    saveAtRisk=true;updateSaveCue();
    notice('Latest changes are not saved yet. Keep this tab open.')
  }
  return true
}
// On compact boards, reserve the forecast row for brief messages instead of
// covering the rear sites, a bell tower or an approaching swimmer.
const shortTips=[
  'Tap + to defend the Bell.', 'Slow the fast Flicks.', 'Prism pierces armor.',
  'Guard both inlets.', 'Refit for a full refund.', 'Catch the split Sprats.',
  '58 shells per wave. No bounties.', 'Hunt targets Menders.', 'Cover both bell towers.',
  'Five sites. Plan upgrades.', 'Hunt targets Menders.', 'Burn to block healing.',
  'Gold sites move each wave.', 'One heart. No escapes.', 'Earn interest on launch shells.',
  'Save a Bell charge for Gate C.', 'Three gates. Watch the middle.', 'Hold the lower bend.',
  'Cover the lower turns.', 'East gate opens on wave 3.', 'Each gate leads to its own Bell.',
  'Relay shots or add reach.', 'Currents run opposite ways.', 'Second gate opens on wave 6.'
];
let tip='',bossTip='';
function layoutBanner() {
  const b=$('banner'),fore=$('commands').querySelector('.forecast');
  if(!game||screen!=='battle'||!fore)return;
  const intro=b.textContent===game.level.intro,portrait=$('stage').classList.contains('portraitBoard');
  const bottom=Math.max(...game.level.pads.map(p=>p.y+31),...game.level.routes.map(r=>Math.max(...r.knots.map(p=>p.y+28))));
  const room=board.h-board.dy-bottom*board.zoom;
  const compact=!b.hidden&&($('stage').matches('.mapFirst,.portraitBoard')||room<b.offsetHeight+23);
  const hud=$('hud'),retreated=!fore.offsetHeight,planning=game.s.mode==='plan';
  const small=portrait||fore.clientWidth<266;
  hud.classList.toggle('bossPeek',retreated);
  hud.querySelector('.hudForecast').hidden=!retreated;
  const cue=hud.querySelector('.bossTell');
  if(cue){cue.textContent=bossTip;cue.hidden=!bossTip}
  const brief=planning&&small,opening=brief&&!game.side&&!game.s.wave;
  const oneLine=tip.length<=54?tip:bossTip;
  const note=opening?(!game.s.id&&game.s.towers.some(Boolean)?'Start the first wave.':shortTips[game.s.id]||'Read the island tip.'):compact&&!game.side&&!(intro&&$('situation').offsetHeight)?oneLine:'';
  b.classList.toggle('relocated',compact);
  fore.classList.toggle('briefForecast',brief);
  fore.classList.toggle('withTip',!!note);
  fore.querySelector('.inlineTip').textContent=note;
  if(!note&&planning) {
    fore.classList.remove('compactForecast','shortForecast');
    const name=fore.querySelector('.waveName');
    if(!brief&&name.scrollWidth>name.clientWidth+1)fore.classList.add('compactForecast');
    if(fore.scrollWidth>fore.clientWidth+1) {
      fore.classList.remove('compactForecast');
      fore.classList.add('shortForecast');
    }
  }
}
function banner(msg,delay=2400,shortBoss='') {
  clearTimeout(bannerTimer);
  const b=$('banner');
  b.textContent=msg;b.hidden=!msg;bossTip=shortBoss;
  tip=game&&msg===game.level.intro?(game.level.shortTip||shortTips[game.s.id]||'Private layout test. Follow the currents.'):msg;
  layoutBanner();layoutNotice();
  if(msg)bannerTimer=setTimeout(()=>banner(''),delay);
}
function applyPrefs() {
  document.body.classList.toggle('reduced',prefs.reduced);
  document.body.classList.toggle('contrast',prefs.contrast);
  board.motion=!prefs.reduced;board.still=prefs.still;audio.levels();
  board.contrast=prefs.contrast;
  if(prefs.reduced&&game&&board.game===game){board.effects.length=0;board.restoreFlights()}
  if(prefs.muted)audio.hush();
}
function updateReady(){
  const menu=$('menu'),button=menu.querySelector('[data-do=install]');
  if(book.progressCurrent()&&window.harbor?.status().update){if(!button)menu.insertAdjacentHTML('beforeend',minor('install','arrow','Update ready'))}
  else button?.remove()
}
function homeButtons() {
  const issue=progressIssue(book.progressStatus());
  const id=book.current,l=levels[id],run=book.runs.get(id);
  const old=!run&&!book.wins.has(id)&&book.archived(id);
  const text=run?(run.mode==='won'?'Save victory':run.mode==='lost'?'Try again':'Resume game'):old?'Play new waves':book.completed?'Replay finale':id?'Continue':'Set sail';
  set('utility',`<button class="minor mode" data-do="difficulty" aria-haspopup="dialog">${icon('wave')}<span><small>Difficulty</small>${courseName(book)}</span>${icon('next')}</button>`+soundControl(prefs)+control('settings','options','Settings'));
  if(issue){
    set('menu','<p class="note saveAlert" role="alert">'+issue+'</p>'+reloadProgress());
    set('extras',minor('guide','book','Field guide'));
    return
  }
  set('menu',`<button data-do="go" class="primary go">${icon('play')}<span>${text}<small>${number(l.ordinal)} · ${l.name}${run?' · Wave '+(run.wave+1):old?' · Starts at wave 1':''}</small></span></button>
    <button data-do="chart" class="chartBtn">${icon('chart')}Sea chart<span>${icon('star')} ${book.total}/${levels.length*3}</span></button>
`);
  updateReady();
  set('extras','<button class="minor" data-do="activities" aria-haspopup="dialog">'+icon('flag')+'Activities</button><span class="trophy-nav"></span>'+minor('guide','book','Field guide'));
}
function switchScreen(name,replaced=false) {
  const returnTo=game?.s.id;
  stopNext(false);clearTimeout(audio.audition);
  if(name!=='battle'||!game)audio.music(false);
  // A verified restart has already replaced this very slot. Never write
  // the outgoing watch back over its successor on the way out.
  if(screen==='battle'&&game){rememberTray();if(!replaced)book.checkpoint(game)}
  closePanels();
  screen=name;
  document.body.dataset.screen=name;
  for(const el of document.querySelectorAll('.screen'))el.hidden=el.id!==screen;
  banner('');saveAtRisk=false;saveBlock='';
  $('notice').hidden=true;
  sel={};$('posts').inert=false;$('stage').classList.remove('pointing');clock.reset();
  if(name!=='battle'){game=null;board.game=null;board.ready=false}
  if(name==='home') {
    if(book.side)useBook(campaign);
    poster($('poster'));homeButtons();
    if(!campaign.progressCurrent())return;
    if(book.conflicts.size)notice('Another tab changed a saved game. Reload to use its save.');
    else if(book.unsavedWatches)notice('Some changes are in this session only. Keep this tab open.');
    else if(book.settingsPending||!book.writable)notice('Settings are in this session only.');
    else if(book.newer||book.bad.size)notice('Newer saves protected. Check Settings.');
    else if(book.fresh) {
      book.fresh=false;
      notice('New campaign · Fresh chart, same settings. Your original saves are kept separately.');
    }
  }
  if(name==='chart')showTrip(returnTo??book.current);
}
function browseSea(index) {
  if(screen!=='chart'||!chapters[index])return;
  const ids=chapters[index].ids;
  const first=ids.find(id=>book.canPlay(id)&&!book.stars[id]);
  showTrip(ids.includes(selected)?selected:ids.includes(book.current)?book.current:first??ids[0]);
}
function adjacent(direction,focus=false) {
  if(screen!=='chart')return;
  const id=direction<0?preceding(selected):following(selected);
  if(id==null)return;
  showTrip(id);
  if(focus)$('pins').querySelector('[data-id="'+id+'"]')?.focus({preventScroll:true})
}
function showTrip(id) {
  if(!stop(id)||screen!=='chart')return;
  selected=id;
  const run=book.runs.get(id),locked=!book.canPlay(id);
  const l=levelFor(id,book.difficulty,book.revision);
  const sea=chapters[l.chapter],prior=preceding(id),next=following(id);
  const progress=sea.ids.filter(k=>book.stars[k]>0).length;
  const resume=s=>s.mode==='won'?'Save victory':s.mode==='lost'?'Retry wave':'Resume wave '+(s.wave+1);
  const paid=book.wins.has(id);
  const old=!run&&!paid&&book.archived(id);
  const verb=run?resume(run):old?'Play new waves':book.stars[id]?'Replay island':'Set sail';
  const free=paid&&!run?`<button class="minor" data-do="free" data-id="${id}">${icon('wave')}${book.freeRuns.has(id)?'Resume Freeplay':'Freeplay'}</button>`:'';
  const archived=!run&&!paid&&book.retiredWatch(id);
  const progressNote=old?.free?'Your earlier Freeplay is kept but cannot resume on these new waves. Clear this island again to start fresh Freeplay. Your stars stay.':
    old?.watch?'Your earlier watch is kept. These new waves start at wave 1. Your stars stay.':
    old?.paid?'Your earlier win and stars are kept. Clear these new waves to open fresh Freeplay.':
    archived?'The map changed. This run starts at wave 1. Your earned stars are kept.':!paid&&book.stars[id]?'Win here to unlock Freeplay.':'';
  const jump=(delta,label,where,glyph)=>'<button type="button" class="round" data-do="'+delta+'" aria-label="'+label+(where!=null?', '+levels[where].name:'')+'" '+(where===null?'disabled':'')+'>'+icon(glyph)+'</button>';
  const seaButtons=chapters.map((a,i)=>'<button type="button" data-do="sea" data-id="'+i+'" aria-pressed="'+(l.chapter===i)+'" aria-label="'+a.name+', '+(i+1)+' of '+chapters.length+', '+a.ids.filter(k=>book.stars[k]).length+' of '+a.ids.length+' cleared">'+a.name+'</button>').join('');
  $('chart').dataset.sea=sea.key;
  set('chartHead',`${control('home','left','Main menu')}
    <div class="chartName"><span class="kicker">${courseName(book)} · Chapter ${l.chapter+1} / ${chapters.length}</span>
    <h2>${l.scene.title}</h2></div>
    <span class="chartScore" aria-label="${book.total} of ${levels.length*3} campaign stars">${icon('star')}${book.total}/${levels.length*3}</span>
    <nav class="seas" aria-label="Campaign chapters">${seaButtons}</nav>`);
  const badge=l.fixture?'Layout test':!l.scene.painting?'Survey art':sea.name;
  set('destination',`<div class="waypoint">
     ${jump('previous','Previous island',prior,'left')}
     <div class="trip"><span class="kicker">${badge} · ${l.waves.length} waves</span><h2>${number(l.ordinal)}&nbsp;· ${l.name}</h2></div>
     ${jump('forward','Next island',next,'next')}
    </div>
    <div class="seaProgress"><span>${sea.name} · ${progress}/${sea.ids.length} clear</span>${ratingStars(book.stars[id])}</div>
    <p>${l.shortTip||l.tip}</p>
    ${!locked&&progressNote?`<small class="note">${progressNote}</small>`:''}
    <div class="chartActions"><button class="primary" data-do="sail" ${locked?'disabled':''}>${locked?icon('lock')+'Finish '+levels[prior].name:icon('play')+verb}</button>${locked?'':free}</div>`);
  plot($('chartSurface'),$('seaChart'),book,id);
  announce(sea.name+'. '+l.ordinal+'. '+l.name+'. '+l.waves.length+' waves. '+(locked?'Locked. Finish '+levels[prior].name+'.':verb+'.'))
}
function choose(next={},message='') {
  if(sel.loomDraft&&!next.loomDraft)$('board').setAttribute('aria-label',boardLabelForLoom);
  const wasHeld=nextWave.held;
  // A sale confirmation quotes a particular refund. Never change the
  // terms underneath it by launching. Ordinary edits keep their claim.
  if((next.sell||next.pressure)&&nextWave.claim)next.autoCancelled=true;
  if(next.sell||next.pressure||!game.s.towers.some(Boolean))stopNext(false);
  nextWave.hold(prefs.pauseEdit&&editing(next),performance.now());
  if(next.autoCancelled)message=(message?message+' ':'')+(next.pressure?'Auto-start cancelled while you review this upgrade.':'Auto-start cancelled to keep this refund.');
  if(nextWave.held&&!wasHeld)message='Auto-start on hold while editing. Cancel before closing or '+(nextWave.seconds?'the countdown will resume.':'the wave will start immediately.');
  if(wasHeld&&nextWave.claim&&!nextWave.held)message=countdownMessage()+' '+message;
  if(message)announce(message);
  if(!sailing(game,prefs,sel)||!sailing(game,prefs,next))clock.suspend();
  sel=next;
  board.selection=sel;$('stage').classList.toggle('pointing',!!sel.aiming||!!sel.loomDraft);
  $('posts').inert=!!sel.loomDraft;
  banner('');
  renderWatch();
}
// The physical picker stays mounted. Browsing is not selection of a board
// site, and can never call choose(), suspend a wave, or disarm its countdown.
function rememberTray(){
 if(tray){tray.anchor=picker?.anchor()??tray.anchor;saveDrawer(tray,picker)}
}
function toggleTray(show){
 if(!tray||tray.show===show)return;
 tray.show=show;if(show)tray.engaged=true;rememberTray();renderWatch();
 const target=show?$('towerTray').querySelector('[data-do="trayClose"]'):$('towerLauncher');
 target?.focus({preventScroll:true})
}
// Reselecting a tower keeps the physical site, price and clock separate.
function reselectTower(show){
 const index=sel.index;
 if(index==null||!game.open.includes(sel.type)||game.s.towers[index]||sel.aiming)return;
 sel={...sel,reselect:show};board.selection=sel;
 if(show)tray.show=tray.engaged=true;
 renderWatch();
 if(show)picker.reveal(sel.type);
 $('towerTray').querySelector(show?'[data-do=pick][aria-pressed=true]':'[data-do=changeTower]')?.focus({preventScroll:true});
 announce(show?'Choose a tower for site '+(index+1)+'. No tower placed.':'Site '+(index+1)+' · '+gear[sel.type].name);
}
const workshopSizer=new ResizeObserver(()=>workshopCue($('towerWorkshop')));
function workshopCue(work,observe){
 const body=work.querySelector('.placedWorkshop'),cue=work.querySelector('.workshopScrollCue');
 if(observe){
  workshopSizer.disconnect();
  if(body)for(const el of [body,...body.children])workshopSizer.observe(el)
 }
 if(body&&cue)cue.toggleAttribute('data-overflow',body.scrollHeight>body.clientHeight+1)
}
function workshopFocus(target){
 if(!target)return;
 target.focus({preventScroll:true});
 const body=target.closest('.placedWorkshop');
 if(!body)return;
 const box=body.getBoundingClientRect(),r=target.getBoundingClientRect(),top=box.top+body.clientTop;
 const bottom=top+body.clientHeight;
 if(r.bottom>bottom)body.scrollTop+=Math.ceil(r.bottom-bottom);
 else if(r.top<top)body.scrollTop+=Math.floor(r.top-top)
}
function renderCommands(){
  const draft=!!sel.loomDraft;$('posts').inert=draft;
  const view=editing(sel)?controls(game,sel,prefs,nextWave.countdown):{},kit=$('towerKit'),area=$('towerTray');
  const work=$('towerWorkshop'),launch=$('towerLauncher'),peek=$('watchForecast'),bar=$('waveBar');
  const available=game.open,keel=available.includes('keel'),limit=keel?keelRestriction(game):'';
  const newKeel=keel&&!game.side?.sandbox&&!tray.seen&&limit!=='cap',editor=!!view.panel,
    placement=sel.index!=null&&!!sel.type&&!editor&&!sel.reselect,choosingPad=sel.index!=null&&!sel.type&&!editor;
  if(!picker||picker.count!==available.length){
    rememberTray();picker?.root.remove();
    picker=towerPicker(available,tray.anchor,!!game.side?.sandbox);kit.replaceChildren(picker.root);decorate(picker.root)
  }
  const activeType=sel.type||(sel.index==null&&tray.pending&&available.includes(tray.type)?tray.type:null),item=sel.reselect||tray.browseOnly?null:gear[activeType];
  const showing=tray.show&&!editor&&!placement,wasVisible=!kit.hidden&&!area.hidden;
  area.hidden=editor||!showing&&!placement;
  area.dataset.open=String(showing);area.dataset.placing=String(placement);area.dataset.selecting=String(choosingPad);area.dataset.previewing=String(!placement&&sel.index==null&&!!item);
  const close=area.querySelector('[data-do=trayClose]');
  close.setAttribute('aria-label',sel.reselect?'Back to site '+(sel.index+1):choosingPad?'Cancel tower placement':'Hide tower roster');
  close.querySelector('.trayHideWord').textContent=sel.reselect?'Back':choosingPad?'Cancel':'Hide';
  $('commands').dataset.view=editor?'editor':placement?'placing':showing?'open':'closed';
  kit.hidden=!showing;work.hidden=!editor;launch.hidden=editor||showing||placement;
  launch.setAttribute('aria-expanded',String(showing));
  launch.innerHTML=icon('book')+'<span><b>Towers</b><small>'+ (activeType&&!placement?gear[activeType].name+' selected':'Open the tower roster')+'</small></span>'+
    (newKeel?'<i class="newTower">New<span class="sr"> tower: Leviathan Keel</span></i>':'')+icon('chevron','trayChevron');
  peek.classList.toggle('trayPeek',showing||editor||placement);
  peek.innerHTML=waveForecast(game);decorate(peek);
  bar.hidden=editor||placement||choosingPad;
  bar.innerHTML=waveActions(game,prefs,nextWave.countdown);
  const site=String(sel.index),loom=String(draft);
  const prev=work.dataset.site===site&&work.dataset.loom===loom?work.querySelector('.workshopBody')?.scrollTop||0:0;
  work.innerHTML=editor?view.panel:'';
  if(editor){
   work.dataset.site=site;work.dataset.loom=loom;
   // The compact purchase warning is not scrolled tower details.
   if(!sel.pressure){
    let body=work.querySelector('.placedWorkshop');
    if(!body){
     body=document.createElement('div');body.className='workshopBody';
     while(work.children.length>1)body.append(work.firstElementChild);
     work.prepend(body)
    }
    body.scrollTop=prev
   }
   decorate(work);
  }
  workshopCue(work,true);
  if(!area.hidden){
    $('buildCard').innerHTML=`<div class="trayDetail">${item?`<div class="previewCopy">${placement?`<div class="previewHeading">${sprite(activeType)}<b>${item.name}</b><button type="button" class="changeTower minor" data-do="changeTower" aria-label="Back to towers at site ${sel.index+1}">${icon('left')} Towers</button></div>`:`<div class="previewHeading shortPreviewHeading">${sprite(activeType)}<b>${item.name}</b><button type="button" class="changeTower minor" data-do="changeTower" aria-label="Back to towers">${icon('left')} Towers</button></div>`}<p class="towerDescription">${item.info}</p>${placement&&view.notice?`<p id="placeCoverage" class="coverageNotice">${view.notice}</p>`:''}${placement?'':`<small>${game.side?.sandbox?'Free builds':item.cost+' shells'}</small>`}</div>`:
       (choosingPad||sel.reselect)?`<div><b>Site ${sel.index+1}</b><p>Choose which tower to build.</p></div>`:'<div><b>Pick a tower</b><p>Preview a tower.</p></div>'}
      ${placement?`<div class="orders placeAction">${view.action}</div>`:
       item?'<span class="siteCue">Choose a glowing +</span>':''}</div>${placement?`<div class="placeReadout">${view.title}</div>`:''}`;
    decorate($('buildCard'))
  }else $('buildCard').replaceChildren();
  picker.update(activeType,game.s.money,newKeel,limit);
  if(showing)picker.layout(!wasVisible)
}
function renderWatch() {
  if(!game)return;
  const l=game.level,s=game.s;
  const active=document.activeElement,focus=$('commands').contains(active)||active.matches('.hudForecast')?active.dataset:null;
  set('hud',hud(game,prefs,editing(sel)?nextWave.countdown:null,nextWave.held));
  updateSaveCue();
  set('situation',situation(game,sel,prefs));
  renderCommands();lastCash=s.money;
  set('dockLinks',minor('guide','book','Guide')+soundControl(prefs)+control('settings','options','Settings'));
  for(let i=0;i<l.pads.length;i++) {
    const t=s.towers[i],post=$('posts').children[i];
    const type=sel.type||(tray.pending&&sel.index==null&&game.open.includes(tray.type)?tray.type:null);
    const allowed=!t&&type?preview(game,{index:i,type})?.legal:null;
    if(allowed==null)delete post.dataset.preview;else post.dataset.preview=allowed?'legal':'blocked';
    const pace=game.reloadScale(i),label='Site '+(i+1)+(pace>1?', slow reload':pace<1?', fast reload':'')+(t?', '+titleOf(t)+', rank '+rank(t):
      allowed===null?', build tower':type==='keel'?(allowed?', Keel outlet available':', Keel cannot build here'):
        allowed?', can build '+gear[type].name:', '+gear[type].name+' cannot build here');
    post.setAttribute('aria-label',label);post.title=label;
    post.setAttribute('aria-pressed',i===sel.index);
  }
  const held=s.mode==='sail'&&editing(sel)&&prefs.pauseEdit;
  if(game.side){
    const phase=game.side.reward||game.side.master?game.side.label:game.gates?'Rescue':game.side.sandbox?(game.s.free?'Sandbox Freeplay':'Sandbox'):game.side.key==='opening'?'Drill':'Experiment';
    const kicker=$('hud').querySelector('.kicker');
    kicker.textContent=phase+' · W'+(game.gates?s.wave+1:game.side.master?Math.min(s.wave+1,game.side.wave):game.side.wave);
    if(held)kicker.insertAdjacentHTML('beforeend','<span class="watchHoldWords" aria-hidden="true"> · Hold</span>'+icon('pause','watchHoldGlyph')+'<span class="sr"> · Wave on hold</span>');
  }else if(held)$('hud').querySelector('.kicker').textContent='Wave on hold · '+(s.wave+1)+'/'+l.waves.length;
  board.framePlacement($('towerTray'));
  layoutBanner();layoutNotice();
  quickUpdate(game,sel);
  if(focus&&document.activeElement===document.body){
    const direct=matchingControl($('commands'),focus);
    workshopFocus(direct?.offsetHeight?direct:focus.do==='forecast'?$('hud').querySelector('.hudForecast:not([hidden])'):null)
  }
  board.draw(0);
  if(!tray.keelWarned&&s.mode==='sail'&&!sheet.open&&prefs.autoNext&&prefs.autoDelay===0&&!keelOffered(game)&&keelOffered(game,s.wave+1)){
    tray.keelWarned=true;notice('Keel next. Turn off auto-start to buy between waves.')
  }
}
function watchAlert(message,action){
  if(!sheet.open){notice(message);return}
  // The backing screen is inert and blurred while the dialog is open.
  const button=sheet.querySelector('[data-do="'+action+'"]');
  let alert=sheet.querySelector('[data-watch-alert]');
  if(!alert){
    alert=document.createElement('p');alert.className='note saveAlert';
    alert.setAttribute('role','alert');alert.dataset.watchAlert='';
    const row=button?.closest('.twocol')||button;
    if(row)row.before(alert);else sheet.append(alert);
  }
  alert.textContent=message;
  alert.scrollIntoView({block:'center',behavior:'instant'});
}
function embark(id,restart=false,free=false) {
  if(book.side||!book.canPlay(id))return;
  const issue=progressIssue(book.progressStatus());
  if(issue)return watchAlert(issue,free?'free':'next');
  const layout=book.activeLayout(id,free);
  const state=!free&&book.state(id,'runs',layout);
  const archived=!free&&!restart&&!state&&!book.wins.has(id)&&book.archived(id);
  const blocked=message=>watchAlert(book.conflict(id,free,layout)?'Another tab changed this game. Reload to use its save.':
    book.readFailure?'Cannot read this save. Check storage and try again.':message,
    restart?'replay':free?'free':'next');
  // A replay puts the prior Freeplay aside immediately, without deleting
  // its checkpoint. Recheck a chart left open while another tab replayed.
  if(free&&!restart&&(book.state(id,'runs',layout)||book.protected(id,false,layout)))return blocked('This island changed. Reload to use the current game.');
  if(book.protected(id,free,layout))return blocked('This save belongs to a newer edition. Its data is protected.');
  // Propose first. Until storage confirms the replacement, the original
  // watch, its controls, and the open confirmation all remain active.
  let prepared=null;
  if(free)prepared=book.freeWatch(id,onEvent,restart,layout);
  else if(restart){
    const candidate=new Game(id,onEvent,book.difficulty,{revision:book.revision,layout});
    if(book.checkpoint(candidate,true))prepared=candidate;
  }
  if(!prepared&&(restart||free))return blocked(restart?
    'Could not save a new game. Check storage space and try again.'+(stack.at(-1)==='restart'?' Cancel to keep this game.':''):
    'Freeplay needs a saved campaign win and room for a checkpoint. Check storage and try again.');
  switchScreen('battle',restart);
  acknowledged=false;picker=null;
  game=prepared||(state?restoreLoomWatch(state,onEvent,book.difficulty):null);
  if(!game)game=new Game(id,onEvent,book.difficulty,{revision:book.revision,layout});
  game.loomExperiment=registeredLoomAtlas(game.level);
  if(!game.s.free){
    book.last=id;book.save();
    if(game.s.mode==='won')acknowledged=finishRanked();
    else if(!restart)writeWatch();
  }else if(game.s.recharted)writeWatch();
  mount(!prepared&&state);
  if(archived){banner('New waves · Start at wave 1. Your earlier progress is kept.',4600);announce('New waves. Starts at wave 1. Your earlier progress is kept.')}
}
function finishRanked(){
  if(game.s.free)return book.finish(game);
  const before=playerTrophies(),saved=book.finish(game);
  if(saved){
    const after=playerTrophies();
    game.masteryUnlocked=after.mastery.earned&&!before.mastery.earned||game.masteryUnlocked;
    game.unlockNotice=unlockedThisWin(before,after)||game.unlockNotice;
    if(game.unlockNotice)announce(game.unlockNotice);
  }
  return saved
}
function settleTrophyBadge(){
  return campaign.progressCurrent()?awardTrophyTrial(game):'changed'
}
const enterExercise=key=>{
  const state=campaign.progressStatus();
  if(state==='pending'||state==='changed')return watchAlert(progressIssue(state),'takeWatch');
  return enterSide(exercise(key,onEvent))
};
const enterMaster=config=>campaign.progressCurrent()&&enterSide(masterWatch(config,onEvent));
const enterSandbox=config=>{
 if(!campaign.progressCurrent())return false;
 const trial=sandboxPractice(config,onEvent);
 if(trial)trial.loomExperiment=registeredLoomAtlas(trial.level);
 return enterSide(trial);
};
function enterSide(trial){
  if(!trial)return;
  switchScreen('battle',true);
  if(!book.side||trial.side.master||trial.side.sandbox)useBook(practiceBook(campaign.prefs,!!trial.gates,trial.side.master||trial.side.sandbox?trial:null));
  game=trial;picker=null;acknowledged=false;
  mount();
  return true
}
document.addEventListener('trophy-watch',e=>{if((screen==='home'||screen==='chart')&&enterExercise(e.detail)){e.preventDefault();queueMicrotask(()=>$('board').focus({preventScroll:true}))}});
document.addEventListener('trophy-master',e=>{
  if((screen!=='home'&&screen!=='chart')||!campaign.progressCurrent()||!playerTrophies().mastery.earned)return;
  e.preventDefault();
  const mode=campaign.difficulty,id=screen==='chart'?selected:campaign.current;
  master?.unmount();
  master=new MasterEditor(masterMap(id,mode)?id:0,mode,{
    node:sheet,current:()=>stack.at(-1),open:openPanel,back:dismiss,
    redraw:()=>panelBody(true),focus:s=>sheet.querySelector(s)?.focus({preventScroll:true}),
    guard:()=>campaign.progressCurrent()&&(screen==='home'||screen==='chart'),
    play:config=>{if(enterMaster(config))queueMicrotask(()=>$('board').focus({preventScroll:true}))},
    only:resetWindowStatus
  });
  queueMicrotask(()=>openPanel('masters'))
});
function mount(state){
  const l=game.level;tray=readDrawer(game);stageScenery($('stage'),l);
  $('board').setAttribute('aria-label','Swimmers follow arrows from lettered gates. Defend '+l.defense+'. Each escape costs hearts. Tab to a site to build. '+(game.noBell?'Space starts a wave. The Bell is disabled in this watch.':'Space starts a wave or uses Ring Bell to push swimmers back.'));
  $('posts').innerHTML=l.pads.map((_,i)=>`<button type="button" class="post" data-do="site" data-id="${i}"></button>`).join('');
  board.selection=sel;
  board.bind(game);audio.bellSkin=board.bellSkin;renderWatch();
  if(game.side){
    const message=game.noBell?'Bell disabled. Use tower placement and upgrades.':game.gates?game.side.advice[0]:game.side.sandbox?game.side.hint:game.side.name+' · '+game.s.money+' shells';
    banner(message,2800);
    announce(game.side.label+'. '+message+'. No campaign progress.');
    return
  }
  if(holdWatch(true))return;
  if(['lost','won'].includes(game.s.mode))openPanel('report');
  else if(game.paused)openPanel('pause');
  else if(game.s.recharted)banner('New channels · Back to wave '+(game.s.wave+1)+' start'+(game.s.rewound?' · Full refunds':''),4600);
  else if(game.s.rewound)banner('Retry · Full refunds until the wave starts',2700);
  else if(game.s.free)banner('Freeplay · Campaign stars are safe',2900);
  else if(!state&&l.intro&&l.id)banner(l.intro,4600);
  else if(!l.id&&!game.s.towers.some(Boolean)&&game.s.wave===0)banner(shortTips[0],4200);
  announce(l.name+'. '+(l.intro||l.tip));
}
function countdownMessage(){
  return 'Wave '+(game.s.wave+1)+(nextWave.seconds?' starts in three seconds. Tap Cancel to wait.':' starting now.')
}
function onEvent(e) {
  const settled=['won','lost','rest'].includes(e.kind);
  if(settled&&holdWatch(true))return;
  board.emit(e);
  // Directional releases and shove audio come from the exact same latch.
  const finale=e.kind==='won'&&game.s.id===finaleId&&!game.s.free&&!game.side;
  if(finale)audio.play('complete');
  else if(!['shot','surge'].includes(e.kind))audio.event(e);
  if(e.kind==='crack')banner('Ring Bell recharged · Gates B + C',2600);
  else if(e.kind==='crownCrack')banner('Crown shell cracked · Hatchlings released',1200,'Hatchlings released');
  else if(e.kind==='skiffSignal')banner('Skiff signals Gate '+('ABC'[e.gate]),1400,'Gate '+('ABC'[e.gate])+' escorts');
  else if(e.kind==='mantisPulse'&&e.recipients.length)banner('Choir pulse speeds nearby escorts',1150,'Escorts sped up');
  else if(e.kind==='undertowTell')banner('The Unmoored is about to surge',1150,'Undertow incoming');
  if(e.kind==='leak')announce(beasts[e.what].name+' reached the bell tower. '+game.s.life+(game.s.life===1?' heart left.':' hearts left.'));
  if(!settled)return;
  const resting=e.kind==='rest';
  clock.reset();stopNext(false);
  if(game.side){
    // End the drill at its real settlement. The Rescue intermission is
    // always manual, even when Instant is enabled in the campaign.
    sel={};board.selection=sel;
    banner('');
    const next=resting&&(game.gates&&game.s.wave===5||game.side.master&&game.s.wave<game.side.wave);
    if(resting&&game.side.reward)game.badgeResult=settleTrophyBadge();
    if(next)renderWatch();
    else{quickUpdate(game,sel);board.draw(0)}
    openPanel(next?'intermission':'result');
    return
  }
  if(!resting){sel={};board.selection=sel}
  if(e.kind==='won'){
    acknowledged=finishRanked();
    if(!acknowledged&&holdWatch(true))return;
  }else if(!writeWatch())return;
  if(resting){
    reprice();
    const now=performance.now();
    if(nextWave.rest(game,prefs,document.hidden||sheet.open,now)&&(sel.sell||sel.pressure)){
      sel.autoCancelled=true;stopNext(false)
    }
    nextWave.hold(prefs.pauseEdit&&editing(sel),now);
  }
  renderWatch();
  if(resting) {
    const r=game.s.receipt;
    const pay=game.level.interest?'Pay +'+r.award+' · Interest +'+r.interest:
      game.level.contract?'Wave clear · +'+r.award+' shells':'Bounties +'+r.bounty+' · Clear +'+r.award;
    if(!editing(sel))banner(pay,nextWave.claim?1100:2200);
    const unlocked=keelOffered(game)&&!keelOffered(game,game.s.wave-1);
    if(unlocked)notice('Leviathan Keel unlocked in Towers.',true);
    announce((unlocked?'Leviathan Keel unlocked in Towers. ':'')+(nextWave.held?'Auto-start on hold while editing.':nextWave.claim?countdownMessage():
      pay+'. Balance '+game.s.money+' shells. Next, '+game.wave.name+(sel.pressure&&sel.autoCancelled?'. Auto-start cancelled while you review this upgrade.':'')));
  } else {
    banner('');openPanel('report')
  }
}
function start() {
  if(!game||game.s.mode!=='plan'||sel.pressure||holdWatch(true))return;
  stopNext(false);
  if(game.start()) {
    if(!writeWatch())return;
    if(sel.loomDraft){sel.loomDraft.abort();choose({index:sel.index,type:sel.type},'Anchor preview closed when the wave began.')}
    else choose(sel);
    const boss=game.wave.queue.find(q=>Object.hasOwn(newBosses,q.kind))||game.wave.queue.find(q=>beasts[q.kind].boss);
    if(boss)banner(beasts[boss.kind].name+' approaches',1600,'Boss approaching');
  }
}
function changedTower(msg) {
  if(writeWatch())choose({},msg);
}
function pause() {
  if(!game||!['plan','sail'].includes(game.s.mode))return;
  if(writeWatch())openPanel('pause');
}
function closePanels() {
  master?.unmount();
  stack=[];
  if(sheet.open)sheet.close();
  if(game)game.paused=false;
  clock.suspend();lastDraw=performance.now();
}
const masterSiteActive=()=>stack.at(-1)==='masterSites'&&master?.site!=null;
function dismiss() {
  if(masterSiteActive()){const site=master.site;master.selectSite(null);master.actions.focus('[data-do=masterSite][data-id="'+site+'"]');return}
  if(['report','result','failedArt','saveBlocked'].includes(stack.at(-1)))return;
  if(stack.at(-1)==='pause'&&holdWatch(true))return;
  const closed=stack.pop();
  if(stack.length)panelBody();
  else closePanels();
  if(closed==='forecast'){
    const opener=$('watchForecast').querySelector('.forecast');
    (opener?.offsetHeight?opener:$('hud').querySelector('.hudForecast:not([hidden])'))?.focus({preventScroll:true})
  }
  if(closed==='settings'){
    if(!game){clearTimeout(audio.audition);audio.music(false)}
    // A preference change can redraw the utility row or the pause panel.
    // Native dialog close cannot focus an opener that has been replaced.
    const host=sheet.open?sheet:$(screen);
    host.querySelector('button[data-do="settings"]')?.focus({preventScroll:true});
  }
  if(['practice','rescue'].includes(closed))
    (sheet.open?sheet.querySelector('[data-do='+closed+']'):$('extras').querySelector('[data-do=activities]'))?.focus({preventScroll:true});
  if(closed==='guide'||closed==='install'){
    if(sheet.open){
      if(closed==='install'&&returnVolumes)sheet.querySelector('.volumes').open=true;
      sheet.scrollTop=returnScroll;
    }
    (sheet.open?sheet:$(screen)).querySelector('[data-do='+closed+']')?.focus({preventScroll:true});
  }
  if(closed==='painting'){
    sheet.scrollTop=galleryTop;
    sheet.querySelector('button.plate[data-type="'+painting+'"]')?.focus({preventScroll:true});
    jumpToPainting(painting,true);
  }
}
function openPanel(key) {
  if(sel.pressure)choose({index:sel.index});
  stopNext();
  if(game)game.paused=true;
  if(sheet.open&&(key==='guide'||key==='install')){
    returnScroll=sheet.scrollTop;returnVolumes=!!sheet.querySelector('.volumes[open]');
  }
  clock.suspend();stack.push(key);
  panelBody();
  if(!sheet.open){
    sheet.showModal();
    // A hidden native dialog has no scroll box. Reset once the new
    // panel is visible, after Chrome has restored the old offset.
    sheet.scrollTop=0;
  }
  if(key==='resetProgress')sheet.querySelector('[data-do=cancelProgressReset]')?.focus({preventScroll:true});
}
function resetView(){
  const issue=progressIssue(campaign.progressStatus());
  if(issue)return topOfSheet('Reset Progress','Progress recovery',null)+'<section class="inset stack"><p class="note saveAlert" role="alert">'+issue+'</p>'+
    reloadProgress()+minor('dismiss','left','Close')+'</section>';
  return topOfSheet('Are you sure? This cannot be undone!','Reset Progress')+`<section class="inset stack"><p>This clears campaign, Freeplay, Practice and challenge progress, all stars, trophies, rewards, saved Master's Watch setups, and older saved games. Your settings and offline installation stay.</p>${minor('cancelProgressReset','left','Cancel')}${minor('confirmProgressReset','restart','Reset all progress')}</section>`
}
function panelBody(keepScroll=false) {
  const scroll=sheet.scrollTop;
  const p=stack.at(-1);
  if(!p)return;
  const volumes=keepScroll&&sheet.querySelector('.volumes')?.open;
  const before=sheet.contains(document.activeElement)?document.activeElement.dataset:{};
  const html={
    activities:activitiesView,
    practice:()=>practiceMenu(sandboxDraft),
    rescue:rescueBrief,
    masters:()=>master.render('masters'),
    masterSites:()=>master.render('masterSites'),
    masterSlots:()=>master.render('masterSlots'),
    masterSlotAction:()=>master.render('masterSlotAction'),
    intermission:()=>sideReport(game),
    result:()=>sideReport(game),
    report:()=>report(game,book,acknowledged),
    saveBlocked:()=>saveBlockedView(saveBlock),
    failedArt:()=>topOfSheet('Artwork unavailable','Game paused',null)+'<section class="inset stack"><p>Retry to redraw the island and towers.</p><button class="primary" data-do="retryArt">Retry artwork</button>'+minor('home','home','Main menu')+'</section>',
    pause:()=>book.side?sidePause(game):pauseView(game,book),
    difficulty:()=>difficultyView(book),
    guide:()=>guideView(chapter,game?.s.difficulty||book.difficulty,game?.noBell),
    painting:()=>paintingView(painting),
    settings:()=>optionsView(book,game),
    resetProgress:resetView,
    install:()=>installView(window.harbor.status()),
    forecast:()=>forecastView(game),
    restart:()=>topOfSheet(game.s.free?'Restart Freeplay?':'Restart this island?','Start over')+`<section class="inset stack"><p>This replaces your current ${game.s.free?'Freeplay':'campaign'} run on ${game.level.name}. Your best stars stay saved.</p>
      <button class="primary" data-do="replay">${icon('restart')}${game.s.free?'Restart Freeplay':'Restart island'}</button>${minor('dismiss','left','Cancel')}</section>`,
    empty:()=>topOfSheet('Sail without towers?','Empty islands')+`<section class="inset stack"><p>Tap a + to defend ${game.level.defense}. You can still build during the wave.</p>
      <button class="primary" data-do="dismiss">${icon('add')}Build first</button>${minor('launch','play','Start anyway')}</section>`
  };
  sheet.dataset.panel=p;sheet.innerHTML=html[p]();master?.mount(sheet,p);
  if(volumes)sheet.querySelector('.volumes').open=true;
  decorate(sheet);
  const match=matchingControl(sheet,before);
  const focus=(keepScroll&&match)||(p==='resetProgress'&&sheet.querySelector('[data-do=cancelProgressReset]'))||
    sheet.querySelector(p==='saveBlocked'||p==='resetProgress'?'.primary':'.report .primary,button');
  if(sheet.open&&focus)focus.focus({preventScroll:true});
  sheet.scrollTop=keepScroll?scroll:0;
}
function refreshSettings() {
  book.save();applyPrefs();
  if(screen==='home')homeButtons();
  if(game)renderWatch();
  if(sheet.open)panelBody(true);
}
function resetWindowStatus(){
  const worker=navigator.serviceWorker?.controller;
  if(!worker)return Promise.resolve(null);
  return new Promise(resolve=>{
    const channel=new MessageChannel();
    const finish=value=>{clearTimeout(timer);channel.port1.close();resolve(value)};
    const timer=setTimeout(()=>finish(null),2500);
    channel.port1.onmessage=e=>finish(e.data?.onlyGameWindow??null);
    try{worker.postMessage('KELPCHIME_RESET_WINDOW',[channel.port2])}catch{finish(null)}
  })
}
async function confirmProgressReset(){
  if(screen!=='home'||game||!sheet.open||stack.at(-1)!=='resetProgress')return;
  const button=sheet.querySelector('[data-do=confirmProgressReset]');
  if(!button||resetting===button)return;
  resetting=button;button.disabled=true;
  try {
    const only=await resetWindowStatus();
    if(resetting!==button||!sheet.open||!sheet.contains(button)||stack.at(-1)!=='resetProgress')return;
    if(only!==true)return watchAlert(only===false?'Close other Kelpchime tabs or windows, then try again.':'Reload Kelpchime, then try resetting progress again.','confirmProgressReset');
    if(!campaign.resetProgress()){
      if(campaign.progressCurrent())return watchAlert('Reset did not start. No progress was erased. Make room in storage or cancel.','confirmProgressReset');
      panelBody();homeButtons();return
    }
    try{sessionStorage.removeItem('kelpchime.drawer.view')}catch{}
    campaign=openBook();useBook(campaign);switchScreen('home');
    notice('Progress reset. Your settings are unchanged.');
  }finally{
    if(resetting===button)resetting=null;
    if(sheet.contains(button)){
      button.disabled=false;
      if(document.activeElement===document.body)button.focus({preventScroll:true})
    }
  }
}
function keepPressure(message=''){
  const {index,pressure}=sel;
  if(!pressure)return;
  choose({index},message);
  $('towerWorkshop').querySelector('[data-do=upgrade][data-id="'+pressure.branch+'"]')?.focus()
}
function reviewPressure(i,q,message='',refreshed=false){
  choose({index:i,pressure:q,autoCancelled:sel.autoCancelled,pressureRefreshed:refreshed},message);
  $('towerWorkshop').querySelector('[data-do=keepPressure]')?.focus({preventScroll:true})
}
function loomFocus(){const b=$('board');b.setAttribute('aria-label','Choose a Tidal Loom anchor. Arrows move the free point. Escape cancels the preview.');b.focus({preventScroll:true})}
function loomOpen(action,branch){
  const draft=openLoomDraft(game,sel,action,branch);
  if(!draft)return;
  choose({...sel,loomDraft:draft});
  loomFocus()
}
function loomRedraw(message){
  const st=sel.loomDraft?.state(),status=$('loomDraftStatus'),apply=$('loomDraftApply');
  if(!st||!status||!apply)return;
  const note=message||loomDraftText(st);
  if(status.textContent!==note)status.textContent=note;
  apply.disabled=st.quote?.code!=='legal'||st.stale||st.price>game.s.money;
  const second=$('towerWorkshop').querySelector('[data-do=loomStep][data-id="1"]');
  if(second)second.disabled=!st.points.length;
  board.draw(0)
}
function loomClose(committed=false){
  const d=sel.loomDraft;if(!d)return;
  const {index,type}=sel,existing=game.s.towers[index];
  if(committed){
   const result=d.apply();if(result.code!=='legal'){loomRedraw('Anchor not applied. Review the selection.');return;}
   if(!writeWatch())return;
  }else d.abort();
  choose(existing||committed?{index}:{index,type},committed?loomTitle(d.grade)+' anchors set.':'Anchor preview canceled.');
  $('board').setAttribute('aria-label',boardLabelForLoom);
  const next=$('towerWorkshop').querySelector('[data-do=loomMove]')||$('buildCard').querySelector('[data-do=loomBuild]');
  next?.focus({preventScroll:true})
}
let boardLabelForLoom='Defend the Bell tower. Tab to a site to build.';
function handle(key,data) {
  const id=Number(data.id);
  const s=game?.s;
  const i=sel.index;
  if(s&&['build','upgrade','confirmPressure','sell','confirmSell','ring','aim','turn','trackRam','retry','loomApply'].includes(key)&&holdWatch(true))return;
  if(!prefs.muted)audio.wake();
  if(!['ring','start','build','upgrade','sell','audio','toggle'].includes(key))audio.play('tap');
  switch(key) {
    case 'activities':if(screen==='home')openPanel(key);break;
    case 'practice':case 'rescue':if(screen==='home'&&playerTrophies().unlocks[key])openPanel(key);break;
    case 'sandboxStart':if(stack.at(-1)==='practice')enterSandbox(sandboxDraft);break;
    case 'drill':if(stack.at(-1)==='practice')enterExercise(data.key);break;
    case 'takeWatch':if(stack.at(-1)==='rescue')enterExercise('rescue');break;
    case 'takeMaster':case 'masterSites':case 'masterSlots':case 'masterSite':case 'masterBackMap':
    case 'masterEffect':case 'masterAll':case 'masterDefaults':case 'masterDone':case 'masterSelect':
    case 'masterSave':case 'masterLoad':case 'masterReplace':case 'masterDelete':case 'masterCommit':
      master?.act(key,data);break;
    case 'reset':if(game?.side){if(game.side.master)enterMaster(game.side.config);else if(game.side.sandbox)enterSandbox(game.side.config);else enterExercise(game.side.key)}break;
    case 'exercises':switchScreen('home');openPanel(playerTrophies().unlocks.practice?'practice':'activities');break;
    case 'retryBadge':if(game?.badgeResult==='unsaved'){game.badgeResult=settleTrophyBadge();panelBody(true)}break;
    case 'home':{
      const rewardExit=game?.side?.reward||game?.side?.master;
      const back=game?.side&&!rewardExit&&(game.gates?'rescue':'practice');
      switchScreen('home');
      if(rewardExit)queueMicrotask(()=>document.querySelector('[data-trophy-open=home]')?.focus({preventScroll:true}));
      if(back)$('extras').querySelector('[data-do=activities]')?.focus({preventScroll:true});
      break
    }
    case 'resetProgress':if(screen==='home'&&!game&&stack.at(-1)==='settings')openPanel('resetProgress');break;
    case 'cancelProgressReset':if(stack.at(-1)==='resetProgress')dismiss();break;
    case 'confirmProgressReset':if(data.trusted)confirmProgressReset();break;
    case 'reloadProgress':location.reload();break;
    case 'difficulty':if(screen==='home'&&!game&&campaign.progressCurrent())openPanel('difficulty');break;
    case 'selectMode':
      if(screen==='home'&&!game&&campaign.progressCurrent()&&book.select(data.key,true,normalScore(data.key))) {
        closePanels();homeButtons();
        const label=courseName(book)+' · '+book.total+' stars';
        announce(label);
        $('utility').querySelector('.mode').focus({preventScroll:true});
      }
      break;
    case 'chart':switchScreen('chart');break;
    case 'island':showTrip(id);break;
    case 'sea':browseSea(id);break;
    case 'previous':adjacent(-1);break;
    case 'forward':adjacent(1);break;
    case 'sail':embark(selected);break;
    case 'go':embark(book.current);break;
    case 'next':if(game&&book.credited(game)&&following(s.id)!==null)embark(following(s.id));break;
    case 'free':embark(id,false,true);break;
    case 'retrySave':
      if(s.mode==='won'&&!holdWatch(true)){
        acknowledged=finishRanked();
        if(!acknowledged&&holdWatch(true))break;
        panelBody();announce(acknowledged?'Victory saved.':'Saving is still unavailable.');
      }
      break;
    case 'retryArt':
      stale=true;recover();break;
    case 'replay':embark(s.id,true,s.free);break;
    case 'retry':if(game.retry()) {
      closePanels();if(!writeWatch())break;board.bind(game);choose();
      banner('Retry · Full refunds until the wave starts',2700);
    }break;
    case 'resume':case 'dismiss':dismiss();break;
    case 'painting':
      galleryTop=sheet.scrollTop;painting=data.type;openPanel('painting');break;
    case 'turnPlate':{
      const backwards=data.type===sheet.querySelector('[data-do="turnPlate"]').dataset.type;
      painting=data.type;panelBody();
      sheet.querySelectorAll('[data-do="turnPlate"]')[backwards?0:1].focus({preventScroll:true});break
    }
    case 'chapter':chapter=id;panelBody();sheet.querySelector('[data-id="'+id+'"]').focus({preventScroll:true});break;
    case 'guide':chapter=0;openPanel('guide');break;
    case 'settings':case 'install':case 'forecast':case 'restart':openPanel(key);break;
    case 'prompt':window.harbor.install();panelBody(true);break;
    case 'retryCache':window.harbor.retry();break;
    case 'audio':case 'toggle':{
      const option=key==='audio'?'muted':data.key;
      if(['muted','music','reduced','contrast','pauseEdit','still'].includes(option))prefs[option]=!prefs[option];
      if(option==='music')audio.failed=-1;
      refreshSettings();
      if(!prefs.muted) {audio.wake();audio.play('tap')}
      break;
    }
    case 'pace':{
      if(book.side||!['off','delay','instant'].includes(data.value))break;
      // Changing pace must never turn an old countdown into a launch.
      const waiting=!!nextWave.claim;
      stopNext(false);
      prefs.autoNext=data.value!=='off';
      if(prefs.autoNext)prefs.autoDelay=data.value==='instant'?0:3;
      refreshSettings();
      const msg=waiting?'Start this wave manually.':!prefs.autoNext?'Auto-start off':
        prefs.autoDelay===0?'Instant after each wave.':'After a clear, tap Cancel to wait.';
      if(!sheet.open&&game)banner(msg);
      announce(msg);break
    }
    case 'speed':prefs.speed=prefs.speed%3+1;refreshSettings();break;
    case 'pause':pause();break;
    case 'stopAuto':if(nextWave.claim)stopNext();else renderWatch();break;
    case 'trayOpen':toggleTray(true);break;
    case 'trayClose':if(sel.reselect)reselectTower(false);else if(sel.index!=null&&!sel.type){tray.show=false;choose();rememberTray();$('towerLauncher').focus({preventScroll:true})}else toggleTray(false);break;
    case 'changeTower':if(i==null){tray.browseOnly=true;renderWatch();$('towerKit').querySelector('.pick[aria-pressed=true]')?.focus({preventScroll:true})}else reselectTower(true);break;
    case 'browse':picker.browse(id);rememberTray();break;
    case 'loomMove':case 'loomBuild':
      boardLabelForLoom=$('board').getAttribute('aria-label')||boardLabelForLoom;
      loomOpen(key==='loomMove'?'move':'build');break;
    case 'loomApply':loomClose(true);break;
    case 'loomAbort':loomClose();break;
    case 'loomClear':if(sel.loomDraft){sel.loomDraft.clear();renderWatch();loomFocus()}break;
    case 'loomStep':if(sel.loomDraft){sel.loomDraft.step(id);renderWatch();loomFocus()}break;
    case 'loomHint':if(sel.loomDraft){loomRedraw(sel.loomDraft.suggest()?'':'No other suggested spot. Tap a different bank or change the other anchor.');loomFocus()}break;
    case 'point':if(!game.level.reefTrial&&i!=null&&preview(game,sel)?.aim){
      choose({...sel,aiming:true});$('azimuth')?.focus({preventScroll:true})
    }break;
    case 'trackRam':if(i!=null&&(sel.aiming||s.towers[i]?.type==='ram')){
      if(s.towers[i]&&game.turn(i,{tracking:true})&&!writeWatch())break;
      choose({...sel,aiming:false,link:undefined,azimuth:undefined});
      if(s.towers[i])$('towerWorkshop').querySelector('[data-do="point"]')?.focus({preventScroll:true});
      announce('Tide Ram auto intercepts swimmers');
    }break;
    case 'aimDone':choose({...sel,aiming:false});$('towerWorkshop').querySelector('[data-do="point"]')?.focus({preventScroll:true});break;
    case 'turn':turn();break;
    case 'start':if(s.towers.some(Boolean))start();else if(!holdWatch(true))openPanel('empty');break;
    case 'launch':closePanels();start();break;
    case 'ring':if(game.ring()&&writeWatch()) {renderWatch();announce(s.bell?'Ring Bell has one charge left.':'Ring Bell is out of charges.')}break;
    case 'site':
      if(i===id){tray.show=false;tray.pending=false;choose()}
      else if(s.towers[id]){tray.pending=false;choose({index:id})}
      else {
        tray.show=true;
        const type=tray.pending&&game.open.includes(tray.type)?tray.type:null;
        tray.pending=false;tray.browseOnly=false;
        choose(type?{index:id,type}:{index:id});
        if(type)picker.reveal(type)
      }
      break;
    case 'pick':
      if(game.open.includes(data.type)) {
        if(data.type==='keel')acknowledgeKeel(tray);
        tray.show=tray.engaged=true;
        // A number/letter shortcut always selects its named tower; clicking
        // the selected card again still clears an unplaced choice.
        const restriction=data.type==='keel'&&keelRestriction(game);
        const already=!restriction&&!data.shortcut&&tray.pending&&tray.type===data.type&&i==null;
        tray.type=already?null:data.type;tray.pending=i==null&&!already;tray.browseOnly=false;
        if(i!=null&&!s.towers[i]){
          const returnFocus=true;
          choose({index:i,type:data.type});
          if(returnFocus)$('towerTray').querySelector('[data-do=changeTower]')?.focus({preventScroll:true})
        }else if(i==null)renderWatch();
        picker.reveal(data.type);rememberTray();
        if(restriction)announce(keelReason[restriction]);
      }
      break;
    case 'cancel':if(sel.index!=null&&!s.towers[sel.index]){tray.show=false;tray.pending=false;tray.type=null;rememberTray()}choose();break;
    case 'build':if(!sel.reselect&&game.build(i,sel.type,sel.link)) {
      if(sel.azimuth!=null){game.turn(i,{degrees:sel.azimuth});board.turn(i)}
      tray.pending=false;tray.type=null;tray.show=false;rememberTray();
      changedTower(gear[sel.type].name+' built at site '+(i+1))
    }break;
    case 'keepPressure':keepPressure();break;
    case 'confirmPressure':case 'upgrade':{
      const tower=s.towers[i],p=sel.pressure;
      if(key==='confirmPressure'?!p:p||tower?.uid!==Number(data.uid)||tower.grade!==Number(data.grade))break;
      const branch=p?p.branch:id,q=pressureQuote(game,i,branch);
      if(tower?.type==='loom'&&game.loomExperiment&&(tower.loomV1||tower.grade===1&&branch===1)){
        boardLabelForLoom=$('board').getAttribute('aria-label')||boardLabelForLoom;
        if(s.mode==='plan')loomOpen('upgrade',branch);
        else notice('Refit Tidal Loom between waves.');
        break
      }
      if(!p&&(q?.zero||q?.lostChoice)){reviewPressure(i,q);break}
      if(p&&q?.stamp!==p.stamp){
        if(q?.zero||q?.lostChoice)reviewPressure(i,q,'Keel forecast changed. Check the updated upgrade.',true);
        else keepPressure('Keel forecast changed. Choose the upgrade again.');
        break
      }
      if(!game.upgrade(i,branch))break;
      if(p){sel={index:i};board.selection=sel}
      if(!writeWatch())break;
      renderWatch();
      const work=$('towerWorkshop'),next=work.querySelector('[data-do="upgrade"]:enabled')||work.querySelector('[data-do="cancel"]');
      workshopFocus(next);
      announce(titleOf(tower)+' upgraded to rank '+rank(tower)+(game.side?.sandbox?'.':'. '+s.money+' shells left.'));
      break
    }
    case 'aim': {
      const tower=s.towers[i];if(!tower)break;
      const aim=aimCycle[(aimCycle.indexOf(priorityOf(tower))+1)%aimCycle.length];
      if(game.aim(i,aim)&&writeWatch()) {renderWatch();announce('Aiming at '+aim)}
      break;
    }
    case 'sell':
      if(game.side?.sandbox||game.refund(i)===invested(s.towers[i])) {
        if(game.sell(i))changedTower(game.side?.sandbox?'Tower removed':'Full refund');
      } else choose({index:i,sell:quote(game,i)});
      break;
    case 'unsell':choose({index:i});break;
    case 'confirmSell':{
      if(sel.changed){sel.changed=false;notice('Updated price shown. Tap Sell again to confirm.');break}
      const result=confirm(game,i,sel.sell);
      if(result==='sold')changedTower('Tower sold');
      else if(result==='quote')choose({index:i,sell:quote(game,i)});
      else choose();
      break
    }
  }
  // Island music follows the screen and user gestures, independently of
  // simulation time. A hidden or suspended page never wakes from a frame.
  if(game)audio.music(true,game.level.track)
}
function matchingControl(host,data){
  return Array.from(host.querySelectorAll('button:enabled,select[data-key]')).find(b=>
    ['do','id','type','key','course'].every(k=>b.dataset[k]===data[k]))
}
function restoreFocus(data) {
  const host=sheet.open?sheet:$(screen);
  if(document.activeElement!==document.body)return;
  const match=matchingControl(host,data)||
    (data.do==='stopAuto'&&host.querySelector('[data-do="cancel"],[data-do="start"]'));
  (match||host.querySelector('.primary:not(:disabled),button:not(:disabled)'))?.focus({preventScroll:true});
}
sheet.addEventListener('input',e=>master?.change(e));
document.addEventListener('input',e=>{
 const node=e.target,volume=node.dataset.volume;
 if(node.id==='azimuth')turnPoint(+node.value);
 if(['musicVolume','sfxVolume'].includes(volume)){
   prefs[volume]=Math.min(100,Math.max(0,Math.round(Number(node.value)||0)));
   node.parentElement.querySelector('output').textContent=prefs[volume]+'%';
   audio.wake();audio.levels();if(game)audio.music(true,game.level.track);
   book.save()
 }
});
function jumpToPainting(key,onlyIfHidden=false){
 const plate=Array.from(sheet.querySelectorAll('button.plate')).find(b=>b.dataset.type===key);
 if(!plate)return;
 const box=plate.getBoundingClientRect(),header=sheet.querySelector('.sheethead').getBoundingClientRect();
 if(onlyIfHidden&&box.top>=header.bottom&&box.bottom<=sheet.getBoundingClientRect().bottom)return;
 sheet.scrollTop+=box.top-header.bottom-13;
 plate.focus({preventScroll:true});
}
document.addEventListener('change',e=>{
 if(stack.at(-1)==='practice'&&e.target.matches('#sandboxIsland,#sandboxDifficulty,#sandboxWave')){
  const select=$('sandboxWave'),value=select.value,free=value.startsWith('f');
  sandboxDraft=clampSandbox({id:Number($('sandboxIsland').value),difficulty:$('sandboxDifficulty').value,
    wave:Number(value.slice(free?1:0)),free});
  if(e.target!==select)select.innerHTML=sandboxWaveChoices(sandboxDraft);
  return
 }
 if(e.target.matches('select[data-key="autoNext"]')){
   handle('pace',{value:e.target.value});
   restoreFocus({key:'autoNext'});return
 }
 if(e.target.id==='guideFind'){jumpToPainting(e.target.value);e.target.value=''}
 if(e.target.dataset.volume==='sfxVolume')audio.play('upgrade');
 if(!game&&e.target.dataset.volume==='musicVolume'&&prefs.music){
   audio.music(true,levels[book.current].track);
   clearTimeout(audio.audition);
   audio.audition=setTimeout(()=>{if(!game)audio.music(false)},2200)
 }
});
// A held cancel wins the deadline. A compatibility click on touch can be
// hit-tested *again* after pointerup, against the new Start button. Consume
// that gesture through click, or clear it on the next fresh press. Keyboard
// and assistive activation (detail 0) are independent of a pointer gesture.
let cancelPress=null,noticePress=null,consumeRelease=false;
document.addEventListener('pointerdown',e=>{
  if(e.isPrimary&&e.button===0)consumeRelease=false;
  if(e.isPrimary&&e.button===0&&e.target===$('notice')&&screen==='battle'){noticePress=e.pointerId;e.preventDefault();return}
  if(e.target.closest('[data-do="stopAuto"]')&&nextWave.claim&&e.isPrimary&&e.button===0){
    nextWave.cancel();cancelPress=e.pointerId;
    const btn=e.target.closest('button');btn.textContent='Holding next wave';
    announce('Auto-start cancelled')
  }
});
function finishCancel(e){
  if(e.pointerId===noticePress){noticePress=null;consumeRelease=e.type==='pointerup';return}
  if(e.pointerId!==cancelPress)return;
  cancelPress=null;consumeRelease=e.type==='pointerup';
  if(game&&!nextWave.claim&&$('battle').querySelector('[data-do="stopAuto"]'))renderWatch()
}
document.addEventListener('pointerup',finishCancel);
document.addEventListener('pointercancel',finishCancel);
let loomPointer;
$('board').addEventListener('pointerdown',e=>{
 if(!sel.loomDraft||sheet.open||!e.isPrimary||e.button!==0)return;
 e.preventDefault();loomPointer=e.pointerId;$('board').setPointerCapture(e.pointerId);
 sel.loomDraft.choose(board.locate(e.clientX,e.clientY));loomRedraw()
});
$('board').addEventListener('pointermove',e=>{
 if(!sel.loomDraft||sheet.open||loomPointer!==e.pointerId)return;
 sel.loomDraft.choose(board.locate(e.clientX,e.clientY));loomRedraw()
});
$('board').addEventListener('lostpointercapture',()=>{loomPointer=undefined});
let aimingPointer;
$('stage').addEventListener('pointerdown',e=>{
 if(!game||!sel.aiming||sheet.open||!e.isPrimary||e.button!==0)return;
 e.preventDefault();aimingPointer=e.pointerId;
 $('stage').setPointerCapture(e.pointerId);adjustAt(e)
});
$('stage').addEventListener('pointermove',e=>{
 if(game&&sel.aiming&&!sheet.open&&aimingPointer===e.pointerId)adjustAt(e)
});
$('stage').addEventListener('lostpointercapture',()=>{aimingPointer=undefined});
document.addEventListener('click',e=>{
  if(consumeRelease&&e.detail){consumeRelease=false;e.preventDefault();return}
  if((sel.aiming||sel.loomDraft)&&!sheet.open&&$('stage').contains(e.target)&&e.detail)return;
  const b=e.target.closest('button[data-do]');
  if(b&&!b.disabled&&(!sheet.open||sheet.contains(b))) {
    const data={...b.dataset,trusted:e.isTrusted};
    handle(data.do,data);
    if(!e.detail||data.do==='toggle')restoreFocus(data);
  } else if(e.target===$('board')&&!sheet.open&&(editing(sel)||tray?.show||tray?.pending)){
    if(tray){tray.show=false;tray.pending=false;tray.type=null;rememberTray()}choose()
  }
  else if(e.target===sheet) {
    const b=sheet.getBoundingClientRect();
    if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)dismiss();
  }
});
sheet.addEventListener('cancel',e=>{e.preventDefault();handle('dismiss',{})});
sheet.addEventListener('close',()=>{
  if(stack.at(-1)==='saveBlocked'&&!sheet.open)sheet.showModal()
});
window.addEventListener('keydown',e=>{
  if(e.repeat&&e.key==='Enter'&&$('commands').contains(e.target))e.preventDefault();
  if(e.key==='Escape'&&sheet.open&&stack.at(-1)==='saveBlocked'){e.preventDefault();return}
  if(e.altKey||e.metaKey||e.ctrlKey||e.repeat)return;
  if(e.target.tagName==='SELECT')return;
  if(e.target.tagName==='INPUT'&&e.key!=='Escape'&&e.key.toLowerCase()!=='p')return;
  if(sheet.open) {
    // This is a nested Back action, not a request to close the native dialog.
    if(e.key==='Escape'&&masterSiteActive()){e.preventDefault();dismiss()}
    else if(e.key.toLowerCase()==='p'&&stack.at(-1)==='pause')handle('resume',{});
    return;
  }
  if(screen==='chart'){
    if(e.key==='Escape')switchScreen('home');
    else if(['ArrowLeft','ArrowRight'].includes(e.key)){
      e.preventDefault();
      const step=e.key==='ArrowLeft'?-1:1;
      if(e.target.dataset.do==='sea'){
         const k=Math.max(0,Math.min(chapters.length-1,stop(selected).chapter+step));
         browseSea(k);$('chartHead').querySelector('[data-do=sea][data-id="'+k+'"]').focus({preventScroll:true})
      }else adjacent(step,true)
    }
    return
  }
  if(!game)return;
  if(sel.loomDraft){
   const d=sel.loomDraft,num={ArrowLeft:[-4,0],ArrowRight:[4,0],ArrowUp:[0,-4],ArrowDown:[0,4]}[e.key];
   if(e.key==='Escape'){e.preventDefault();loomClose();return}
   if(num&&e.target===$('board')){e.preventDefault();d.nudge(...num);loomRedraw();return}
   if(e.key==='Enter'&&e.target===$('board')&&d.state().quote?.code==='needs-second'){e.preventDefault();d.step(1);renderWatch();loomFocus();return}
  }
  if(e.key==='Escape'&&nextWave.claim){stopNext();restoreFocus({do:'stopAuto'});return}
  if(e.key==='Escape') {
    if(sel.pressure){e.preventDefault();keepPressure()}
    else if(sel.reselect){e.preventDefault();reselectTower(false)}
    else if(sel.type||sel.index!=null){if(sel.index!=null&&!game.s.towers[sel.index]){tray.show=false;tray.pending=false;tray.type=null;rememberTray()}choose()}
    else if(tray?.show&&(tray.type||tray.engaged)){
      e.preventDefault();
      // Hide keeps a deliberate choice for later. Escape cancels a
      // pending unplaced choice first, then closes on a second press.
      if(tray.pending){tray.pending=false;tray.type=null;rememberTray();renderWatch()}
      else toggleTray(false)
    }
    // The default Escape action would dismiss the new dialog immediately.
    else{e.preventDefault();pause()}
    return
  }
  if(e.key.toLowerCase()==='p') {handle('pause',{});return}
  if(e.code==='Space'&&e.target.tagName!=='BUTTON'&&!sel.type&&sel.index==null&&(!game.noBell||game.s.mode==='plan')) {
    e.preventDefault();handle(game.s.mode==='plan'?'start':'ring',{});
  }
  const slot=hotkeys.indexOf(e.key.toUpperCase());
  if(slot>=0) {
    const type=game.open[slot];
    if(type) {handle('pick',{type,shortcut:true});$('commands').querySelector('[data-do=pick][data-type="'+type+'"]')?.focus()}
  }
});
let stale=false;
function movedAway() {
  stale=true;stopNext();clock.suspend();audio.hush();
  if(game) {
    if(sel.pressure)choose({index:sel.index});
    rememberTray();book.checkpoint(game);
    if(!sheet.open&&game.s.mode==='sail')openPanel('pause');
  }
}
function recover(){
  clock.suspend();
  if(document.hidden)return;
  if(game&&!book.side)holdWatch(true);
  if(screen==='home'&&!campaign.progressCurrent()){
    homeButtons();
    if(['settings','resetProgress'].includes(stack.at(-1)))panelBody(true)
  }
  if(!stale)return;
  stale=false;resetArt();resetRasters();
  delete $('poster').dataset.painted;
  if(game)board.bind(game);
  else{
    decorate(sheet);
    if(screen==='home')poster($('poster'));
    else resize()
  }
}
raster.lost=()=>{
  if(stale||stack.includes('failedArt'))return;
  movedAway();requestAnimationFrame(recover)
};
document.addEventListener('contextlost',raster.lost,true);
document.addEventListener('contextrestored',()=>{
  if(stale)return;
  if(game&&board.bg){board.draw(0);decorate(document)}
  else{stale=true;requestAnimationFrame(recover)}
},true);
window.addEventListener('pagehide',movedAway);
document.addEventListener('freeze',movedAway);
document.addEventListener('visibilitychange',()=>{
  if(document.hidden)movedAway();else recover()
});
document.addEventListener('resume',recover);
window.addEventListener('pageshow',recover);
window.addEventListener('storage',e=>{
  if(document.hidden)return;
  if(screen==='home'&&(e.key===progressResetKey||e.key===null)){
    homeButtons();
    if(['settings','resetProgress'].includes(stack.at(-1)))panelBody(true);
  }else if(game&&!book.side){
    const {id,free,layout}=game.s;
    if(e.key===null||e.key===progressResetKey||e.key===KEY||e.key===runKey(id,book.difficulty,free,book.revision,layout??null))holdWatch(true);
  }
});
window.addEventListener('harborchange',()=>{
  if(stack.at(-1)==='install')panelBody(true);
  if(screen==='home')updateReady();
});
let redraw;
function resize() {
  cancelAnimationFrame(redraw);
  redraw=requestAnimationFrame(()=>{
    if(screen==='chart')plot($('chartSurface'),$('seaChart'),book,selected);
    if(screen==='battle'&&game) {stageScenery($('stage'),game.level);board.resize();layoutBanner();picker?.layout();workshopCue($('towerWorkshop'));layoutNotice()}
  });
}
const observer=new ResizeObserver(resize);
observer.observe($('stage'));observer.observe($('chartSurface'));
window.addEventListener('resize',resize);
function animate(now) {
  requestAnimationFrame(animate);
  if(screen!=='battle'||!game||document.hidden||sheet.open||!board.bg)return;
  if(board.ctx.isContextLost?.())return raster.lost();
  const was=nextWave.countdown;
  if(nextWave.update(game,prefs,!!(sel.sell||sel.pressure),now))start();
  else if(was!==nextWave.countdown){
    const node=$('autoLeft');
    if(nextWave.seconds&&node)node.textContent=nextWave.seconds;
    else renderWatch()
  }
  const sail=sailing(game,prefs,sel);
  const dt=Math.max(0,Math.min(.15,(now-lastDraw)/1000));
  lastDraw=now;
  const previousTick=game.s.tick;
  let stepTime=0;
  if(sail) {
    stepTime=clock.frame(now,true,prefs.speed,()=>{
      game.step();board.sync();return game.s.mode==='sail'
    });
    if(game.s.mode==='sail'&&now-lastSave>900){writeWatch();lastSave=now}
  }else clock.suspend();
  if(sheet.open)return;
  if(sail&&lastCash!==game.s.money&&editing(sel)&&!sel.aiming){
    // Do not replace a button captured by a live pointer on incoming bounty.
    const old=$('commands').querySelectorAll('button[data-price]');
    for(const b of old)b.disabled=Number(b.dataset.price)>game.s.money;
    const label=$('commands').querySelector('[data-build]');
    if(label&&sel.type){
       const cost=game.buildCost(sel.type);
       label.textContent=cost>game.s.money?'Need '+(cost-game.s.money)+' more':'Build '+gear[sel.type].name
    }
    lastCash=game.s.money
  }
  if(sail&&game.s.tick!==previousTick)quickUpdate(game,sel);
  // Present every RAF while sailing. The simulation still advances on its
  // fixed clock. Inspecting an edit-paused board keeps every swimmer still.
  const held=!sail&&game.s.mode==='sail';
  if(sail||!held&&((board.motion&&!board.still)||board.effects.length||board.slots.some(x=>x.head?.queue.length))){
    board.draw(sail?stepTime:dt,sail?clock.fraction:1,sail?prefs.speed:1)
  }
}
applyPrefs();
switchScreen('home');
requestAnimationFrame(animate);
document.fonts.ready.then(resize);


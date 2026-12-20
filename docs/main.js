import {levels} from './levels.js';
import {gear,beasts,regions,difficulties} from './catalog.js';
import {Game,rank,aims,titleOf,invested} from './game.js';
import {WaveClock} from './clock.js';
import {Board} from './board.js';
import {plot} from './chart.js';
import {poster,coda} from './poster.js';
import {portrait} from './sprites.js';
import {icon,number,ratingStars} from './icons.js';
import {Sound} from './sound.js';
import {openBook} from './storage.js';
import {hud,controls,situation,quickUpdate} from './controls.js';
import {control,minor,soundControl,topOfSheet,pauseView,optionsView,installView,guideView,forecastView,difficultyView,report} from './panels.js';

const $=id=>document.getElementById(id);
const book=openBook(),prefs=book.prefs,audio=new Sound(prefs);
const board=new Board($('board'),$('posts')),clock=new WaveClock();
const sheet=$('sheet');
let screen='home',game=null,selected=book.current,sel={},chapter=0;
let stack=[],lastDraw=0,lastSave=0,bannerTimer,noticeTimer;
function decorate(root) {
  root.querySelectorAll('canvas[data-sprite]').forEach(c=>portrait(c,c.dataset.sprite,+c.dataset.grade));
  const finale=root.querySelector('#coda');
  if(finale)coda(finale);
}
function set(id,html) {
  $(id).innerHTML=html;decorate($(id));
}
function announce(msg) {$('announce').textContent=msg}
function notice(msg) {
  clearTimeout(noticeTimer);
  $('notice').textContent=msg;$('notice').hidden=false;
  noticeTimer=setTimeout(()=>$('notice').hidden=true,3300);
}
// On compact boards, reserve the forecast row for brief messages instead of
// covering the rear sites, the lighthouse or an approaching swimmer.
const shortTips=[
  'Tap a + to build your first tower.',
  'New Kelp pulses slow whole shoals.',
  'Prisms pierce Ironclaw armor.',
  'New Arc bolts jump between swimmers.',
  'Banks alternate. Refit for free between waves.',
  'New Ember bolts burn and block healing.',
  'Fixed pay. +58 per wave. No kill income.',
  'Hunt targets Menders. Burns block healing.',
  'Fast gold sites. Gate B takes a shortcut.',
  'Five sites. Upgrade for deeper reach.',
  'Three gates. Hunt picks Menders first.',
  'Burn Pearlbacks to stop their healing.',
  'Watch the fast sites move each wave.',
  'One glass heart. No escapes!',
  'Fixed pay plus interest on launch shells.',
  'Two rings per wave. Save one for gate C.',
  'Daybreak beams hit bosses 50% harder.',
  'The last boss calls escorts. Ring at each crack.'
];
let tip='';
function layoutBanner() {
  const b=$('banner'),fore=$('commands').querySelector('.forecast');
  if(!game||screen!=='battle'||!fore)return;
  const intro=b.textContent===game.level.intro;
  const bottom=Math.max(...game.level.pads.map(p=>p.y+31),...game.level.routes.map(r=>Math.max(...r.knots.map(p=>p.y+28))));
  const room=board.h-board.dy-bottom*board.zoom;
  const compact=!b.hidden&&room<b.offsetHeight+23;
  const useRow=compact&&!(intro&&$('situation').offsetHeight);
  b.classList.toggle('relocated',compact);
  fore.classList.toggle('withTip',useRow);
  fore.querySelector('.inlineTip').textContent=useRow?tip:'';
  if(!useRow&&game.s.mode==='plan') {
    fore.classList.remove('compactForecast','shortForecast');
    const name=fore.querySelector('.waveName');
    if(name.scrollWidth>name.clientWidth+1)fore.classList.add('compactForecast');
    if(fore.scrollWidth>fore.clientWidth+1) {
      fore.classList.remove('compactForecast');
      fore.classList.add('shortForecast');
    }
  }
}
function banner(msg,delay=2400) {
  clearTimeout(bannerTimer);
  const b=$('banner');
  b.textContent=msg;b.hidden=!msg;
  tip=game&&msg===game.level.intro?shortTips[game.s.id]:msg;
  layoutBanner();
  if(msg)bannerTimer=setTimeout(()=>banner(''),delay);
}
function applyPrefs() {
  document.body.classList.toggle('reduced',prefs.reduced);
  document.body.classList.toggle('contrast',prefs.contrast);
  board.motion=!prefs.reduced;
  board.contrast=prefs.contrast;
  if(prefs.reduced)board.effects.length=0;
  if(prefs.muted)audio.hush();
}
function homeButtons() {
  const id=book.current,l=levels[id],run=book.runs.get(id);
  const text=run?(run.mode==='lost'?'Try again':'Resume watch'):book.completed?'Replay finale':id?'Continue':'Set sail';
  const mode=difficulties[book.difficulty].name;
  set('utility',`<button class="minor mode" data-do="difficulty" aria-haspopup="dialog">${icon('wave')}<span><small>Difficulty</small>${mode}</span>${icon('next')}</button>`+soundControl(prefs)+control('settings','options','Settings'));
  set('menu',`<button data-do="go" class="primary go">${icon('play')}<span>${text}<small>${number(id+1)} · ${l.name}${run?' · Wave '+(run.wave+1):''}</small></span></button>
    <button data-do="chart" class="chartBtn">${icon('chart')}Sea chart<span>${icon('star')} ${book.total}/${levels.length*3}</span></button>`);
  set('extras',minor('guide','book','Field guide')+minor('install','install',window.harbor.status().installed?'Offline play':'Install'));
}
function switchScreen(name) {
  if(screen==='battle'&&game)book.checkpoint(game);
  closePanels();
  screen=name;
  document.body.dataset.screen=name;
  for(const el of document.querySelectorAll('.screen'))el.hidden=el.id!==screen;
  banner('');
  $('notice').hidden=true;
  sel={};clock.reset();
  if(name!=='battle')game=null;
  if(name==='home') {
    poster($('poster'));homeButtons();
    if(!book.writable)notice('Storage is off. Progress lasts for this session.');
    else if(book.newer||book.bad.size)notice('Newer saves protected. Check Settings.');
    else if(book.fresh) {
      book.fresh=false;
      notice('New campaign · Fresh chart, same settings. Your original saves are kept separately.');
    }
  }
  if(name==='chart') {
    set('chartHead',`${control('home','left','Main menu')}<div class="chartName"><span class="kicker">${difficulties[book.difficulty].name}</span><h2>Sea chart</h2></div><span class="chartScore">${icon('star')}${book.total}/${levels.length*3}</span>`);
    selected=book.current;showTrip(selected);
  }
}
function showTrip(id) {
  selected=id;
  const l=levels[id],run=book.runs.get(id),locked=id>book.unlocked;
  const verb=run?(run.mode==='lost'?'Retry watch':'Resume wave '+(run.wave+1)):book.stars[id]?'Replay island':'Set sail';
  set('destination',`<span class="kicker">${regions[l.region].name} · ${l.waves.length} waves</span>
    <div class="trip"><h2>${number(id+1)} · ${l.name}</h2>${ratingStars(book.stars[id])}</div>
    <p>${l.tip}</p>
    <button class="primary" data-do="sail" ${locked?'disabled':''}>${locked?icon('lock')+'Finish '+levels[id-1].name:icon('play')+verb}</button>`);
  // The description sets the available chart height. Measure after inserting it.
  plot($('chartSurface'),$('seaChart'),book,id);
}
function choose(next={}) {
  sel=next;
  board.selection=sel;
  clock.reset();banner('');
  renderWatch();
}
function renderWatch() {
  if(!game)return;
  const l=game.level,s=game.s;
  set('hud',hud(game,prefs));
  set('situation',situation(game,sel));
  set('commands',controls(game,sel,prefs));
  set('dockLinks',minor('guide','book','Guide')+soundControl(prefs)+control('settings','options','Settings'));
  for(let i=0;i<l.pads.length;i++) {
    const t=s.towers[i],post=$('posts').children[i];
    const label='Site '+(i+1)+(game.gold.includes(i)?', fast':'')+(t?', '+titleOf(t)+', rank '+rank(t):', build tower');
    post.setAttribute('aria-label',label);post.title=label;
    post.setAttribute('aria-pressed',i===sel.index);
  }
  const held=s.mode==='sail'&&(sel.index!=null||!!sel.type);
  if(held)$('hud').querySelector('.kicker').textContent='Wave on hold · '+(s.wave+1)+'/'+l.waves.length;
  layoutBanner();
  quickUpdate(game,sel);
  board.draw(0);
}
function embark(id,restart=false) {
  if(!levels[id]||id>book.unlocked)return;
  // Finish persisting the prior island before looking up a continuation.
  switchScreen('battle');
  const state=!restart&&book.runs.get(id);
  game=state?Game.restore(state,onEvent,book.difficulty):null;
  if(!game)game=new Game(id,onEvent,book.difficulty);
  book.last=id;book.save();book.checkpoint(game);
  const l=game.level;
  $('posts').innerHTML=l.pads.map((_,i)=>`<button type="button" class="post" data-do="site" data-id="${i}"></button>`).join('');
  board.selection=sel;
  board.bind(game);renderWatch();
  if(game.s.mode==='lost')openPanel('report');
  else if(game.paused)openPanel('pause');
  else if(game.s.rewound)banner('Wave rewound · Free refit until launch',2700);
  else if(!state&&l.intro&&l.id)banner(l.intro,5100);
  else if(!l.id&&!game.s.towers.some(Boolean)&&game.s.wave===0)banner('Tap a + to build your first tower',4200);
  announce(l.name+'. '+(l.intro||l.tip));
}
function onEvent(e) {
  board.emit(e);
  audio.play(e.kind,e.type);
  if(e.kind==='crack')banner('Shell cracked! Bell recharged · Gates B + C',2600);
  if(e.kind==='leak')announce(beasts[e.what].name+' escaped. '+game.s.life+(game.s.life===1?' heart left.':' hearts left.'));
  if(['won','lost','rest'].includes(e.kind)) {
    clock.reset();sel={};board.selection=sel;
    if(e.kind==='won')book.finish(game);else book.checkpoint(game);
    renderWatch();
    if(e.kind==='rest') {
      const r=game.s.receipt;
      const pay=game.level.interest?'Pay +'+r.award+' · Interest +'+r.interest:
        game.level.contract?'Wave clear · +'+r.award+' shells':'Bounties +'+r.bounty+' · Clear +'+r.award;
      banner(pay,2500);
      announce(pay+'. Balance '+game.s.money+' shells. Next, '+game.wave.name);
    } else {
      if(e.kind==='won'&&game.s.id===levels.length-1)audio.play('chorus');
      banner('');openPanel('report')
    }
  }
}
function start() {
  if(!game||game.s.mode!=='plan')return;
  if(game.start()) {
    book.checkpoint(game);choose();
    const boss=game.wave.queue.find(q=>beasts[q.kind].boss);
    if(boss)banner(beasts[boss.kind].name+' approaches',1600);
  }
}
function changedTower(msg) {
  book.checkpoint(game);choose();announce(msg);
}
function pause() {
  if(!game||!['plan','sail'].includes(game.s.mode))return;
  book.checkpoint(game);
  openPanel('pause');
}
function closePanels() {
  stack=[];
  if(sheet.open)sheet.close();
  if(game)game.paused=false;
  clock.reset();lastDraw=performance.now();
}
function dismiss() {
  if(stack.at(-1)==='report')return;
  stack.pop();
  if(stack.length)panelBody();
  else closePanels();
}
function openPanel(key) {
  if(game)game.paused=true;
  clock.reset();stack.push(key);
  panelBody();
  if(!sheet.open)sheet.showModal();
}
function panelBody(keepScroll=false) {
  const scroll=sheet.scrollTop;
  const p=stack.at(-1);
  if(!p)return;
  const before=sheet.contains(document.activeElement)?document.activeElement.dataset:{};
  const html={
    report:()=>report(game,book),
    pause:()=>pauseView(game,book),
    difficulty:()=>difficultyView(book),
    guide:()=>guideView(chapter,book.difficulty),
    settings:()=>optionsView(book,game),
    install:()=>installView(window.harbor.status()),
    forecast:()=>forecastView(game),
    restart:()=>topOfSheet('Restart this island?','Start over')+`<section class="inset stack"><p>This replaces the current watch on ${game.level.name}. Your best stars stay saved.</p>
      <button class="primary" data-do="replay">${icon('restart')}Restart island</button>${minor('dismiss','left','Cancel')}</section>`,
    empty:()=>topOfSheet('Sail without towers?','Empty islands')+`<section class="inset stack"><p>Tap a + to defend the lighthouse. You can still build during the wave.</p>
      <button class="primary" data-do="dismiss">${icon('add')}Build first</button>${minor('launch','play','Start anyway')}</section>`
  };
  sheet.dataset.panel=p;sheet.innerHTML=html[p]();
  decorate(sheet);
  const match=Array.from(sheet.querySelectorAll('button')).find(b=>b.dataset.do===before.do&&b.dataset.key===before.key&&b.dataset.id===before.id);
  const focus=(keepScroll&&match)||sheet.querySelector('.report .primary,button');
  if(sheet.open&&focus)focus.focus({preventScroll:true});
  sheet.scrollTop=keepScroll?scroll:0;
}
function refreshSettings() {
  book.save();applyPrefs();
  if(screen==='home')homeButtons();
  if(game)renderWatch();
  if(sheet.open)panelBody(true);
}
function handle(key,data) {
  const id=Number(data.id);
  const s=game?.s;
  const i=sel.index;
  if(!prefs.muted)audio.wake();
  if(!['ring','start','build','upgrade','sell','audio','toggle'].includes(key))audio.play('tap');
  switch(key) {
    case 'home':switchScreen('home');break;
    case 'difficulty':if(screen==='home'&&!game)openPanel('difficulty');break;
    case 'selectMode':
      if(screen==='home'&&!game&&book.select(data.key)) {
        closePanels();homeButtons();
        const label=difficulties[book.difficulty].name+' · '+book.total+' stars';
        announce(label);
        $('utility').querySelector('.mode').focus({preventScroll:true});
      }
      break;
    case 'chart':switchScreen('chart');break;
    case 'island':showTrip(id);break;
    case 'sail':embark(selected);break;
    case 'go':embark(book.current);break;
    case 'next':embark(s.id+1);break;
    case 'replay':embark(s.id,true);break;
    case 'retry':if(game.retry()) {
      closePanels();book.checkpoint(game);board.bind(game);choose();
      banner('Wave rewound · Free refit until launch',2700);
    }break;
    case 'resume':case 'dismiss':dismiss();break;
    case 'chapter':chapter=id;panelBody(true);break;
    case 'guide':chapter=0;openPanel('guide');break;
    case 'settings':case 'install':case 'forecast':case 'restart':openPanel(key);break;
    case 'prompt':window.harbor.install();panelBody(true);break;
    case 'retryCache':window.harbor.retry();break;
    case 'audio':case 'toggle':{
      const option=key==='audio'?'muted':data.key;
      if(['muted','music','reduced','contrast'].includes(option))prefs[option]=!prefs[option];
      refreshSettings();
      if(!prefs.muted) {audio.wake();audio.play('tap')}
      break;
    }
    case 'speed':prefs.speed=prefs.speed%3+1;refreshSettings();break;
    case 'pause':pause();break;
    case 'start':if(s.towers.some(Boolean))start();else openPanel('empty');break;
    case 'launch':closePanels();start();break;
    case 'ring':if(game.ring()) {book.checkpoint(game);renderWatch();announce(s.bell?'One bell charge left.':'Bell spent for this wave.')}break;
    case 'site':
      if(i===id)choose();
      else if(s.towers[id])choose({index:id});
      else choose({index:id,type:sel.type||'dart'});
      break;
    case 'pick':
      if(game.level.open.includes(data.type)) {
        if(sel.type===data.type&&i==null)choose();else choose({index:s.towers[i]?undefined:i,type:data.type});
      }
      break;
    case 'cancel':choose();break;
    case 'build':if(game.build(i,sel.type))changedTower(gear[sel.type].name+' built at site '+(i+1));break;
    case 'upgrade':if(game.upgrade(i,id))changedTower(titleOf(s.towers[i])+' upgraded to rank '+rank(s.towers[i]));break;
    case 'aim': {
      const aim=aims[(aims.indexOf(s.towers[i].aim)+1)%aims.length];
      if(game.aim(i,aim)) {book.checkpoint(game);renderWatch();announce('Aiming at '+aim)}
      break;
    }
    case 'sell':
      if(game.refund(i)===invested(s.towers[i])) {
        game.sell(i);changedTower('Full refund');
      } else choose({index:i,sell:true});
      break;
    case 'unsell':choose({index:i});break;
    case 'confirmSell':if(game.sell(i))changedTower('Tower sold');break;
  }
}
function restoreFocus(data) {
  const host=sheet.open?sheet:$(screen);
  if(document.activeElement!==document.body)return;
  const match=Array.from(host.querySelectorAll('button')).find(b=>b.dataset.do===data.do&&b.dataset.id===data.id&&b.dataset.type===data.type&&!b.disabled);
  (match||host.querySelector('.primary:not(:disabled),button:not(:disabled)'))?.focus({preventScroll:true});
}
document.addEventListener('click',e=>{
  const b=e.target.closest('button[data-do]');
  if(b&&!b.disabled&&(!sheet.open||sheet.contains(b))) {
    const data={...b.dataset};
    handle(data.do,data);
    if(!e.detail)restoreFocus(data);
  } else if(e.target===$('board')&&!sheet.open)choose();
  else if(e.target===sheet) {
    const b=sheet.getBoundingClientRect();
    if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)dismiss();
  }
});
sheet.addEventListener('cancel',e=>{e.preventDefault();dismiss()});
window.addEventListener('keydown',e=>{
  if(e.altKey||e.metaKey||e.ctrlKey||e.repeat)return;
  if(sheet.open) {
    if(e.key.toLowerCase()==='p'&&stack.at(-1)==='pause')dismiss();
    return;
  }
  if(screen==='chart'&&e.key==='Escape')switchScreen('home');
  if(!game)return;
  if(e.key==='Escape') {if(sel.type||sel.index!=null)choose();else pause();return}
  if(e.key.toLowerCase()==='p') {pause();return}
  if(e.code==='Space'&&e.target.tagName!=='BUTTON'&&!sel.type&&sel.index==null) {
    e.preventDefault();handle(game.s.mode==='plan'?'start':'ring',{});
  }
  if(/^[1-6]$/.test(e.key)) {
    const type=game.level.open[+e.key-1];
    if(type) {handle('pick',{type});$('commands').querySelector('button[aria-pressed="true"]')?.focus()}
  }
});
function movedAway() {
  clock.reset();audio.hush();
  if(game) {
    book.checkpoint(game);
    if(!sheet.open&&game.s.mode==='sail')pause();
  }
}
window.addEventListener('pagehide',movedAway);
document.addEventListener('freeze',movedAway);
document.addEventListener('visibilitychange',()=>{
  if(document.hidden)movedAway();else clock.reset();
});
window.addEventListener('pageshow',()=>clock.reset());
window.addEventListener('harborchange',()=>{
  if(stack.at(-1)==='install')panelBody(true);
  if(screen==='home')homeButtons();
});
let redraw;
function resize() {
  cancelAnimationFrame(redraw);
  redraw=requestAnimationFrame(()=>{
    if(screen==='chart')plot($('chartSurface'),$('seaChart'),book,selected);
    if(screen==='battle') {board.resize();layoutBanner()}
  });
}
const observer=new ResizeObserver(resize);
observer.observe($('stage'));observer.observe($('chartSurface'));
window.addEventListener('resize',resize);
function animate(now) {
  requestAnimationFrame(animate);
  if(screen!=='battle'||!game||document.hidden||sheet.open)return;
  const sailing=game.s.mode==='sail'&&sel.index==null&&!sel.type;
  if(sailing) {
    clock.frame(now,true,prefs.speed,()=>{game.step();return game.s.mode==='sail'});
    if(now-lastSave>900) {book.checkpoint(game);lastSave=now}
    audio.music(game.s.mode==='sail');
  } else clock.reset();
  if(now-lastDraw>1000/40&&(sailing||board.motion||board.effects.length)) {
    const dt=Math.min(.1,(now-lastDraw)/1000);
    lastDraw=now;
    if(sailing&&!sheet.open)quickUpdate(game,sel);
    board.draw(dt);
  }
}
applyPrefs();
switchScreen('home');
requestAnimationFrame(animate);
document.fonts.ready.then(resize);

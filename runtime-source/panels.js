import {guideURL} from './artwork.js';
import {gear,beasts,regions,difficulties,saleRule,HZ} from './catalog.js';
import {levels} from './levels.js';
import {newBosses} from './bosses.js';
import {normalScore} from './scores.js';
import {following,finaleId,chapters} from './navigation.js';
import {letter,stars} from './game.js';
import {icon,coin,number,sprite,ratingStars,statusAmount} from './icons.js';
import {playerTrophies,unlockMode,unlockTitle,qualifyingText,tierName} from './trophy-projection.private.js';

export const control=(what,glyph,label,cls='round')=>
  `<button type="button" class="${cls}" data-do="${what}" title="${label}" aria-label="${label}">${icon(glyph)}</button>`;
export const soundControl=prefs=>control('audio',prefs.muted?'mute':'audio',prefs.muted?'Turn sound on':'Mute sound');
export const minor=(what,glyph,label)=>`<button type="button" class="minor" data-do="${what}">${icon(glyph)}${label}</button>`;
export const price=(what,label,value,cash,cls='',extra='')=>`<button class="${cls}" data-do="${what}" data-price="${value}" ${extra} ${value>cash?'disabled':''}>${label} ${value===0?'<span class="coins">Free</span>':coin(value)}</button>`;
export function topOfSheet(title,kicker,close='dismiss'){
  return `<header class="sheethead"><div><span class="kicker">${kicker}</span><h2 id="modalHeading">${title}</h2></div>${close?control(close,'close','Close'):''}</header>`;
}
export function toggle(key,label,on,detail) {
  return `<button class="toggle" type="button" data-do="toggle" data-key="${key}" role="switch" aria-checked="${on}" aria-label="${label}">
    <span><strong>${label}</strong><small>${detail}</small></span><i></i></button>`;
}
export function autoChoice(prefs,details=false){
  const value=!prefs.autoNext?'off':prefs.autoDelay===0?'instant':'delay';
  const label={off:'Off',delay:'3 sec',instant:'Instant'};
  const title=details?'<span><strong>Auto-start next wave</strong><small id="paceHelp">Choose instant or a cancelable countdown. First waves, retries and resumed games start manually.</small></span>':'Auto-start';
  return `<label class="autoChoice ${details?'toggle':'minor pace'}" data-on="${prefs.autoNext}">${title}
    <b aria-hidden="true">${label[value]}${icon('next')}</b>
    <select data-key="autoNext" aria-label="Auto-start next wave" ${details?'aria-describedby="paceHelp"':''}>
      ${Object.keys(label).map(k=>`<option value="${k}" ${k===value?'selected':''}>${k==='delay'?'3 seconds':label[k]}</option>`).join('')}
    </select></label>`;
}
export const paceControls=prefs=>`<div class="paces">
  <button type="button" class="minor pace" data-do="toggle" data-key="pauseEdit" role="switch" aria-checked="${prefs.pauseEdit}" aria-label="Pause while editing">Pause while editing<b>${prefs.pauseEdit?'On':'Off'}</b></button>
  ${autoChoice(prefs)}</div>`;
const fullRefunds='All difficulties give 100% back while preparing a retry or planning any wave at Ferry Switch. Partial refunds round down.';
export const courseName=book=>difficulties[book.difficulty].name;
export function difficultyView(book) {
  const selected=key=>book.difficulty===key&&book.revision===normalScore(key);
  return topOfSheet('Difficulty','Current: '+courseName(book))+`<section class="inset stack">
    <p>Classic starts at 12 waves on the Shore and adds six in each new sea. Surge adds 10 waves per island, and Tempest adds 20. Each clear opens six optional Freeplay waves.</p>
    ${Object.entries(difficulties).map(([key,d])=>`<button type="button" class="choice" data-do="selectMode" data-key="${key}" aria-pressed="${selected(key)}">
       <span><b>${d.name}</b><strong>${d.hp}% enemy health</strong><small>Usual refund · ${saleRule(key)}</small></span>
       ${icon(selected(key)?'check':'next')}</button>`).join('')}
    <small class="note">${fullRefunds}</small>
  </section>`;
}
export function receipt(r,title='Final wave') {
  const amount=r.bounty+r.award+r.interest;
  return `<div class="receipt">
    <strong>${title} · +${amount} shells</strong>
    <div><span>Bounties<b data-pay="bounty">+${r.bounty}</b></span>
    <span>Clear pay<b data-pay="award">+${r.award}</b></span>
    ${r.interest?' <span>Interest<b data-pay="interest">+'+r.interest+'</b></span>':''}
    <span>Balance<b data-pay="balance">${icon('shell')}${r.balance}</b></span></div>
    <small>Each island has its own budget.</small>
  </div>`;
}
function levelInput(key,caption,p){
  return `<label class="levelControl"><span>${caption}</span><input type="range" min="0" max="100" step="1" value="${p[key]}" data-volume="${key}" aria-label="${caption}"><output>${p[key]}%</output></label>`;
}
export const activitiesView=()=>{
  const {unlocks,counts,requirements}=playerTrophies();
  const tile=(kind,mode,iconKey)=>{
    const title=unlockTitle[kind],{by,closest,count}=requirements[kind],open=!!by;
    return '<button type="button" class="choice" data-do="'+kind+'" '+(open?'':'disabled')+'><span><b>'+title+'</b><strong>'+(open?'Unlocked via '+tierName(by):'Locked · '+count+'/24 on '+tierName(closest))+'</strong><small>Clear all 24 on one difficulty: '+qualifyingText(mode)+'. Any star rating counts.</small></span>'+icon(iconKey)+'</button>'
  };
  return topOfSheet('Activities','Play outside the campaign')+'<section class="inset stack">'+tile('practice',unlockMode.practice,'flag')+tile('rescue',unlockMode.rescue,'bell')+'<small class="note">Lean Budget Watch in Trophies: '+(unlocks.lean?'unlocked.':counts.tempest+'/24 Tempest islands cleared.')+' These activities do not change ranked progress.</small></section>'
};
const progressMessages={
  pending:'Reset confirmed. Reload to finish when storage is available.',
  changed:'Progress was reset. Reload Kelpchime to continue.',
  unavailable:'Progress status could not be checked. Reload Kelpchime to check again.'
};
export const progressIssue=state=>progressMessages[state]||'';
export const watchConflict='Another tab changed this game. Its save is protected. Changes in this tab were not saved.';
export const reloadProgress=(label='Reload game')=>'<button class="primary" data-do="reloadProgress">'+icon('restart')+label+'</button>';
export function saveBlockedView(message){
  return topOfSheet('Game paused','Saved progress',null)+'<section class="inset stack"><p class="note saveAlert" role="alert">'+message+'</p>'+
    reloadProgress(message===watchConflict?'Reload saved game':undefined)+minor('home','home','Main menu')+'</section>'
}
export function optionsView(book,g) {
  const status=!book.side&&progressIssue(book.progressStatus());
  if(status)return topOfSheet('Settings',courseName(book))+'<section class="inset stack"><p class="note saveAlert" role="alert">'+status+'</p>'+reloadProgress()+'</section>';
  const p=book.prefs,current=book.chart.receipt,r=current??book.previousReceipt;
  const track=(g?.level||levels[book.current]).track;
  const song=(track.status==='audition'?'Audition · ':'')+track.title;
  const alarm=book.side?'Temporary settings. Returning to campaign restores your preferences.':
    book.conflicts.size?'Another tab changed a saved game. Reload to use its save.':
    book.newer||book.bad.size?'Newer saves are protected. Update this copy to continue saving.':
    g&&book.watchPending(g.s.id,g.s.free)?'Recent changes to this game are in this session only. Resume and pause again to retry.':
    book.unsavedWatches?'Some changes are in this session only. Keep this tab open.':
    book.settingsPending||!book.writable?'Settings are in this session only.':'Progress and settings are saved on this device.';
  return topOfSheet('Settings',book.side?g.side.label:courseName(book))+`<section class="inset">
    ${toggle('muted','Sound',!p.muted,'All game audio')}
    ${toggle('music','Music',p.music,song)}
    <details class="volumes"><summary>Volume levels</summary>
      ${levelInput('musicVolume','Music level',p)}${levelInput('sfxVolume','Effects level',p)}</details>
    ${toggle('pauseEdit','Pause while editing',p.pauseEdit,'Pause combat and countdowns while building or upgrading.')}
    ${book.side?'':autoChoice(p,true)}
    ${toggle('still','Still scenery',p.still,'Calm the water and keep the attack animations.')}
    ${toggle('reduced','Reduce motion',p.reduced,'Fewer flashes, still water and static menus')}
    ${toggle('contrast','High contrast',p.contrast,'Outlined swimmers and prioritized health bars')}
    <button data-do="speed" class="toggle"><strong>Wave speed</strong><span class="pill">${p.speed}×</span></button>
    <p class="note">${alarm}</p>
    ${r?receipt(r,levels[r.id].name+(current?' · Last win':' · Earlier win')):''}
    ${book.side?'':minor('install','install','Install & offline play')}
    ${!book.side&&!g?minor('resetProgress','restart','Reset Progress'):''}
    </section>`;
}
export function pauseView(game,book) {
  const l=game.level,s=game.s;
  return topOfSheet('Paused',game.rules.name+' · '+number(l.ordinal)+' · '+l.name)+`<section class="inset stack">
    <div class="statusline"><span>Wave ${s.wave+1} of ${l.waves.length}${s.free?' · Freeplay':''}</span>${statusAmount('heart',s.life,'hearts')}${statusAmount('shell',s.money,'shells')}</div>
    <button data-do="resume" class="primary">${icon('play')}Resume</button>
    ${paceControls(book.prefs)}
    <div class="twocol">${minor('guide','book','Field guide')}${minor('settings','options','Settings')}</div>
    <div class="twocol">${minor('chart','chart','Sea chart')}${minor('home','home','Main menu')}</div>
    ${minor('restart','restart',s.free?'Restart Freeplay':'Restart island')}
    <small class="note">${book.watchSaved(game)?'This game is saved on your device.':book.conflict(l.id,s.free,s.layout??null)?'Another tab changed this game. Reload to continue from its last save.':'Latest changes are in this session only. Resume and pause again to retry.'}</small>
    </section>`;
}
// These are local battle tips, not restrictions on the general Field Guide.
function swimmerTip(g,key){
 const has=k=>g.open.includes(k),original=beasts[key].info;
 switch(key){
  case 'b':return has('dart')?original:'Follows the current. Place a tower on an inside bend to cover more of the route.';
  case 'f':return has('kelp')?original:'Sprints through short lanes. Cover the longest stretch you can before the Bell.';
  case 's':
   if(has('bomb')&&has('kelp'))return original;
   return 'Tiny fish travel in shoals. '+(has('bomb')?'A Mortar blast can hit several at once.':has('kelp')?'A Kelp pulse can hit several at once.':'Use attacks that hit several swimmers at once.');
  case 'c':return has('lens')?original:'Its shell blocks 8 damage per hit. Use heavy blows or piercing attacks.';
  case 'r':return has('kelp')?original:'Dashes every three seconds unless slowed or stunned. Interrupt it before the sprint.';
  case 'o':return has('ember')?original:'Regrows a quarter of its health every three seconds. Use a concentrated burst between heals.';
  case 'unmooredB':{
   const available=['dart','lens','ember'].filter(has).map(k=>gear[k].name);
   if(available.length===3)return original;
   return 'The bright weak point turns through three positions. '+(available.length?available.join(' and ')+' deal extra damage when facing it. ':'')+'Two warnings precede a surge down its channel.'
  }
  default:return original
 }
}
function localCue(g,text=''){
 if(!g.open.includes('ember'))text=text.replace('Use Ember or a concentrated burst.','Use a concentrated burst between heals.');
 if(g.noBell||!g.open.includes('kelp'))text=text.replace('with Kelp or Ring Bell.',g.noBell?(g.open.includes('kelp')?'with a Kelp pulse.':'with a slowing or stunning attack.'):'with a slow, a stun, or Ring Bell.');
 return text
}
export function forecastView(g) {
  const l=g.level,w=g.wave,n=g.s.wave;
  const region=regions[l.region];
  const counts={};
  for(const {kind,lane} of w.queue){
    counts[kind]??=Array(l.routes.length).fill(0);counts[kind][lane]++;
  }
  const interest=g.interest(g.s.checkpoint?.money??g.s.money);
  const rules=g.side?(g.side.hint||(g.gates?g.side.advice[n===4?0:1]+
    (n===4?' You have three hearts and two waves.':''):
    'This practice watch does not change campaign progress.')):'';
  return topOfSheet(w.name,g.rules.name+' · Wave '+(n+1)+(g.side?' · '+g.side.label:' of '+l.waves.length))+`<section class="inset">
    ${rules?`<p class="tip" data-watch-rules><strong>Watch rules.</strong> ${rules}</p>`:''}
    ${!g.side&&!n&&l.intro&&l.intro!==l.tip&&l.intro!==w.cue?`<p class="tip" data-island-tip><strong>Island tip.</strong> ${l.intro}</p>`:''}
    <p class="tip" data-wave-tip>${localCue(g,w.cue||l.tip)}</p>${w.cue&&w.cue!==l.tip?'<p data-map-tip>'+localCue(g,l.tip)+'</p>':''}
    ${l.waves[n+1]&&(!g.side||g.gates&&n===4)?`<details class="scout"><summary>Scout wave ${n+2} · ${l.waves[n+1].name}</summary>
      <p>${localCue(g,l.waves[n+1].cue)}</p>
      ${l.waves[n+1].lanes.map(lane=>{
        const lineup=l.waves[n+1].queue.filter(v=>v.lane===lane).map(v=>v.kind);
        return '<p><b>Gate '+letter(lane)+'</b> · '+[...new Set(lineup)].map(k=>lineup.filter(a=>a===k).length+' '+beasts[k].name).join(', ')+'</p>'
      }).join('')}</details>`:''}
    <p class="logline">${g.side?.sandbox?'<b>Practice builds and upgrades are free.</b>':`<b>${n===l.waves.length-1?'Final wave · ':''}Clear pay +${g.clearPay()} shells.</b>
      ${l.contract?'No kill bounties.':'You also keep each bounty.'}
      ${l.interest?'Interest +'+interest+' at this launch balance.':''}
      ${g.freeRefit?'Full refunds until launch.':''}`}
      ${g.gold.length?(g.side?.master?'Fast sites this wave · ':'Fast sites · ')+g.gold.map(i=>i+1).join(' and ')+'. Reload time −20%.':''}
      ${g.peals>1?'Two Ring Bell charges.':''}</p>
    ${Object.entries(counts).map(([key,lanes])=>`<article class="entry">${sprite(key)}<div>
        <h3>${beasts[key].name}</h3><strong>${g.health(key)} HP · ${lanes.map((a,i)=>a?'Gate '+letter(i)+' × '+a:'').filter(Boolean).join(' · ')}</strong>
        <p>${swimmerTip(g,key)}</p></div></article>`).join('')}
    ${g.s.receipt?`<p class="logline">Last wave · +${g.s.receipt.bounty} bounties, +${g.s.receipt.award} clear pay${g.s.receipt.interest?', +'+g.s.receipt.interest+' interest':''}.</p>`:''}
    ${n===0?`<p class="logline"><b>${region.title}</b> · ${region.story}</p>`:''}
    ${minor('guide','book','Field guide')}
  </section>`;
}
const scenic=key=>Object.hasOwn(newBosses,key)||key==='keel';
const sceneHeight=key=>scenic(key)?324:({bomb:984,shoal:607,b:648,f:648}[key]||651);
function artButton(key,t,index){
  const h=sceneHeight(key);
  return `<button type="button" class="plate" data-type="${key}" data-do="painting" aria-label="View art · ${t.name}" style="--plateWidth:${(486*50/h).toFixed(2)}vh">
    <img loading="${index?'lazy':'eager'}" decoding="async" width="486" height="${h}" src="${guideURL(key)}" alt="${t.name} field painting">
    <span>View art</span>
  </button>`
}
export function paintingView(key){
 const list=Object.hasOwn(gear,key)?gear:beasts,all=Object.keys(list),index=all.indexOf(key);
 const other=n=>all[(index+all.length+n)%all.length];
 const t=list[key];
 return topOfSheet(t.name,'Field guide · '+number(index+1)+' / '+all.length)+`<figure class="fullPainting${scenic(key)?' scenic':''}">
   <img width="486" height="${sceneHeight(key)}" src="${guideURL(key)}" alt="${t.name} · Full field painting">
   ${scenic(key)?`<figcaption>${sprite(key)}<div><strong>Field notes</strong><p>${t.info}</p></div></figcaption>`:''}
  </figure>
  <div class="artNav"><button class="minor" data-do="turnPlate" data-type="${other(-1)}">${icon('left')}Previous</button>
    <button class="minor" data-do="turnPlate" data-type="${other(1)}">Next${icon('next')}</button></div>`
}
function indexView(tab){
 if(!tab)return '';
 const list=tab===1?gear:beasts;
 return `<label class="guideFind">Jump to
   <select id="guideFind"><option value="">${tab===1?'Pick a tower':'Pick a swimmer'}</option>
    ${Object.entries(list).map(([key,t])=>`<option value="${key}">${t.name}</option>`).join('')}
   </select></label>`
}
export function guideView(tab,difficulty='classic',noBell=false) {
  const rules=`<div class="rules">
    <h3>Protect the bell towers</h3>
    <p>Follow the arrows from each lettered gate to a bell tower. Every swimmer that reaches it costs hearts. Keep at least one heart to unlock the next island. Lighthouses are scenery.</p>
    <h3>Read the current</h3>
    <p>Tap the wave forecast to see who’s coming and which gates open. Swipe the tower row or tap its arrows to see more. Choose a tower and a +. The bright paths inside the circle show where it can fire. Build with shells, then start the wave.</p>
    <h3>Use Ring Bell</h3>
    <p>${noBell?'Ring Bell is disabled in this Watch. Defend the bell towers with placement and upgrades.':'Ring Bell pushes swimmers back and briefly stuns them. You start each wave with one charge, or two on Echo Strait. Use it when a group is within reach of several towers. Bosses resist stuns, push and slow.'}</p>
    <h3>Build and upgrade</h3>
    <p>Tap a tower to upgrade it. Pick a specialty at rank III and master it at rank IV. Gold sites shorten reloads by 20%; the Keel has fixed recovery.</p>
    <p><b>${difficulties[difficulty].name} · ${difficulties[difficulty].hp}% enemy health.</b> Usual refund · ${saleRule(difficulty)} ${fullRefunds}</p>
    <p>Each island starts with its own budget. Bounties arrive when swimmers fall. Clear pay arrives after every wave, including the last. Drydock and Tollwater pay no bounties.</p>
    <p>First targets the swimmer nearest the bell tower it is headed for. Strong prioritizes maximum health. Hunt picks Menders, then First. Kelp always hits everyone in reach.</p>
    <h3>Set the pace</h3>
    <p>Pause while editing holds the wave while you build or upgrade. Turn it off in Pause or on the main menu to keep the wave moving.</p>
    <p>Beside Start wave, choose Auto-start off, a three-second countdown or Instant. Tap Cancel to wait. If editing holds the next wave, cancel before closing the editor or your chosen delay begins. First waves, retries and restored waves wait for you to start.</p>
    <h3>Choose a link</h3>
    <p>Aiming Buoy moves the origin of its partner’s shots for a short time. Chorus adds a hit on a different swimmer. Both need an attacker in reach. Tap Link to cycle through eligible partners. Supports cannot link to each other.</p>
    <p>Tap Gate on an Urchin Bed to move its traps. Redirecting during play empties the bed. Tap Post to cycle outlined Loom targets. Similar crossings favor the shorter thread. Numbers mark where the line crosses a lane. + means another hit farther along; * marks both. A swimmer can take a later hit, but not two at once. ${globalThis.KELP_LACE?'Tide Ram leads the first swimmer and fills its wheel before each push.':'Tide Ram aims ahead of swimmers. Tap Auto-aim and drag or use the slider to lock a direction. Tap the bearing and choose Auto to follow swimmers again.'} A broad fan moves more swimmers and a narrow jet weakens armor longer. Ring Bell and all Tide Rams share a push limit.</p>
    <h3>Stars &amp; second chances</h3>
    <p>Keep every heart for three stars, three to five for two. Glass Bell gives you just one heart. If you run out of hearts, retry the wave to recover its starting towers and balance.</p>
    <h3>Freeplay</h3>
    <p>Choose Freeplay after a win for six more waves with your final towers, shells and hearts. Start wave 1 yourself. Auto-start can advance waves 2–6. Resume from the sea chart until you replay that island on the same difficulty. Win again for a fresh Freeplay run. Freeplay never changes stars or unlocks.</p>
    <h3>Keyboard</h3>
    <p>Tab to a site or button. Enter selects. In the tower row, Left and Right move focus. Home and End reach the first and last towers. Keys 1–9, 0, Q, W, E, R, T and Y select towers in island order, even offscreen. On the compass, arrows adjust the bearing. Escape cancels or pauses, P pauses and resumes. With the board focused, Space starts a wave${noBell?'':' or uses Ring Bell'}.</p>
    <p class="note">Kelpchime · Original art, code and sound. Fraunces and DM Sans are distributed under the SIL Open Font License.</p>
  </div>`;
  const towers=Object.entries(gear).map(([key,t],i)=>`<article class="entry chapterArt">${artButton(key,t,i)}<div>
    <div class="guideLabel">${sprite(key)}<h3>${t.name} ${coin(t.cost)}</h3></div><p>${t.info}</p>
    <strong>${t.tag} · ${t.levels[0].range} ${key==='loom'?'tether reach · On crossing':'base reach · '+(t.levels[0].delay/HZ).toFixed(2)+'s'}</strong>
    <p>Ranks II / III / IV cost ${t.price.join(' / ')} shells.</p>
    ${t.branches.map((name,i)=>`<p><b>${name}</b> · ${t.notes[i]}<br><b>IV · ${t.crowns[i]}</b> · ${t.perks[i]}</p>`).join('')}
    </div></article>`).join('');
  const swimmers=Object.entries(beasts).map(([key,t],i)=>`<article class="entry chapterArt">${artButton(key,t,i)}<div>
    <div class="guideLabel">${sprite(key)}<h3>${t.name}</h3></div><strong>${t.harm} ${t.harm===1?'heart':'hearts'} per escape</strong>
    <p>${t.info}</p></div></article>`).join('');
  return topOfSheet('Field guide','Kelpchime')+`<nav class="tabs" aria-label="Guide sections">${['Basics','Towers','Swimmers'].map((x,i)=>`<button data-do="chapter" data-id="${i}" aria-pressed="${tab===i}">${x}</button>`).join('')}</nav>${indexView(tab)}<section class="inset">${[rules,towers,swimmers][tab]}</section>`;
}
export function installView(h) {
  const ios=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  const apple=`<h3>iPhone or iPad</h3>
    <p>Open this page in Safari. Tap Share (or More, then Share). Choose <b>Add to Home Screen</b>. Turn on <b>Open as Web App</b> if shown, then tap Add. If missing, use Edit Actions in the share menu.</p>`;
  const android=`<h3>Android</h3>
    <p>In Chrome, tap the ⋮ menu. Choose <b>Install app</b>, <b>Install and create shortcut</b> or <b>Add to Home screen</b>, then Install. A shortcut alone may still open a browser tab.</p>
    <p>If Install is missing, open the link directly in Chrome outside private mode. Check that you’re online and reload. The browser decides when to offer the prompt.</p>`;
  return topOfSheet('Install & offline play','Take the coast with you')+`<section class="inset rules">
    <p class="tip" role="status">${h.cached?icon('check'):icon('info')} ${h.offline}</p>
    ${!h.cached?`<button class="minor" data-do="retryCache" ${h.busy?'disabled':''}>${h.busy?'Checking…':'Retry offline setup'}</button>`:''}
    ${h.update?'<p>A new edition is ready. Close every Kelpchime tab and reopen to switch. Your progress stays here.</p>':''}
    ${h.installed?'<h3>Installed</h3>':!ios?`<button data-do="prompt" class="primary" ${h.installing?'disabled':''}>${icon('install')}${h.installing?'Checking…':h.canPrompt?'Install Kelpchime':'Check for install'}</button>`:''}
    ${h.hint?`<p role="status">${h.hint}</p>`:''}
    ${!h.installed?(ios?apple+android:android+apple):''}
    <h3>Before sailing offline</h3>
    <p>Open the Home Screen app online once and wait for “Ready offline”. Saves are local. Browsers and Home Screen apps may have separate storage. Clearing site data removes progress.</p>
  </section>`;
}
// The engine records every arrival on the final tick, even after zero hearts.
function fatalLeak({checkpoint,leaks}) {
  let hearts=checkpoint.life;
  if(!Number.isInteger(hearts)||hearts<1||!Array.isArray(leaks))return null;
  for(const kind of leaks){
    if(!Object.hasOwn(beasts,kind))return null;
    hearts-=beasts[kind].harm;
    if(hearts<=0)return kind;
  }
  return null;
}
export function report(g,book,acknowledged=false) {
  const l=g.level,s=g.s,won=s.mode==='won',final=l.id===finaleId&&!s.free,ok=s.free?acknowledged:book.credited(g);
  if(won&&!ok&&book.conflict(l.id,s.free,s.layout??null))return saveBlockedView(watchConflict);
  const fatal=won?null:fatalLeak(s);
  const reason=fatal?`${beasts[fatal].name} took the last heart`:'The last heart was lost';
  const name=won?(s.free?'Beyond the reef':final?'The coast sings':l.bellTowers>1?'Bell towers defended':'Bell tower defended'):'Bell tower breached';
  const summary=won?s.free?'All six extra waves are clear. Your campaign stars are safe.':final?(s.scoreRevision>1&&s.difficulty!=='classic'?'The Unmoored sinks below the lanterns. The last bell rings clear.':s.scoreRevision>1?'All three currents go quiet. The last bell rings clear.':'The last bell rings. The Soundless dives, and for the first time in a hundred tides the little Blinks sing back.'):
    s.life===g.maxLife?'Perfect defense. Every swimmer turned away.':'Island defended. Keep every heart to earn three stars.':
    `${reason} in wave ${s.wave+1}. Wave advice: ${g.wave.cue||l.tip}`;
  const next=levels[following(l.id)];
  const more=won&&!ok?`<p role="alert" class="note saveAlert">${s.free?'Freeplay completion could not be saved. Campaign credit is safe.':'Victory still needs saving. Keep this tab open and retry. Your previous checkpoint stays in place if saving fails.'}</p>
   <button class="primary" data-do="retrySave">${icon('restart')}Retry save</button>`:
    won&&next&&!s.free?`<button class="primary" data-do="next">${book.runs.has(next.id)?'Resume':'Next'} · ${next.name} ${icon('next')}</button>`:
    won?`<button data-do="chart" class="primary">${icon('chart')}Sea chart · ${book.total}/${levels.length*3} ${icon('star')}</button>`:
    `<button class="primary" data-do="retry">${icon('restart')}Retry wave ${s.wave+1}</button><p class="note">Restore ${s.checkpoint.money} shells and your starting towers. Full refunds until the wave starts.</p>`;
  const extra=won&&ok&&!s.free?`<button class="minor waveExtra" data-do="free" data-id="${l.id}">${icon('wave')}${book.state(l.id,'freeRuns',s.layout??null)?'Resume Freeplay':'Freeplay · 6 extra waves'}</button>`:'';
  return `<section class="report ${won?'victory':''} ${won&&final?'finale':''}">
    ${won&&final?'<canvas id="coda" aria-hidden="true"></canvas>':''}
    <span class="kicker">${s.free?'Freeplay · ':l.fixture?'Layout test · ':''}${g.rules.name} · ${number(l.ordinal)} · ${l.name}</span>
    ${won&&!s.free?ratingStars(stars(s.life,g.maxLife)):fatal?sprite(fatal):''}
    <h2 id="modalHeading">${name}</h2>
    <p>${summary}</p>
    ${won&&ok&&g.unlockNotice?'<p class="dispatch" role="status"'+(g.masteryUnlocked?' data-mastery-victory':'')+'>'+g.unlockNotice+'</p>':''}
    <div class="statusline">${statusAmount('heart',s.life+'/'+g.maxLife,'hearts')}<span>${s.kills} stopped</span><span>${icon('bell')}Ring Bell ×${s.uses}</span></div>
    ${won?receipt(s.receipt):''}
    ${more}${extra}
    ${won&&!ok?minor('home','home','Return to menu'):`<div class="twocol">${minor('replay','restart',won?'Replay':'Start over')}${won&&(final||s.free)?minor('home','home','Main menu'):minor('chart','chart','Sea chart')}</div>`}
  </section>`;
}

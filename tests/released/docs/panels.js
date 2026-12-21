import {gear,beasts,regions,difficulties,saleRule,HZ} from './catalog.js';
import {levels} from './levels.js';
import {letter,stars} from './game.js';
import {icon,coin,number,sprite,ratingStars} from './icons.js';

export const control=(what,glyph,label,cls='round')=>
  `<button type="button" class="${cls}" data-do="${what}" title="${label}" aria-label="${label}">${icon(glyph)}</button>`;
export const soundControl=prefs=>control('audio',prefs.muted?'mute':'audio',prefs.muted?'Turn sound on':'Mute sound');
export const minor=(what,glyph,label)=>`<button type="button" class="minor" data-do="${what}">${icon(glyph)}${label}</button>`;
export const price=(what,label,value,cash,cls='',extra='')=>`<button class="${cls}" data-do="${what}" ${extra} ${value>cash?'disabled':''}>${label} ${coin(value)}</button>`;
export function topOfSheet(title,kicker,close='dismiss'){
  return `<header class="sheethead"><div><span class="kicker">${kicker}</span><h2 id="modalHeading">${title}</h2></div>${close?control(close,'close','Close'):''}</header>`;
}
export function toggle(key,label,on,detail) {
  return `<button class="toggle" type="button" data-do="toggle" data-key="${key}" role="switch" aria-checked="${on}" aria-label="${label}">
    <span><strong>${label}</strong><small>${detail}</small></span><i></i></button>`;
}
export function difficultyView(book) {
  return topOfSheet('Difficulty','Choose your waters')+`<section class="inset stack">
    <p>Each difficulty has its own stars and saved islands. Switch from the main menu any time. A watch keeps its original rules.</p>
    ${Object.entries(difficulties).map(([key,d])=>`<button type="button" class="choice" data-do="selectMode" data-key="${key}" aria-pressed="${book.difficulty===key}">
       <span><b>${d.name}</b><strong>${d.hp}% enemy health</strong><small>Sales return ${saleRule(key)}</small></span>
       ${icon(book.difficulty===key?'check':'next')}</button>`).join('')}
    <small class="note">All modes give full refunds until launch after a rewind and between waves at Ferry Switch. Other sales round down.</small>
  </section>`;
}
function receipt(r,title='Final wave') {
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
export function optionsView(book,g) {
  const p=book.prefs,r=book.chart.receipt;
  const alarm=!book.writable?'Storage unavailable. Your progress lasts for this session only.':
    book.newer||book.bad.size?'Newer saves are protected. Update this copy to continue saving.':'Progress and sound settings are saved on this device.';
  return topOfSheet('Settings',difficulties[book.difficulty].name+' · Captain’s log')+`<section class="inset">
    ${toggle('muted','Sound',!p.muted,'All game audio')}
    ${toggle('music','Music',p.music,'A quiet melody during waves')}
    ${toggle('reduced','Reduce motion',p.reduced,'Fewer flashes, still water and static menus')}
    ${toggle('contrast','High contrast',p.contrast,'Outlined creatures and persistent health bars')}
    <button data-do="speed" class="toggle"><strong>Wave speed</strong><span class="pill">${p.speed}×</span></button>
    <p class="note">${alarm}</p>
    ${r?receipt(r,levels[r.id].name+' · Last win'):''}
    ${minor('install','install','Install & offline play')}
    </section>`;
}
export function pauseView(game,book) {
  const l=game.level,s=game.s;
  return topOfSheet('Paused',game.rules.name+' · '+number(l.id+1)+' · '+l.name)+`<section class="inset stack">
    <div class="statusline"><span>Wave ${s.wave+1} of ${l.waves.length}</span><span>${icon('heart')} ${s.life}</span>${coin(s.money)}</div>
    <button data-do="resume" class="primary">${icon('play')}Resume</button>
    <div class="twocol">${minor('guide','book','Field guide')}${minor('settings','options','Settings')}</div>
    <div class="twocol">${minor('chart','chart','Sea chart')}${minor('home','home','Main menu')}</div>
    ${minor('restart','restart','Restart island')}
    <small class="note">${book.writable&&!book.newer&&!book.bad.has(l.id)?'Leave any time. This watch is saved on your device.':'This watch is available in this session only.'}</small>
    </section>`;
}
export function forecastView(g) {
  const l=g.level,w=g.wave,n=g.s.wave;
  const region=regions[l.region];
  const counts={};
  for(const {kind,lane} of w.queue){
    counts[kind]??=Array(l.routes.length).fill(0);counts[kind][lane]++;
  }
  const interest=g.interest(g.s.checkpoint?.money??g.s.money);
  return topOfSheet(w.name,g.rules.name+' · Wave '+(n+1)+' of '+l.waves.length)+`<section class="inset">
    <p class="tip">${l.tip}</p>
    <p class="logline"><b>${n===l.waves.length-1?'Final wave · ':''}Clear pay +${l.stipend} shells.</b>
      ${l.contract?'No kill bounties.':'You also keep each bounty.'}
      ${l.interest?'Interest +'+interest+' at this launch balance.':''}
      ${g.freeRefit?'Full refunds until launch.':''}
      ${g.gold.length?'Fast sites · '+g.gold.map(i=>i+1).join(' and ')+'.':''}
      ${g.peals>1?'Two bell charges.':''}</p>
    ${Object.entries(counts).map(([key,lanes])=>`<article class="entry">${sprite(key)}<div>
        <h3>${beasts[key].name}</h3><strong>${g.health(key)} HP · ${lanes.map((a,i)=>a?'Gate '+letter(i)+' × '+a:'').filter(Boolean).join(' · ')}</strong>
        <p>${beasts[key].info}</p></div></article>`).join('')}
    ${g.s.receipt?`<p class="logline">Last wave · +${g.s.receipt.bounty} bounties, +${g.s.receipt.award} clear pay${g.s.receipt.interest?', +'+g.s.receipt.interest+' interest':''}.</p>`:''}
    ${n===0?`<p class="logline"><b>${region.title}</b> · ${region.story}</p>`:''}
    ${minor('guide','book','Field guide')}
  </section>`;
}
export function guideView(tab,difficulty='classic') {
  const rules=`<div class="rules">
    <h3>Keep the lighthouse ringing</h3>
    <p>Swimmers follow the arrows from lettered gates. Each escape costs hearts. Finish with at least one heart to light the next island.</p>
    <h3>Read the current</h3>
    <p>Tap the wave forecast to see who’s coming and which gates open. Select a + and a tower. The bright paths inside the circle show where it can fire. Build with shells, then start the wave.</p>
    <h3>Ring the bell</h3>
    <p>One bell charge per wave pushes every swimmer back and stuns it. Echo Strait gives two. Ring when a group is inside several towers’ reach. Bosses resist stuns, push and slow.</p>
    <h3>Refit as you go</h3>
    <p>Select a site to hold the wave while you build or upgrade. Pick a specialty at rank III. Master it at rank IV. Gold islands shorten reloads by 20%.</p>
    <p><b>${difficulties[difficulty].name} · ${difficulties[difficulty].hp}% enemy health.</b> Sales return ${saleRule(difficulty)} Refunds round down. Change difficulty on the main menu to play a separate chart.</p>
    <p>Each island starts with its own budget. Bounties arrive when swimmers fall. Clear pay arrives after every wave, including the last. Drydock and Tollwater pay no bounties.</p>
    <p>First shoots the target closest to home. Strong prioritizes maximum health. Hunt picks Menders, then First. Kelp always hits everyone in reach.</p>
    <h3>Stars &amp; second chances</h3>
    <p>Keep every heart for three stars, three to five for two. Glass Bell gives you just one heart. If the bell falls, rewind the wave to recover its starting towers and balance. Every mode gives a free refit until launch after a rewind and between waves at Ferry Switch.</p>
    <h3>Keyboard</h3>
    <p>Tab to a site or button. Enter selects. Keys 1–6 select towers. Escape cancels or pauses, P pauses and resumes. Space starts a wave or rings the bell when the board has focus.</p>
    <p class="note">Kelpchime · Original art, code and sound. Fraunces and DM Sans are distributed under the SIL Open Font License.</p>
  </div>`;
  const towers=Object.entries(gear).map(([key,t])=>`<article class="entry">${sprite(key)}<div>
    <h3>${t.name} ${coin(t.cost)}</h3><p>${t.info}</p>
    <strong>${t.levels[0].power} damage · ${t.levels[0].range} reach · ${(t.levels[0].delay/HZ).toFixed(1)}s</strong>
    <p>Ranks II / III / IV cost ${t.price.join(' / ')} shells.</p>
    ${t.branches.map((name,i)=>`<p><b>${name}</b> · ${t.notes[i]}<br><b>IV · ${t.crowns[i]}</b> · ${t.perks[i]}</p>`).join('')}
    </div></article>`).join('');
  const swimmers=Object.entries(beasts).map(([key,t])=>`<article class="entry">${sprite(key)}<div>
    <h3>${t.name}</h3><strong>${t.harm} ${t.harm===1?'heart':'hearts'} per escape</strong>
    <p>${t.info}</p></div></article>`).join('');
  return topOfSheet('Field guide','Kelpchime')+`<nav class="tabs" aria-label="Guide sections">${['Basics','Towers','Swimmers'].map((x,i)=>`<button data-do="chapter" data-id="${i}" aria-pressed="${tab===i}">${x}</button>`).join('')}</nav><section class="inset">${[rules,towers,swimmers][tab]}</section>`;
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
export function report(g,book) {
  const l=g.level,s=g.s,won=s.mode==='won',final=l.id===levels.length-1;
  const reason=s.leaks.length?beasts[s.leaks.at(-1)].name:'';
  const name=won?(final?'The coast sings':'Bell restored'):'The bell fell silent';
  const summary=won?(final?'All eighteen bells answer. The Soundless dives, and for the first time in a hundred tides the little Blinks sing back.':
    (s.life===g.maxLife?'A perfect watch. Every swimmer turned away.':'The light still burns. Keep all six hearts to earn three stars.')):
    `${reason} broke through in wave ${s.wave+1}. ${l.tip}`;
  const next=levels[l.id+1];
  const more=won&&next?`<button class="primary" data-do="next">${book.runs.has(next.id)?'Resume':'Next'} · ${next.name} ${icon('next')}</button>`:
    won?`<button data-do="chart" class="primary">${icon('chart')}Sea chart · ${book.total}/${levels.length*3} ${icon('star')}</button>`:
    `<button class="primary" data-do="retry">${icon('restart')}Retry wave ${s.wave+1}</button><p class="note">Restore ${s.checkpoint.money} shells and your starting towers. Free refit until launch.</p>`;
  return `<section class="report ${won?'victory':''} ${won&&final?'finale':''}">
    ${won&&final?'<canvas id="coda" aria-hidden="true"></canvas>':''}
    <span class="kicker">${g.rules.name} · ${number(l.id+1)} · ${l.name}</span>
    ${won?ratingStars(stars(s.life,g.maxLife)):sprite(s.leaks.at(-1)||'b')}
    <h2 id="modalHeading">${name}</h2>
    <p>${summary}</p>
    <div class="statusline"><span>${icon('heart')}${s.life}/${g.maxLife}</span><span>${s.kills} stopped</span><span>${icon('bell')}Bell uses ${s.uses}</span></div>
    ${won?receipt(s.receipt):''}
    ${more}
    <div class="twocol">${minor('replay','restart',won?'Replay':'Start over')}${won&&final?minor('home','home','Main menu'):minor('chart','chart','Sea chart')}</div>
  </section>`;
}

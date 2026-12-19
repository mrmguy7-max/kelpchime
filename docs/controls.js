import {gear,beasts,HZ,LIFE,regions} from './catalog.js';
import {rank,letter,stats,titleOf,invested} from './game.js';
import {number,coin,icon,sprite} from './icons.js';
import {control,minor,price} from './panels.js';

export function hud(g,prefs) {
  const s=g.s,l=g.level;
  return `<div class="heading"><span class="kicker">Island ${number(l.id+1)} · Wave ${s.wave+1}/${l.waves.length}</span>
    <h2>${l.name}</h2></div>
    <div class="assets">
      <span class="life" aria-label="${s.life} hearts">${icon('heart')}<b id="life">${s.life}</b></span>
      <span class="wallet" aria-label="${s.money} shells">${icon('shell')}<b id="wallet">${s.money}</b></span>
    </div>
    ${control('pause','pause','Pause game')}`;
}
export function situation(g,sel) {
  const s=g.s,l=g.level,building=sel.type||sel.index!=null;
  let label=regions[l.region].name;
  let text=s.wave===0&&s.mode==='plan'&&l.intro?l.intro:l.tip;
  if(!l.id&&!s.wave&&s.mode==='plan'&&s.towers.some(Boolean)) text='Ready to sail. Start the wave and ring the bell if swimmers get close.';
  if(s.mode==='sail') {
    text=l.id===11&&s.wave===4?'The shell cracks twice. Each crack calls escorts and restores your peal. Ring before the next crack.':
      'Ring once this wave to push every swimmer back. Select a site to hold time while you build.';
    label='On watch';
  }
  if(building) {
    const t=s.towers[sel.index];
    const type=t?.type||sel.type;
    label=t?titleOf(t)+' · Rank '+rank(t):gear[type].name+' · '+gear[type].tag;
    text=t?(t.grade>=2?gear[type].notes[t.grade-2]:gear[type].info):gear[type].info;
  }
  return `<div class="kicker">${label}</div><p>${text}</p>`;
}
function waveForecast(g) {
  const s=g.s,l=g.level,w=g.wave,counts={};
  for(let q of w.queue)counts[q.kind]=(counts[q.kind]||0)+1;
  const label=Object.entries(counts).map(([k,n])=>n+' '+beasts[k].name).join(', ');
  const active=s.mode==='sail';
  const lanes=w.lanes.map(letter).join('+');
  const head=active?'In water':w.name;
  return `<button type="button" class="forecast" data-do="forecast" title="Wave ${s.wave+1} · ${w.name}" aria-describedby="wave-details">
    <span class="gates">${lanes}</span><span class="inlineTip"></span>
    <span class="waveName">${head}</span>
    <span class="swimmers">${active?'<span id="count"></span>':Object.entries(counts).map(([k,n])=>`<span>${sprite(k)}${n}</span>`).join('')}</span>${icon('info')}
    ${active?'<i id="progress"></i>':''}
    </button><span id="wave-details" hidden>Wave ${s.wave+1} forecast. Gates ${lanes}. ${label}</span>`;
}
function kit(g,sel) {
  const {s,level:l}=g;
  return `<div class="kit" data-count="${l.open.length}">${l.open.map((type,i)=>{
    const k=gear[type];
    return `<button class="pick ${k.cost>s.money?'dim':''}" style="--tone:${k.color}" data-do="pick" data-type="${type}" aria-pressed="${sel.type===type}">
       ${sprite(type)}<span class="tier"><b>${k.name}</b><small>${k.tag}</small>${coin(k.cost)}</span>
       <span class="sr">shells</span><span class="hotkey" aria-hidden="true">${i+1}</span></button>`;
  }).join('')}</div>`;
}
function summary(t,gold) {
  const a=stats(t),seconds=(Math.round(a.delay*(gold?.8:1))/HZ).toFixed(2);
  return `<span class="stats">${a.power} hit · ${a.range} reach · ${seconds}s${gold?' ★':''}</span>`;
}
function workshop(g,t,i,sel) {
  const s=g.s,k=gear[t.type],refund=g.refund(i),cash=s.money,next=k.levels[t.grade+1],full=invested(t)===refund;
  if(sel.sell)return `<div class="inspectRow"><strong>Sell ${titleOf(t)}?</strong>${coin(refund)}</div>
    <div class="confirmSell">${sprite(t.type,t.grade)}<span>${full?'Full refund':'80% of earlier spending'}<small>This frees up site ${i+1}.</small></span></div>
    <div class="orders">${minor('unsell','left','Keep')}<button class="primary" data-do="confirmSell">Sell for ${coin(refund)}</button></div>`;
  const upgrade=rank(t)===1?
    price('upgrade',`${icon('arrow')}<span>Upgrade<small>${next.power} hit · ${next.range} reach</small></span>`,k.price[0],cash,'step','data-id="0"'):
    rank(t)===2?k.branches.map((name,b)=>price('upgrade',`<span>${name}<small>${k.notes[b]}</small></span>`,k.price[1],cash,'branch','data-id="'+b+'"')).join(''):
    `<p class="max"><b>Top rank</b><span>${k.notes[t.grade-2]}</span></p>`;
  return `<div class="inspectRow"><span class="towerName">${sprite(t.type,t.grade)}<b>${titleOf(t)}</b><small>${['I','II','III'][rank(t)-1]}</small></span>
      ${summary(t,g.level.gold.includes(i))}</div>
    <div class="upgrades">${upgrade}</div>
    <div class="orders tools">
      <button data-do="sell" class="minor">Sell ${coin(refund)}<span class="sr">shells</span></button>
      ${t.type==='kelp'?'<span class="passive">Area pulse</span>':`<button data-do="aim" class="minor" aria-label="Aim, ${t.aim}">${icon('aim')}${t.aim}</button>`}
      <button data-do="cancel" class="primary">Done</button>
    </div>`;
}
export function controls(g,sel,prefs) {
  const s=g.s,i=sel.index,t=s.towers[i],type=sel.type;
  if(t)return workshop(g,t,i,sel);
  let title=waveForecast(g);
  if(type) {
    const k=gear[type];
    title=`<div class="inspectRow"><b>${i==null?'Tap a + to preview':g.level.gold.includes(i)?'Fast site '+(i+1):'Site '+(i+1)+' · '+k.name}</b>${summary({type,grade:0},g.level.gold.includes(i))}</div>`;
  }
  let action;
  if(i!=null) {
    const info=gear[type],low=info.cost>s.money;
    action=`${control('cancel','close','Cancel placement','minor closePick')}${price('build',low?'Need '+(info.cost-s.money)+' more':'Build '+info.name,info.cost,s.money,'primary')}`;
  } else if(type) {
    action=`${minor('cancel','close','Cancel')}<span class="placement">Select an island</span>`;
  } else {
    const launch=`<button class="primary" data-do="start">${icon('play')}Start wave ${s.wave+1}</button>`;
    const peal=`<button class="primary peal" data-do="ring" ${s.bell&&s.enemies.length?'':'disabled'}>${icon('bell')}${s.bell?'Ring bell':'Bell spent'}</button>`;
    action=`<button class="minor speed" data-do="speed" aria-label="${prefs.speed}× speed">${icon('fast')}${prefs.speed}×</button>${s.mode==='plan'?launch:peal}`;
  }
  return title+kit(g,sel)+`<div class="orders">${action}</div>`;
}
export function quickUpdate(g,sel) {
  const s=g.s;
  const hud=document.getElementById('hud');
  if(hud.querySelector('#life').textContent!==String(s.life)){
    hud.querySelector('#life').textContent=s.life;
    hud.querySelector('.life').setAttribute('aria-label',s.life+' hearts');
  }
  if(hud.querySelector('#wallet').textContent!==String(s.money)){
    hud.querySelector('#wallet').textContent=s.money;
    hud.querySelector('.wallet').setAttribute('aria-label',s.money+' shells');
    for(const btn of document.querySelectorAll('.pick'))btn.classList.toggle('dim',gear[btn.dataset.type].cost>s.money);
  }
  if(s.mode!=='sail'||sel.type||sel.index!=null)return;
  const remain=g.wave.queue.length-s.next;
  const count=document.getElementById('count'),bar=document.getElementById('progress');
  const creatures=s.enemies.length;
  const boss=s.enemies.find(e=>beasts[e.kind].boss);
  const txt=boss?creatures+' here':creatures+' here · '+remain+' next';
  const label=document.querySelector('.forecast .waveName');
  const title=boss?(boss.kind==='w'?'Soundless':'Old Hull')+' '+Math.ceil(boss.hp*100/boss.max)+'%':'In water';
  if(label&&label.textContent!==title)label.textContent=title;
  if(count&&count.textContent!==txt)count.textContent=txt;
  if(bar) {
    bar.classList.toggle('boss',!!boss);
    bar.style.transform='scaleX('+(boss?boss.hp/boss.max:s.next/g.wave.queue.length)+')';
  }
  const ring=document.querySelector('[data-do="ring"]');
  if(ring)ring.disabled=!s.bell||!creatures;
}

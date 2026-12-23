import {gear} from './catalog.js';
import {coin,icon,sprite} from './icons.js';
import {keelReason} from './keel.js';

export const hotkeys='1234567890QWERTY';

// Browsing and focus never select a tower or hold a wave.
export function towerPicker(open,startAt=0,sandbox=false){
  const root=document.createElement('div');
  root.className='kit';
  const arrow=(dir,label)=>`<button class="browse" type="button" data-do="browse" data-id="${dir}"
    aria-label="Show ${label} towers" title="Show ${label} towers">${icon('chevron')}</button>`;
  const choices=open.map((type,i)=>{
    const k=gear[type],hot=hotkeys[i];
    return `<button class="pick" type="button" style="--tone:${k.color}" data-do="pick" data-type="${type}"
      aria-keyshortcuts="${hot}" title="${k.name} · ${k.info}">
      ${type==='keel'?'<i class="newTower" hidden>New</i>':''}${sprite(type)}<span class="tier"><b>${k.name}</b><small>${k.tag}</small>${sandbox?'<span class="coins">Free</span>':coin(k.cost)}${type==='keel'?'<span class="keelStatus" hidden></span>':''}</span>
      <span class="sr">${sandbox?'':' shells'} · ${i+1} of ${open.length}</span>
      <span class="hotkey" aria-hidden="true">${hot}</span></button>`
  }).join('');
  root.innerHTML=arrow(-1,'previous')+`<div class="towerStrip" role="group" aria-label="Available towers">${choices}</div>`+arrow(1,'next');
  const [back,strip,next]=root.children,cards=[...strip.children];
  const keel=root.querySelector('.newTower'),keelCard=keel?.closest('button'),keelStatus=keelCard?.querySelector('.keelStatus');
  const keelPrice=keelCard?.querySelector('.coins');
  let anchor=startAt,step,visible,width,grid;
  const columns=4,rowHeight=82;
  function roomy(){
    if(!matchMedia('(orientation:landscape) and (min-height:640px)').matches||root.clientWidth<340||open.length<=columns)return false;
    const dock=root.closest('#dock'),commands=root.closest('#commands');
    if(!dock||!commands)return false;
    const css=getComputedStyle(dock),items=[...dock.children].filter(e=>e.getClientRects().length&&e!==commands);
    const room=dock.clientHeight-parseFloat(css.paddingTop)-parseFloat(css.paddingBottom)-parseFloat(css.rowGap)*items.length-
      items.reduce((n,e)=>n+Math.max(e.offsetHeight,e.scrollHeight),0)-(commands.offsetHeight-root.offsetHeight);
    return room>=Math.ceil(open.length/columns)*(rowHeight+5)-5+8
  }
  function hint(){
    const unseen=!grid&&keel&&!keel.hidden&&strip.clientWidth>0&&
      keelCard.offsetLeft+keelCard.offsetWidth>strip.scrollLeft+strip.clientWidth+1;
    next.classList.toggle('keelMore',!!unseen);
    next.setAttribute('aria-label',unseen?'Show next towers. New: Leviathan Keel':'Show next towers')
  }
  function position(){
    if(grid||root.clientWidth!==width)return;
    hint();
    const total=strip.scrollWidth,w=strip.clientWidth;
    if(total<=w)return;
    const x=Math.max(0,Math.min(total-w,strip.scrollLeft)),end=x+w>=total-1;
    // Remember the card (or far end) across rotations and workshop visits.
    anchor=end?open.length:x/step;
    back.setAttribute('aria-disabled',x<1);
    next.setAttribute('aria-disabled',end);
    root.style.setProperty('--fade',end?'left':'right');
    root.style.setProperty('--from',x/total*100+'%');
    root.style.setProperty('--to',(x+w)/total*100+'%')
  }
  function layout(mount=false){
    if(!root.isConnected||!root.clientWidth)return;
    const all=roomy();
    if(!mount&&width===root.clientWidth&&grid===all)return;
    width=root.clientWidth;grid=all;
    root.classList.toggle('grid',grid);
    if(grid){root.classList.remove('narrow','scrollable');root.style.removeProperty('--card');strip.scrollLeft=0;hint();return}
    root.classList.toggle('narrow',width<280);
    // A compact roster still fits two full-size thumb cards. Full names
    // wrap inside cards instead of being replaced by different game names.
    if(!root.classList.toggle('scrollable',open.length>Math.floor(width/88))){
      root.style.removeProperty('--card');hint();return
    }
    const space=strip.clientWidth;
    // Reserve 85px of card interior shell (plus the 5px gap): enough for
    // Shoalkeeper's complete word even in the short landscape side pane.
    // A narrow strip can show one full card and a sliver; paging follows
    // the count of fully visible names instead of skipping a partial card.
    visible=Math.max(1,Math.floor((space+5)/90));
    step=Math.max(90,Math.floor(space/Math.max(2,visible)));
    root.style.setProperty('--card',step-5+'px');
    strip.scrollLeft=anchor*step;position();
    if(strip.contains(document.activeElement))reveal(document.activeElement.dataset.type)
  }
  function browse(dir){
    if((dir<0?back:next).getAttribute('aria-disabled')==='true')return;
    const start=dir<0?Math.ceil(strip.scrollLeft/step):Math.floor(strip.scrollLeft/step);
    strip.scrollLeft=(start+dir*visible)*step;
    position()
  }
  function reveal(type){
    const card=cards[open.indexOf(type)];
    if(!card||!root.classList.contains('scrollable'))return;
    const left=card.offsetLeft-strip.scrollLeft;
    if(left<0||left+card.offsetWidth>strip.clientWidth)strip.scrollLeft=card.offsetLeft;
    position()
  }
  strip.addEventListener('scroll',position,{passive:true});
  strip.addEventListener('focusin',e=>{
    if(e.target.matches(':focus-visible'))reveal(e.target.dataset.type)
  });
  strip.addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey)return;
    const i=cards.indexOf(e.target);
    const index={ArrowLeft:i-1,ArrowRight:i+1,Home:0,End:cards.length-1,...grid&&{ArrowUp:i-columns,ArrowDown:i+columns}}[e.key];
    if(index===undefined)return;
    e.preventDefault();
    cards[index]?.focus({preventScroll:true})
  });
  function update(type,money,newKeel,limit){
    if(keel){
      keel.hidden=!newKeel;
      keelStatus.hidden=!limit;keelPrice.hidden=!!limit;
      keelStatus.textContent=limit==='cap'?(sandbox?'1 per attempt':'1 per watch'):'Between waves';
      keelCard.setAttribute('aria-description',keelReason[limit]||'');hint();
    }
    for(const card of cards){
      card.setAttribute('aria-pressed',String(card.dataset.type===type));
      card.classList.toggle('dim',!sandbox&&gear[card.dataset.type].cost>money)
    }
  }
  return {root,layout,browse,reveal,update,count:open.length,anchor:()=>anchor}
}

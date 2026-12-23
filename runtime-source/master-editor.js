import {levels} from './levels.js';
import {chapters} from './navigation.js';
import {difficulties} from './catalog.js';
import {topOfSheet,minor} from './panels.js';
import {padMask} from './board.js';
import {masterConfig,masterMap,masterTitle,siteEffects} from './master-watch.js';
import {masterSlots,commitMasterSlot,slotLimit} from './master-slots.js';
import {playerStorage,playerTrophies} from './trophy-projection.private.js';

const options=Object.entries(siteEffects);
const escape=s=>String(s).replace(/[&<>'"]/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[x]));
const button=(text,key,attr='',kind='minor')=>'<button type="button" class="'+kind+'" data-do="'+key+'" '+attr+'>'+text+'</button>';
const selected=(condition)=>condition?' selected':'';
const position=(x,y,h)=>'style="left:'+100*x/420+'%;top:'+100*y/h+'%"';
const count=c=>c.effects.length;
const summary=c=>count(c)?count(c)+' of '+levels[c.id].pads.length+' sites customized':'Map defaults on all sites';
const description=c=>levels[c.id].name+' · '+difficulties[c.mode].name+' · '+c.waves+' waves';
function groupedSites(rows){
 const groups=new Map();
 for(const [i,note] of rows){
  if(!groups.has(note))groups.set(note,[]);
  groups.get(note).push(i+1)
 }
 return [...groups].map(([note,sites])=>'<p><b>Site'+(sites.length===1?' ':'s ')+sites.join(', ')+':</b> '+note+'</p>').join('')
}
function siteComparison(saved,next,state){
 const list=c=>groupedSites(c.effects.map(([i,key])=>[i,siteEffects[key]]))||'<p>Map defaults on all sites.</p>';
 const comparable=saved&&state==='ready'&&saved.id===next.id&&saved.layout===next.layout&&saved.sites===next.sites;
 let text;
 if(comparable){
  const old=new Map(saved.effects),now=new Map(next.effects),changes=[];
  for(let i=0;i<levels[next.id].pads.length;i++){
   const from=old.get(i)||'map',to=now.get(i)||'map';
   if(from!==to)changes.push([i,siteEffects[from]+' → '+siteEffects[to]])
  }
  text='<p><strong>Site changes</strong></p>'+(groupedSites(changes)||'<p>No site changes.</p>')
 }else{
  text=saved&&state==='ready'?'<p>'+ (saved.id!==next.id?'Different islands.':'Different site layouts.')+
    ' Site numbers are separate.</p><p><strong>Saved sites</strong></p>'+list(saved):
    '<p>'+(state==='review'?'Review the saved setup to compare its sites.':'Saved site settings are unavailable.')+'</p>';
  text+='<p><strong>Replacement sites</strong></p>'+list(next)
 }
 return '<div data-site-changes>'+text+'</div>'
}
const messages={
 locked:'Master’s Watch requires all 216 ranked stars.',changed:'That setup or progress changed. Check the slots and try again.',
 storage:'Saved challenges are unavailable. Check this device’s storage and try again.',
 full:'All five slots are full. Replace or delete one to keep another setup.',
 invalid:'Use a name from 1 to 28 characters and valid Watch settings.',
 duplicate:'Another slot has that name. Try a different one.',
 busy:'Close other Kelpchime tabs, then try again. Your setup was not changed.'
};
export class MasterEditor{
 constructor(id,mode,actions){
  this.actions=actions;this.site=null;this.choice=null;this.note='';this.active=1;
  const l=masterMap(id,mode);
  this.config=masterConfig({version:1,id,mode,waves:Math.min(6,l.waves.length)});
 }
 get level(){return masterMap(this.config.id,this.config.mode)}
 setup(){
  const {id,mode,waves}=this.config,limit=this.level.waves.length,list=masterSlots();
  return topOfSheet(masterTitle,'Unranked challenge')+'<section class="inset stack masterConfig">'+
  '<label>Island<select name="masterIsland">'+chapters.map(c=>'<optgroup label="'+c.name+'">'+c.ids.filter(i=>masterMap(i,mode)).map(i=>
   '<option value="'+i+'"'+selected(i===id)+'>'+levels[i].name+'</option>').join('')+'</optgroup>').join('')+'</select></label>'+
  '<label>Difficulty<select name="masterMode">'+Object.entries(difficulties).map(([key,d])=>
   '<option value="'+key+'"'+selected(key===mode)+'>'+d.name+'</option>').join('')+'</select></label>'+
  '<label>Waves to defend <output id="masterValue">'+waves+'</output><input name="masterWaves" type="range" min="1" max="'+limit+'" value="'+waves+'"></label>'+
  '<p class="note" id="masterLimit">Up to '+limit+' on this course.</p>'+
  button('<b>Customize sites</b><small>'+summary(this.config)+'</small>','masterSites','','minor masterLine')+
  button('<b>Saved challenges</b><small>'+(list.ok?list.rows.filter(r=>r.state!=='empty').length+' of 5 slots used':'Storage unavailable')+'</small>','masterSlots','','minor masterLine')+
  button('Start Master’s Watch','takeMaster','','primary')+
  '<p class="note">No stars, ranked receipts, or changes to campaign saves.</p>'+this.status()+'</section>'
 }
 status(){return '<p class="note masterStatus" role="status">'+escape(this.note)+'</p>'}
 sites(){
  const {level:l,site,config}=this,h=l.height||450,over=new Map(config.effects),original=l.lights?.[0]||l.gold;
  const boxes=l.pads.map(({x,y},i)=>{
   const tag=over.get(i)||'map',fast=tag==='fast'||tag==='map'&&original.includes(i),symbol={neutral:'−',fast:'★',slow:'▼',map:'◇'}[tag];
   return button('<span>'+(i+1)+'</span><small aria-hidden="true">'+symbol+'</small>','masterSite',
    'data-id="'+i+'" data-fast="'+fast+'" data-effect="'+tag+'" aria-pressed="'+(site===i)+'" aria-label="Site '+(i+1)+', '+siteEffects[tag]+
    (tag==='map'&&fast?', fast on wave 1':'')+'" '+position(x,y,h),'masterPad')
  }).join('');
  const gate=l.routes.map((r,i)=>'<span class="masterGate" aria-hidden="true" '+position(Math.max(13,Math.min(407,r.samples[12].x)),Math.max(15,r.samples[12].y),h)+'>'+('ABC'[i]||i+1)+'</span>').join('');
  const value=site===null?'map':over.get(site)||'map';
  const controls=site===null?'<p>Tap a numbered site or use the site selector.</p>':
    '<p>Map default'+(l.lights?' on wave 1':'')+': <b>'+(original.includes(site)?'Fast site':'Neutral')+'</b>.</p><div class="masterEffects" role="group" aria-label="Effect for Site '+(site+1)+'">'+
    options.map(([key,name])=>button('<b>'+name+'</b><small>'+{map:'Keep map effect',neutral:'Standard reload',fast:'−20% reload time',slow:'+25% reload time'}[key]+'</small>',
      'masterEffect','data-key="'+key+'" aria-pressed="'+(key===value)+'"')).join('')+'</div><p>Keel recovery and Loom cuts unchanged.</p>';
  return topOfSheet('Customize sites','Master’s Watch')+
   '<p class="masterMeta"><b>'+l.name+' · '+l.pads.length+' sites</b><span>Sites changed: '+count(config)+'</span></p>'+
   '<div class="masterPool"><div class="masterPlate" style="--pW:'+420/h*100+'cqh;--pH:'+h/420*100+'cqw">'+
   '<img src="./'+l.scene.painting+'" alt="'+l.name+' map with its paths and bell towers">'+gate+boxes+'</div></div>'+
   '<section class="masterSiteInfo" data-open="'+(site!==null)+'"><div class="masterMeta"><label>Site <select name="masterSite">'+
   '<option value="">Choose site</option>'+l.pads.map((_,i)=>'<option value="'+i+'"'+selected(i===site)+'>Site '+(i+1)+'</option>').join('')+'</select></label>'+
   (site!==null?button('Back to map','masterBackMap'):'')+'</div>'+controls+
   '<div class="masterMeta masterLegend"><span>◇ Default</span><span>− Neutral</span><span>★ Fast</span><span>▼ Slow</span></div>'+
   '<div class="masterActions"><div class="masterPair">'+(site!==null?button(value==='map'?'Apply defaults to all':'Apply '+siteEffects[value]+' to all','masterAll'):'')+
   button('Reset all overrides','masterDefaults',count(config)?'':'disabled')+'</div>'+
   '<div class="masterPair">'+button('Done','masterDone','','primary')+'</div></div></section>'
 }
 slots(){
  const all=masterSlots();
  if(!all.ok)return topOfSheet('Saved challenges',masterTitle)+'<section class="inset"><p>'+messages[all.why]+'</p></section>';
  const filled=all.rows.filter(r=>r.state!=='empty').length;
  return topOfSheet('Saved challenges',masterTitle)+'<section class="inset stack masterSlots"><p>Save a named setup to open and edit later. <b>'+filled+' / '+slotLimit+' used</b></p>'+
   all.rows.map(({i,name,state,config})=>{
    const opened=this.active===i&&state!=='empty';
    return '<article class="masterSlot" data-slot="'+i+'" data-state="'+state+'">'+
     button('<span>'+i+'</span><div><b>'+escape(name||((state==='empty')?'Empty slot':'Unreadable setup'))+'</b><small>'+
       (state==='empty'?'Save the current setup here':state==='ready'?description(config)+' · '+(count(config)?count(config)+' site edits':'Map defaults'):
       state==='review'?'Needs review before it can play.':'This setup can’t be opened.')+'</small></div><span aria-hidden="true">'+(state==='empty'?'+ Save':'›')+'</span>',
       state==='empty'?'masterSave':'masterSelect','data-id="'+i+'" aria-expanded="'+opened+'"','minor masterSlotButton')+
     (opened?'<div class="masterSlotActions">'+(config?button(state==='review'?'Review setup':'Open &amp; edit','masterLoad','data-id="'+i+'"','primary'):'')+
       button('Replace with current…','masterReplace','data-id="'+i+'"')+button('Delete…','masterDelete','data-id="'+i+'"','minor masterDanger')+'</div>':'')+'</article>'
   }).join('')+(filled===slotLimit?'<p>'+messages.full+'</p>':'')+
   '<p class="note">Only the setup is saved. Your campaign is untouched.</p>'+this.status()+'</section>'
 }
 confirmation(){
  const op=this.choice;
  if(!op)return this.setup();
  const {operation,i,name,config,state}=op,remove=operation==='delete',create=operation==='save';
  return topOfSheet(remove?'Delete this challenge?':create?'Name this challenge':'Replace this challenge?','Saved challenges · Slot '+i)+
   '<section class="inset stack masterConfig">'+(create?'':('<p>'+ (remove?'Delete ':'Replace ')+'“'+escape(name)+'” in slot '+i+'?</p>'))+
   (!create&&!remove?'<div class="dispatch"><p><strong>Saved</strong> · '+(state==='review'?'Needs review':config?description(config)+' · '+summary(config):'Unavailable')+
   '</p><p><strong>Replace</strong> · '+description(this.config)+' · '+summary(this.config)+'</p>'+siteComparison(config,this.config,state)+'</div>':'')+
   (remove?'':'<label>Challenge name<input name="masterName" type="text" maxlength="56" value="'+escape(name)+'"></label>')+
   '<p class="note">Only this slot changes. Your campaign is untouched.</p><div class="masterPair">'+
   button('Cancel','dismiss')+button(remove?'Delete slot '+i:create?'Save challenge':'Replace slot '+i,'masterCommit','',create?'primary':'minor masterDanger')+
   '</div>'+this.status()+'</section>'
 }
 render(p){
  if(!this.actions.guard()||!playerTrophies().mastery.earned)return topOfSheet(masterTitle,'Locked')+'<section class="inset"><p>'+messages.locked+'</p></section>';
  return {masters:()=>this.setup(),masterSites:()=>this.sites(),masterSlots:()=>this.slots(),masterSlotAction:()=>this.confirmation()}[p]()
 }
 setEffects(effects){
  this.config=masterConfig({...this.config,effects})||this.config
 }
 readSetup(node){
  const level=this.level,id=Number(node.querySelector('[name=masterIsland]').value),
    mode=node.querySelector('[name=masterMode]').value,l=masterMap(id,mode);
  if(!l)return;
  const slider=node.querySelector('[name=masterWaves]');
  slider.max=String(l.waves.length);
  const waves=Number(slider.value),effects=id===this.config.id?this.config.effects:[];
  if(id!==this.config.id&&count(this.config))this.note='New island. Its site effects start at map defaults.';
  this.config=masterConfig({version:1,id,mode,waves,effects})||this.config;
  node.querySelector('#masterValue').value=slider.value;
  node.querySelector('#masterLimit').textContent='Up to '+l.waves.length+' on this course.';
  const small=node.querySelector('[data-do=masterSites] small');if(small)small.textContent=summary(this.config);
  const status=node.querySelector('.masterStatus');if(status)status.textContent=this.note;
 }
 selectSite(id){
  if(id!==null&&(!Number.isInteger(id)||id<0||id>=this.level.pads.length))return;
  this.site=id;this.actions.redraw();
  this.actions.focus(id===null?'[name=masterSite]':'[data-do=masterEffect][aria-pressed=true]')
 }
 change(e){
  const key=e.target.name,now=this.actions.current();
  if(now==='masters'&&['masterIsland','masterMode','masterWaves'].includes(key))this.readSetup(this.actions.node);
  if(now==='masterSites'&&key==='masterSite')this.selectSite(e.target.value===''?null:Number(e.target.value))
 }
 mount(node,p){
  this.unmount();
  if(p!=='masterSites')return;
  const plate=node.querySelector('.masterPlate'),panel=node.querySelector('.masterSiteInfo');
  if(!plate)return;
  let dy=0;
  const fit=()=>{
   const pads=[...plate.querySelectorAll('.masterPad')],box=plate.getBoundingClientRect();
   if(!box.width)return;
   plate.inert=this.site!==null&&matchMedia('(max-height:680px) and (orientation:portrait)').matches;
   const positions=this.level.pads.map(({x,y})=>({x:x*box.width/420,y:y*box.height/this.level.height}));
   // Compact edit mode is already inert: slide its preview as a unit to keep
   // the selected stand above the actual controls. The original map is rebuilt
   // unpanned when returning to the map, with the same hit regions and focus.
   const next=plate.inert?Math.min(0,Math.floor(panel.getBoundingClientRect().top-box.top+dy-positions[this.site].y-32)):0;
   if(next!==dy)plate.style.transform='translateY('+(dy=next)+'px)';
   pads.forEach((pad,i)=>{pad.style.clipPath=padMask(i,positions,44)})
  };
  // The image and buttons share one box, including on rotation.
  this.observer=new ResizeObserver(fit);this.observer.observe(plate);this.observer.observe(panel);fit()
 }
 unmount(){this.observer?.disconnect();this.observer=null}
 async commit(data){
  if(!data.trusted||this.busy||!this.choice)return;
  const op=this.choice,field=this.actions.node.querySelector('[name=masterName]'),name=field?.value||'';
  this.busy=true;const button=this.actions.node.querySelector('[data-do=masterCommit]');if(button)button.disabled=true;
  const write=()=>this.actions.current()==='masterSlotAction'&&this.choice===op&&this.actions.guard()?
    commitMasterSlot(playerStorage(),{...op,name,config:this.config}):'changed';
  let result='storage';
  try{
   if(navigator.locks?.request)result=await navigator.locks.request('kelpchime-master-setup',write);
   else if(await this.actions.only()===true)result=write();else result='busy';
  }catch{}
  this.busy=false;
  if(this.actions.current()!=='masterSlotAction'||this.choice!==op)return;
  if(result==='ok'){
   this.note=op.operation==='delete'?'Challenge deleted.':'Challenge saved.';
   this.choice=null;this.actions.back();
   this.actions.focus('[data-slot="'+op.i+'"] .masterSlotButton')
  }else{
   this.note=messages[result]||messages.storage;
   if(button)button.disabled=false;
   const status=this.actions.node.querySelector('.masterStatus');if(status)status.textContent=this.note;
  }
 }
 act(key,data){
  const a=this.actions,p=a.current(),i=Number(data.id);
  if(!a.guard()||!playerTrophies().mastery.earned)return;
  if(p==='masters'){
   if(key==='takeMaster'){this.readSetup(a.node);a.play(this.config)}
   if(key==='masterSites'){this.readSetup(a.node);this.site=null;a.open(key)}
   if(key==='masterSlots'){this.readSetup(a.node);this.note='';a.open(key)}
  }
  if(p==='masterSites'){
   if(key==='masterDone'){this.site=null;a.back();a.focus('[data-do=masterSites]');return}
   if(key==='masterSite')this.selectSite(i);
   if(key==='masterBackMap'){const old=this.site;this.selectSite(null);a.focus('[data-do=masterSite][data-id="'+old+'"]')}
   if(key==='masterEffect'&&this.site!==null&&Object.hasOwn(siteEffects,data.key)){
    const sites=new Map(this.config.effects);if(data.key==='map')sites.delete(this.site);else sites.set(this.site,data.key);
    this.setEffects([...sites].sort((x,y)=>x[0]-y[0]));this.selectSite(this.site)
   }
   if(key==='masterAll'||key==='masterDefaults'){
    const value=key==='masterAll'&&this.config.effects.find(e=>e[0]===this.site)?.[1];
    this.setEffects(value?this.level.pads.map((_,n)=>[n,value]):[]);this.selectSite(this.site)
   }
  }
  if(p==='masterSlots'){
   const all=masterSlots(),row=all.rows[i-1];if(!row||row.i!==i)return;
   if(key==='masterSelect'){this.active=i;this.note='';a.redraw();a.focus('[data-slot="'+i+'"] .masterSlotButton')}
   if(key==='masterLoad'&&row.config){
    this.config=row.config;this.note=row.reason||'Saved setup opened. Editing this draft does not replace the slot.';
    a.back();a.focus('[data-do=masterSites]')
   }
   const operation={masterSave:'save',masterReplace:'replace',masterDelete:'delete'}[key];
   if(operation&&(operation==='save')===(row.state==='empty')){
    this.choice={...row,epoch:all.epoch,operation,name:row.name||(operation==='delete'?'Unreadable setup':'')};
    this.note='';a.open('masterSlotAction');a.focus(operation==='save'?'[name=masterName]':'.masterPair [data-do=dismiss]')
   }
  }
  if(p==='masterSlotAction'&&key==='masterCommit')this.commit(data)
 }
}

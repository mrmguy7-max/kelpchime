// Only --lace calls this wrapper. It stages ONE real intermission from the
// original rules. It has no access to either public or other review keys.
import {Game} from '../docs/game.js';
import assert from 'node:assert/strict';

export function opening() {
  const g=new Game(8,undefined,'classic',{layout:null});
  assert(!g.level.reefTrial);
  for(const [p,k] of [[1,'dart'],[3,'lens'],[6,'bomb']])assert(g.build(p,k));
  for(let n=0;n<2;n++){
    assert(g.start());
    while(g.s.mode==='sail')g.step();
    assert.equal(g.s.mode,'plan');
  }
  assert.deepEqual([g.s.wave,g.s.money,g.s.life],[2,184,6]);
  assert(Game.restore(g.s));
  return g.s
}
import {mediaFor} from '../docs/media.js';
export function keepWatchAsset(path){
  if(path.endsWith('.mp3'))return path===mediaFor(8).track.source;
  if(path.startsWith('assets/boards/'))return path===mediaFor(8).scene.painting;
  return true
}
export function oneWatch(name,source){
  let s=source;
  const patch=(before,after)=>{
    const prev=s;s=s.replace(before,()=>after);
    if(prev===s)throw Error('Unmatched watch boundary in '+name+' at '+before);
  };
  if(name==='storage'){
   patch(/get unlocked\(\)\{[^\n]+/,'get unlocked(){return 8}');
   patch(/get current\(\)\{[\s\S]*?\n  \}/,'get current(){return 8}');
   patch(/  canPlay\(id\)\{[\s\S]*?\n  \}/,'  canPlay(id){return id===8}');
   s=s.replaceAll("'kelpchime.private-review.","'kelpchime.lace-watch.")
  }
  if(name==='panels'){
   patch(/^.*toggle\('autoNext'[^\n]*/m,'');
   patch(/^.*minor\('chart','chart','Sea chart'\).*minor\('home','home','Main menu'\).*$/m,'    ${minor(\'home\',\'home\',\'Main menu\')}');
   patch('Restart island','Restart encounter');
   patch('l.waves[n+1]?`<details','false?`<details');
   patch('Arrows move the compass. ','The Tide Ram turns on its own. ');
   patch(/    <p>After a saved win,.*<\/p>/,'    <p>This private watch starts after two waves and closes when the Lantern parade is over. Replay to test a different plan.</p>');
   patch("Change difficulty on the main menu to play a separate chart.","Rewind a lost wave for a free refit before trying again.");
   patch("Finish with at least one heart to light the next island.","Keep at least one heart through this parade to clear the watch.");
   patch(" Echo Strait gives two.","");
   patch("Gold islands shorten reloads by 20%.","Posts with a gold rim reload 20% faster.");
   patch("Each island starts with its own budget. Bounties arrive when swimmers fall. Clear pay arrives after every wave, including the last. Drydock and Tollwater pay no bounties.","You start this watch with three towers and 184 shells. Earn bounties when swimmers fall and 32 shells when the last one is gone.");
   patch(/    <h3>Stars &amp; second chances<\/h3>[\s\S]*?    <h3>Freeplay<\/h3>/,"    <h3>The Lantern parade</h3>");
  }
  if(name==='main'){
   patch('function homeButtons() {',`function homeButtons() {
    set('utility',soundControl(prefs)+control('settings','options','Settings'));
    const state=book.runs.get(8);
    const ended=state?.wave>2;
    set('menu','<button class="primary go" data-do="'+(ended?'again':'go')+'">'+icon('play')+'<span>'+(ended?'Play again':state?'Resume watch':'Play Lace Reef')+'<small>Lantern parade · Wave 3</small></span></button>');
    set('extras',minor('guide','book','Field guide')+minor('install','install','Private copy'));
  }
  function campaignHomeButtons() {`);
   patch("function switchScreen(name) {","function switchScreen(name) {\n  if(name==='chart')name='home';");
   patch('acknowledged=false;page=0;', 'acknowledged=false;page=3;');
   patch('const state=!restart&&(free?book.freeRuns:book.runs).get(id);',
     'const state=(!restart&&book.runs.get(id))||window.KELP_WATCH;');
   patch("if(['lost','won'].includes(game.s.mode))openPanel('report');",
     "if(game.s.wave>2)openPanel('watchEnd');else if(['lost','won'].includes(game.s.mode))openPanel('report');");
   // Bank the transaction immediately. Leave a few real presentation frames
   // for the last shell to land, without exposing a fourth wave underneath.
   patch('let page=0,acknowledged=false','let lastRipple=0; let page=0,acknowledged=false');
   patch('if(resting){\n    reprice();',`if(resting&&game.s.wave>2){
    lastRipple=prefs.reduced?.11:.43;
    $('battle').inert=true;banner('');sel={};board.selection=sel;
    quickUpdate(game,sel);
    const name=$('commands').querySelector('.waveName');
    if(name)name.textContent='Wave clear';
    if($('count'))$('count').textContent='All gates quiet';
    announce('Wave clear. Balance '+game.s.money+' shells.');
    return
  }
  if(resting) {
    reprice();`);
   patch('const was=nextWave.seconds;',`if(lastRipple>0){
    const dt=Math.max(0,Math.min(.1,(now-lastDraw)/1000));lastDraw=now;
    board.draw(dt,1,1);lastRipple-=dt;
    if(lastRipple<=0){
      lastRipple=0;$('battle').inert=false;openPanel('watchEnd')
    }
    return
  }
  const was=nextWave.seconds;`);
   patch("if(e.altKey||e.metaKey||e.ctrlKey||e.repeat)return;","if(lastRipple>0||e.altKey||e.metaKey||e.ctrlKey||e.repeat)return;");
   patch("function handle(key,data) {","function handle(key,data) {\n  if(lastRipple>0)return;");
   patch("function pause() {","function pause() {\n  if(lastRipple>0)return;");
   patch("function start() {","function start() {\n  if(game?.s.wave!==2)return;");
   patch("if(['report','failedArt'].includes(stack.at(-1)))return;","if(['watchEnd','report','failedArt'].includes(stack.at(-1)))return;");
   patch('report:()=>report(game,book,acknowledged),',`watchEnd:()=>{
      const s=game.s,r=s.receipt,n=s.kills-window.KELP_WATCH.kills;
      return topOfSheet('Lantern parade','Lace Reef · Wave 3 clear',null)+
        '<section class="inset stack"><div class="statusline"><b>'+n+' of '+game.level.waves[2].queue.length+' stopped</b><span>'+icon('heart')+' '+s.life+' / '+game.maxLife+'</span></div>'+
        '<p>+'+r.bounty+' in bounties · +'+r.award+' for clearing the wave</p><h3>Balance · '+r.balance+' shells</h3>'+
        '<button data-do="again" class="primary">'+icon('restart')+'Play again</button>'+minor('home','home','Main menu')+'</section>'
    },
    report:()=>report(game,book,acknowledged).replace('Sea chart','Main menu'),`);
   patch("case 'home':switchScreen('home');break;", "case 'again':embark(8,true);break;\n    case 'home':switchScreen('home');break;");
   patch("case 'chart':switchScreen('chart');break;", "case 'chart':switchScreen('home');break;");
   patch('Restart this island?','Restart this encounter?');
   patch('This replaces the current watch on ${game.level.name}. Your best stars stay saved.','Return to the start of the Lantern parade with your original three towers and 184 shells.');
   patch('Restart island</button>','Restart encounter</button>');
   patch("applyPrefs();\nswitchScreen('home');","applyPrefs();\nembark(8);\nif(!game)switchScreen('home');");
  }
  return s
}

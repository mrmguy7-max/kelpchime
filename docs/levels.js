import {channel,points} from './routes.js';
import {HZ,types} from './catalog.js';

// Each movement is [creature, count, start in seconds, separation in seconds, gate].
// The clock starts only when the keeper launches. No random spawn changes after a retry.
function wave(name,...groups) {
  const queue=[];
  for(const [kind,n,start,gap=1,lane=0] of groups) {
    for(let i=0;i<n;i++) queue.push({kind,lane,tick:Math.round((start+gap*i)*HZ)});
  }
  queue.sort((a,b)=>a.tick-b.tick);
  return {name,queue,lanes:[...new Set(queue.map(q=>q.lane))].sort()};
}
const W=wave;
function level(n,name,bank,stipend,strength,tip,pads,lanes,waves,special={}) {
  const id=n-1, region=Math.floor(id/4);
  return {id,region,name,bank,stipend,strength,tip,pads:points(pads),routes:lanes.map(channel),waves,
    open:types.slice(0,Math.min(n+1,types.length)),gold:[],...special};
}

export const levels=[
 level(1,'Lantern Bay',100,30,1,
   'Place a Dart inside a bend. It gets two chances to fire as the current doubles back.',
   [134,146,272,143,356,275,239,293,134,296,50,176],
   [[0,77, 328,77, 328,221, 73,221, 73,364, 369,364]],
   [
     W('First ripples',['b',6,0,1.45]),
     W('Close company',['b',4,0,1.1],['s',12,3,.34],['b',5,7,1]),
     W('Foam parade',['s',9,0,.36],['b',8,2,.88],['s',14,8,.31],['b',5,12,.7])
   ],{intro:'Stop the swimmers before they reach the bell. Tap a + on an island to build.'}),
 level(2,'Gullhook',120,30,1.08,
   'Flicks race round the hook. Put Kelp where the channel folds back on itself.',
   [77,134,170,143,242,272,233,347,80,284,362,320,290,80],
   [[0,57, 159,57, 314,168, 314,397, 157,397, 157,222, 365,222]],
   [
     W('Red sails',['f',7,0,1.2],['b',4,4,1.35]),
     W('Slipstream',['s',16,0,.4],['f',9,4,.72],['b',6,9,.8]),
     W('Tailwind',['b',8,0,.96],['s',12,5,.3],['f',12,8,.6],['s',12,13,.32])
   ],{intro:'Kelp unlocked. Its pulse slows a whole shoal. Ring once per wave to push swimmers back.'}),
 level(3,'Iron Narrows',175,32,1.13,
   'Ironclaws shrug off small hits. Let a Prism target Strong and save the bell for the last claw.',
   [86,116,203,113,365,98,152,230,272,230,65,350,215,347,335,338],
   [[21,0, 21,205, 146,380, 210,222, 278,60, 392,217, 391,394]],
   [
     W('First shell',['b',5,0,1.15],['c',2,3,3.5],['f',4,9,1.4]),
     W('Claw line',['s',15,0,.32],['c',5,1,2.2],['b',7,7,.8]),
     W('Loose stones',['c',4,0,1.8],['f',12,3,.63],['b',9,7,.77],['s',15,12,.32]),
     W('Iron convoy',['c',8,0,1.65],['s',16,2,.34],['f',10,8,.74],['b',6,12,.76])
   ],{intro:'Prisms ignore armor. Ironclaws cost two hearts if they get through.'}),
 level(4,'Twin Inlets',170,32,1.17,
   'A and B meet at the lower bend. Cover that junction before committing to one inlet.',
   [89,122,209,89,326,122,146,245,275,245,74,374,263,356,347,344],
   [[0,55, 149,55, 149,174, 211,174, 211,305, 124,305, 124,415, 315,415],
    [420,55, 271,55, 271,174, 211,174, 211,305, 124,305, 124,415, 315,415]],
   [
     W('Western tide',['b',9,0,1.1],['s',12,6,.35]),
     W('Eastern tide',['c',4,0,2.3,1],['f',10,3,.74,1],['b',5,9,.9,1]),
     W('Two bells',['b',10,0,.9],['s',18,0,.4,1],['c',5,5,2,1],['f',9,9,.72]),
     W('Old Hull',['h',1,0],['b',6,1,1.15,1],['s',14,4,.36],['f',10,9,.73,1])
   ],{intro:'Two gates, one lighthouse. Watch the bright channel and the letters in the wave forecast.'}),
 level(5,'Ferry Switch',185,30,1.25,
   'The ferries take turns. Sell freely between waves and move your towers to the active bank.',
   [98,86,98,206,107,326,209,245,317,95,317,212,317,329],
   [[36,0, 36,383, 165,383, 165,151, 211,101],
    [384,0, 384,383, 255,383, 255,151, 211,101]],
   [
     W('Port',['f',11,0,.88],['b',7,4,1.1]),
     W('Starboard',['c',6,0,1.9,1],['s',16,2,.33,1],['f',7,9,.72,1]),
     W('Ballast',['b',10,0,.8],['c',6,4,1.8],['s',20,9,.32]),
     W('Twin wakes',['f',10,0,.7,1],['s',18,0,.34],['c',5,5,2.1,1],['b',11,6,.87],['f',8,11,.75])
   ],{refit:true,intro:'Free refit. Sell any tower for its full cost between waves. The second route runs down the opposite bank.'}),
 level(6,'Poppy Shoal',175,35,1.3,
   'Jellypods burst into Sprats. Break them early and splash the little fish near the lighthouse.',
   [98,101,239,98,305,227,191,293,98,212,194,371],
   [[0,164, 166,164, 169,40, 374,40, 375,332, 238,332, 240,215, 33,315, 52,402]],
   [
     W('Seed drift',['j',4,0,2.8],['f',8,4,1.1]),
     W('Pink bloom',['s',21,0,.3],['j',6,1,1.87],['b',8,9,.72]),
     W('Hatching tide',['c',6,0,2.1],['j',6,3,1.85],['f',11,9,.64]),
     W('Spore cloud',['j',12,0,1.2],['s',25,1,.32],['c',6,5,1.9],['f',11,11,.58])
   ],{intro:'Jellypods split into three Sprats. A missed pod costs three hearts. Try a Mortar downstream.'}),
 level(7,'Drydock',370,58,1.38,
   'There are no bounties here. Invest in a strong central pair, then cover the short run home.',
   [74,113,185,113,296,110,347,236,224,239,116,287,296,350],
   [[0,216, 124,216, 124,45, 366,45, 366,168, 176,168, 176,359, 48,359, 48,412],
    [420,411, 245,411, 245,304, 176,304, 176,359, 48,359, 48,412]],
   [
     W('Full cargo',['r',4,0,2.3],['j',4,1,2.8],['f',9,6,.78]),
     W('Short haul',['b',9,0,1.1,1],['s',16,2,.39,1],['r',3,6,2.5,1]),
     W('Sundown',['c',6,0,2],['j',5,2,2],['f',9,7,.85,1],['b',7,10,.9,1]),
     W('All hands',['r',7,0,1.9],['c',5,3,2,1],['j',5,6,2],['s',15,8,.42,1],['f',8,11,.85])
   ],{contract:true,intro:'Fixed pay. Start with 370 shells and earn 58 after each wave. No kill income. Kelp prevents Razorfin dashes.'}),
 level(8,'Roseglass',270,34,1.43,
   'Menders heal the pack around them. Set a Prism to Hunt, then cover both halves of the X.',
   [86,98,212,89,332,98,98,221,320,218,158,344,290,344],
   [[0,41, 103,41, 323,297, 379,297, 380,412, 208,412],
    [420,41, 317,41, 97,297, 41,297, 40,412, 208,412]],
   [
     W('Nurse lights',['b',8,0,1],['m',3,1,3.4],['c',3,5,2.8]),
     W('Mirror school',['j',5,0,2.15,1],['m',3,2,3.2,1],['s',19,4,.36],['f',9,8,.86]),
     W('Same crossing',['r',5,0,2.2],['b',10,.6,1,1],['m',3,3,3.2,1],['c',5,6,2.1]),
     W('Hermit tide',['h',1,0,1,1],['m',3,2,3,1],['j',5,3,2.2],['r',4,9,1.9],['s',17,11,.32,1])
   ],{intro:'Watch for aqua wings. Menders heal their neighbors. Tap a built tower and set its aim to Hunt.'}),
 level(9,'Star Channel',255,36,1.52,
   'The golden pads fire faster. One overlooks a shortcut. A support tower beside it buys precious time.',
   [89,140,221,104,329,197,209,221,107,311,314,335,89,386],
   [[0,75, 167,75, 167,192, 389,60, 389,270, 163,270, 163,403, 359,403],
    [0,240, 163,240, 163,403, 359,403]],
   [
     W('Cold front',['c',5,0,2.2],['f',12,3,.83],['b',6,9,1]),
     W('Ice run',['r',4,0,2.8,1],['s',15,1,.42,1],['b',6,7,1.1,1]),
     W('Close pass',['m',4,0,3.3],['c',7,1,1.95],['j',6,3,2],['f',9,9,.83,1]),
     W('New moon',['r',8,0,1.85],['j',7,0,1.94,1],['s',24,4,.36],['m',4,5,2.7,1],['c',4,10,1.9])
   ],{gold:[1,4],intro:'Gold islands shorten reloads by 20%. Gate B skips half the map.'}),
 level(10,'Spiral Watch',275,32,1.62,
   'Just five posts. Watch where the outer and inner turns overlap. Upgrade for reach and fire in both directions.',
   [122,110,296,110,299,320,119,323,290,245],
   [[0,44, 381,44, 380,393, 48,393, 48,169, 241,169, 241,335, 168,335, 168,217]],
   [
     W('Tight spiral',['r',7,0,1.85],['s',18,3,.35],['b',5,9,1]),
     W('Coral spiral',['c',8,0,1.75],['m',4,1,3.2],['j',7,4,1.75]),
     W('Needlefish',['f',16,0,.66],['r',8,2,1.9],['m',5,4,2.6],['j',6,7,1.6]),
     W('Deep echo',['h',1,0],['j',8,2,1.8],['c',8,4,1.8],['m',5,5,2.4],['r',7,8,1.8])
   ],{intro:'Only five sites. Upgrade a tower twice to pick its specialty. Reach matters on the inner spiral.'}),
 level(11,'Three Sisters',305,41,1.66,
   'Three gates share one final turn. Break up the support packs on the sides and catch the dashes in the middle.',
   [95,95,152,182,269,182,332,83,86,287,224,305,344,281,125,389,305,401],
   [[0,160, 82,160, 82,230, 174,230, 174,355, 373,355],
    [207,0, 207,125, 338,125, 338,230, 174,230, 174,355, 373,355],
    [420,49, 388,49, 388,230, 174,230, 174,355, 373,355]],
   [
     W('Sister west',['s',18,0,.42],['c',4,2,2.7],['b',6,6,1.25]),
     W('Sisters north & east',['j',6,0,2.1,1],['r',4,2,2.9,2],['f',7,6,1.1,1],['m',3,7,2.8,2]),
     W('Snowblind',['m',4,0,3.2],['b',8,1,1.2],['c',5,3,2.4,2],['s',20,5,.38,1],['j',4,8,1.9,2]),
     W('Long shadows',['r',6,0,2.4,2],['j',6,.8,2.3],['m',4,1,3.7],['c',7,3,2,1],['s',15,12,.34,2]),
     W('The sisters',['h',1,0,1,1],['c',6,1,2.4,2],['m',4,3,3.3,1],['r',5,4,2.5],['f',10,7,1,2],['j',5,9,2])
   ],{gold:[5],intro:'Three gates. Tower priorities carry over between waves. Hunt picks Menders first, then the leading swimmer.'}),
 level(12,'The Last Peal',335,40,1.74,
   'The Soundless takes the long lane. Its escorts come from the other two. Keep a Mortar at the final bend and ring at each crack.',
   [110,101,215,101,311,110,110,227,287,230,83,353,221,353,341,344],
   [[0,41, 376,41, 376,175, 166,175, 166,293, 282,293, 282,410, 135,410],
    [0,166, 166,166, 166,293, 282,293, 282,410, 135,410],
    [420,282, 282,282, 282,410, 135,410]],
   [
     W('Before dawn',['j',6,0,2.1],['m',3,1,3.2],['c',5,4,2.2],['s',16,7,.36,1]),
     W('A broken chord',['r',5,0,2.1,1],['b',8,1,1.4,2],['c',6,1,2.2],['f',10,6,.82,1]),
     W('Undercurrent',['c',7,0,1.95,1],['m',4,2,3.1,1],['j',6,3,2],['s',22,4,.4,2],['r',5,7,2.1]),
     W('Last light',['h',1,0],['c',6,1,2.3,2],['m',5,2,2.8],['r',6,4,2.3,1],['j',6,6,1.9,1]),
     W('The Soundless',['w',1,0],['j',5,2,2,1],['s',21,5,.39,2],['m',4,8,2.5])
   ],{gold:[4,6],intro:'One bell left to light. The Soundless calls escorts twice. Each call gives you a fresh peal.'})
];

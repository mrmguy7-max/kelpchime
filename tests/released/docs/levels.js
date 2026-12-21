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
// Later convoys carry stronger shells. The forecast uses the same health calculation.
const H=(scale,...args)=>({...wave(...args),scale});
function level(n,name,bank,stipend,strength,tip,pads,lanes,waves,special={}) {
  const id=n-1, region=Math.min(3,Math.floor(id/4));
  return {id,region,name,bank,stipend,strength,tip,pads:points(pads),routes:lanes.map(channel),waves,
    open:types.slice(0,n<5?n+1:n===5?5:types.length),gold:[],...special};
}

export const levels=[
 level(1,'Lantern Bay',100,30,1,
   'Place a Dart inside a bend. It gets two chances to fire as the current doubles back.',
   [134,146,272,143,356,275,239,293,134,296,50,176],
   [[0,77, 328,77, 328,221, 73,221, 73,364, 369,364]],
   [
     W('First ripples',['b',6,0,1.45]),
     W('Close company',['b',4,0,1.1],['s',12,3,.34],['b',5,7,1]),
     W('Foam parade',['s',9,0,.36],['b',8,2,.88],['s',14,8,.31],['b',5,12,.7]),
     H(1.15,'The long line',['b',12,0,1],['s',15,4,.33],['b',10,12,.65]),
     H(1.5,'Harbor lights',['s',16,0,.36],['b',16,1,.72],['s',17,10,.27],['b',12,14,.55])
   ],{intro:'Stop the swimmers before they reach the bell. Tap a + on an island to build.'}),
 level(2,'Gullhook',120,30,1.08,
   'Flicks race round the hook. Put Kelp where the channel folds back on itself.',
   [77,134,170,143,242,272,233,347,80,284,362,320,290,80],
   [[0,57, 159,57, 314,168, 314,397, 157,397, 157,222, 365,222]],
   [
     W('Red sails',['f',7,0,1.2],['b',4,4,1.35]),
     W('Slipstream',['s',16,0,.4],['f',9,4,.72],['b',6,9,.8]),
     W('Tailwind',['b',8,0,.96],['s',12,5,.3],['f',12,8,.6],['s',12,13,.32]),
     H(1.2,'Crosswind',['b',15,0,1],['f',11,4,.56],['s',21,10,.34],['f',6,16,.7]),
     H(1.68,'Race home',['s',23,0,.36],['f',20,1,.71],['b',13,6,.7],['f',12,15,.54])
   ],{intro:'Kelp unlocked. Its pulse slows a whole shoal. Ring once per wave to push swimmers back.'}),
 level(3,'Iron Narrows',195,32,1.13,
   'Ironclaws shrug off small hits. Let a Prism target Strong and save the bell for the last claw.',
   [86,116,203,113,365,98,152,230,272,230,65,350,215,347,335,338],
   [[21,0, 21,205, 146,380, 210,222, 278,60, 392,217, 391,394]],
   [
     W('First shell',['b',5,0,1.15],['c',2,3,3.5],['f',4,9,1.4]),
     W('Claw line',['s',15,0,.32],['c',5,1,2.2],['b',7,7,.8]),
     W('Loose stones',['c',4,0,1.8],['f',12,3,.63],['b',9,7,.77],['s',15,12,.32]),
     W('Iron convoy',['c',8,0,1.65],['s',16,2,.34],['f',10,8,.74],['b',6,12,.76]),
     H(1.4,'Breakwater',['s',19,0,.34],['c',12,0,1.69],['f',16,5,.67],['s',22,12,.32],['b',8,16,.72])
   ],{intro:'Prisms ignore armor. Ironclaws cost two hearts if they get through.'}),
 level(4,'Twin Inlets',190,32,1.17,
   'A and B meet at the lower bend. Cover that junction before committing to one inlet.',
   [89,122,209,89,326,122,146,245,275,245,74,374,263,356,347,344],
   [[0,55, 149,55, 149,174, 211,174, 211,305, 124,305, 124,415, 315,415],
    [420,55, 271,55, 271,174, 211,174, 211,305, 124,305, 124,415, 315,415]],
   [
     W('Western tide',['b',9,0,1.1],['s',12,6,.35]),
     W('Eastern tide',['c',4,0,2.3,1],['f',10,3,.74,1],['b',5,9,.9,1]),
     W('Two bells',['b',10,0,.9],['s',18,0,.4,1],['c',5,5,2,1],['f',9,9,.72]),
     H(1.16,'Blue sparks',['s',18,0,.32],['s',19,0,.34,1],['f',11,5,.72,1],['c',6,6,1.92],['b',9,12,.87,1]),
     H(1.4,'Old Hull',['h',1,0],['b',6,1,1.15,1],['s',14,4,.36],['f',10,9,.73,1],['c',4,12,2])
   ],{intro:'Arc unlocked. Lightning jumps across lanes. Watch for the bright gates in the wave forecast.'}),
 level(5,'Ferry Switch',235,35,1.25,
   'The ferries take turns. Guard the common bend or shift towers between banks. Refit for free between waves.',
   [98,86,98,206,107,326,209,245,317,95,317,212,317,329],
   [[36,0, 36,383, 165,383, 165,151, 211,101],
    [384,0, 384,383, 255,383, 255,151, 211,101]],
   [
     W('Port',['f',11,0,.88],['b',7,4,1.1]),
     W('Starboard',['c',5,0,2.25,1],['s',16,2,.33,1],['f',7,9,.72,1]),
     W('Ballast',['b',10,0,.8],['c',6,4,1.8],['s',20,9,.32]),
     H(1.15,'Late ferry',['b',10,0,.84,1],['c',8,2,1.8,1],['s',23,5,.33,1],['f',11,13,.68,1]),
     H(1.29,'Return tide',['f',12,0,.76],['c',9,1,2],['b',10,7,.92],['s',12,12,.34,1]),
     H(1.73,'Twin wakes',['f',10,0,.7,1],['s',18,0,.34],['c',5,5,2.1,1],['b',11,6,.87],['f',8,11,.75],['c',4,14,1.8,1],['f',8,17,.62,1],['c',4,16,2.1])
   ],{refit:true,intro:'The second ferry takes the opposite bank. All sales give full refunds between waves here.'}),
 level(6,'Poppy Shoal',190,35,1.3,
   'Jellypods burst into Sprats. Break them early and splash the little fish near the lighthouse.',
   [98,101,239,98,305,227,191,293,98,212,194,371],
   [[0,164, 166,164, 169,40, 374,40, 375,332, 238,332, 240,215, 33,315, 52,402]],
   [
     W('Seed drift',['j',4,0,2.8],['f',8,4,1.1]),
     W('Pink bloom',['s',21,0,.3],['j',6,1,1.87],['b',8,9,.72]),
     W('Hatching tide',['c',6,0,2.1],['j',6,3,1.85],['f',11,9,.64]),
     H(1.12,'Fireflies',['f',11,0,.7],['j',10,3,1.62],['b',9,8,.88],['s',15,14,.42]),
     H(1.35,'Shell garden',['c',10,0,1.68],['s',21,1,.31],['j',7,6,1.62],['c',5,14,1.6]),
     H(1.96,'Spore cloud',['h',1,0],['j',12,0,1.2],['s',25,1,.32],['c',6,5,1.9],['f',11,11,.58],['j',5,16,1.53])
   ],{intro:'Ember unlocked. Set pods alight. Each pod splits into three Sprats, so cover the exit too.'}),
 level(7,'Drydock',370,58,1.38,
   'There are no bounties here. Invest in a strong central pair, then cover the short run home.',
   [74,113,185,113,296,110,347,236,224,239,116,287,296,350],
   [[0,216, 124,216, 124,45, 366,45, 366,168, 176,168, 176,359, 48,359, 48,412],
    [420,411, 245,411, 245,304, 176,304, 176,359, 48,359, 48,412]],
   [
     W('Full cargo',['r',4,0,2.3],['j',4,1,2.8],['f',9,6,.78]),
     W('Short haul',['b',9,0,1.1,1],['s',16,2,.39,1],['r',3,6,2.5,1]),
     W('Sundown',['c',6,0,2],['j',5,2,2],['f',9,7,.85,1],['b',7,10,.9,1]),
     W('All hands',['r',7,0,1.9],['c',5,3,2,1],['j',5,6,2],['s',15,8,.42,1],['f',8,11,.85]),
     H(1.16,'Return ticket',['s',17,0,.36,1],['r',6,1,2,1],['c',8,2,1.84],['j',5,9,2.1],['b',8,14,.91,1]),
     H(1.4,'Night shift',['h',1,0],['j',6,1,2.4],['s',19,4,.45,1],['r',5,9,2.65,1],['c',4,13,2],['f',9,15,.81,1])
   ],{contract:true,intro:'Fixed pay. Start with 370 shells and earn 58 after each wave. No kill income. Kelp prevents Razorfin dashes.'}),
 level(8,'Roseglass',345,34,1.43,
   'Menders heal the pack around them. Set a Prism to Hunt, then cover both halves of the X.',
   [86,98,212,89,332,98,98,221,320,218,158,344,290,344],
   [[0,41, 103,41, 323,297, 379,297, 380,412, 208,412],
    [420,41, 317,41, 97,297, 41,297, 40,412, 208,412]],
   [
     W('Nurse lights',['b',8,0,1],['m',3,1,3.4],['c',3,5,2.8]),
     W('Mirror school',['j',5,0,2.15,1],['m',3,2,3.2,1],['s',19,4,.36],['f',9,8,.86]),
     W('Same crossing',['r',5,0,2.2],['b',10,.6,1,1],['m',3,3,3.2,1],['c',5,6,2.1]),
     H(1.17,'Aqua wings',['c',7,0,1.83,1],['r',6,1,2.1],['m',5,2,2.5,1],['s',18,6,.4],['j',6,10,1.89,1]),
     H(1.39,'Twin nurseries',['m',5,0,3.4],['j',7,0,2,1],['c',7,2,2.35],['m',5,4,3.4,1],['r',7,7,2,1],['f',12,13,.78]),
     H(1.58,'Hermit tide',['h',1,0,1,1],['m',3,2,3,1],['j',5,3,2.2],['r',4,9,1.9],['s',17,11,.32,1],['c',5,12,2],['m',3,14,2.2])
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
     H(1.2,'Thin ice',['j',8,0,2.05,1],['m',4,0,3.5],['c',7,2,2.13],['r',4,7,2.17,1],['f',10,12,.85]),
     H(1.38,'Golden hour',['b',8,0,1.12,1],['r',9,0,1.85],['m',5,3,3.2],['c',8,4,2.1,1],['s',23,10,.39],['j',4,14,2,1]),
     H(1.6,'New moon',['r',8,0,1.85],['j',7,0,1.94,1],['s',24,4,.36],['m',4,5,2.7,1],['c',4,10,1.9],['r',5,14,1.9,1])
   ],{gold:[1,4],intro:'Gold islands shorten reloads by 20%. Gate B skips half the map.'}),
 level(10,'Spiral Watch',275,32,1.62,
   'Just five posts. Watch where the outer and inner turns overlap. Upgrade for reach and fire in both directions.',
   [122,110,296,110,299,320,119,323,290,245],
   [[0,44, 381,44, 380,393, 48,393, 48,169, 241,169, 241,335, 168,335, 168,217]],
   [
     W('Tight spiral',['r',7,0,1.85],['s',18,3,.35],['b',5,9,1]),
     W('Coral spiral',['c',8,0,1.75],['m',4,1,3.2],['j',7,4,1.75]),
     W('Needlefish',['f',16,0,.66],['r',8,2,1.9],['m',5,4,2.6],['j',6,7,1.6]),
     H(1.22,'Slow vortex',['c',12,0,1.72],['m',6,2,3],['j',9,3,1.67],['s',15,9,.36],['r',5,12,2.04]),
     H(1.51,'Tangled line',['r',12,0,1.74],['c',10,1,1.93],['j',10,5,1.46],['f',14,8,.74],['m',5,11,2.35]),
     H(2.65,'Deep echo',['h',1,0],['j',8,2,1.8],['c',8,4,1.8],['m',5,5,2.4],['r',7,8,1.8],['h',1,12],['f',8,18,.7])
   ],{intro:'Only five sites. Pick a specialty at rank III and push to rank IV to master it.'}),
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
     H(1.18,'Braided foam',['b',13,0,.92],['j',8,0,2,1],['c',8,1,2.28,2],['s',20,5,.34,1],['m',5,6,2.8],['r',5,12,1.94,2]),
     H(1.35,'The north wind',['r',8,0,2,1],['j',7,1,2.1,2],['f',11,3,.92],['c',9,5,1.97,1],['m',5,8,2.93,2],['s',16,15,.45]),
     H(1.82,'The sisters',['h',1,0,1,1],['c',6,1,2.4,2],['m',4,3,3.3,1],['r',5,4,2.5],['f',10,7,1,2],['j',5,9,2],['h',1,12,1,2],['r',5,14,2])
   ],{gold:[5],intro:'Three gates. Tower priorities carry over between waves. Hunt picks Menders first, then the leading swimmer.'}),
 level(12,'Pearl Beds',370,38,1.85,
   'Pearlbacks heal every three seconds. Keep an Ember beside the knot, where it can light them twice.',
   [130,350,198,151,329,236,73,245,215,311,301,343,304,94],
   [[0,34,372,34,372,152,54,331,54,407,372,407,372,320,49,144,49,97,219,97]],
   [
     W('Shell necklace',['o',3,0,4],['f',9,3,.86],['b',8,8,1]),
     W('Seeding pearls',['j',6,0,2.55],['o',4,1,4],['s',19,7,.36],['m',3,9,3]),
     H(1.1,'The glint',['c',7,0,2.41],['m',5,2,3],['o',6,3,3.1],['r',6,9,1.83]),
     H(1.25,'Cradle knot',['j',10,0,1.86],['r',8,1,2.43],['s',24,3,.38],['o',6,5,2.91],['f',14,12,.83]),
     H(1.43,'Lacquer',['o',9,0,2.65],['m',5,1,3.64],['c',9,2,2.25],['f',15,7,.84],['j',6,10,2.4]),
     H(1.68,'Ice melt',['h',1,0],['r',13,1,1.67],['m',6,2,3.7],['j',11,3,1.9],['o',8,7,2.5],['s',28,15,.36]),
     H(2.04,'Crown jewels',['o',12,0,2.14],['m',8,1,3],['h',2,2,11],['c',10,4,1.93],['j',10,7,1.87],['r',9,13,1.73])
   ],{intro:'Pearlbacks regrow a quarter of their health. Burn them or break their shells before the next pulse.'}),
 level(13,'Sunken Kiln',375,40,1.82,
   'Follow the two golden sites. The kiln moves its heat every wave, shortening reloads by a fifth.',
   [74,137,318,138,364,250,200,260,277,353,190,344],
   [[0,63,372,63,372,203,67,203,67,403,349,403],
    [420,300,265,300,265,143,135,143,135,403,349,403]],
   [
     W('First fire',['c',6,0,2.47],['b',9,1,1.31],['j',4,6,2.76]),
     W('Banked coals',['o',3,0,4,1],['f',12,1,.92,1],['s',17,8,.39],['r',4,10,2.17,1]),
     H(1.1,'Bellows',['r',7,0,2.61],['m',4,1,3.2,1],['j',8,2,2.34,1],['c',6,5,2.48],['f',9,11,.87,1]),
     H(1.24,'Slag tide',['o',6,0,3.16],['j',8,1,2.08],['s',28,3,.33,1],['c',8,6,2.1,1],['r',6,10,2]),
     H(1.46,'Backdraft',['h',1,0,1,1],['m',5,1,3.84,1],['o',6,2,3.2],['f',17,5,.81,1],['j',8,9,1.88],['s',21,14,.37,1]),
     H(1.7,'Stoking',['j',11,0,1.93,1],['r',9,0,2.26],['m',7,1,3.2],['o',8,4,2.78,1],['c',8,7,2.5],['r',5,16,2,1]),
     H(1.98,'White heat',['h',2,0,13],['j',10,1,2,1],['o',8,2,2.87],['m',7,3,3.09,1],['r',9,6,2.43,1],['f',16,12,.87])
   ],{lights:[[0,1],[4,5],[1,3],[2,5],[3,4],[0,2],[1,5]],intro:'Two sites glow gold each wave. Check your new fast sites in the forecast before committing your shells.'}),
 level(14,'Glass Bell',365,38,1.93,
   'One heart. Guard the closed loop, then leave a sentry on the far bank. Spend the bell if a single Sprat slips by.',
   [48,112,196,170,315,96,307,253,209,337,79,365,304,339],
   [[0,44,190,44,311,171,193,298,61,171,190,44,375,44,375,393,192,393],
    [0,304,193,298,61,171,190,44,375,44,375,393,192,393]],
   [
     W('A hairline',['f',13,0,1.14],['c',5,3,2.5],['s',17,8,.41]),
     W('Clear water',['j',6,0,2.37,1],['r',6,1,2.77,1],['f',8,5,1],['m',3,10,3.22,1]),
     H(1.12,'Fine cracks',['s',17,0,.39],['o',5,1,3.8,1],['j',7,3,2.49],['c',7,4,2.52,1],['f',12,11,.87]),
     H(1.29,'In the round',['c',9,0,2.06],['m',5,1,3.75],['r',9,1,2.36,1],['j',8,4,2.31,1],['s',20,11,.43]),
     H(1.53,'Hairpin',['h',1,0],['o',7,0,3.25,1],['m',6,2,3.8,1],['r',10,5,2],['f',16,10,.83,1],['s',17,15,.36]),
     H(1.76,'Cut crystal',['o',8,0,3],['j',11,1,2.04,1],['c',11,3,2,1],['r',9,5,2.15],['m',5,9,3.14],['f',13,15,.71,1]),
     H(2.02,'Shatterproof',['h',2,0,12,1],['j',11,1,2.28],['o',9,2,2.75,1],['r',12,4,2.04],['m',7,6,3],['s',26,13,.47,1])
   ],{hearts:1,intro:'One heart of glass. No escapes. A flawless watch still earns three stars, and you can rewind any lost wave.'}),
 level(15,'Tollwater',440,92,1.89,
   'A fixed purse with interest. Hold 200 shells at launch to earn 40 extra after the wave. Gate C is a short run.',
   [86,91,210,111,334,101,94,227,205,228,336,229,96,351,262,346],
   [[0,170,145,170,145,44,272,44,272,287,154,287,154,410,354,410],
    [420,162,272,162,272,287,154,287,154,410,354,410],
    [0,410,38,410,38,287,154,287,154,410,354,410]],
   [
     W('Reserve',['b',11,0,1.3],['r',5,3,2.6],['c',3,8,2.4,1]),
     W('First deposit',['s',22,0,.41,1],['j',6,2,2.33],['f',9,6,1.02,2],['m',3,8,3.5]),
     H(1.05,'Ferry fare',['o',5,0,3.64],['j',6,2,2.61,1],['r',5,4,2.89,2],['s',14,11,.45,1]),
     H(1.09,'Loan shark',['h',1,0],['c',7,0,2.73,2],['m',5,2,3.5],['f',11,6,1.1,1],['j',5,10,2.48]),
     H(1.14,'Market day',['r',8,0,2.69,1],['o',5,1,4.28,2],['c',7,3,2.56],['s',18,6,.41],['m',4,9,3.58,1],['f',9,14,1.16,2]),
     H(1.22,'Low reserves',['h',1,0,1,1],['m',5,1,4,1],['j',8,2,2.65,2],['o',6,3,3.85],['r',6,8,2.51],['c',4,13,2.59,2]),
     H(1.35,'Closing price',['o',7,0,3.81],['h',1,0,1,2],['j',8,3,2.64,1],['m',6,4,3.39],['r',7,9,2.44,2],['s',17,16,.46,1])
   ],{contract:true,interest:true,intro:'No kill bounties. Get 92 per wave plus 20% of your launch balance, up to 40 extra. Spend during the wave if needed.'}),
 level(16,'Echo Strait',370,38,1.97,
   'Two bell charges per wave. Save one for Gate C. The straight run to the lighthouse takes a Flick under four seconds.',
   [86,111,193,115,295,104,319,224,201,214,67,325,200,345,305,344],
   [[24,0,24,235,142,235,142,41,380,41,380,281,136,281,136,403,343,403],
    [420,169,264,169,264,281,136,281,136,403,343,403],
    [0,400,136,403,343,403]],
   [
     W('Two notes',['j',5,0,3.1],['b',9,3,1.41,1],['s',18,7,.45,2],['f',5,12,.99,1]),
     W('Held breath',['c',6,0,2.7,1],['r',6,1,2.85],['f',9,5,.98,2],['m',3,8,3.8,1]),
     H(1.09,'Overtone',['o',5,0,3.74],['m',5,1,3.32],['j',6,2,2.94,1],['r',5,9,2.34,2],['s',16,13,.47]),
     H(1.25,'Double time',['r',9,0,2.38],['o',6,1,3.26,1],['j',7,2,2.74,2],['f',11,5,1,1],['m',5,7,3.09],['c',4,13,2.6,2]),
     H(1.45,'Chorus',['h',1,0],['o',7,0,3.41,1],['s',26,1,.42,2],['r',8,5,2.62,2],['m',5,9,3.2,1],['j',6,11,2.47]),
     H(1.62,'Echo chamber',['o',7,0,3.64,2],['m',6,1,4.22],['h',1,2,1,1],['r',9,4,2.52],['c',7,8,2.87,1],['j',6,14,2.19,2]),
     H(1.82,'Resonance',['h',2,0,15],['o',8,0,3.73,1],['r',10,3,2.65],['m',7,6,3,2],['f',16,9,.94,2],['c',8,10,2.56,2],['j',7,12,2.32,1])
   ],{peals:2,gold:[6],intro:'Twin bells. Two peals per wave. Gate C opens onto a straight sprint, right below your golden site.'}),
 level(17,'Stormwall',450,95,2.15,
   'The wall breaks in stages. Burn the healers and train a heavy beam on the Hulls. All three gates cross the middle passage.',
   [96,100,211,107,319,92,100,223,210,223,318,223,96,354,207,365,322,344],
   [[45,0,45,406,154,406,154,55,266,55,266,293,373,293,373,407,264,407],
    [373,0,373,158,45,158,45,406,154,406,154,55,266,55,266,293,373,293,373,407,264,407],
    [0,289,154,289,154,55,266,55,266,293,373,293,373,407,264,407]],
   [
     W('West wall',['o',2,0,8],['j',6,0,2.8],['s',21,3,.34,1],['m',4,6,3.2]),
     W('Wall of foam',['c',8,0,2.32,2],['r',8,1,2.3,1],['o',4,2,4.3],['s',24,6,.39,2],['j',6,10,2.39,1]),
     H(1.16,'Double breach',['h',1,0,1,1],['o',6,0,3.3,2],['m',5,3,3.8,2],['h',1,7],['r',7,7,2.47],['f',12,11,.96,1]),
     H(1.36,'False calm',['o',8,0,3.28,1],['r',10,1,2.26,2],['j',9,2,2.44],['c',9,4,2.57,1],['m',6,7,3.48,2],['r',5,15,2.5]),
     H(1.56,'The fleet',['h',2,0,14,2],['c',10,0,2.46],['j',11,1,2.21,1],['o',8,3,3.29],['m',7,6,3.5,2],['r',8,10,2.33,1]),
     H(1.83,'Storm surge',['h',2,0,12],['o',10,0,2.87,1],['r',12,1,2.42,2],['m',9,3,3],['j',10,6,2.39,2],['c',10,9,2.28,1],['s',26,19,.41]),
     H(3.15,'Three flagships',['h',1,0,1,1],['h',1,3],['h',1,10,1,2],['o',12,0,2.53,2],['c',12,1,2.34],['j',10,2,2.47,1],['m',8,5,3.23,2],['r',11,9,2.17])
   ],{intro:'Armored flagships in three lanes. Upgrade a Sunspire to Daybreak for extra damage against each Old Hull.'}),
 level(18,'The Last Peal',385,88,2.1,
   'The Soundless takes the long lane. Its escorts come from the other two. Keep a Mortar at the final bend and ring at each crack.',
   [110,101,215,101,311,110,110,227,287,230,83,353,221,353,341,344],
   [[0,41, 376,41, 376,175, 166,175, 166,293, 282,293, 282,410, 135,410],
    [0,166, 166,166, 166,293, 282,293, 282,410, 135,410],
    [420,282, 282,282, 282,410, 135,410]],
   [
     W('Before dawn',['j',6,0,2.1],['m',3,1,3.2],['c',5,4,2.2],['s',16,7,.36,1]),
     W('A broken chord',['r',5,0,2.1,1],['b',8,1,1.4,2],['c',6,1,2.2],['f',10,6,.82,1]),
     H(1.12,'Undercurrent',['c',7,0,1.95,1],['m',4,2,3.1,1],['j',6,3,2],['s',22,4,.4,2],['r',5,7,2.1]),
     H(1.23,'North star',['o',6,0,3.42,1],['j',8,1,2.59],['r',7,3,2.77,2],['m',6,4,3.15],['c',6,8,2.51,1],['f',9,14,.91,2]),
     H(1.38,'Last light',['h',1,0],['c',8,1,2.98,2],['m',6,2,3.46],['r',9,4,2.45,1],['j',8,6,2.53,1],['o',6,9,3]),
     H(1.6,'Quiet waters',['h',1,0,1,2],['o',9,0,3.09],['c',10,1,2.55,1],['j',10,3,2.59,2],['m',7,6,3.47,1],['r',8,9,2.27]),
     H(1.83,'The gathering',['h',2,0,12,1],['j',11,1,2.53],['r',11,2,2.52,2],['m',8,5,3.11,1],['o',9,6,2.7,2],['c',9,8,2.34]),
     H(2,'The Soundless',['w',1,0],['j',9,2,2.67,1],['s',21,5,.39,2],['m',7,8,2.73],['o',7,10,2.91,1],['r',7,12,2.72,2])
   ],{gold:[4,6],intro:'One bell left to light. The Soundless calls escorts twice. Each call gives you a fresh peal.'})
];

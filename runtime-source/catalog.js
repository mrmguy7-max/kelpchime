import {newBosses} from './bosses.js';

// One balance table feeds combat, the guide, placement previews and upgrade quotes.
// Times are integer 30 Hz simulation ticks. Costs are shells.
export const HZ = 30, LIFE = 6;

// The campaign and every live watch are bound to one of these IDs.
// Classic credits new spending in ordinary planning. All modes allow special refits.
export const difficulties={
  classic:{name:'Classic',hp:100,refund:80,planCredit:true},
  surge:{name:'Surge',hp:120,refund:70,planCredit:false},
  tempest:{name:'Tempest',hp:140,refund:50,planCredit:false}
};
export function saleRule(id) {
  const d=difficulties[id];
  return d.planCredit?'100% back on new purchases while planning, '+d.refund+'% on all other costs.':
    d.refund+'% back on towers and upgrades.';
}
export const gear = {
  dart: {
    name:'Harpoon', color:'#ffd35b', cost:45, price:[50,80,110], tag:'Rapid',
    info:'Picks off fast swimmers. Thick shells deflect small hits.',
    branches:['Twinshot','Longshaft'],
    notes:['Fires at two different targets.','Rapid fire with longer reach.'],
    crowns:['Broadside','Needle'],
    perks:['Three shafts per volley, each at a different target.','Fast armor-piercing shafts with extra reach.'],
    levels:[
      {range:104,power:10,delay:12},
      {range:114,power:16,delay:10},
      {range:117,power:18,delay:9,shots:2},
      {range:137,power:17,delay:6},
      {range:127,power:23,delay:8,shots:3},
      {range:151,power:23,delay:5,pierce:true}
    ]
  },
  bomb: {
    name:'Mortar', color:'#ff855b', cost:70, price:[65,100,135], tag:'Splash',
    info:'A shell arcs to a marked point. Packs are vulnerable. Fast swimmers can outrun the blast.',
    branches:['Wildfire','Depth bomb'],
    notes:['Scorches a much wider area.','Heavy impact crushes armor.'],
    crowns:['Caldera','Wrecker'],
    perks:['A broad shock ring catches packs up to 89 away.','Pierces armor. Stuns one for 0.5s. Deals 92 to neighbors.'],
    levels:[
      {range:109,power:28,delay:39,radius:44},
      {range:117,power:42,delay:36,radius:49},
      {range:124,power:53,delay:29,radius:74},
      {range:120,power:92,delay:38,radius:43,pierce:true},
      {range:134,power:74,delay:27,radius:89},
      {range:127,power:139,delay:34,radius:51,pierce:true,stun:15,splash:92}
    ]
  },
  kelp: {
    name:'Kelp', color:'#61edba', cost:55, price:[50,80,115], tag:'Slow',
    info:'Pulses hit every swimmer in reach. Slows buy time for nearby towers. The strongest slow wins.',
    branches:['Undertow','Salt bloom'],
    notes:['Slows by 62% in a larger area.','Marks targets for 40% more damage.'],
    crowns:['Stillwater','Red tide'],
    perks:['A broad pulse slows the entire school by 72%.','Each mark adds 60% to incoming damage, even burns.'],
    levels:[
      {range:83,power:5,delay:32,slow:.36},
      {range:92,power:9,delay:30,slow:.44},
      {range:108,power:11,delay:26,slow:.62},
      {range:99,power:15,delay:28,slow:.4,mark:40},
      {range:120,power:18,delay:24,slow:.72},
      {range:108,power:20,delay:24,slow:.45,mark:60}
    ]
  },
  lens: {
    name:'Prism', color:'#d8b5ff', cost:85, price:[80,105,145], tag:'Pierce',
    info:'A long beam ignores armor. Starts on Strong to pick out the toughest creature in reach.',
    branches:['Split ray','Sunspire'],
    notes:['Splits into two full beams.','One very powerful boss beam.'],
    crowns:['Light fan','Daybreak'],
    perks:['Lances three targets with full power beams.','One piercing beam. Deals 50% extra damage to bosses.'],
    levels:[
      {range:132,power:52,delay:45,pierce:true},
      {range:143,power:84,delay:40,pierce:true},
      {range:148,power:97,delay:35,pierce:true,shots:2},
      {range:165,power:180,delay:37,pierce:true},
      {range:154,power:119,delay:33,pierce:true,shots:3},
      {range:174,power:276,delay:35,pierce:true,bossBonus:1.5}
    ]
  },
  arc: {
    name:'Arc', color:'#7cdeff', cost:65, price:[60,95,125], tag:'Chain',
    info:'Lightning jumps between three swimmers, even across lanes or beyond the ring. Spread out, they take fewer hits.',
    branches:['Fishnet','Live coil'],
    notes:['Links five nearby targets.','Stuns two, ignoring armor.'],
    crowns:['Sky net','Thunderhead'],
    perks:['Links seven targets, jumping up to 112 between hits.','Stuns three targets for 0.4s and pierces their armor.'],
    levels:[
      {range:100,power:16,delay:24,links:3,jump:76},
      {range:108,power:26,delay:22,links:3,jump:83},
      {range:114,power:33,delay:21,links:5,jump:95},
      {range:115,power:40,delay:24,links:2,jump:84,pierce:true,stun:7},
      {range:121,power:43,delay:20,links:7,jump:112},
      {range:124,power:54,delay:24,links:3,jump:91,pierce:true,stun:12}
    ]
  },
  ember: {
    name:'Ember', color:'#ffae7a', cost:75, price:[65,95,130], tag:'Burn',
    info:'Bolts keep burning for two seconds, bypassing armor and blocking all healing. Fresh hits renew the burn.',
    branches:['Flare','Smelter'],
    notes:['Sets a group on fire.','Strips armor while burning.'],
    crowns:['Bonfire','Crucible'],
    perks:['Spreads a stronger burn to everyone within 61 of impact.','Melts armor and deals 120 burn damage over two seconds.'],
    levels:[
      {range:116,power:20,delay:27,burn:6},
      {range:120,power:31,delay:25,burn:9},
      {range:124,power:35,delay:24,burn:10,radius:43},
      {range:130,power:54,delay:22,burn:14,strip:true,pierce:true},
      {range:129,power:44,delay:22,burn:15,radius:61},
      {range:138,power:80,delay:20,burn:20,strip:true,pierce:true}
    ]
  }
};

export const beasts = {
  b:{name:'Blink', hp:39, speed:51, reward:2, harm:1, size:13, info:'Follows the current. A Harpoon at an inside bend can hit it twice.'},
  f:{name:'Flick', hp:31, speed:91, reward:2, harm:1, size:12, info:'Sprints through short lanes. Try a Kelp tower near the exit.'},
  s:{name:'Sprat', hp:16, speed:69, reward:1, harm:1, size:9, info:'Tiny fish travel in shoals. Mortars and Kelp clear the whole pack.'},
  c:{name:'Ironclaw', hp:111, speed:38, armor:8, reward:3, harm:2, size:16, info:'Its shell blocks 8 damage per hit. Prism beams go straight through.'},
  j:{name:'Jellypod', hp:91, speed:44, reward:2, harm:3, size:16, info:'Splits into three Sprats when popped. Leave a second line of defense.'},
  m:{name:'Mender', hp:80, speed:49, reward:3, harm:2, size:15, info:'Heals nearby swimmers every two seconds. Aim at support with Hunt.'},
  r:{name:'Razorfin', hp:94, speed:64, reward:3, harm:2, size:15, info:'Dashes every three seconds unless slowed or stunned. Kelp stops its burst.'},
  o:{name:'Pearlback', hp:201, speed:45, armor:5, reward:4, harm:3, size:18, info:'Regrows a quarter of its shell every three seconds. Ember blocks this healing. A concentrated burst also works.'},
  h:{name:'Old Hull', hp:560, speed:32, armor:6, reward:12, harm:6, size:23, boss:true, info:'A colossal hermit crab. Drops Sprats at each third of its shell. Costs six hearts if it reaches a bell tower.'},
  w:{name:'The Soundless', hp:10800, speed:29, armor:9, reward:0, harm:6, size:25, boss:true, info:'Each time its shell cracks it calls escorts from other channels and recharges Ring Bell. Train Daybreak on its armor.'},
  ...newBosses
};

// Levels are I, II, III-left, III-right, IV-left and IV-right.
// Route effects, preview text and damage use the same immutable definitions.
const family=(name,tag,color,cost,price,info,branches,notes,crowns,perks,rows)=>({
  name,tag,color,cost,price,info,branches,notes,crowns,perks,
  levels: rows.map(([range,power,delay,detail])=>({range,power,delay,...detail}))
});
const additions={
  buoy: family('Aiming Buoy','Relay','#9affdd',60,[45,65,95],
    'A nearby partner can shoot from the lens for a short window. Link it to an attacker that cannot see the next bend.',
    ['Drifting lens','Fixed star'],['Can link to a distant partner.','Keeps the lens open longer at a fixed site.'],
    ['Beacon chain','North light'],['Relay a distant partner. Shots reach 35% farther.','Nearly permanent relay. Linked shots deal 25% more.'],
    [[138,0,108,{window:47,boost:1.06}],[156,0,99,{window:58,boost:1.1}],
     [610,0,89,{window:55,boost:1.12,reach:1.19}],[164,0,110,{window:90,boost:1.19}],
     [650,0,76,{window:62,boost:1.22,reach:1.35}],[175,0,110,{window:105,boost:1.25}]]),
  chorus:family('Chorus','Echo','#ffc4de',65,[50,70,95],
    'Links to a nearby attacker. A hit or mark echoes to another swimmer. A missed shell makes no echo. Echoes cannot echo.',
    ['Refrain','Overtone'],['Quick echoes follow rapid shots.','Charge a stronger echo for crowded bends.'],
    ['Round song','Glass choir'],['Echoes strike two other swimmers.','A single powerful echo briefly exposes armor.'],
    [[137,13,37,{echo:.48}],[149,20,31,{echo:.58}],[152,24,20,{echo:.61}],[162,46,43,{echo:.93}],
     [164,28,15,{echo:.72,copies:2}],[178,62,36,{echo:1.24,strip:40}]]),
  hook:family('Ebbhook','Return','#7ae4d3',70,[60,90,125],
    'A crescent cuts a straight outward path and sweeps back. Place it end-on to a long channel.',
    ['Long cast','Backwash'],['Reaches a second bend on the same line.','Returns sooner in a much wider arc.'],
    ['Horizon','Hook tide'],['Pierces plates along a long, thin line.','The broad return slows swimmers in its wake.'],
    [[112,22,37,{width:17,trip:14}],[124,34,32,{width:18,trip:13}],
     [166,48,37,{width:20,trip:16}],[126,37,27,{width:34,trip:11}],
     [200,71,37,{width:22,trip:16,pierce:true}],[133,55,24,{width:42,trip:10,slow:.34}]]),
  urchin:family('Urchin Bed','Traps','#ff99b8',60,[50,80,110],
    'Stocks the bed between arrivals. A short line of pointed urchins breaks on contact. Long rushes can exhaust it.',
    ['Briar field','Brood pool'],['Large spikes punch through heavy plates.','Stores six charges and rapidly replaces traps.'],
    ['Crown thorn','Nursery'],['Rose-tipped spines puncture armor and expose it.','Eight reserves and four sites catch sustained rushes.'],
    [[97,42,32,{stock:3,spots:2}],[109,64,28,{stock:4,spots:3}],
     [114,112,31,{stock:4,spots:3,pierce:true}],[109,67,17,{stock:6,spots:3}],
     [124,167,27,{stock:5,spots:3,pierce:true,strip:38}],[117,92,14,{stock:8,spots:4}]]),
  shoal:family('Shoalkeeper','Patrol','#a0eafa',75,[55,80,125],
    'Silver fish intercept a lead swimmer, visit nearby targets and return. The school must come home before the next trip.',
    ['Sentinels','Outriders'],['Stay close and intercept frequently.','Range beyond the first bend on longer trips.'],
    ['Home guard','Silver run'],['Visit four targets per patrol and interrupt a dash.','A long hunting run can visit six targets.'],
    [[116,29,28,{visits:3,gap:5}],[126,42,24,{visits:3,gap:5}],
     [109,54,16,{visits:3,gap:4}],[157,55,29,{visits:5,gap:5}],
     [122,65,15,{visits:4,gap:4,interrupt:true}],[182,68,26,{visits:6,gap:5}]]),
  loom:family('Tidal Loom','Trip line','#d2e4ff',80,[55,90,120],
    'Cross the trail to cut passing swimmers. Set a custom anchor or cycle among fixed posts.',
    ['Needle eye','Wide weave'],['One hard cut ignores armor.','Custom: adds a second wire. Legacy posts: follow-up past each cut.'],
    ['Rift stitch','Cast net'],['A narrow seam cuts heavy targets 60% deeper.','Stronger, slowing cuts. Custom: two wires. Legacy: one post with follow-ups.'],
    [[226,49,1,{strands:1}],[246,73,1,{strands:1}],[260,114,1,{strands:1,pierce:true}],
     [295,79,1,{strands:2}],[277,161,1,{strands:1,pierce:true,heavy:1.6}],[345,111,1,{strands:2,slow:.32}]]),
  kiln:family('Brine Kiln','Pressure','#ffb276',85,[60,95,130],
    'Pressure builds in quiet water. A swimmer entering the vent zone releases it. Gaps make each discharge stronger.',
    ['Quick vent','Reservoir'],['Pulses earlier in a steady stream.','Holds pressure for a pack or a full tank.'],
    ['Steam crown','High tide'],['Repeated vents scorch a wide circle.','A full charge pierces armor and breaks a dash.'],
    [[84,45,40,{tank:106,bonus:1.5}],[93,68,36,{tank:100,bonus:1.6}],
     [104,76,23,{tank:75,bonus:1}],[108,101,55,{tank:128,bonus:2.1,hold:3}],
     [110,88,24,{tank:68,bonus:1,burn:5}],[120,139,51,{tank:118,bonus:2.35,hold:4,pierce:true,stun:9}]]),
  ram:family('Tide Ram','Displace','#7ccdf5',75,[50,80,105],
    globalThis.KELP_LACE?'The wheel leads the first swimmer. Its surge pushes a group back and strips armor.':'The wheel aims ahead of swimmers. You can also lock a direction. A surge pushes light swimmers and briefly weakens armor. Each swimmer can be pushed only so far.',
    ['Broad sluice','Jet cut'],['A wide fan moves more light targets.','A narrow jet strips armor for longer.'],
    ['Spring tide','Breakwater'],['The wide wake slows after the push.','A cutting jet deals extra damage through plates.'],
    [[118,26,59,{width:39,shove:25,strip:35}],[127,41,52,{width:44,shove:28,strip:41}],
     [134,52,48,{width:69,shove:46,strip:44}],[149,79,46,{width:29,shove:23,strip:78,pierce:true}],
     [143,78,43,{width:88,shove:57,strip:50,slow:.34}],[176,112,42,{width:35,shove:27,strip:101,pierce:true,heavy:1.48}]]),
  well:family('Deepwell','Distance','#beb1ff',80,[65,85,120],
    'Marks swimmers. Only new distance beyond their previous farthest point hurts them; pushing them back adds no damage. Mark early, before a long run.',
    ['Undersong','Tributaries'],['A long mark follows one tough swimmer.','Spread short marks across a small group.'],
    ['Eventide','Delta'],['Deep marks last ten seconds and punish bosses.','Tag five swimmers at once with short marks.'],
    [[114,29,48,{span:131,marks:1}],[129,41,44,{span:150,marks:1}],
     [145,59,46,{span:230,marks:1}],[138,35,52,{span:119,marks:3}],
     [160,77,39,{span:300,marks:1,bossBonus:1.7}],[142,53,46,{span:134,marks:5}]])
};
Object.assign(gear,additions);
const dual=[175,755,30,{span:270,cap:14}];
gear.keel=family('Leviathan Keel','Crest','#9bf3f4',235,[85,120,385],
 'Build between waves. Follow the campaign unlock, or try it right away in Freeplay and Practice Sandbox. One Keel at a time. Auto looks for useful early coverage on active channels. Cycle a preferred stretch between waves. Crests travel along highlighted water, damaging swimmers without pushing them.',
 ['Long wake','Heavy bow'],['A longer, faster crest catches a seventh swimmer.','A harder blow on a shorter stretch.'],
 ['Dual Breakwater','Dual Breakwater'],['Up to two outlets. Each crest can hit up to 14 different swimmers.','Up to two outlets. Each crest can hit up to 14 different swimmers.'],
 [[175,145,141,{span:155,cap:6}],[175,156,137,{span:160,cap:6}],
  [175,169,131,{span:175,cap:7}],[175,178,140,{span:160,cap:6}],dual,dual]);
export const types=Object.keys(gear);
export const partners=['dart','bomb','lens','arc','ember','hook','shoal','well'];
export const linked=['buoy','chorus'];
export const directed=['loom','ram','urchin'];
export const passive=['kelp','kiln','keel',...linked,...directed];
export const regions = [
  {name:'Sunlit Brass',title:'The first watch',story:'The shore’s bell towers have gone quiet. Bring the fishing boats home.'},
  {name:'Saltglass',title:'The drifting fleet',story:'Beyond the last headland, even the moorings drift.'},
  {name:'Prism Reef',title:'The singing coral',story:'Schools turn under the glass shelves. Follow the chime to the deeper channel.'},
  {name:'Lantern Rift',title:'The violet trench',story:'In the purple dark, one last voice is missing. Bring the last bell tower to life.'}
];

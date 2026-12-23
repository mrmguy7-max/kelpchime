/* Shore and Surface SCORE3: a map changes which movement arrives, not just its HP.
   Old signed score data remains in its original module; do not rewrite it. */
const original={
0:'a b s.a f q.b s.d c n.c e.q l.b B.i i.x.h',
1:'f q d.b l b.l i.d S n.i c.l l.e B.d C.h.n',
2:'a.c f.i c.n e.b i.c n.l x.d c.i.c j.i l.C x.j h.i.B',
3:'a/a b/f f/b c/d d/c i.i/- -/n.l e/f q.s/c i/e d.l/n.x h.n/i.k',
4:'b/- -/d i/- -/c.e k/- -/l.n x.d/- -/j.f g.u/- -/R.i B.C/- -/P.R',
5:'e d.j n.e c.j B.d j.f.e l.i.c J.b x.r o.j.k h.d P.J.O',
6:'b/- c/- k/- e.i/- d/f x/- u/d -/l.c k.e/f i.r/c P/n C.h/k.d',
7:'q/f i/b m/n d/m g/b f/g k/e j/m n.i/x m.k/g.f C/u j.M/g.l',
18:'a f e l n.a i.b g.f j.d x.l C.b B.r h.j.l',
19:'a/- q/- e/F c/G i/b j/q g/d h/e x/n C/d.f J/l.i h.C/d.n',
20:'b/b c.i/c.i j/j f.s/f.s f/...n g/....d.f l.B/...l r.i/..m.n x/..V j.u/....q.s P/n..J T.B/...R.C',
21:'a/- q/a c/G m/q g.l/f e.s/e m/x r/q.j x.g/q.J C.k/R y/k.J h.g/P.l'
};
const programme={
0:'ABACDAEBFH CHFEIGFJKO KLJHMO',
1:'DCABEDCFKH ECMFJKNHLO NLOJMK',
18:'JEADFGDECH FGJMKFINLO NJMOLK',
2:'CDECAFEKGH GFEJKNMHLO JMKLNO',
19:'DACIHFEKGL HKENMJLIFO OLKJNM',
3:'AIMDLENFHK MIJNKEOGHL JMOLNK',
4:'NCBJMFNEDG FNJKOMLHEG JNMFOK',
20:'EAJCMGFKLI KGJINMEHLO MOKJNL',
5:'JBGEMDFKGH FKENIMJHLO NMOHKJ',
6:'DJMCIEFNKH IKMFJNEOHL JOLMNK',
21:'CABJGMKFIH MNIHLFJOKE MKOLNJ',
7:'GJDMFNEKHI JFKNIMGLOH MJOHLN'
};
// Main and response patterns: slashed maps split across real gates, while
// single lanes deliberately alternate compound and recovery formations.
const vocabulary={
 A:['Shoal sweep','S.d','b','A wide attack clears a packed shoal before the fast tail.'],
 B:['The outrun','l.k','f','Staggered fast groups test sustained fire rather than one burst.'],
 C:['Iron screen','C.i','d','Piercing and heavy hits break plates for the towers behind.'],
 D:['Glass shoal','J.j','s','Jellypods split after the first hit; leave splash room downstream.'],
 E:['Menders at the bend','M.x','q','A Mender survives behind plates. Hunt or damage the whole formation.'],
 F:['Razor crossing','R.n','d','Hold a slowing tower near the turn for the Razorfin dash.'],
 G:['Pearl pocket','O.e','j','Concentrate damage or burn through the healing.'],
 H:['Heavy lead','p.u','l','Hold direct damage for the lead and leave coverage for its fast tail.'],
 I:['Crosscurrent','C.R','j','Both headings need coverage when plates and a dash meet.'],
 J:['A short breath','g.d','q','A smaller formation is a chance to reposition.'],
 K:['Long escort','P.V','i','A slow pearled escort and fast flank pull target priorities apart.'],
 L:['At the seam','X.M','n','A crowded gate meets a second shoal. Watch the merge.'],
 M:['The quick and the deep','R.O','k','Fast and healing enemies demand different answers across the same route.'],
 N:['Moving window','S.V','c','Two bursts leave a gap before the slow formation arrives.'],
 O:['Double front','P.X','e','Keep a second coverage window for the trailing splitters.']
};
const twin=new Set([3,4,6,7,19,20,21]);
const surface=new Set([4,5,6,7,20,21]);
const normalFinal={0:'x.x.n',1:'C.x.n',2:'p.i.B',3:'p.n/i.k',4:'-/P.R',5:'P.J.O',6:'C.x/d.s',7:'j.M/g.l',18:'p.j.l',19:'p.C/d.n',20:'V.B/...R.C',21:'p.g/P.l'};
const clearBoss=notation=>notation.replace(/[hHyTw]/g,c=>({h:'x',H:'C',y:'v',T:'u',w:'V'})[c]);
const rotate=(s,n)=>s.slice(n)+s.slice(0,n);
function row(id,key,i,band){
 const [name,lead,reply,cue]=vocabulary[key];
 const pressure=band>1, alternating=id===4, two=twin.has(id), flip=(i+(id===6?1:0))%2;
 // Ferry is a true alternating-gate course rather than offering a second
 // gate in the forecast that will not be used. Drydock's short route
 // deliberately gets the shorter response. Convoy replies come in later.
 const response=(id===20?'..':id===6?'.':'')+reply;
 const g=id===6?0:flip;
 let notation=two?(alternating?(flip?' -/'+lead:lead+'/-').trim():g?response+'/'+lead:lead+'/'+response):
   (band===0&&key!=='J'?lead.at(0)+'.'+reply:lead);
 if(pressure&&key!=='J'&&!alternating&&i%3===1)notation=two?(g?response+'.'+reply+'/'+lead:lead+'/'+response+'.'+reply):lead+'.'+reply;
 return {notation,name,cue,...(key==='J'?{pace:1.08}:{})};
}

// Alternatives answer a different defense, not just a shifted clock: isolated
// late escorts, protected healers, splitter follow-ups and alternating gates.
const alternates={
 0:[null,{15:['s.J.f','Split wake'],18:['l.x.n','A second sprint'],20:['k.d.r','Dash relay']},{24:['V.u','Sheltered glass'],25:['n.R.j','Late splitters']}],
 1:[null,{18:['j.i.S','Shoal behind glass'],19:['x.M.b','Armored rescue']},{24:['C.e.n','Screen and rush'],28:['V.P.c','A plated endguard'],30:['o.u.j','Reefward flanks']}],
 2:[null,{16:['C.d.e','Two heavy screens'],19:['x.m.n','Menders in the wake']},{24:['n.R.p','Pearl outriders'],25:['M.x.l','March and sprint'],27:['P.J.v','Splitting bulwark'],30:['i.z.u','Reversing pressure']}],
 4:[null,{23:['S.j.V/-','Glass on the near gate'],25:['l.r.e/-','Glass after the rush'],27:['R.v.O/-','Protected outriders']},{38:['-/O.e.r','Pursuit at Gate B']}],
 5:[{18:['P.j.o','The rear escort']},{23:['g.d.e','Split behind the screen'],25:['v.e.k','Pearled sprint']},{30:['P.V.b','Last light escorts'],31:['M.x.i','An iron follow-up'],34:['R.J.O','Pearls in a packed wake'],35:['m.g.d','Menders give chase'],36:['u.p.r','Returning outriders']}],
 6:[null,null,{31:['R.O/.s.j','A split at the slipway']}],
 7:[null,null,{34:['k.j/R.o','Mooring crossfire']}],
 18:[null,{19:['J.j.c','Plated rear guard'],20:['M.s.x','A shoal hides the sprint']},{24:['O.q.e','Glass procession'],25:['g.c.d','A double screen'],28:['r.n.R','The second dash']}],
 20:[null,null,{31:['g.d/..j.q','Splitters in the trailing wake'],37:['X.M/..c.n','Escorted convoy']}]
};
function alternateRows(id,tier,rows){
 for(let inherited=0;inherited<=tier;inherited++)for(const [key,[notation,name]] of Object.entries(alternates[id]?.[inherited]??{})){
  const i=Number(key)-1,old=rows[i];
  rows[i]={...(typeof old==='string'?{}:old),notation,name,cue:undefined};
 }
}

const boss=(id,tempest)=>{
 const crown=id===3;
 return {name:crown?'Breakwater Crown':'Skiff',cue:crown?'Two shell cracks send hatchlings down the same channel.':'A warm flare warns of an arm slap that calls escorts at Gate B.',
    voices:crown?[['crownB',0,1,1.7,0],['c',0,tempest?6:4,2.3,1.35],['f',1,tempest?10:7,3.1,.66],['j',1,tempest?6:3,11.4,1.5],['m',0,tempest?3:1,9,4]]:
      [['skiffB',0,1,1.7,0],['o',0,tempest?4:2,2.8,2.8],['r',0,tempest?7:5,8.3,1.35],['s',1,tempest?17:12,5.6,.29],['c',1,tempest?6:4,10.3,1.56]],
    scale:crown?(tempest?2.33:2.22):(tempest?2.12:2.02)};
};
const phase=(id,seq,n,band,position)=>Array.from({length:n},(_,i)=>row(id,seq[i%seq.length],i+position,band));
export const shoreSurface=Object.fromEntries(Object.entries(programme).map(([k,code])=>{
 const id=+k,isSurface=surface.has(id),[a,b,c]=code.split(' ');
 let starting=original[id].split(' ').map(clearBoss);
 starting[11]=normalFinal[id];
 // Kitewater's optional Keel economy moves into earned, legible schools,
 // without a subsidy, hidden discount, or changed payout formula.
 if(id===0){starting[5]='s.d.b';starting[6]='c.i.B';starting[7]='n.c.i';starting[8]='e.q.i';starting[9]='l.b.i';starting[10]='B.i.q'}
 if(id===1){starting[7]='n.i.b';starting[8]='c.l.i';starting[9]='l.e.i.B';starting[10]='B.d.i.C'}
 if(id===18){starting[7]='j.d.B';starting[8]='x.l.i';starting[9]='C.b.i';starting[10]='B.r.i.B'}
 const classic=isSurface?[...starting,...phase(id,a,6,0,12)]:starting.slice();
 if(id===19){classic[3]={notation:'c/G',name:'Check both gates',cue:'A fast group tests the side gate while Ironclaws draw fire.'};classic[7]={notation:'g/e',name:'Plates and glass',cue:'Leave splash downstream of the Jellypods.'};}
 if(id===4)classic[12]={notation:'C.i/-',name:'One gate at a time',cue:'The next attack switches back to Gate B.'};
 if(id===7){classic[12]={notation:'g.d/q',name:'Parallel watch',cue:'Keep separate coverage at both bends.'};classic[14]={notation:'C.i/d',name:'An Iron screen',cue:'Heavy hits break plates while the fast group tests the other gate.'};}
 if(isSurface)classic[17]={notation:normalFinal[id],name:'Hold the last bell',cue:'The last paid wave tests the whole route.'};
 const bump=isSurface?rotate(a,6):a;
 const surge=[...classic,...phase(id,bump,10,1,classic.length)];
 const tempest=[...surge,...phase(id,b,10,2,surge.length)];
 const surgeEnd=surge.length-1,tempestEnd=tempest.length-1;
 if(id===7)tempest[6]={notation:'c.q/e',name:'Hold both moorings',cue:'Keep the direct hit line separate from the Jellypod cleanup.'};
 if(id===19){surge[3]={voices:[['c',0,3,0,2.19],['b',0,4,.5,1.21],['f',1,2,3.2,1.6]],name:'Check both gates',cue:'A delayed fast pair tests the other gate.'};tempest[3]={notation:'c/...G',name:'Check both gates',cue:'A delayed fast group tests the other gate.'};tempest[15]={notation:'d.i/c.b',name:'Reefward drift',cue:'The fast lead and trailing plates are headed for different bends.'};tempest[tempestEnd]={notation:'P.X/k.g',name:'Breakwater on both fronts',cue:'Keep the merged bend covered when plates and outriders arrive together.'};surge[19]={notation:'g.i/q.f',name:'Hold both bends',cue:'An Ironclaw screen draws fire from the faster second gate.'};tempest[19]=surge[19]}
 if(id===1)surge[surgeEnd]={notation:'S.n.V',name:'Layered rush',cue:'Leave a second coverage window behind the swarm.'};
 if(id===18)surge[surgeEnd]={notation:'P.X',name:'Crossing wakes',cue:'A quick group rushes through before the second splitter wave.'};
 if(id===5)surge[surgeEnd]={notation:'O.R',name:'Convoy and company',cue:'Focus the Pearlbacks, then switch coverage to the outriders.'};
 
 [classic,surge,tempest].forEach((rows,tier)=>alternateRows(id,tier,rows));
 if([3,7].includes(id)){surge[surgeEnd]=boss(id,false);tempest[tempestEnd]=boss(id,true)}
 // Opening Shore Tempest keeps the tutorial waves and later, already demanding
 // routes unchanged. Paid playtests showed overbuilt early defenses flatten
 // these three non-boss finales; only Kitewater needs a late health ramp.
 if([0,1,18].includes(id)){
   if(id===0)for(let i=12;i<tempest.length;i++){
     const row=typeof tempest[i]==='string'?{notation:tempest[i]}:tempest[i];
     tempest[i]={...row,pressure:1+.12*(i-11)/(tempest.length-12)};
   }
   if(id===0)tempest[29]={...tempest[29],pressureName:'A second screen',pressureCue:'A second formation follows the first; keep a reserve line.',echoTicks:145};
   const escorts=id===0?3:2;
   tempest[tempestEnd]={...tempest[tempestEnd],pressureName:'Pearled vanguard',pressureCue:'Hold a second coverage window for escorted Pearlbacks and Menders.',
      reinforcements:[['o',0,escorts,95,95],['m',0,id===0?2:1,120,115]]};
 }
 if(id===4)tempest[tempestEnd]={...tempest[tempestEnd],tailSwap:['r','f',1,2],reinforcements:[['f',1,4,705,42]],pressureName:'The final pursuit',pressureCue:'Flicks chase the last outriders. Keep a second defense along Gate B.'};
 return [id,[{campaign:classic,free:phase(id,bump,6,1,classic.length)},{campaign:surge,free:phase(id,b,6,2,surge.length)},{campaign:tempest,free:phase(id,c,6,3,tempest.length)}]]
}));






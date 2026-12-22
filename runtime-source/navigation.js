// Chart order is a presentation and progression decision. Every persistent
// identity, simulation input and art selection uses the immutable map ID.
export const chapters=Object.freeze([
 {key:'shore',name:'Shore',palette:'Sunlit Brass',ids:[0,1,18,2,19,3]},
 {key:'surface',name:'Surface',palette:'Saltglass',ids:[4,20,5,6,21,7]},
 {key:'reef',name:'Reef',palette:'Prism Reef',ids:[8,22,9,10,23,11]},
 {key:'abyss',name:'Abyss',palette:'Lantern Rift · Violet Trench',ids:[12,13,14,15,16,17]}
].map(c=>Object.freeze({...c,ids:Object.freeze(c.ids)})));
export const journey=Object.freeze(chapters.flatMap(c=>c.ids));
export const finaleId=17;
if(new Set(journey).size!==journey.length||journey.at(-1)!==finaleId)throw Error('Invalid campaign route');
const indices=new Map();
for(const [chapter,sea] of chapters.entries()){
 for(const [slot,id] of sea.ids.entries()){
   const position=indices.size;
   indices.set(id,Object.freeze({chapter,slot,ordinal:position+1,previous:journey[position-1]??null,next:journey[position+1]??null}));
 }
}
export function stop(id){return indices.get(id)}
export function following(id){return stop(id)?.next??null}
export function preceding(id){return stop(id)?.previous??null}
// For the original private release only. Carry forward the last *opened*
// old course, never a fabricated result on a new one. Persist per difficulty.
const formerOrder=[0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17];
export function legacyPass(chart){
 if(!chart)return null;
 if(Object.hasOwn(chart,'passage')){
   const last=chart.passage?.through;
   return formerOrder.includes(last)?last:null
 }
 if(!Array.isArray(chart.stars))return null;
 return formerOrder.find(id=>![1,2,3].includes(chart.stars[id]))??formerOrder.at(-1)
}
export function inherited(id,through){
 const old=formerOrder.indexOf(id);
 return old>=0&&old<=formerOrder.indexOf(through)
}

import test from 'node:test';
import assert from 'node:assert/strict';
import {coastApronPixels,coastContrast,coastBellTargets} from '../docs/board.js';
import {levels,levelFor} from '../docs/levels.js';
import {normalScore} from '../docs/scores.js';
import {gatesFor,liftPorts} from '../docs/ports.js';

class Path {
 constructor(shape=''){this.shape=shape;this.ops=[]}
 rect(...p){this.ops.push(['rect',...p])}
 lineTo(...p){this.ops.push(['line',...p])}
 addPath(p,m){this.ops.push(['subpath',p,m])}
}
globalThis.Path2D=Path;
globalThis.DOMMatrix=class {constructor(items){this.items=items}};

test('apron only diffuses the given bottom edge and reaches the exact regional tone without a seam',()=>{
 const w=640,h=32,edge=new Uint8ClampedArray(w*4),out=new Uint8ClampedArray(w*h*4);
 const tone=[6,19,49];
 for(let x=0;x<w;x++)edge.set(x&1?[245,205,79,255]:[88,116,252,255],4*x);
 coastApronPixels(edge,out,w,h,tone);
 assert.deepEqual(out.slice(0,w*4),edge,'join row is pixel-identical to source edge');
 for(let x=0;x<w;x++)assert.deepEqual([...out.slice((w*(h-1)+x)*4,(w*(h-1)+x)*4+4)],[...tone,255]);
 const region=(y,x)=>[...out.slice((w*y+x)*4,(w*y+x)*4+3)];
 for(let y=1;y<h;y++){
  const p=region(y,w/2),prev=region(y-1,w/2);
  for(let c=0;c<3;c++)assert(Math.abs(p[c]-prev[c])<75,'no abrupt jump after the edge pixels start diffusing');
 }
 assert(Math.abs(region(16,319)[0]-region(16,320)[0])<=2,'repeated high-frequency motifs are diffused');
 const two=new Uint8ClampedArray(out.length);
 coastApronPixels(edge,two,w,h,tone);
 assert.deepEqual(out,two,'static output must not vary with time or recompose');
});

test('all 24 exact boards x 3 difficulty use one contrast stroke, independently protected foreground and untouched endpoints',()=>{
 const seen=new Set(),physicalBase=new Set(),coverage={routes:0,bells:0};
 for(const difficulty of ['classic','surge','tempest'])for(const {id} of levels){
  const l=levelFor(id,difficulty,normalScore(difficulty));
  const gates=gatesFor(l),first=JSON.stringify(l.routes.map(r=>r.samples.at(-1)));
  assert(l.portrait&&gates.length, 'real painted portrait board '+id);
  const calls=[],frames=[];
  const ctx={
   save(){frames.push(this.current);this.current=[]},
   clip(mask,rule){assert.equal(rule,'evenodd');this.current.push(mask)},
   setLineDash(dash){this.dash=dash},stroke(p){calls.push({p,clip:this.current.slice(),cap:this.lineCap,style:this.strokeStyle,width:this.lineWidth,dash:this.dash})},
   restore(){this.current=frames.pop()}
  };
  const active=[0,l.routes.length-1].filter((n,i,a)=>a.indexOf(n)===i);
  coastContrast(ctx,l,active,gates);
  assert.equal(frames.length,0);
  assert.equal(calls.length,2);
  assert.equal(calls[0].style,'#00202d75');
  assert.equal(calls[0].width,34);
  assert.equal(calls[0].cap,'butt');
  assert.deepEqual(calls[1].dash,[3,6]);
  assert.equal(calls[1].width,2);
  const pieces=gates.flatMap(g=>g.pieces);
  assert.deepEqual(calls[0].clip.map(p=>p.ops[1][1]),pieces);
  assert(calls[0].clip.every(p=>p.ops.length===2&&p.ops[0][1].ops[0][0]==='rect'));
  assert.deepEqual(calls[1].clip,calls[0].clip);
  assert.equal(calls[0].p.ops.length,l.routes.length);
  assert.equal(calls[1].p.ops.length,active.length);
  for(const [i,op] of calls[0].p.ops.entries()){
   assert.equal(op[0],'subpath');
   const r=l.routes[i],last=r.samples.at(-1);
   assert.deepEqual(op[1].ops.at(-1),['line',last.x,last.y]);
   assert(gates.some(g=>g.lanes.includes(i)));
  }
  assert.equal(JSON.stringify(l.routes.map(r=>r.samples.at(-1))),first);
  if(difficulty==='classic'){
    seen.add(id);coverage.routes+=l.routes.length;coverage.bells+=gates.length;
    for(const g of gates)physicalBase.add(id+'/'+g.end.x+','+g.end.y)
  }
 }
 assert.deepEqual([seen.size,coverage.routes,coverage.bells,physicalBase.size],[24,46,30,30]);
});
test('ordinary accents select only nearby registered Bell crops, including the AA shoulder',()=>{
 const route=(spot,length=600)=>({length,samples:Array.from({length},(_,i)=>i===52?spot:{x:-200,y:-200})});
 const bell={x:80,y:100,sx:1.2,sy:1.1,pieces:[{unchanged:true}]};
 const edge={x:196,y:100,sx:1,sy:1,pieces:[{unchanged:true}]};
 const l={routes:[route({x:129,y:100}),route({x:196,y:100})]};
 assert.deepEqual(coastBellTargets(l,[0],[bell,edge]),[bell]);
 assert.deepEqual(coastBellTargets(l,[1],[bell,edge]),[edge]);
 assert.deepEqual(coastBellTargets(l,[],[bell,edge]),[]);
 let protectedSites=0,untouched=0;
 for(const {id} of levels)for(const mode of ['classic','surge','tempest']){
  const q=levelFor(id,mode,normalScore(mode)),gates=gatesFor(q);
  for(const active of new Map(q.waves.map(w=>[w.lanes.join(),w.lanes])).values()){
   const near=coastBellTargets(q,active,gates);
   assert(near.every(g=>gates.includes(g)));
   protectedSites+=near.length;untouched+=gates.length-near.length;
  }
 }
 console.log('All registered active-lane masks:',{protectedSites,untouched});
 assert(protectedSites>0&&untouched>0);
});


test('normal Bell repair uses the absolute backing alpha then integer, unfiltered crops; foreground is untouched',()=>{
 const transform={a:.793, d:.793, e:14.637, f:9.415};
 const canvas=(width=300,height=150)=>{
  const events=[];
  const c={width,height,events,addEventListener(){}};
  const ctx={
   getTransform:()=>transform,
   setTransform:(...args)=>events.push(['transform',...args]),
   resetTransform:()=>events.push(['identity']),
   clearRect:(...args)=>events.push(['clear',...args]),
   fill:piece=>events.push(['fill',piece]),
   drawImage:(source,...box)=>events.push(['copy',source,box,ctx.imageSmoothingEnabled])
  };
  c.getContext=()=>ctx;
  return c;
 };
 const made=[],prior=globalThis.document;
 globalThis.document={createElement(tag){assert.equal(tag,'canvas');const c=canvas();made.push(c);return c}};
 try{
  const base=canvas(320,460),a={},b={},c={};
  const left={x:78,y:412,sx:.95,sy:1.05,pieces:[a,b]},right={x:388,y:419,sx:1.08,sy:1.18,pieces:[c]};
  liftPorts(base,[left,right],true);
  const mask=made.find(g=>g!==left.face&&g!==right.face);
  assert.equal(made.length,3);
  assert.deepEqual([mask.width,mask.height],[320,460]);
  const bounds=p=>[p.left,p.top,p.face.width,p.face.height];
  const copy=p=>[...bounds(p),0,0,p.face.width,p.face.height];
  for(const p of [left,right]){
   assert(p.left>=0&&p.top>=0&&p.left+p.face.width<=base.width&&p.top+p.face.height<=base.height);
   assert(bounds(p).every(Number.isInteger));
   assert.deepEqual(p.face.events[0],['copy',mask,copy(p),false]);
   assert.deepEqual(p.face.events.at(-1),['copy',base,copy(p),false]);
  }
  assert.deepEqual(mask.events,[
   ['identity'],['clear',...bounds(left)],['transform',transform],['fill',a],['fill',b],
   ['identity'],['clear',...bounds(right)],['transform',transform],['fill',c]
  ]);
  base.width=412;base.height=648;
  liftPorts(base,[left],true);
  assert.equal(made.length,3,'reuse the absolute mask on resize');
  assert.deepEqual([mask.width,mask.height],[412,648]);
  assert.deepEqual(mask.events.slice(-5),[['identity'],['clear',...bounds(left)],['transform',transform],['fill',a],['fill',b]]);
  const old={...right,face:null};
  const untouched=mask.events.slice();
  liftPorts(base,[old]);
  assert.deepEqual(mask.events,untouched);
  assert.deepEqual(old.face.events,[
   ['transform',transform.a,0,0,transform.d,transform.e-old.left,transform.f-old.top],
   ['fill',c],['identity'],['copy',base,copy(old),undefined]
  ]);
 }finally{if(prior===undefined)delete globalThis.document;else globalThis.document=prior}
});

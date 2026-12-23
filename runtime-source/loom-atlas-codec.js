// Candidate compact atlas data format, no network, bitmap edits or shared game changes.
const keys=['bank','water','obstacles'];
const types=['solid','ocean','mixed'];
const tag='loom-atlas/v1';
const int=n=>n&1?-(n+1)/2:n/2;
export function decodeAtlas(payload){
 if(payload.version!==tag||typeof payload.bytes!=='string'||payload.bytes.length>48000)throw Error('Unsupported atlas');
 const bytes=Uint8Array.from(atob(payload.bytes),c=>c.charCodeAt(0));
 let i=0;
 const read=()=>{
   let n=0;
   for(let b=0;b<3;b++){
    const q=bytes[i++];if(q===undefined)throw Error('Truncated atlas');
    n|=(q&127)<<(b*7);
    if(!(q&128)){
     if(n>65535)throw Error('Atlas value outside bound');
     if(b&&!(q&127))throw Error('Noncanonical atlas integer');
     return n;
    }
   }
   throw Error('Atlas integer too large');
 };
 if(read()!==1)throw Error('Unknown atlas encoding');
 const count=read(),value={};
 if(count<1||count>48)throw Error('Invalid atlas course count');
 for(let n=0;n<count;n++){
  const id=read(),classification=types[read()],clearance=read();
  if(id>63||Object.hasOwn(value,id)||!classification||clearance<20||clearance>36)throw Error('Invalid atlas course');
  const m={classification,clearance};
  for(const key of keys){
   const count=read(),rings=[];
   if(count>64)throw Error('Too many atlas regions');
   for(let r=0;r<count;r++){
    let x=0,y=0;const size=read(),coords=[];
    if(size<3||size>80)throw Error('Invalid atlas ring');
    for(let p=0;p<size;p++){
     x+=int(read());y+=int(read());
     if(x<0||x>420||y<0||y>900)throw Error('Atlas point out of bounds');
     coords.push(x,y);
    }
    rings.push(coords);
   }
   m[key]=rings;
  }
  value[id]=m;
 }
 if(i!==bytes.length)throw Error('Trailing atlas bytes');
 return value;
}

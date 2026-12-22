import {readFile,writeFile} from 'node:fs/promises';
import {minify} from 'terser';
import {portraitLayout,portraitMaps} from '../map-authoring/portrait-coast.js';
const chars='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const pack=coords=>{
 // Choose the smallest scale that reproduces each IEEE coordinate.
 const digits=[0,1,2,3,4].find(d=>coords.every(n=>{
  const scale=10**d,x=Math.round(n*scale);
  return Number.isSafeInteger(x)&&Object.is(x/scale,n)
 }));
 if(digits===undefined)return coords;
 const scale=10**digits,was=[0,0];let str=chars[digits];
 for(let i=0;i<coords.length;i++){
   const x=Math.round(coords[i]*scale);
   const k=i%2,n=x-was[k];
   let abs=n<0?-n*2-1:n*2;
   while(abs>=32){str+=chars[32+abs%32];abs=Math.floor(abs/32)}
   str+=chars[abs];was[k]=x;
 }
 return str
};
const pigment='assets/boards/',families=['wharf','float','reef','forge'],keys=['family','x','y','sx','sy','trim'];
function packPorts(ports){
 return ports.map((port,i)=>{
  const seen=ports.slice(0,i).findIndex(x=>JSON.stringify(x)===JSON.stringify(port));
  if(seen>=0)return seen;
  if(families.includes(port.family)&&Object.keys(port).length===keys.length&&keys.every(k=>Object.hasOwn(port,k)))
   return [families.indexOf(port.family),port.x,port.y,port.sx,port.sy,port.trim===true?1:0];
  return port;
 })
}
export async function packCoast(check){
 const lines=Object.entries(portraitMaps).map(([id,row])=>{
  const {height,painting,ports,bellBottom,routes,pads,...rest}=row;
  if(!painting.startsWith(pigment))throw Error('Use a local board asset in portrait map '+id);
  const fields=[height,painting.slice(pigment.length),packPorts(ports),bellBottom,pack(pads),routes.map(pack)];
  if(Object.keys(rest).length)fields.push(rest);
  return id+':row('+fields.map(v=>JSON.stringify(v)).join(',')+')'
 });
 const source=`// Generated losslessly from map-authoring/portrait-coast.js, not an editable asset.\nexport const portraitLayout=${JSON.stringify(portraitLayout)};
const chars=${JSON.stringify(chars)},unpack=s=>{
 if(Array.isArray(s))return s;
 const a=[],was=[0,0],scale=10**chars.indexOf(s[0]);let n=0,f=1;
 for(let j=1;j<s.length;j++){const k=chars.indexOf(s[j]);n+=(k%32)*f;if(k>=32)f*=32;else{
   const i=a.length%2;was[i]+=n%2?-(n+1)/2:n/2;a.push(was[i]/scale);n=0;f=1
 }}
 return a
},families=${JSON.stringify(families)},portsFor=data=>{
 const out=[];
 for(const p of data)out.push(typeof p==='number'?{...out[p]}:Array.isArray(p)?
  {family:families[p[0]],x:p[1],y:p[2],sx:p[3],sy:p[4],trim:!!p[5]}:p);
 return out
},row=(height,asset,ports,bellBottom,pads,routes,extras)=>({height,painting:${JSON.stringify(pigment)}+asset,ports:portsFor(ports),bellBottom,pads:unpack(pads),routes:routes.map(unpack),...extras});
export const portraitMaps={
${lines.join(',\n')}
};
`;
 const packed=await minify(source,{module:true,mangle:{toplevel:true},compress:{passes:1,unsafe:false}});
 if(!packed.code)throw Error('Empty packed geometry');
 const output=packed.code+'\n';
 const destination=new URL('../docs/portrait-coast.js',import.meta.url);
 if(check) {if(await readFile(destination,'utf8')!==output)throw Error('Stale authored portrait registration. Seal before testing.');}
 else await writeFile(destination,output);
 return output;
}

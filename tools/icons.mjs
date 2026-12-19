import {createRequire} from 'node:module';
import {chromium} from 'playwright';
import {writeFile} from 'node:fs/promises';
import {serve} from './serve.mjs';
// Optional build-only PNG quantization. The static app and CI use the committed icons.
const require=createRequire(import.meta.url);
let sharp;
try {sharp=require('sharp')} catch { console.log('Using full-color PNGs. Install Sharp for compact indexed icons.') }
const {url,server}=await serve();
const browser=await chromium.launch({executablePath:process.env.KELP_CHROME});
try {
  const p=await browser.newPage();
  await p.route(url+'icons',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><canvas></canvas>'}));
  await p.goto(url+'icons');
  for(const [name,size,scale] of [['icon-512',512,1],['icon-192',192,1],['maskable',512,.78],['apple-touch',180,.91]]) {
    await p.evaluate(async({size,scale})=>{
      const {brush,ink,cream,sparkle}=await import('./ink.js');
      const {bell}=await import('./poster.js');
      const c=document.querySelector('canvas');
      c.width=c.height=size;
      const ctx=c.getContext('2d');
      ctx.scale(size/200,size/200);
      const {rect,grad,at,oval,line,path}=brush(ctx);
      rect(0,0,200,200,grad(50,0,130,200,'#114658','#073141','#051d30'));
      at(100,100,scale,()=>{
        oval(0,0,81,81,'#fb6730','#ffdc78',4);
        oval(0,-4,76,76,grad(0,-60,0,58,'#ff863c','#ffcd61','#ffeeaf'));
        path('M-84 42Q-67 28 -50 42T-16 42T18 42T52 42T86 42L87 101H-86Z','#116175',ink,5);
        path('M-110 62Q-83 47 -62 62Q-42 76 -21 64T22 62T65 62T110 62L110 110H-110Z','#072c3b');
        line('M-97 61Q-83 49 -63 62Q-42 76 -21 64T22 62T65 62T97 58','#8de9d4',5);
        for(const s of [1,-1])at(0,-8,s,()=>{
          line('M45 -33Q62 -19 57 2M57 -45Q77 -28 72 0',ink,5);
        },0,1);
        at(0,-7,1.03,()=>bell(ctx));
        sparkle(ctx,-28,-29,11,'#fffcda');
        sparkle(ctx,60,-56,6,cream);
      });
    },{size,scale});
    const data=await p.locator('canvas').evaluate(c=>c.toDataURL().split(',')[1]);
    const raw=Buffer.from(data,'base64');
    const png=sharp?await sharp(raw).png({palette:true,colours:192,dither:0,effort:10}).toBuffer():raw;
    await writeFile(new URL('../docs/assets/'+name+'.png',import.meta.url),png);
  }
} finally {await browser.close();server.close()}

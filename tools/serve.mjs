import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {join,extname,resolve,sep} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';

const src=fileURLToPath(new URL('../docs/',import.meta.url));
const mime={'.mp3':'audio/mpeg','.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.webmanifest':'application/manifest+json','.png':'image/png','.webp':'image/webp','.woff':'font/woff','.woff2':'font/woff2','.svg':'image/svg+xml','.txt':'text/plain; charset=utf-8'};
export async function serve(port=0,folder=src,base='/kelpchime/') {
  const root=resolve(folder);
  const server=createServer(async(req,res)=>{
    try {
      const url=new URL(req.url,'http://127.0.0.1');
      if(url.pathname===base.slice(0,-1)||url.pathname==='/') {res.writeHead(302,{location:base});res.end();return}
      if(!url.pathname.startsWith(base)) throw Error();
      const path=join(root,decodeURIComponent(url.pathname.slice(base.length))||'index.html');
      if(!path.startsWith(root+sep)) throw Error();
      const body=await readFile(path);
      res.writeHead(200,{'Content-Type':mime[extname(path)]||'application/octet-stream','Cache-Control':'no-store'});
      res.end(body);
    } catch {res.writeHead(404);res.end('Not found')}
  });
  await new Promise((ok,reject)=>server.once('error',reject).listen(port,'127.0.0.1',ok));
  return {server,url:'http://127.0.0.1:'+server.address().port+base};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href) {
  const s=await serve(Number(process.env.PORT)||4173);
  console.log(s.url);
}

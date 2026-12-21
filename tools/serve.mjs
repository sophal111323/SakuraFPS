// Local preview with no live-reload injection into the offline assets.
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {extname} from 'node:path';

const root=new URL('../',import.meta.url);
const types={
  '.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript',
  '.mjs':'text/javascript','.wasm':'application/wasm','.svg':'image/svg+xml','.webp':'image/webp',
  '.png':'image/png','.webmanifest':'application/manifest+json','.mp4':'video/mp4'
};
const server=createServer(async (request,response)=>{
  const path=request.url.split('?')[0];
  const file=path==='/'?'/index.html':path;
  const type=types[extname(file)];
  if(!['GET','HEAD'].includes(request.method) || !type ||
    !/^\/(?:index\.html|sw\.js|app\.webmanifest|(?:css|icons|js|method-api)\/[\w.-]+|vendor\/ffmpeg-core\.(?:js|wasm)|sample\/test-60fps\.mp4)$/.test(file)) {
    response.writeHead(404).end();
    return;
  }
  try {
    const data=await readFile(new URL('.'+file,root));
    response.writeHead(200,{'Content-Type':type,'Cache-Control':'no-cache','Content-Length':data.length});
    response.end(data);
  } catch {
    response.writeHead(404).end();
  }
});
server.listen(8080,'127.0.0.1',()=>console.log('SakuraFPS at http://127.0.0.1:8080/'));

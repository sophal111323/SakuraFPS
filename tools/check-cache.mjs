// In-memory simulation of the packaged worker's cache lifecycle.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {strict as a} from 'node:assert';
import vm from 'node:vm';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url)),scope='https://example.invalid/tools/sakura/';
const sw=readFileSync(root+'sw.js','utf8');
const manifest=JSON.parse(sw.match(/const FILES = (\{[^}]*\});/)[1]);
for(const [path,hash] of Object.entries(manifest)) {
 a.equal(hash,createHash('sha256').update(readFileSync(root+path)).digest('hex'));
}
const count=Object.keys(manifest).length;
let wrongFile=false,canFetch=true, claimed=false, blocked=0,total=0;
const seen=new Set(), handlers={}, stores=new Map();
const caches={
 async open(key){
   if(!stores.has(key))stores.set(key,new Map());
   const entries=stores.get(key);
   return {async match(url){return entries.get(url)?.clone()},async put(url,res){entries.set(url,res.clone())}};
 },async keys(){return [...stores.keys()]},async delete(key){stores.delete(key)}
};
const self={
 registration:{scope},location:new URL(scope+'sw.js'),clients:{claim(){claimed=true},matchAll(){return []}},
 skipWaiting(){},addEventListener(what,cb){handlers[what]=cb}
};
async function fetch(url,init) {
 total++;
 if(!canFetch) {blocked++;throw Error('offline')}
 a.equal(typeof url,'string');a.ok(url.startsWith(scope));const path=url.slice(scope.length);
 a.ok(Object.hasOwn(manifest,path));a.equal(init?.method || 'GET','GET');a.ok(!init?.body);
 seen.add(path);
 const ext=path.split('.').at(-1);
 // Simulate a development server that rewrites HTML and SVG, a host with
 // an unknown .mjs mapping, and a Windows editor's line endings.
 let bytes=readFileSync(root+path);
 if(ext==='html'||ext==='svg') bytes=Buffer.concat([bytes,Buffer.from('<!-- live reload -->')]);
 if(path==='js/processor.js') bytes=wrongFile?'broken':bytes.toString().replace(/\n/g,'\r\n');
 return new Response(bytes,{headers:{'content-type':({css:'text/css',js:'text/javascript'})[ext]||'application/octet-stream'}});
}
vm.runInNewContext(sw,{self,caches,fetch,URL,Response,crypto});
async function action(what,props) {
 let p;
 handlers[what]({waitUntil(x){p=x},respondWith(x){p=x},...props});
 return await p;
}
async function audit(repair) {
 let data;
 await action('message',{data:{kind:'audit',repair},ports:[{postMessage(d){data=d}}]});
 return data;
}
await action('install',{}); await action('activate',{});
a.ok(claimed);a.ok((await audit(false)).ready);
a.equal(total,count-2);a.ok(!seen.has('index.html')&&!seen.has('icons/sakura.svg'));canFetch=false;
for(const path of ['',...Object.keys(manifest)]) {
 const res=await action('fetch',{request:{url:scope+path,mode:path?'cors':'navigate',method:'GET',headers:new Headers()}});
 a.ok(res?.ok,path);
 if(path.endsWith('.mjs')) a.match(res.headers.get('content-type'),/javascript/);
 a.equal(createHash('sha256').update(new Uint8Array(await res.arrayBuffer())).digest('hex'),manifest[path||'index.html']);
}
a.equal(blocked,0); a.equal(total,count-2);
const cache=[...stores.values()][0];a.equal(cache.size,count);
for(const path of ['clip.mp4','clip.mp4?title=input','local.png']) {
 a.equal(await action('fetch',{request:new Request(scope+path)}),undefined);
}
a.equal(cache.size,count);
cache.delete(scope+'js/obx.js');
const partial=await audit(false);
a.equal(partial.ready,false);a.equal(partial.missing[0],'js/obx.js');
a.equal((await audit(true)).ready,false);
canFetch=true;
a.ok((await audit(true)).ready);a.equal(cache.size,count);
cache.set(scope+'js/processor.js',new Response('corrupt',{headers:{'content-type':'text/javascript'}}));
a.equal((await audit(false)).ready,false);
wrongFile=true;a.equal((await audit(true)).ready,false);
wrongFile=false;a.ok((await audit(true)).ready);
console.log('PASS sealed HTML/SVG, CRLF and rejection of altered scripts');
console.log('PASS hash manifest + cache install, activate, offline, missing module, cache eviction, integrity and repair, no media cache');
console.log(seen.size+' distinct static GETs, no external host and no request bodies.');


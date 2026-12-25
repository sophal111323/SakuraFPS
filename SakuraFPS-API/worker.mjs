// Disposable Node 24 adapter. Only trusted modules can run. The production
// security boundary is the OS namespace, never these compatibility bindings.
import {readFileSync,openSync,closeSync,readSync,statSync,createWriteStream} from 'node:fs';
import {pipeline} from 'node:stream/promises';
import {Transform} from 'node:stream';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const [mode,limit,seconds,edge,pixels,container]=process.argv.slice(2);
const report=message=>process.stdout.write(JSON.stringify(message)+'\n');
const worker=new URL('../js/worker.js',import.meta.url);
const wasm=new URL('../vendor/ffmpeg-core.wasm',import.meta.url);
const bounds=new WeakMap();
// WORKERFS reads original slices synchronously. Keep only offsets for those
// reads, and a normal immutable File for the canonical asynchronous parser.
class Source extends File{
  slice(start=0,end=this.size,type=''){
    const blob=super.slice(start,end,type);
    const pos=Math.min(this.size,Math.max(0,start<0?this.size+start:start));
    bounds.set(blob,pos);
    return blob;
  }
}
const fd=openSync('input','r');
globalThis.FileReaderSync=class {
  readAsArrayBuffer(blob){
    const offset=bounds.get(blob);
    assert(Number.isSafeInteger(offset)&&blob.size<=Number(limit));
    const bytes=new Uint8Array(blob.size);
    for(let i=0;i<bytes.length;){
      const count=readSync(fd,bytes,i,bytes.length-i,offset+i);
      assert(count>0);i+=count;
    }
    return bytes.buffer;
  }
};
globalThis.self=globalThis;
globalThis.location={href:worker.href};
globalThis.fetch=async resource=>{
  assert.equal(String(resource),wasm.href);
  return new Response(readFileSync(wasm),{headers:{'content-type':'application/wasm'}});
};
let last=0;
async function execute(data){
  let result;
  globalThis.postMessage=m=>{
    if(m.type==='progress'){
      if(Date.now()-last>=200||m.fraction===1){
        last=Date.now();report({stage:'prepare',progress:Math.min(1,Math.max(0,m.fraction||0))});
      }
    }else if(m.type==='done')result=m.result;
    else if(m.type==='error')result=null;
  };
  await globalThis.onmessage({data});
  assert(result);return result;
}
function check(m){
  assert(m.duration>0&&m.duration<=Number(seconds)&&m.frames>0&&m.frames<=Number(seconds)*240&&m.fps>0&&m.fps<=240);
  assert(m.width>0&&m.height>0&&Math.max(m.width,m.height)<=Number(edge)&&m.width*m.height<=Number(pixels));
}
try{
  assert(['obx','optimize'].includes(mode)&&statSync('input').size<=Number(limit));
  await import(worker.href);
  const bytes=readFileSync('input');
  const webm=container==='webm'&&bytes.length>4&&bytes.readUInt32BE(0)===0x1a45dfa3;
  const file=new Source([bytes],webm?'source.webm':'source.mp4',{type:webm?'video/webm':'video/mp4'});
  bounds.set(file,0);
  report({stage:'inspect'});
  const info=await execute({kind:'inspect',file});
  check(info);
  assert(!info.obxProblem&&info.optimize&&!(mode==='optimize'&&info.optimize.reason));
  const out=await execute({kind:'prepare',file,mode,options:{software:!!info.optimize.software}});
  assert(out.mode===mode&&out.unchanged===false&&out.file.type==='video/mp4'&&out.file.size>0&&out.file.size<=Number(limit));
  check(out.after);
  const {size,width,height,frames,fps,duration,rotation,codec}=out.after;
  assert.equal(size,out.file.size);
  const sha=createHash('sha256');
  await pipeline(out.file.stream(),new Transform({transform(chunk,_,next){sha.update(chunk);next(null,chunk)}}),
    createWriteStream('result',{flags:'wx',mode:0o600}));
  report({result:{size,width,height,frames,fps,duration,rotation,codec,encoded:!!out.encoded,sha256:sha.digest('hex')}});
}catch{
  report({error:'invalid_media'});process.exitCode=1;
}finally{closeSync(fd)}


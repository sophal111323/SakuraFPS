import {check, reader, equal} from './boxes.js';
import {budgetFor} from './budget.js';
import {mux} from './mux.js';

const unsupported='This browser needs both H.264 decoding and encoding through WebCodecs.';
const colorWarning='Use limited-range BT.709 SDR video. HDR, wide-gamut and uncertain color are kept in copy modes only.';
const hex=n=>n.toString(16).padStart(2,'0').toUpperCase();
const micros=(t,scale)=>Math.round(t*1000000/scale);
function decoderConfig(v) {
  const config={codedWidth:v.width,codedHeight:v.height};
  const c=v.config;
  // AV1 and VP9 use in-band headers. AVC and HEVC samples in MP4 need
  // their length-prefixed decoder configuration records.
  if(v.tag==='av01' && c?.length>=4 && !(c[2]&32)) {
    const level=String(c[1]&31).padStart(2,'0');
    return {...config,codec:'av01.'+(c[1]>>5)+'.'+level+(c[2]&128?'H':'M')+(c[2]&64?'.10':'.08')};
  }
  if(v.tag==='vp09' && c?.length>=8 && [8,10].includes(c[6]>>4)) {
    return {...config,codec:'vp09.'+String(c[4]).padStart(2,'0')+'.'+String(c[5]||10).padStart(2,'0')+'.'+String(c[6]>>4).padStart(2,'0')};
  }
  if(['hvc1','hev1'].includes(v.tag) && c?.length>=23 && [1,2].includes(c[1]&31)) {
    // HEVC codec strings carry the profile compatibility bits in reverse order.
    let flags=0;
    for(const byte of c.subarray(2,6)) for(let bit=7;bit>=0;bit--) flags=(flags>>>1)|(((byte>>bit)&1)<<31);
    const constraints=Array.from(c.subarray(6,12),hex);
    while(constraints.at(-1)==='00') constraints.pop();
    const profile=['','A','B','C'][c[1]>>6]+(c[1]&31);
    const codec=[v.tag,profile,(flags>>>0).toString(16),(c[1]&32?'H':'L')+c[12],...constraints].join('.');
    return {...config,codec,description:c};
  }
  check(['avc1','avc3'].includes(v.tag) && c && [66,77,100,110].includes(c[1]),'This video needs software conversion.');
  return {...config,codec:v.tag+'.'+Array.from(c.subarray(1,4),hex).join(''),description:c};
}
function parameters(m) {
  const v=m.video, a=m.audio[0], c=v.color;
  check(!v.hasHDR && !v.unusualColor && (!c || (c.primaries===1 && c.transfer===1 && c.matrix===1 && !c.fullRange)),colorWarning);
  check(v.square && v.width%2===0 && v.height%2===0,'Compression needs even dimensions and square pixels without cropping.');
  check(m.audio.length<=1 && (!a||a.compatible),'Compression can copy one mono or stereo AAC-LC track, or a silent video.');
  check(!m.credited,'Use the original export for compression, before applying OBX.');
  check(v.sync[0] && v.n>1 && v.fps>=1 && v.fps<=240 && v.largest<=16*1024**2,
    'The first keyframe, frame rate or packet size is outside the supported range.');
  const low=(globalThis.navigator?.deviceMemory||8)<=4;
  check(Math.max(v.width,v.height)<=4096 && v.width*v.height<=(low?4096*1080:4096*2160) &&
    v.ticks/v.scale<=600 && v.n<=75000,'Try a shorter or lower-resolution source for this device.');
  const maxBytes=(low?80:192)*1024**2;
  check(!a||a.total<maxBytes*0.9,'The original audio is too large for local compression.');
  return {width:v.width,height:v.height,seconds:v.ticks/v.scale,frames:v.n,fps:v.fps,
    indexBytes:m.bytes.length,videoBytes:v.total,audioFrames:a?.n||0,audioBytes:a?.total||0,
    fileSize:m.file.size,maxBytes,translated:!!(v.tx||v.ty)};
}
// One short interval in a variable-rate recording is not a sustained
// frame rate. Size the AVC level for the busiest second of actual frames.
export function levelRate(v) {
  if(!v.variable) return v.peak;
  let rate=v.fps,first=0;
  for(let i=0;i<v.n;i++) {
    while(v.display[i]-v.display[first]>=v.scale) first++;
    rate=Math.max(rate,i-first+1);
  }
  return rate;
}
async function encoderConfig(v,target) {
  const {width,height,bitrate}=target;
  const mb=Math.ceil(width/16)*Math.ceil(height/16);
  // Select the smallest suitable AVC level, then ask the actual browser.
  const levels=[[31,3600,108000,14000],[32,5120,216000,20000],[40,8192,245760,20000],
    [41,8192,245760,50000],[42,8704,522240,50000],[50,22080,589824,135000],
    [51,36864,983040,240000],[52,36864,2073600,240000]];
  const needed=mb*levelRate(v);
  const level=levels.find(([,max,rate,kbps])=>mb<=max && needed<=rate && bitrate<=kbps*1000);
  check(level,'This device cannot optimize the original resolution and frame rate.');
  for(const hardwareAcceleration of ['prefer-hardware','no-preference']) {
    for(const profile of ['6400','4D00','42E0']) {
      const config={codec:'avc1.'+profile+hex(level[0]),width,height,bitrate,framerate:v.fps,
        hardwareAcceleration,bitrateMode:'variable',latencyMode:'quality',avc:{format:'avc'}};
      if((await VideoEncoder.isConfigSupported(config).catch(()=>null))?.supported) return config;
    }
  }
  throw new Error('The browser has no H.264 encoder for this size, rate and bitrate.');
}
function checkFrame(frame,v) {
  const c=frame.colorSpace;
  check(c && c.primaries==='bt709' && c.transfer==='bt709' && c.matrix==='bt709' &&
    c.fullRange===false && (!frame.format||['NV12','I420','I420P10'].includes(frame.format)),colorWarning);
  check(frame.displayWidth===v.width && frame.displayHeight===v.height,'The decoder changed the expected frame geometry.');
}
function inputChunk(v,index,bytes) {
  return new EncodedVideoChunk({type:v.sync[index]?'key':'delta',
    timestamp:micros(v.pts[index],v.scale),duration:micros(v.delta[index],v.scale),data:bytes});
}
async function testDecode(m) {
  const v=m.video, config=decoderConfig(v);
  check((await VideoDecoder.isConfigSupported(config).catch(()=>null))?.supported,
    'This video needs software conversion.');
  let error,gotFrame=false;
  const dec=new VideoDecoder({output(frame) {
    try { checkFrame(frame,v); gotFrame=true; } catch(e) { error=e; } finally {frame.close();}
  },error(e){error=e;}});
  try {
    dec.configure(config);
    dec.decode(inputChunk(v,0,await reader(m.file)(v.pos[0],v.size[0])));
    await dec.flush();
    if(error) throw error;
    check(gotFrame,'No decodable first frame.');
  } finally { if(dec.state!=='closed') dec.close(); }
}
export async function probe(m,bitrate) {
  const p=parameters(m), target=budgetFor(p,{bitrate});
  check(!target.error,'This video is too long to optimize on this device. Try a shorter clip.');
  check(typeof VideoDecoder==='function' && typeof VideoEncoder==='function' && typeof EncodedVideoChunk==='function',unsupported);
  await testDecode(m);
  await encoderConfig(m.video,target);
}

// Resume as soon as the codec can accept more work. A bounded timeout
// also lets the loop observe cancellation or a codec that stopped responding.
function waitForCapacity(codec) {
  return new Promise(resolve=>{
    const ready=()=>{
      clearTimeout(timeout);
      codec.removeEventListener('dequeue',ready);
      resolve();
    };
    const timeout=setTimeout(ready,250);
    codec.addEventListener('dequeue',ready);
  });
}
async function decodeFrames(m,consume,encoder,status,signal) {
  const v=m.video, read=reader(m.file,2*1024*1024);
  let failure, seen=0, last=0;
  const dec=new VideoDecoder({
    output(frame) {
      try {
        if(failure) return;
        checkFrame(frame,v);
        check(seen<v.n && frame.timestamp===micros(v.display[seen],v.scale),'The decoder dropped a frame or changed its timestamp.');
        consume(frame,seen++);
        if(seen===v.n||seen-last>=Math.max(1,Math.ceil(v.n/150))) {status(seen/v.n);last=seen;}
      } catch(e) { failure=e; } finally {frame.close();}
    },
    error(e){ failure=e; }
  });
  try {
    dec.configure(decoderConfig(v));
    for(let i=0;i<v.n;i++) {
      const started=performance.now();
      while(!failure && (dec.decodeQueueSize>5||encoder?.encodeQueueSize>5)) {
        signal?.throwIfAborted();
        check(performance.now()-started<30000,'The media codec stopped responding.');
        await waitForCapacity(dec.decodeQueueSize>5?dec:encoder);
      }
      if(failure) throw failure;
      signal?.throwIfAborted();
      dec.decode(inputChunk(v,i,await read(v.pos[i],v.size[i])));
    }
    await dec.flush();
    if(failure) throw failure;
    check(seen===v.n,'The decoder returned an incomplete frame sequence.');
  } catch(e) { throw failure||e; }
  finally { if(dec.state!=='closed') dec.close(); }
}
export async function encode(m,options,status,signal) {
  const params=parameters(m), target=budgetFor(params,options), v=m.video;
  check(!target.error,target.error);
  check(typeof VideoEncoder==='function'&&typeof VideoDecoder==='function',unsupported);
  const config=await encoderConfig(v,target);
  const stamp=new Map();
  for(const tick of v.display) stamp.set(micros(tick,v.scale),tick);
  check(stamp.size===v.n,'Frame times are too close for WebCodecs.');
  const frames=[];
  const keyInterval=options?.frequentKeys?500000:2000000;
  let desc,error,used=params.audioBytes+params.indexBytes, lastKey=-Infinity;
  const enc=new VideoEncoder({
    output(chunk,meta) {
      try {
        if(error) return;
        const cfg=meta?.decoderConfig?.description;
        if(cfg) {
          const next=new Uint8Array(cfg);
          check(!desc||equal(desc,next),'The encoder changed configuration during export.');
          desc=next.slice();
        }
        const pts=stamp.get(chunk.timestamp);
        check(pts!==undefined && stamp.delete(chunk.timestamp),'The encoder changed or duplicated a presentation time.');
        used+=chunk.byteLength;
        check(used<=params.maxBytes,'The actual output exceeded the local memory budget. Try a smaller target.');
        const bytes=new Uint8Array(chunk.byteLength);
        chunk.copyTo(bytes);
        frames.push({pts,key:chunk.type==='key',bytes});
      } catch(e) { error=e; }
    },
    error(e){ error=e; }
  });
  try {
    enc.configure(config);
    await decodeFrames(m,frame=>{
      if(error) throw error;
      const keyFrame=frame.timestamp-lastKey>=keyInterval;
      if(keyFrame) lastKey=frame.timestamp;
      // Native scaling keeps YUV input off an RGB canvas.
      enc.encode(frame,{keyFrame});
    },enc,
      ratio=>status('Encoding H.264 on this device…',ratio),signal);
    status('Finishing the encoder…');
    await enc.flush();
    if(error) throw error;
    check(desc && stamp.size===0 && frames.length===v.n,'Incomplete H.264 output. No file was saved.');
  } catch(e) { throw error||e; }
  finally { if(enc.state!=='closed') enc.close(); }
  status('Writing MP4 and copying audio…');
  return {file:await mux(m,frames,desc,target,signal),target};
}
export async function verifyDecode(after,status,signal) {
  await decodeFrames(after,()=>{},null,p=>status('Decoding the result to check every frame…',p),signal);
}

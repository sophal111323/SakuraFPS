import {check} from './boxes.js';
import {describe,obxProblem} from './mp4.js';
import {openInput} from './input.js';
import {fastStart} from './stream.js';
import {verify} from './verify.js';
import {optimizationFor} from './budget.js';

function requireOBX(m) {
  const message=obxProblem(m);
  if(message) throw new Error(message);
}
async function obx(m,status,signal) {
  requireOBX(m);
  status('Preparing the AAC audio tail…');
  try {
    const {patchAudio}=await import('./obx.js');
    signal?.throwIfAborted();
    return patchAudio(m);
  } catch(e) {
    if(e.name==='TypeError'||e.code==='ERR_MODULE_NOT_FOUND'||e.name==='SyntaxError')
      throw new Error('OBX is unavailable. Check the local OBX module or use Prepare for streaming.');
    throw e;
  }
}
const canConvert=typeof FileReaderSync==='function' && typeof WebAssembly==='object';
async function readSource(file) {
  try {
    const m=await openInput(file);
    if(canConvert && !m.credited && !m.audio[0]?.compatible) return null;
    return m;
  } catch(e) {
    if(!canConvert || !file.size || /Encrypted|web page|could not read this file/.test(e.message)) throw e;
    return null;
  }
}
export async function inspectFile(file) {
  const m=await readSource(file);
  if(!m) return (await import('./formats.js')).inspectFormat(file);
  const info=describe(m);
  if(m.original) info.preview=m.file;
  info.optimize=optimizationFor(m.video);
  if(info.optimize.skip || info.obxProblem) return info;
  try {
    const {probe}=await import('./compress.js');
    await probe(m,info.optimize.bitrate);
  } catch(e) {
    if(canConvert) info.optimize.software=true;
    else info.optimize.reason=e.name==='TypeError'?'Local compression is unavailable on this device.':e.message;
  }
  return info;
}
// Report both passes on one progress bar. Verification has its own range.
function stage(status,start,end) {
  let last=start;
  return (text,ratio=0)=>{
    last=Math.max(last,start+(end-start)*ratio);
    status(text,last);
  };
}

async function optimize(m,status,signal) {
  requireOBX(m);
  const plan=optimizationFor(m.video);
  if(plan.skip) {
    status('Keeping the original video bitrate…',0.02);
    return m;
  }
  const {encode,verifyDecode}=await import('./compress.js');
  signal?.throwIfAborted();
  // WebCodecs treats bitrate as a target. Measure the encoded video alone
  // and retry from the source, never from an already lossy intermediate.
  const ranges=[0.02,0.61,0.68,0.72];
  // Leave a little room for variable-rate encoders at the upper limit.
  // A simple scene below 7 Mbps does not benefit from a second encode.
  // Short 720p clips can finish before the encoder reaches its target.
  // Give them a shorter GOP and room to reach 7 Mbps on the first pass.
  const shortClip=plan.bitrate===7e6 && m.video.ticks/m.video.scale<=6;
  let bitrate=shortClip?Math.min(8.8e6,Math.floor(plan.sourceBitrate*0.98)):Math.min(plan.bitrate,9.4e6);
  for(let attempt=0;attempt<ranges.length-1;attempt++) {
    const report=stage(status,ranges[attempt],ranges[attempt+1]);
    if(attempt) report('Adjusting the video bitrate…');
    let encoded;
    try {
      encoded=await encode(m,{bitrate,frequentKeys:shortClip && !attempt},report,signal);
    } catch(error) {
      signal?.throwIfAborted();
      // Support checks can succeed even when the device cannot actually
      // encode the frames (e.g. Main 10 or a busy hardware codec).
      if(!canConvert) throw error;
      return null;
    }
    const {file,target}=encoded;
    signal?.throwIfAborted();
    const compressed=await verify(m,file,'compress',report,target);
    signal?.throwIfAborted();
    const measured=optimizationFor(compressed.video).sourceBitrate;
    if(measured>10e6 || measured>=plan.sourceBitrate) {
      const aim=Math.min(Math.max(7.5e6,plan.bitrate*0.93),plan.sourceBitrate*0.96);
      bitrate=Math.max(50000,Math.floor(bitrate*aim/measured));
      continue;
    }
    await verifyDecode(compressed,stage(status,0.72,0.86),signal);
    signal?.throwIfAborted();
    return compressed;
  }
  throw new Error('This encoder could not reduce the video bitrate safely. Try SakuraFPS.');
}

export async function prepareFile(file,mode,options={},status=()=>{},signal) {
  check(['obx','optimize','stream','compress'].includes(mode),'Choose a method.');
  status('Reading the video…');
  const m=mode==='obx'||mode==='optimize'?await readSource(file):await openInput(file);
  signal?.throwIfAborted();
  if(mode==='optimize'||!m) {
    let input;
    if(m && !options?.software) input=await optimize(m,status,signal);
    let converted;
    if(!input) {
      if(m) requireOBX(m);
      const {convertFormat}=await import('./formats.js');
      converted=await convertFormat(file,mode,status,signal,m?optimizationFor(m.video):null,optimize);
      input=converted.input;
    }
    const split=input===m?0.05:0.86;
    const output=await obx(input,text=>status(text,split),signal);
    const after=await verify(input,output,'obx',stage(status,split,1));
    signal?.throwIfAborted();
    status('SakuraFPS export verified.',1);
    return {file:output,mode,before:m?describe(m):converted.before,after:describe(after),unchanged:false,encoded:converted?.encoded??(input!==m)};
  }
  let output,target,verifyDecode;
  if(mode==='obx') output=await obx(m,status,signal);
  if(mode==='stream') {
    status(m.fast?'Checking the original MP4…':'Moving the index before the media…');
    output=fastStart(m);
  }
  if(mode==='compress') {
    const module=await import('./compress.js');
    ({file:output,target}=await module.encode(m,options,status,signal));
    verifyDecode=module.verifyDecode;
  }
  signal?.throwIfAborted();
  const after=await verify(m,output,mode,status,target);
  if(verifyDecode) await verifyDecode(after,status,signal);
  signal?.throwIfAborted();
  return {file:output,mode,before:describe(m),after:describe(after),unchanged:mode==='stream'&&m.fast&&!m.original};
}

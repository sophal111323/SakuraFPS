import {check} from './boxes.js';
import {describe,obxProblem} from './mp4.js';
import {openInput} from './input.js';
import {fastStart} from './stream.js';
import {verify} from './verify.js';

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
export async function inspectFile(file) {
  const m=await openInput(file);
  const info=describe(m);
  if(m.original) info.preview=m.file;
  try {
    const {probe}=await import('./compress.js');
    info.compression=await probe(m);
  } catch(e) {
    info.compression={reason:e.name==='TypeError'?'Local compression is unavailable on this device.':e.message};
  }
  return info;
}
export async function prepareFile(file,mode,options={},status=()=>{},signal) {
  check(['obx','stream','compress'].includes(mode),'Choose a method.');
  status('Reading the MP4 index…');
  const m=await openInput(file);
  signal?.throwIfAborted();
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

import {check, equal, reader} from './boxes.js';
import {parse,patchComment} from './mp4.js';

const step=1024*1024;
const fail=detail=>{ throw new Error('Verification stopped. '+detail); };
const same=(a,b,what)=>{ if(!equal(a,b)) fail(what+' changed.'); };

// The retained timebase and edit list allow exact comparisons. Copy paths
// must keep every decode and presentation timestamp, including B-frame order.
function timeline(a,b,encoded) {
  if(a.kind!==b.kind || a.id!==b.id || a.n!==b.n) fail('Track identity or sample count changed.');
  same(a.edits,b.edits,'Track alignment');
  same(a.mdhd,b.mdhd,'Track duration or timebase');
  same(a.delta,b.delta,'Sample durations');
  if(!encoded) {
    same(a.tk,b.tk,'Display, orientation or duration');
    same(a.stsd,b.stsd,'Codec configuration');
    same(a.sync,b.sync,'Keyframes');
    same(a.pts,b.pts,'Presentation timestamps');
  } else {
    same(a.display,b.display,'Frame presentation times');
    same(a.matrix,b.matrix,'Orientation');
    if(a.duration!==b.duration) fail('Playback duration changed.');
  }
}

async function compareSamples(fileA,fileB,a,b,count,onProgress) {
  const left=reader(fileA,step), right=reader(fileB,step);
  let checked=0,reported=0;
  for(let i=0;i<count;i++) {
    if(a.size[i]!==b.size[i]) fail('Sample length changed at '+(i+1)+'.');
    for(let off=0;off<a.size[i];off+=step) {
      const n=Math.min(step,a.size[i]-off);
      const x=await left(a.pos[i]+off,n), y=await right(b.pos[i]+off,n);
      if(!equal(x,y)) fail((a.kind==='vide'?'Video':'Audio')+' sample '+(i+1)+' changed.');
      checked+=n;
      if(checked-reported>=step) { reported=checked; onProgress(checked); }
    }
  }
  onProgress(checked);
}
// Independent check of OBX's byte-aligned AAC raw_data_block. The PCE carries
// the source frequency index and two LFE element tags (2 and 5). The encoder
// may pad the block with zero bytes to keep the original packet length.
async function verifyTail(m,out) {
  const a=m.audio[0], b=out.audio[0];
  if(out.comment!==patchComment || m.credited || !b?.compatible || a.rateIndex!==b.rateIndex)
    fail('Missing SakuraFPS comment or incompatible audio.');
  const pce=Uint8Array.of(0xa0,0x80|(a.rateIndex<<3),0,0x40,1,0x28,0,0x64,0,0,3,0x50,0,0,0x38);
  const before=reader(m.original||m.file,65536), after=reader(out.file,65536);
  for(let i=a.n-4;i<a.n;i++) {
    check(b.size[i]>=pce.length && b.size[i]<=step && a.size[i]<=step,'Unexpected AAC tail length.');
    const packet=await after(b.pos[i],b.size[i]);
    if(!equal(packet.subarray(0,pce.length),pce)||packet.subarray(pce.length).some(Boolean))
      fail('Could not confirm the four OBX audio samples.');
    if(equal(await before(a.pos[i],a.size[i]),packet)) fail('The audio tail was already patched.');
  }
}

export async function verify(m,file,mode,status=()=>{},target=null) {
  check(file instanceof Blob && file.size>0 && (file===m.file||file.type==='video/mp4'),
    'No valid MP4 was produced.');
  status('Checking the output index…');
  const out=await parse(file);
  if(out.tracks.length!==m.tracks.length || out.audio.length!==m.audio.length) fail('A track is missing.');
  same(m.mvhd,out.mvhd,'Movie timing');
  if(mode!=='obx' && !out.fast) fail('The index is still behind the media.');
  const compress=mode==='compress';
  if(compress) {
    const v=out.video;
    if(v.tag!=='avc1'||!v.config||!v.sync[0]||v.width!==target.width||v.height!==target.height ||
       v.rotation!==m.video.rotation || v.hasHDR) fail('Unexpected H.264 output configuration.');
  }
  let base=0;
  const total=m.tracks.reduce((sum,t)=>sum+(compress&&t.kind==='vide'?0:t.total),0);
  for(let i=0;i<m.tracks.length;i++) {
    const a=m.tracks[i],b=out.tracks[i], encoded=compress&&a.kind==='vide';
    timeline(a,b,encoded);
    if(encoded) continue;
    const patched=mode==='obx'&&a===m.audio[0];
    const text=a.kind==='vide'?'Comparing encoded video…':'Checking audio and sync…';
    const progress=n=>status(text,Math.min(1,(base+n)/Math.max(1,total)));
    progress(0);
    await compareSamples(m.original||m.file,file,a,b,a.n-(patched?4:0),progress);
    if(patched) await verifyTail(m,out);
    base+=a.total;
  }
  return out;
}

// Mux WebCodecs length-prefixed AVC with the source clock and edits. The
// original AAC packets pass through without decoding. One sample per chunk
// allows accurate interleaving even with variable picture durations.
import {check,box,words,join,view,ascii,offsetBox,rebuild,raw,reader} from './boxes.js';

function table(type,rows,version=0) {
  const bytes=new Uint8Array(rows.length*4), d=view(bytes);
  for(let i=0;i<rows.length;i++) d.setUint32(i*4,rows[i]);
  return box(type,words(version<<24,rows.length),bytes);
}
function timing(type,values) {
  const fields=[];
  let prev=null, negative=false;
  for(const v of values) {
    check(Number.isInteger(v) && v>=-2147483648 && v<=0x7fffffff,'Timing offset outside the supported range.');
    if(v<0) negative=true;
    if(v===prev) fields[fields.length-2]++;
    else { fields.push(1,v); prev=v; }
  }
  const bytes=new Uint8Array(4*fields.length),d=view(bytes);
  fields.forEach((v,i)=>d.setUint32(i*4,v));
  return box(type,words(negative?0x01000000:0,fields.length/2),bytes);
}
function videoDescription(m,config,target) {
  const e=m.video.entry, header=m.bytes.slice(e.body,e.body+78), d=view(header);
  d.setUint16(24,target.width); d.setUint16(26,target.height);
  header.fill(0,42,74);
  header[42]=9; header.set(ascii('SakuraFPS'),43);
  const color=box('colr',ascii('nclx'),Uint8Array.of(0,1,0,1,0,1,0));
  return box('stsd',words(0,1),box('avc1',header,box('avcC',config),color));
}
export async function mux(m,frames,config,target,signal) {
  const v=m.video, a=m.audio[0];
  const size=new Uint32Array(v.n), offsets=new Float64Array(v.n), keys=[];
  let ticks=0;
  for(let i=0;i<v.n;i++) {
    size[i]=frames[i].bytes.length;
    if(frames[i].key) keys.push(i+1);
    offsets[i]=frames[i].pts-ticks;
    ticks+=v.delta[i];
  }
  check(keys[0]===1 && config?.length>=7,'No independent AVC keyframe or codec configuration.');
  const ftyp=box('ftyp',ascii('isom'),words(512),ascii('isomiso2avc1mp41'));
  const maps=new Map(m.tracks.map(t=>[t,new Float64Array(t.n)]));
  const onePerChunk=box('stsc',words(0,1,1,1,1));
  const sampleSize=table('stsz',size);
  // stsz has an extra field for the default sample size before its count.
  const stsz=box('stsz',words(0,0,v.n),sampleSize.subarray(16));
  const stsd=videoDescription(m,config,target), stts=timing('stts',v.delta);
  const stss=table('stss',keys);
  const ctts=offsets.some(Boolean)?timing('ctts',offsets):new Uint8Array();
  const tk=raw(m.bytes,v.tkhd).slice(), pos=v.tkhd.head+(v.tk[0]?88:76);
  view(tk).setUint32(pos,target.width*65536);
  view(tk).setUint32(pos+4,target.height*65536);
  function index() {
    const changes=new Map([[v.tkhd.start,tk]]);
    changes.set(v.stbl.start,box('stbl',stsd,stts,ctts,stss,onePerChunk,stsz,offsetBox(maps.get(v))));
    if(a) {
      changes.set(a.scStart,onePerChunk);
      changes.set(a.offsetBox.start,offsetBox(maps.get(a)));
    }
    return rebuild(m.bytes,m.root,changes);
  }
  const indexLength=index().length, start=ftyp.length+indexLength+8;
  let pointer=start, i=0,j=0, vt=0,at=0;
  const read=reader(m.file), parts=[];
  let slab=new Uint8Array(1024*1024), used=0;
  const append=bytes=>{
    for(let p=0;p<bytes.length;) {
      const n=Math.min(slab.length-used,bytes.length-p);
      slab.set(bytes.subarray(p,p+n),used); used+=n; p+=n;
      if(used===slab.length) { parts.push(new Blob([slab])); used=0; }
    }
    pointer+=bytes.length;
  };
  while(i<v.n || (a&&j<a.n)) {
    signal?.throwIfAborted();
    if(i<v.n && (!a || j>=a.n || vt/v.scale<=at/a.scale)) {
      maps.get(v)[i]=pointer;
      append(frames[i].bytes);
      frames[i].bytes=null;
      vt+=v.delta[i++];
    } else {
      maps.get(a)[j]=pointer;
      append(await read(a.pos[j],a.size[j]));
      at+=a.delta[j++];
    }
  }
  if(used) parts.push(slab.slice(0,used));
  const moov=index();
  check(moov.length===indexLength && pointer<0xffffffff,'Invalid output index length.');
  return new Blob([ftyp,moov,words(8+pointer-start),ascii('mdat'),...parts],{type:'video/mp4'});
}

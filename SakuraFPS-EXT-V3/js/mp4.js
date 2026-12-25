import {check,boxes,topBoxes,one,data,raw,fourcc,u16,u32,i32,u64,view,ascii,equal,box,rebuild} from './boxes.js';
import {sampleTables,noOverlap} from './tables.js';

const blocked=new Set(['pssh','senc','saio','saiz','sinf','tenc','encv','enca','ipro','iloc','cmov','rmra']);
const fragments=new Set(['moof','mvex','mfra','sidx','ssix','styp','traf']);
function clean(list) {
  for(const b of list) {
    check(!fragments.has(b.type),'Fragmented MP4 is unsupported. Export a standard, single-file MP4.');
    check(!blocked.has(b.type),'Encrypted, linked or item-based MP4 files are unsupported.');
  }
  return list;
}
const rates=[96000,88200,64000,48000,44100,32000,24000,22050,16000,12000,11025,8000,7350];

function descriptor(a,at,end) {
  check(at+2<=end);
  const tag=a[at++];
  let len=0;
  for(let i=0;i<4 && at<end;i++) {
    const x=a[at++];
    len=128*len+(x&127);
    if(!(x&128)) {
      check(at+len<=end,'Truncated audio configuration.');
      return {tag,body:at,end:at+len};
    }
  }
  throw new Error('Invalid MPEG-4 descriptor.');
}
function aacConfiguration(a) {
  check(u32(a,0)===0);
  const es=descriptor(a,4,a.length);
  if(es.tag!==3 || a[es.body+2]!==0) return null;
  const decoder=descriptor(a,es.body+3,es.end);
  if(decoder.tag!==4 || decoder.body+13>decoder.end) return null;
  if([0x69,0x6b].includes(a[decoder.body])) return {label:'MP3'};
  if(a[decoder.body]!==0x40) return null;
  let cfg;
  for(let p=decoder.body+13;p<decoder.end;) {
    const d=descriptor(a,p,decoder.end);
    if(d.tag===5) { check(!cfg); cfg=data(a,d); }
    p=d.end;
  }
  check(cfg && cfg.length>=2,'Missing AAC configuration.');
  const profile=cfg[0]>>3, rateIndex=((cfg[0]&7)<<1)|(cfg[1]>>7);
  const channels=(cfg[1]>>3)&15, rate=rates[rateIndex];
  const basic=cfg.length<=32 && /^0*$|^01010110111001010*$/.test(
    Array.from(cfg.subarray(2),x=>x.toString(2).padStart(8,'0')).join(''));
  const lc=profile===2 && basic;
  const label=lc?'AAC-LC':([5,29].includes(profile)?'HE-AAC':'AAC');
  return {rate,channels,rateIndex,label,compatible:!!(lc && rate && [1,2].includes(channels) && !(cfg[1]&7))};
}

function audioEntry(bytes,e) {
  const a=data(bytes,e);
  check(a.length>=28,'Invalid audio description.');
  const version=u16(a,8),channels=u16(a,16),rate=u32(a,24)/65536;
  const offset=version===0?28:version===1?44:64;
  const extensions=clean(boxes(bytes,e.body+offset,e.end,'audio description',true));
  const es=one(extensions,'esds',false);
  const config=e.type==='mp4a'&&es?aacConfiguration(data(bytes,es)):null;
  const label=config?.label||({Opus:'Opus','ac-3':'AC-3','ec-3':'E-AC-3',alac:'ALAC',fLaC:'FLAC','.mp3':'MP3'}[e.type]||'Unknown');
  return {label,channels:config?.channels||channels,rate:config?.rate||rate,rateIndex:config?.rateIndex,
    compatible:!!(version===0 && config?.compatible && [1,2].includes(channels) &&
      (!rate||config.rate===rate||config.rate>65535) && !one(extensions,'wave',false))};
}

function videoEntry(bytes,e,tk) {
  check(e.end>=e.body+78, 'Invalid video sample description.');
  const width=u16(bytes,e.body+24),height=u16(bytes,e.body+26);
  check(width>0 && height>0, 'Missing video dimensions.');
  const extras=clean(boxes(bytes,e.body+78,e.end,'video description',true));
  const codecs={avc1:['H.264','avcC'],avc3:['H.264','avcC'],hvc1:['HEVC','hvcC'],hev1:['HEVC','hvcC'],
    av01:['AV1','av1C'],vp09:['VP9','vpcC'],mp4v:['MPEG-4 Visual','esds'],dvh1:['Dolby Vision','hvcC'],dvhe:['Dolby Vision','hvcC']};
  const [label,codecBox]=codecs[e.type]||['Unknown'];
  const config=codecBox?data(bytes,one(extras,codecBox)):null;
  if(config) check(config.length>=4,'Incomplete video configuration.');
  if(codecBox==='avcC') check(config[0]===1 && config.length>=7,'Invalid AVC decoder configuration.');
  const colr=one(extras,'colr',false), c=colr&&data(bytes,colr);
  let color=null;
  if(c && ['nclx','nclc'].includes(fourcc(c)) && c.length>=10) {
    color={primaries:u16(c,4),transfer:u16(c,6),matrix:u16(c,8),fullRange:!!(c[10]&128)};
  }
  const pasp=one(extras,'pasp',false);
  const square=!pasp || (pasp.size>=pasp.head+8 && u32(bytes,pasp.body)===u32(bytes,pasp.body+4));
  const hasHDR=extras.some(b=>['mdcv','clli','dvcC','dvvC','amve'].includes(b.type)) ||
    color?.primaries===9 || [16,18].includes(color?.transfer);
  const m=tk[0]===1?52:40;
  const matrix=Array.from({length:9},(_,i)=>i32(tk,m+4*i));
  const [a,b,u,d,f,v,tx,ty,w]=matrix;
  const rot={'65536,0,0,65536':0,'0,65536,-65536,0':90,'-65536,0,0,-65536':180,'0,-65536,65536,0':270};
  const rotation=rot[[a,b,d,f].join(',')];
  check(rotation!==undefined && !u && !v && w===1073741824,'Mirrored or nonstandard video orientation is unsupported.');
  const dw=u32(tk,m+36)/65536||width, dh=u32(tk,m+40)/65536||height;
  const swapped=rotation===90 || rotation===270;
  return {width,height,rotation,tx,ty,matrix,displayWidth:Math.round(swapped?dh:dw),
    displayHeight:Math.round(swapped?dw:dh),label,codecBox,config,color,hasHDR,
    unusualColor:!!colr&&!color, square:square && width===dw && height===dh && !one(extras,'clap',false)};
}
function clock(a) {
  check([0,1].includes(a[0]));
  const scale=u32(a,a[0]?20:12), duration=a[0]?u64(a,24):u32(a,16);
  check(scale>0 && duration>0,'Missing track duration or timebase.');
  return {scale,duration};
}
function trackHeader(bytes,trak,child) {
  const tr=child(trak), tkhd=one(tr,'tkhd'), tk=data(bytes,tkhd);
  check([0,1].includes(tk[0]) && tk.length>=(tk[0]?96:84),'Invalid track header.');
  const id=u32(tk,tk[0]?20:12), duration=tk[0]?u64(tk,28):u32(tk,20);
  const mdia=child(one(tr,'mdia')), handler=data(bytes,one(mdia,'hdlr'));
  check(handler.length>=12,'Invalid track handler.');
  const kind=fourcc(handler,8);
  return {trak,tr,tkhd,tk,id,duration,mdia,kind};
}
function track(bytes,header,media,budget,child) {
  const {tr,tkhd,tk,id,duration,mdia,kind}=header;
  const ed=one(tr,'edts',false), edits=ed?raw(bytes,ed):new Uint8Array();
  if(ed) {
    const elst=data(bytes,one(child(ed),'elst'));
    check(elst[0]<=1 && elst.length===8+u32(elst,4)*(elst[0]?20:12),'Malformed edit list.');
  }
  const mdhd=data(bytes,one(mdia,'mdhd')), time=clock(mdhd);
  const minf=child(one(mdia,'minf'));
  const ref=data(bytes,one(child(one(minf,'dinf')),'dref'));
  const refs=boxes(ref,8);
  check(u32(ref,0)===0 && u32(ref,4)===refs.length && refs.length>0 &&
    refs.every(b=>b.type==='url '&& b.end-b.body===4 && u32(ref,b.body)===1),
    'External media references are unsupported. Choose a self-contained MP4.');
  const stbl=one(minf,'stbl'), st=child(stbl);
  const sd=one(st,'stsd');
  check(u32(bytes,sd.body)===0 && u32(bytes,sd.body+4)===1,'Use one codec configuration per track.');
  const entries=clean(boxes(bytes,sd.body+8,sd.end)), e=entries[0];
  check(entries.length===1 && e.end-e.body>=8 && u16(bytes,e.body+6)>0 && u16(bytes,e.body+6)<=refs.length,
    'Missing or external media reference.');
  const isVideo=kind==='vide';
  const info=isVideo?videoEntry(bytes,e,tk):audioEntry(bytes,e);
  const tables=sampleTables(bytes,st,media,time.scale,isVideo,budget);
  return {id,kind,duration,tkhd,tk,mdhd,edits,stsd:raw(bytes,sd),stbl,entry:e,tag:e.type,
    scale:time.scale,mediaDuration:time.duration,...info,...tables};
}

// ISO meta starts with a version/flags word. QuickTime-style metadata
// starts directly with a child box (normally hdlr). Do not skip its size.
export function metadataChildren(bytes,b) {
  const length=b.end-b.body;
  if(!length) return [];
  check(length>=4,'Incomplete metadata header.');
  const offset=u32(bytes,b.body)===0 ? 4 : 0;
  return clean(boxes(bytes,b.body+offset,b.end,'metadata',true));
}

export const patchComment='SakuraFPS';
const legacyComment='Patched by Compressbase';
function readPatchComment(bytes,root) {
  const children=(b,skip=0)=>boxes(bytes,b.body+skip,b.end);
  try {
    for(const ud of children(root).filter(b=>b.type==='udta'))
      for(const meta of children(ud).filter(b=>b.type==='meta'))
        for(const ilst of metadataChildren(bytes,meta).filter(b=>b.type==='ilst'))
          for(const entry of children(ilst).filter(b=>b.type==='\xA9cmt'))
            for(const d of children(entry).filter(b=>b.type==='data'))
              for(const text of [patchComment,legacyComment])
                if(equal(bytes.subarray(d.body+8,d.end),ascii(text))) return text;
  } catch { /* Unrecognized user metadata is not evidence of a patch. */ }
  return '';
}

// Remove auxiliary tracks and their references before any preparation method
// sees the file. Pad the smaller index so all original sample offsets still
// point to the same bytes, including when moov precedes the media.
async function mediaOnly(file,movie,bytes,root,mvhd,kept,extras) {
  const removed=new Set(extras.map(t=>t.id));
  const changes=new Map(extras.map(t=>[t.trak.start,new Uint8Array()]));
  for(const t of kept) {
    const tref=one(t.tr,'tref',false);
    if(!tref) continue;
    const refs=[];
    for(const ref of boxes(bytes,tref.body,tref.end)) {
      check((ref.end-ref.body)%4===0,'Invalid track reference.');
      const ids=data(bytes,ref).slice();
      let length=0;
      for(let i=0;i<ids.length;i+=4) {
        const id=u32(ids,i);
        if(!removed.has(id)) { view(ids).setUint32(length,id); length+=4; }
      }
      if(length) refs.push(box(ref.type,ids.subarray(0,length)));
    }
    changes.set(tref.start,refs.length?box('tref',...refs):new Uint8Array());
  }
  const duration=Math.max(...kept.map(t=>t.duration));
  if(duration>0 && duration<clock(mvhd).duration) {
    if(mvhd[0]) view(mvhd).setBigUint64(24,BigInt(duration));
    else view(mvhd).setUint32(16,duration);
  }
  const index=rebuild(bytes,root,changes);
  const padding=box('free',new Uint8Array(movie.size-index.length-8));
  const copy=new Blob([file.slice(0,movie.start),index,padding,file.slice(movie.end)],{type:'video/mp4'});
  const parsed=await parse(copy);
  return {...parsed,original:file,notice:'Only video and audio tracks are included in the prepared MP4.'};
}

export async function parse(file,{omitExtraTracks=false}={}) {
  const top=clean(await topBoxes(file));
  check(top.some(b=>b.type==='ftyp'),'Missing MP4 header. Choose a file exported in MP4 format.');
  if(!top.some(b=>b.type==='moov')) {
    const error=new Error('Missing movie index (moov). Let the export or download finish and select the complete MP4.');
    error.boundary={start:file.size,previous:top,tag:''};
    throw error;
  }
  const ftyp=one(top,'ftyp'), movie=one(top,'moov');
  check(ftyp.size>=ftyp.head+8 && ftyp.size<65536,'Invalid MP4 brand header.');
  const brands=new Uint8Array(await file.slice(ftyp.body,ftyp.end).arrayBuffer());
  check(brands.length%4===0 && Array.from({length:brands.length/4},(_,i)=>i===1?'':fourcc(brands,i*4))
    .some(b=>/^(iso[m2-9]|mp4[12v]|avc[13]|M4[VAP] |MSNV|dash|hvc1|hev1|av01|XAVC)$/.test(b)),
    'Choose an MPEG-4 video file, exported as MP4.');
  const media=top.filter(b=>b.type==='mdat');
  check(media.length && media.some(m=>m.end>m.body),'No media data in this MP4.');
  check(movie.size<=32*1024*1024,'The index is too large for safe local processing. Choose a shorter video.');
  const bytes=new Uint8Array(await file.slice(movie.start,movie.end).arrayBuffer());
  const root=one(boxes(bytes),'moov'), children=clean(boxes(bytes,root.body,root.end));
  for(const b of children) if(b.type==='meta') metadataChildren(bytes,b);
  const mvhd=data(bytes,one(children,'mvhd')), time=clock(mvhd);
  const child=b=>clean(boxes(bytes,b.body,b.end));
  const headers=children.filter(b=>b.type==='trak').map(t=>trackHeader(bytes,t,child));
  check(headers.every(t=>t.id) && new Set(headers.map(t=>t.id)).size===headers.length,'Invalid track IDs.');
  const kept=headers.filter(t=>t.kind==='vide'||t.kind==='soun');
  check(kept.filter(t=>t.kind==='vide').length===1,'Select an MP4 containing a single video track.');
  check(kept.length<=5,'Use one video and up to four audio tracks.');
  if(kept.length!==headers.length) {
    check(omitExtraTracks,'Unexpected extra track in the prepared MP4.');
    return mediaOnly(file,movie,bytes,root,mvhd,kept,headers.filter(t=>t.kind!=='vide'&&t.kind!=='soun'));
  }
  const budget={left:1000000};
  const tracks=kept.map(t=>track(bytes,t,media,budget,child));
  const videos=tracks.filter(t=>t.kind==='vide'), audio=tracks.filter(t=>t.kind==='soun');
  noOverlap(tracks);
  const comment=readPatchComment(bytes,root);
  return {file,top,movie,bytes,root,media,tracks,video:videos[0],audio,mvhd,time,
    duration:time.duration/time.scale, fast:movie.start<media[0].start, credited:!!comment,comment};
}

export function obxProblem(m) {
  const a=m.audio[0];
  if(!a) return 'OBX needs audio. This clip is silent. Use Prepare for streaming.';
  if(!a.compatible) return 'OBX needs ordinary mono or stereo AAC-LC as the first audio track.';
  if(a.n<=4) return 'OBX needs more than four AAC samples.';
  if(m.credited) return 'This file already has an OBX comment. Select the original to avoid a second patch.';
  if(a.chunks.length>60000 || a.n>320000 || m.bytes.length>16*1024*1024)
    return 'This index is too large for the local OBX method. Use Prepare for streaming.';
  return '';
}
export function describe(m) {
  const v=m.video,a=m.audio[0];
  return {size:m.original?.size??m.file.size,notice:m.notice||'',duration:m.duration,width:v.displayWidth,height:v.displayHeight,
    rotation:v.rotation,codec:v.label,frames:v.n,fps:v.fps,variable:v.variable,fast:m.fast,
    audio:a?[a.label,({1:'mono',2:'stereo'})[a.channels]||(a.channels?a.channels+' ch':''),
      a.rate?(a.rate/1000)+' kHz':'',m.audio.length>1?'+'+(m.audio.length-1)+' more':''].filter(Boolean).join(' · '):'None',
    obxProblem:obxProblem(m)};
}

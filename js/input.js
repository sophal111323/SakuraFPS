// Only user inputs pass here. Downloads must pass the strict parser directly.
import {check,box,fourcc,u32,view,words} from './boxes.js';
import {parse} from './mp4.js';

const read=async (file,start,end)=>new Uint8Array(await file.slice(start,end).arrayBuffer());
const mp4=parts=>new Blob(parts,{type:'video/mp4'});
const known=new Set(['ftyp','free','wide','pnot','skip','mdat','moov']);
const has=(list,tag)=>list.some(b=>b.type===tag);
async function identify(file) {
  check(file instanceof Blob && file.size,'This file is empty. Wait for the export or download to finish.');
  const a=await read(file,0,512);
  if(['ftyp','free','wide','skip','moov','mdat'].includes(fourcc(a,4))) return;
  const first=fourcc(a);
  const text=new TextDecoder().decode(a).trimStart();
  if(/^<(?:!doctype\s+html|html|head|body|script|title|\?xml)/i.test(text))
    throw new Error('The download contains a web page. Download the actual video, then try again.');
  let type='';
  if(first==='\x1a\x45\xdf\xa3') type='WebM or MKV';
  else if(first==='RIFF') type=fourcc(a,8).trim()||'RIFF';
  else if(first==='OggS') type='Ogg';
  else if(first==='\x89PNG'||(a[0]===255&&a[1]===216&&a[2]===255)||first==='GIF8') type='an image';
  else if(a[0]===71&&a[188]===71&&a[376]===71) type='an MPEG transport stream';
  else if(first.slice(0,3)==='ID3') type='an ID3-tagged file';
  check(!type,'This looks like '+type+'. Export an MP4 with H.264 video and AAC audio. Renaming the file won’t convert it.');
  check(file.size>=24,'This file is too short to be an MP4. Check the download or export.');
}

// Only a bounded all-zero suffix or a complete ID3v1 tag may follow an
// otherwise complete movie. Retain those bytes in an inert free box.
async function normalizeTrailer(file,start,previous) {
  const length=file.size-start;
  if(!length||length>65536||!has(previous,'ftyp')||!has(previous,'moov')||!has(previous,'mdat')) return;
  const bytes=await read(file,start,file.size);
  const tag=length===128 && fourcc(bytes).startsWith('TAG');
  if(!tag && bytes.some(Boolean)) return;
  const parsed=await parse(mp4([file.slice(0,start),box('free',bytes)]),{omitExtraTracks:true});
  const notice=tag?'Kept the trailing tag in a standard MP4 padding box.':'Wrapped the trailing zero padding in an MP4 box.';
  return {...parsed,original:file,notice:[notice,parsed.notice].filter(Boolean).join(' ')};
}

// A hidden index must be a single, complete 32-bit moov ending at EOF
// with mvhd first. This scan is bounded even for very large media files.
async function findIndex(file,body) {
  const start=Math.max(body,file.size-32*1024*1024);
  const a=await read(file,start,file.size);
  let found=0;
  for(let i=a.indexOf(109,4);i!==-1 && i+12<=a.length;i=a.indexOf(109,i+1)) {
    if(a[i+1]!==111||a[i+2]!==111||a[i+3]!==118) continue;
    if(u32(a,i-4)!==a.length-i+4 || fourcc(a,i+8)!=='mvhd') continue;
    if(found) return 0;
    found=start+i-4;
  }
  return found;
}

// Correct ONLY the size field of one mdat. A guessed boundary alone is
// never sufficient. The independent sample tables must account for every
// byte from the first byte of media to the proposed boundary, without gaps.
async function normalizeLength(file,{start,previous,tag}) {
  if(!has(previous,'ftyp')||!previous.every(b=>known.has(b.type))) return;
  const media=previous.filter(b=>b.type==='mdat');
  let offset;
  if(tag==='mdat'&&!media.length) offset=start;
  else if(media.length===1 && previous.at(-1)===media[0] && !/^[ -~]{4}$/.test(tag)) offset=media[0].start;
  else return;
  const old=await read(file,offset,offset+16);
  if(old.length<8||fourcc(old,4)!=='mdat') return;
  const extended=u32(old,0)===1, body=offset+(extended?16:8);
  if(body>=file.size) return;
  const end=has(previous,'moov')?file.size:await findIndex(file,body);
  if(end<=body || !extended && end-offset>0xffffffff) return;
  const at=extended?offset+8:offset;
  const length=extended?new Uint8Array(8):words(end-offset);
  if(extended) view(length).setBigUint64(0,BigInt(end-offset));
  const copy=mp4([file.slice(0,at),length,file.slice(at+length.length)]);
  let parsed;
  try { parsed=await parse(copy); } catch { return; }
  const tracks=parsed.tracks;
  if(parsed.media.length!==1 || parsed.media[0].start!==offset || parsed.media[0].end!==end ||
    tracks.reduce((sum,t)=>sum+t.total,0)!==end-body ||
    Math.max(...tracks.map(t=>t.pos.at(-1)+t.size.at(-1)))!==end) return;
  return {...parsed,original:file,notice:'Corrected the media length in a local copy. All indexed samples are present.'};
}

async function load(file) {
  await identify(file);
  let m;
  try { m=await parse(file,{omitExtraTracks:true}); }
  catch(error) {
    const b=error.boundary;
    if(!b) throw error;
    const corrected=await normalizeTrailer(file,b.start,b.previous) || await normalizeLength(file,b);
    if(corrected) return corrected;
    throw error;
  }
  const last=m.top.at(-1);
  if(last.zero && last.type==='\0\0\0\0') {
    const corrected=await normalizeTrailer(file,last.start,m.top.slice(0,-1));
    check(corrected,'Unrecognized data follows the MP4. Export a fresh copy from your editor.');
    return corrected;
  }
  return m;
}
export async function openInput(file) {
  try { return await load(file); }
  catch(e) {
    if(['NotFoundError','NotReadableError','NotAllowedError'].includes(e?.name))
      throw new Error('The browser could not read this file. Save it locally, close the editor and choose it again.');
    throw e;
  }
}

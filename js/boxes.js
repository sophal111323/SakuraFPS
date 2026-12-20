// Small ISO BMFF building blocks. Offsets into a Uint8Array are relative to it.
export function check(test, reason = 'This MP4 has damaged or unsupported metadata.') {
  if (!test) throw new Error(reason);
}
export const view = a => new DataView(a.buffer, a.byteOffset, a.byteLength);
export const u16 = (a,p) => view(a).getUint16(p);
export const u32 = (a,p) => view(a).getUint32(p);
export const i32 = (a,p) => view(a).getInt32(p);
export function u64(a,p) {
  const n = Number(view(a).getBigUint64(p));
  check(Number.isSafeInteger(n), 'An MP4 offset exceeds the safe range.');
  return n;
}
export const fourcc = (a,p=0) => String.fromCharCode(...a.subarray(p,p+4));
export const ascii = s => Uint8Array.from(s, c=>c.charCodeAt(0));
export const raw = (a,b) => a.subarray(b.start, b.end);
export const data = (a,b) => a.subarray(b.body, b.end);
export function equal(a,b) {
  if (a.length !== b.length) return false;
  for (let i=0; i<a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}
export function header(a,p,remaining,at=p,area='index') {
  check(remaining>=8 && p+8<=a.length, 'Incomplete MP4 header at '+area+' byte '+at+'. Finish the download or export again.');
  const size32=u32(a,p), head=size32===1 ? 16 : 8;
  check(p+head<=a.length, 'Incomplete extended MP4 header.');
  const size = head===16 ? u64(a,p+8) : size32 || remaining;
  if(size<head || size>remaining) {
    const name=fourcc(a,p+4);
    const what=({mdat:'media data (mdat)',moov:'movie index (moov)',ftyp:'file header (ftyp)'})[name] ||
      (/^[a-zA-Z0-9 ]{4}$/.test(name)?name.trim():'box');
    const cause=area==='file'&&size>remaining&&['mdat','moov','ftyp'].includes(name)
      ? 'This MP4 may be incomplete. Finish the download or export it again.'
      : 'This MP4 has an unreadable '+area+' entry. Try a standard MP4 export.';
    throw new Error(cause+' ['+what+' at byte '+at+', declared '+size+', available '+remaining+']');
  }
  return { type:fourcc(a,p+4), size, head, zero:size32===0 };
}
export function boxes(a, start=0, end=a.length, area='index', aligned=false) {
  check(start<=end && end<=a.length);
  const list=[];
  for(let p=start;p<end;) {
    check(list.length<10000, 'Too many MP4 metadata entries.');
    // Some encoders align codec extensions to a word boundary. Never
    // permit padding to hide a complete header or a nonzero partial one.
    if(aligned && end-p<8 && a.subarray(p,end).every(v=>v===0)) break;
    const h=header(a,p,end-p,p,area);
    list.push({...h, start:p, body:p+h.head, end:p+h.size});
    p+=h.size;
  }
  return list;
}
export function one(items,type,required=true) {
  const matches = items.filter(b=>b.type===type);
  check(matches.length<=1 && (!required || matches.length===1), 'Expected one '+type+' box in this MP4.');
  return matches[0];
}
export async function topBoxes(file) {
  check(file instanceof Blob && file.size>=24, 'Choose a complete MP4 video.');
  const list=[];
  for (let start=0;start<file.size;) {
    check(list.length<1024,'This file has too many top-level boxes.');
    const a=new Uint8Array(await file.slice(start,start+16).arrayBuffer());
    let h;
    try { h=header(a,0,file.size-start,start,'file'); }
    catch(error) {
      error.boundary={start,previous:list,tag:a.length>=8?fourcc(a,4):''};
      throw error;
    }
    list.push({...h,start,body:start+h.head,end:start+h.size});
    start+=h.size;
  }
  return list;
}
export function join(parts) {
  const a=new Uint8Array(parts.reduce((s,x)=>s+x.length,0));
  let p=0;
  for(const x of parts) { a.set(x,p); p+=x.length; }
  return a;
}
export function words(...nums) {
  const a=new Uint8Array(4*nums.length), d=view(a);
  nums.forEach((v,i)=>d.setUint32(4*i,v));
  return a;
}
export function box(type,...parts) {
  const length=parts.reduce((s,x)=>s+x.length,8);
  check(length<=0xffffffff,'An MP4 table is too large.');
  return join([words(length),ascii(type),...parts]);
}
// Only reserialize the ancestors of changed boxes. Other bytes remain untouched.
const containers=new Set(['moov','trak','mdia','minf','stbl','dinf','edts']);
export function rebuild(a, root, changes) {
  function visit(b) {
    if(changes.has(b.start)) return changes.get(b.start);
    if(!containers.has(b.type)) return raw(a,b);
    const parts=boxes(a,b.body,b.end).map(visit);
    return box(b.type,join(parts));
  }
  return visit(root);
}
export function offsetBox(offsets,wide=false) {
  const bytes=wide?8:4;
  const a=new Uint8Array(offsets.length*bytes);
  const d=view(a);
  for(let i=0;i<offsets.length;i++) {
    const off=offsets[i];
    check(Number.isSafeInteger(off) && off>=0 && (wide||off<=0xffffffff),'Invalid remuxed chunk offset.');
    if(wide) d.setBigUint64(i*8,BigInt(off));
    else d.setUint32(i*4,off);
  }
  return box(wide?'co64':'stco',words(0,offsets.length),a);
}
// Reads small, roughly sequential samples together. Oversized samples are never
// passed here by the copy verifier without being split into bounded ranges.
export function reader(file,limit=1024*1024) {
  let base=-1, bytes=null;
  return async (start,length)=>{
    check(start>=0 && length>=0 && start+length<=file.size,'Sample outside the file.');
    if(!bytes || start<base || start+length>base+bytes.length) {
      base=start;
      bytes=new Uint8Array(await file.slice(start,start+Math.max(limit,length)).arrayBuffer());
    }
    check(start+length<=base+bytes.length, 'Could not read the entire sample. Select the file again.');
    return bytes.subarray(start-base,start-base+length);
  };
}

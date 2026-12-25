import {ascii,box,boxes,check,data,fourcc,join,offsetBox,one,raw,rebuild,view,words} from './boxes.js';
import {metadataChildren,patchComment} from './mp4.js';

// Update the standard iTunes comment, preserving other tags and non-iTunes metadata.
function userData(m,udta) {
  const {bytes}=m;
  const comment=box('\xA9cmt',box('data',words(1,0),ascii(patchComment)));
  let written=false;
  const parts=udta?boxes(bytes,udta.body,udta.end).map(item=>{
    if(item.type!=='meta') return raw(bytes,item);
    const children=metadataChildren(bytes,item);
    const handler=one(children,'hdlr',false);
    if(!handler || fourcc(data(bytes,handler),8)!=='mdir') return raw(bytes,item);
    const list=one(children,'ilst',false);
    if(!list) return raw(bytes,item);
    const tags=boxes(bytes,list.body,list.end).filter(t=>t.type!=='\xA9cmt').map(t=>raw(bytes,t));
    if(!written) tags.push(comment);
    written=true;
    return box('meta',bytes.subarray(item.body,list.start),box('ilst',join(tags)),bytes.subarray(list.end,item.end));
  }):[];
  if(!written) {
    const handler=box('hdlr',words(0,0),ascii('mdir'),words(0,0,0),Uint8Array.of(0));
    parts.push(box('meta',words(0),handler,box('ilst',comment)));
  }
  return box('udta',join(parts));
}

// Each replacement is a byte-aligned AAC raw data block. The program
// configuration uses the input frequency index and LFE tags 2 and 5.
function audioTail(rateIndex) {
  const packet=Uint8Array.of(0xa0,0x80 | (rateIndex<<3),0,0x40,1,0x28,0,0x64,0,0,3,0x50,0,0,0x38);
  return box('mdat',packet,packet,packet,packet);
}

export function patchAudio(m) {
  const {file,bytes,movie,root}=m, a=m.audio[0];
  const tail=audioTail(a.rateIndex);
  const length=(tail.length-8)/4;
  const last=m.top.at(-1);
  // Retire the old index without shifting existing media. If it was at EOF
  // we can replace it directly. A size-zero final box must now end explicitly.
  const parts=[];
  if(last===movie) parts.push(file.slice(0,movie.start));
  else {
    parts.push(file.slice(0,movie.start),box('free',new Uint8Array(movie.size-8)));
    if(last.zero) {
      check(last.size<=0xffffffff,'The final open-ended MP4 box is too large to close.');
      parts.push(file.slice(movie.end,last.start),words(last.size),file.slice(last.start+4));
    } else parts.push(file.slice(movie.end));
  }
  // Point the final four samples into a new media box. Using one chunk per
  // audio sample also handles very short source packets and interleaved tracks.
  const start=(last===movie?movie.start:file.size)+8;
  const offsets=a.pos.slice(), sizes=a.size.slice();
  for(let i=0;i<4;i++) {
    offsets[a.n-4+i]=start+i*length;
    sizes[a.n-4+i]=length;
  }
  const entries=new Uint8Array(4*a.n), d=view(entries);
  for(let i=0;i<a.n;i++) d.setUint32(4*i,sizes[i]);
  const tables=boxes(bytes,a.stbl.body,a.stbl.end);
  const sizeBox=one(tables,'stsz',false)||one(tables,'stz2');
  const changes=new Map([
    [a.scStart,box('stsc',words(0,1,1,1,1))],
    [a.offsetBox.start,offsetBox(offsets,a.wide||offsets.at(-1)>0xffffffff)],
    [sizeBox.start,box('stsz',words(0,0,a.n),entries)]
  ]);
  const udta=one(boxes(bytes,root.body,root.end),'udta',false);
  const tags=userData(m,udta);
  if(udta) changes.set(udta.start,tags);
  let index=rebuild(bytes,root,changes);
  if(!udta) index=box('moov',index.subarray(8),tags);
  return new Blob([...parts,tail,index],{type:'video/mp4'});
}

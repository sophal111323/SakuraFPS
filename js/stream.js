import {check, rebuild, offsetBox} from './boxes.js';

// Put moov immediately before the first mdat. A chunk before the old index
// moves by the full new length. One beyond it moves only by the growth.
// Promotion from stco to co64 changes the length, so repeat to a fixed point.
export function fastStart(m) {
  if(m.fast) return m.file;
  check(m.top.every(b=>['ftyp','mdat','free','skip','wide','moov','pnot'].includes(b.type)),
    'An extra top-level box may contain absolute pointers. Streaming remux stopped.');
  const {movie,file,bytes,root,tracks}=m;
  const insertion=m.media[0].start;
  const wide=tracks.map(t=>t.wide);
  let length=movie.size;
  for(let attempt=0;attempt<=tracks.length+2;attempt++) {
    const changes=new Map();
    tracks.forEach((t,i)=>{
      const offsets=t.chunks.map(p=>p+length-(p>=movie.end?movie.size:0));
      if(offsets.some(p=>p>0xffffffff)) wide[i]=true;
      changes.set(t.offsetBox.start,offsetBox(offsets,wide[i]));
    });
    const index=rebuild(bytes,root,changes);
    if(index.length===length) {
      return new Blob([file.slice(0,insertion),index,file.slice(insertion,movie.start),
        file.slice(movie.end)],{type:'video/mp4'});
    }
    length=index.length;
  }
  throw new Error('The index size did not stabilize. Your original is unchanged.');
}

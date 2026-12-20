import {check, data, one, u32, u64, view} from './boxes.js';

const memoryMessage = 'This clip has too many samples for a safe in-memory check. Try a shorter export.';
const maxSamples = 800000;

function sizes(b,budget) {
  const a=b.bytes, n=u32(a,8);
  check(n>0 && n<=maxSamples && (budget.left-=n)>=0, memoryMessage);
  check(a[0]===0);
  const d=view(a), result=new Uint32Array(n);
  if(b.type==='stsz') {
    const constant=u32(a,4);
    check(a.length===12+(constant?0:n*4), 'Invalid MP4 sample size table.');
    if(constant) result.fill(constant);
    else for(let i=0;i<n;i++) result[i]=d.getUint32(12+i*4);
  } else {
    const bits=a[7];
    check([4,8,16].includes(bits) && a.length===12+Math.ceil(n*bits/8),'Invalid compact sample sizes.');
    for(let i=0;i<n;i++) result[i]=bits===16?d.getUint16(12+2*i):
      bits===8?a[12+i]:(a[12+(i>>1)]>>(i%2?0:4))&15;
  }
  check(result.every(Boolean),'An MP4 sample has no data.');
  return result;
}

function table(a,stride,allowV1=false) {
  const n=u32(a,4);
  check((!u32(a,0)||(allowV1 && u32(a,0)===0x1000000)) &&
        n<=maxSamples && a.length===8+stride*n,'Malformed MP4 sample table.');
  return {n,d:view(a)};
}
function runs(a,n,signed=false) {
  const tab=table(a,8,signed), out=new Float64Array(n);
  let p=0;
  for(let j=0;j<tab.n;j++) {
    const at=8+8*j, count=tab.d.getUint32(at);
    const v=a[0]===1?tab.d.getInt32(at+4):tab.d.getUint32(at+4);
    check(count && p+count<=n && (signed || v>0),'Invalid MP4 timing run.');
    out.fill(v,p,p+count); p+=count;
  }
  check(p===n,'MP4 sample and timing counts disagree.');
  return out;
}

export function sampleTables(bytes,children,media,scale,isVideo,budget) {
  const get=(type,required=true)=>one(children,type,required);
  const read=b=>data(bytes,b);
  const sizeBox=get('stsz',false)||get('stz2');
  const offsetBox=get('stco',false)||get('co64');
  check(!(get('stz2',false)&&get('stsz',false)) && !(get('stco',false)&&get('co64',false)));
  const size=sizes({...sizeBox,bytes:read(sizeBox)},budget);
  const n=size.length, pos=new Float64Array(n);
  const chunkData=read(offsetBox), wide=offsetBox.type==='co64', stride=wide?8:4;
  const chunkCount=table(chunkData,stride).n;
  const sc=table(read(get('stsc')),12);
  check(sc.n && sc.n<=chunkCount && chunkCount<=n && sc.d.getUint32(8)===1,'Invalid MP4 chunks.');
  const chunks=new Float64Array(chunkCount);
  let j=0, index=0, total=0, largest=0, end=0;
  let next=0, count=0;
  for(let i=0;i<chunkCount;i++) {
    if(i===next) {
      count=sc.d.getUint32(12+j*12);
      check(count>0 && sc.d.getUint32(16+j*12)===1,'Multiple sample descriptions are unsupported.');
      next=++j<sc.n?sc.d.getUint32(8+j*12)-1:chunkCount;
      check(next>i && next<=chunkCount && (j===sc.n||next<chunkCount),'Invalid chunk mapping.');
    }
    const at=8+i*stride;
    let p=chunks[i]=wide?u64(chunkData,at):u32(chunkData,at);
    check(p>=end && index+count<=n,'Overlapping or out-of-order chunks are unsupported.');
    for(let k=0;k<count;k++,index++) {
      pos[index]=p; p+=size[index]; total+=size[index]; largest=Math.max(largest,size[index]);
    }
    check(media.some(m=>chunks[i]>=m.body && p<=m.end),'A sample points outside the media data.');
    end=p;
  }
  check(index===n,'Some MP4 samples have no chunk.');
  const delta=runs(read(get('stts')),n);
  const composition=get('ctts',false);
  const pts=composition?runs(read(composition),n,true):new Float64Array(n);
  let ticks=0;
  for(let i=0;i<n;i++) { pts[i]+=ticks; ticks+=delta[i]; }
  check(Number.isSafeInteger(ticks) && ticks>0 && Number.isSafeInteger(Math.ceil(ticks*1e6/scale)),
    'Unsafe media timebase.');
  const sync=new Uint8Array(n), syncBox=get('stss',false);
  if(!syncBox) sync.fill(1);
  else {
    const st=table(read(syncBox),4);
    let previous=0;
    for(let i=0;i<st.n;i++) {
      const number=st.d.getUint32(8+4*i);
      check(number>previous && number<=n,'Invalid sync sample table.');
      sync[number-1]=1; previous=number;
    }
  }
  const display=isVideo?pts.slice().sort():null;
  let variable=false, peak=0, min=Infinity,max=0;
  if(isVideo) {
    for(let i=1;i<n;i++) {
      const d=display[i]-display[i-1];
      check(d>0,'Overlapping picture timestamps are unsupported.');
      min=Math.min(min,d); max=Math.max(max,d);
    }
    variable=n>2 && max-min>1;
    peak=Number.isFinite(min)?scale/min:scale/delta[0];
  }
  const fps=(isVideo && n>1 && !variable)?(n-1)*scale/(display?.[n-1]-display?.[0]):n*scale/ticks;
  return {scStart:get('stsc').start,size,pos,n,offsetBox,wide,chunks,total,largest,delta,pts,ticks,sync,display,variable,peak,fps};
}

// No shared payloads between tracks. Within each track, the parser already
// verifies that chunks are ordered and disjoint.
export function noOverlap(tracks) {
  for(let t=0;t<tracks.length;t++) for(let k=t+1;k<tracks.length;k++) {
    const a=tracks[t], b=tracks[k];
    let i=0,j=0;
    while(i<a.n && j<b.n) {
      if(a.pos[i]+a.size[i]<=b.pos[j]) i++;
      else if(b.pos[j]+b.size[j]<=a.pos[i]) j++;
      else throw new Error('Overlapping tracks are unsupported.');
    }
  }
}

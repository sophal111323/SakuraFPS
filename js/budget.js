// Decimal MB for the UI. Cap both long and short edges, without upscaling.
export function budgetFor(p,options={}) {
  const {width:w,height:h}=p;
  const factor=options.limit?Math.min(1,1920/Math.max(w,h),1080/Math.min(w,h)):1;
  const width=Math.max(2,2*Math.round(w*factor/2)),height=Math.max(2,2*Math.round(h*factor/2));
  const target=Number(options.mb||0)*1e6;
  const overhead=Math.ceil(p.indexBytes+p.frames*28+p.audioFrames*4+4096);
  const allowance=target?target*0.975-p.audioBytes-overhead:p.videoBytes*0.78;
  const bps=Math.floor(allowance*8/p.seconds);
  const bitrate=Math.min(bps,Math.floor(p.videoBytes*8/p.seconds*0.95),60000000);
  const guess=((bitrate*p.seconds/8+p.audioBytes+overhead)/1e6);
  const min=width*height*p.fps*0.052;
  let error='',warning='';
  if(!Number.isFinite(target)||target<0||!Number.isFinite(bitrate)||bitrate<50000)
    error='Increase the target. There is too little room for video after audio and MP4 overhead.';
  else if(guess*1e6>p.maxBytes)
    error='This export could exceed the memory limit. Choose a smaller target or a shorter clip.';
  else if(factor<1 && p.translated)
    error='Scaling this translated track could change its position. Turn off the 1080p limit.';
  else if(width>w || height>h || Math.abs((width/height)/(w/h)-1)>0.002)
    error='These dimensions cannot be scaled safely to an even H.264 frame.';
  else if(bitrate<min)
    warning='Detail may be lost at this bitrate. A larger target can help.';
  else if(target>=p.fileSize)
    warning='This target is as large as the source. The encoder will still aim below the source bitrate.';
  else if(target && bitrate<bps*0.91)
    warning='The bitrate was capped to avoid exceeding the original rate or device limits.';
  return {width,height,bitrate,guess,error,warning};
}

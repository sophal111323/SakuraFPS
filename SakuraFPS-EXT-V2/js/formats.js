// Compatibility path for local files. Only load FFmpeg in the dedicated
// media worker, where terminating the worker also cancels a running encode.
import {check} from './boxes.js';
import {optimizationFor} from './budget.js';
import {openInput} from './input.js';

const input='/source/video';
const badInput='No readable video stream was found. Choose a complete, unprotected video.';
const failed='Could not convert this video. Check the codec or try a shorter file.';
const memory='This video is too large to convert on this device. Try a shorter clip.';
const premade='This file already has an OBX comment. Select the original to avoid a second patch.';
const copyCodecs=new Set(['h264','hevc','av1','vp9','mpeg4']);
const maxBytes=(globalThis.navigator?.deviceMemory<=4?160:420)*1024**2;

async function engine(file) {
  let core;
  try {
    const {default:create}=await import('../vendor/ffmpeg-core.js');
    core=await create();
  } catch {
    throw new Error('The video converter is unavailable. Reconnect and reload the page.');
  }
  // WORKERFS reads ranges from the Blob instead of copying the entire
  // source into WebAssembly memory. Never use the user's name as a path.
  core.FS.mkdir('/source');
  core.FS.mount(core.FS.filesystems.WORKERFS,{blobs:[{name:'video',data:file}]},'/source');
  return core;
}

function rate(value) {
  const [a,b]=String(value).split('/').map(Number);
  return b?a/b:0;
}

async function analyze(core,file) {
  const {FS}=core;
  // AVI headers can include empty timing slots. Count actual packets for
  // those files and elementary streams without a container duration.
  const header=await file.slice(0,12).text();
  const avi=header.endsWith('AVI ');
  const webm=/\.webm$/i.test(file.name||'') || file.type==='video/webm';
  const raw=/\.(?:h264|h265|hevc|avc)$/i.test(file.name||'');
  let data;
  try {
    core.ffprobe('-v','error','-protocol_whitelist','file',...(avi||raw||webm?['-count_packets']:[]),'-show_entries',
      'stream=index,codec_type,codec_name,width,height,nb_frames,nb_read_packets,avg_frame_rate,r_frame_rate,bit_rate,duration,color_transfer,channels,profile:stream_disposition=attached_pic:stream_side_data=rotation:format=duration:format_tags=comment',
      '-of','json','-o','/probe.json',input);
    data=JSON.parse(FS.readFile('/probe.json',{encoding:'utf8'}));
  } catch { throw new Error(badInput); }
  finally { core.reset(); }
  const video=data.streams?.find(s=>s.codec_type==='video'&&!s.disposition?.attached_pic);
  const audio=data.streams?.find(s=>s.codec_type==='audio');
  check(video?.width && video.height,badInput);
  check(!/^(SakuraFPS|Patched by Compressbase)$/i.test(data.format?.tags?.comment?.trim()),premade);
  const fps=rate(video.avg_frame_rate)||rate(video.r_frame_rate);
  const count=Number(video.nb_frames && !avi?video.nb_frames:video.nb_read_packets);
  const duration=Number(video.duration)||Number(data.format?.duration)||count/fps;
  check(fps>0 && Number.isFinite(duration) && duration>0,badInput);
  const rotation=video.side_data_list?.find(s=>s.rotation!=null)?.rotation||0;
  const swap=Math.abs(rotation)%180===90;
  const width=swap?video.height:video.width,height=swap?video.width:video.height;
  const bitrate=Number(video.bit_rate)||Math.max(1,file.size*8/duration-(Number(audio?.bit_rate)||0));
  const optimize=optimizationFor({width,height,fps,total:bitrate*duration/8,ticks:duration,scale:1});
  const frames=count||Math.round(duration*fps);
  const info={size:file.size,duration,width,height,rotation,frames,fps,variable:false,notice:'',
    codec:(video.codec_name||'Unknown').toUpperCase(),audio:audio?.codec_name?.toUpperCase()||'None',
    obxProblem:'',optimize,converted:true};
  return {video,audio,info,count};
}

export async function inspectFormat(file) {
  const {info}=await analyze(await engine(file),file);
  return info;
}

function filters(video) {
  const filters=[];
  // Convert PQ/HLG to SDR before reducing bit depth. Preserve picture size
  // and pad an odd edge by at most one pixel for the 4:2:0 output.
  if(['smpte2084','arib-std-b67'].includes(video.color_transfer)) {
    filters.push('zscale=pin=bt2020:min=bt2020nc:t=linear:npl=100',
      'format=gbrpf32le','zscale=p=bt709','tonemap=tonemap=hable:desat=2',
      'zscale=t=bt709:m=bt709:r=limited');
  }
  filters.push('pad=ceil(iw/2)*2:ceil(ih/2)*2','format=yuv420p');
  return filters.join(',');
}

export async function convertFormat(file,mode,status,signal,knownPlan,nativeOptimize) {
  status('Opening the local video converter…',0.01);
  const core=await engine(file);
  const {video,audio,info,count}=await analyze(core,file);
  const plan=knownPlan||info.optimize;
  const reduce=mode==='optimize'&&!plan.skip;
  const copyAudio=audio?.codec_name==='aac' && audio.profile==='LC' && audio.channels<=2;
  // For MOV, MKV, WebM or non-AAC audio, remux the video without encoding
  // and let WebCodecs process it. Keep the temporary copy within budget.
  const remuxFirst=reduce && !knownPlan && nativeOptimize && file.size<maxBytes*0.65 &&
    typeof VideoEncoder==='function' && typeof VideoDecoder==='function' &&
    ['h264','hevc','vp9','av1'].includes(video.codec_name) &&
    !['smpte2084','arib-std-b67'].includes(video.color_transfer);
  let copy=remuxFirst||(!reduce && copyCodecs.has(video.codec_name));
  let bitrate=reduce?Math.min(9400000,plan.bitrate):Math.min(30e6,Math.max(250000,plan.sourceBitrate));
  check(video.width*video.height<=4096*2304 && info.fps<=240,memory);
  let last=0;
  core.setProgress(({time})=>{
    const ratio=Math.max(0,Math.min(1,time/1e6/info.duration));
    if(ratio-last>=0.005) {
      last=ratio;
      status(copy?'Converting to MP4…':'Encoding H.264 on this device…',0.04+ratio*(copy&&remuxFirst?0.06:0.75));
    }
  });
  for(let attempt=0;attempt<3;attempt++) {
    signal?.throwIfAborted();
    const estimate=(bitrate+(copyAudio?Number(audio.bit_rate)||192000:192000))*info.duration/8;
    check(estimate<maxBytes,memory);
    status(copy?'Converting to MP4…':'Encoding H.264 on this device…',0.04+last*0.75);
    const args=['-hide_banner','-v','error','-xerror','-protocol_whitelist','file','-threads','1','-i',input];
    if(!audio) args.push('-f','lavfi','-t',String(info.duration),'-i','anullsrc=r=48000:cl=stereo');
    args.push('-map','0:'+video.index,'-map',audio?'0:'+audio.index:'1:a:0','-map_metadata','-1','-map_chapters','-1');
    if(copy) {
      args.push('-c:v','copy');
      if(video.codec_name==='hevc') args.push('-tag:v','hvc1');
    } else {
      args.push('-vf',filters(video),'-c:v','libx264','-threads','1','-preset',reduce?'ultrafast':'veryfast',
        '-b:v',String(Math.floor(bitrate)),'-maxrate',String(Math.floor(bitrate)),
        '-bufsize',String(Math.floor(bitrate*1.5)),'-enc_time_base','-1','-fps_mode','passthrough');
    }
    if(copyAudio) args.push('-c:a','copy');
    else args.push('-c:a','aac','-profile:a','aac_low','-ac','2','-ar','48000','-b:a','192k');
    args.push('-fs',String(maxBytes),'/out.mp4');
    let bytes;
    try {
      const code=core.exec(...args);
      check(code===0,failed);
      bytes=core.FS.readFile('/out.mp4');
    } catch(e) {
      if(copy) {copy=false;continue;}
      throw new Error(e instanceof RangeError?memory:failed);
    } finally {
      try {core.FS.unlink('/out.mp4');} catch {}
      core.reset();
    }
    check(bytes.length<maxBytes,memory);
    const m=await openInput(new Blob([bytes],{type:'video/mp4'}));
    const v=m.video;
    check(Math.abs(v.displayWidth-info.width)<=1 && Math.abs(v.displayHeight-info.height)<=1,
      'The decoder changed the expected frame geometry.');
    if(count) check(v.n===count,'The decoder returned an incomplete frame sequence.');
    check(Math.abs(v.ticks/v.scale-info.duration)<Math.max(0.5,2/info.fps,info.duration*0.02),failed);
    if(copy && remuxFirst) {
      const fast=await nativeOptimize(m,(text,p)=>status(text,0.1+p*0.85),signal);
      if(fast) return {input:fast,before:info,encoded:fast!==m};
      copy=false;
      last=0;
      continue;
    }
    const measured=optimizationFor(v).sourceBitrate;
    if(reduce && (measured>10e6 || measured>=plan.sourceBitrate)) {
      bitrate=Math.floor(bitrate*plan.bitrate*0.90/measured);
      continue;
    }
    return {input:m,before:info,encoded:!copy};
  }
  throw new Error('This encoder could not reduce the video bitrate safely. Try SakuraFPS.');
}

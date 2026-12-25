import {spawn} from 'node:child_process';
import {createInterface} from 'node:readline';
import {join,resolve} from 'node:path';
import {statSync,unlinkSync} from 'node:fs';
const here=import.meta.dirname;
export function run(job,limits){
  const args=[job.mode,limits.bytes,limits.seconds,limits.edge,limits.pixels,job.webm?'webm':'mp4'].map(String);
  let program=process.execPath;
  const runtime=['--max-old-space-size=512','--permission','--allow-fs-read=.','--allow-fs-write=result'];
  let options=[...runtime,'--allow-fs-read='+resolve(here,'../js'),'--allow-fs-read='+resolve(here,'../vendor'),
    '--allow-fs-read='+join(here,'worker.mjs'),join(here,'worker.mjs'),...args];
  if(limits.prod){
    // Empty mount namespace. No host network, credentials, API code, other jobs
    // or writable files outside this one job. Requires distro Node under /usr.
    program='/usr/bin/prlimit';
    options=['--cpu='+limits.cpu,'--fsize='+limits.bytes,'--nofile=128','--','/usr/bin/bwrap',
      '--unshare-all','--die-with-parent','--new-session','--clearenv','--ro-bind','/usr','/usr',
      '--symlink','usr/lib','/lib','--symlink','usr/lib64','/lib64','--dev','/dev','--proc','/proc',
      '--ro-bind',resolve(here,'../js'),'/app/js','--ro-bind',resolve(here,'../vendor'),'/app/vendor',
      '--ro-bind',join(here,'worker.mjs'),'/app/api/worker.mjs','--bind',job.dir,'/job','--chdir','/job',
      '/usr/bin/node',...runtime,'--allow-fs-read=/app','/app/api/worker.mjs',...args];
  }
  return new Promise(resolveJob=>{
    const child=job.child=spawn(program,options,{cwd:job.dir,windowsHide:true,stdio:['ignore','pipe','ignore'],
      env:process.platform==='win32'?{SystemRoot:process.env.SystemRoot}:{}});
    const kill=()=>child.kill('SIGKILL');
    const timer=setTimeout(kill,limits.wall*1000);
    let result,error='worker_failed';
    child.on('error',()=>{error='worker_failed'});
    createInterface({input:child.stdout}).on('line',line=>{
      try{
        const m=JSON.parse(line);
        if(m.error==='invalid_media')error=m.error;
        if(m.stage==='inspect'||m.stage==='prepare'){job.stage=m.stage;job.progress=m.progress??null}
        if(m.result)result=m.result;
      }catch{kill()}
    });
    child.once('close',code=>{
      clearTimeout(timer);job.child=null;
      try{
        if(code===0&&result?.size>0&&result.size<=limits.bytes&&statSync(join(job.dir,'result')).size===result.size){
          unlinkSync(join(job.dir,'input'));
          return resolveJob({result});
        }
      }catch{}
      resolveJob({error});
    });
  });
}

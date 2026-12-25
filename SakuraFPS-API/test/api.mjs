import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {execFileSync,spawnSync} from 'node:child_process';
import {mkdtempSync,readFileSync,readdirSync,rmSync,mkdirSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {setTimeout as pause} from 'node:timers/promises';
import {start,pairCode} from '../server.mjs';
import {hash,origin} from '../build.mjs';
import {parse} from '../../js/mp4.js';
import {optimizationFor} from '../../js/budget.js';

const dir=mkdtempSync(join(tmpdir(),'sakura-api-'));
const src=new URL('../../sample/test-60fps.mp4',import.meta.url);
const input=readFileSync(src);
assert.equal(hash(input),'d659b1d0446c43eb219f3c7b763031a671fbc5af11ce615c605782bb8ff55ec8');
const expected='fefe14abf018b3fa9403828cebcfee62e522892f80d86b15b9a5f03924bd92c4';
for(const url of [undefined,'http://127.0.0.1','https://api.example.com','https://yourdomain.com','https://api.invalid','https://a.test/x'])assert.throws(()=>origin(url,true));
const high=join(dir,'above.mp4');
const ff=['-nostdin','-loglevel','error','-xerror'];
execFileSync('ffmpeg',[...ff,'-i',fileURLToPath(src),'-vf','scale=720:1280:flags=lanczos','-c:v','libx264','-pix_fmt','yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-color_range','tv','-preset','ultrafast','-crf','8','-threads','2','-g','60','-c:a','copy',high]);
const big=readFileSync(high);
let svc;
try{
  const boot=async options=>{svc=await start({dir,port:0,options})};
  const call=async (path,token='',method='GET',body,headers={})=>fetch(svc.origin+'/api/v1/'+path,{
    method,body,headers:{Authorization:'Bearer '+token,...headers},signal:AbortSignal.timeout(10000)});
  const post=(path,auth,body,headers)=>call(path,auth,'POST',JSON.stringify(body),{'Content-Type':'application/json',...headers});
  const pair=async()=>{
    const code=pairCode(dir),r=await post('pair','',{code});assert.equal(r.status,201);
    assert.equal((await post('pair','',{code})).status,401);return (await r.json()).token;
  };
  const create=(mode,n,key=randomUUID())=>post('jobs',auth,{mode,bytes:n,mediaType:'video/mp4'},{'Idempotency-Key':key});
  const cancel=async p=>assert.equal((await call(p,auth,'DELETE')).status,200);
  const upload=async(bytes,mode='obx')=>{
    const key=randomUUID(),first=await create(mode,bytes.length,key);
    assert.equal(first.status,201);
    const j=await first.json(),path='jobs/'+j.jobId;
    assert.equal((await (await create(mode,bytes.length,key)).json()).jobId,j.jobId);
    assert.equal((await create(mode,bytes.length+1,key)).status,409);
    const put=()=>call(path+'/input',auth,'PUT',bytes,{'content-type':'application/octet-stream'});
    assert.equal((await put()).status,200);assert.equal((await put()).status,409);
    return path;
  };
  const poll=async p=>{
    for(let i=0;i<600;i++){
      const j=await (await call(p,auth)).json();
      if(['ready','failed'].includes(j.state))return j;
      await pause(200);
    }
    throw Error('timeout');
  };
  const processJob=async p=>{
    const request=()=>call(p+'/process',auth,'POST');
    for(const r of await Promise.all([request(),request()]))assert.equal(r.status,202);
  };
  await boot();
  let auth=await pair(),other=await pair();
  assert.equal((await call('jobs')).status,401);
  assert.equal((await create('other',128)).status,400);
  assert.equal((await create('obx',134217729)).status,413);
  let p=await upload(input);
  for(const [op,verb] of [['','GET'],['/input','PUT'],['/process','POST'],['/result','GET']])
    assert.equal((await call(p+op,other,verb)).status,404);
  await call(p,other,'DELETE');assert.equal((await call(p,auth)).status,200);
  await cancel(p);await cancel(p);
  assert.equal((await call(p,auth)).status,404);
  console.log('PASS owner isolation, one-time pairing, mode, size, idempotency, cancel');
  let patched;
  for(const bytes of [input,big])for(const mode of ['obx','optimize']){
    const path=await upload(bytes,mode);
    await processJob(path);
    const state=await poll(path);
    assert.equal(state.state,'ready',JSON.stringify(state));
    const result=await call(path+'/result',auth);
    assert.equal(result.headers.get('cache-control'),'no-store');assert.equal(result.headers.get('content-type'),'video/mp4');
    const output=Buffer.from(await result.arrayBuffer());
    assert.equal(hash(output),state.result.sha256);
    if(bytes===input){assert.equal(hash(output),expected);patched=output}
    // Receiving the last byte can precede the server's pipeline close on
    // Windows. A second GET must be refused immediately and soon be gone.
    let repeat=await call(path+'/result',auth);
    for(let i=0;i<20&&repeat.status===409;i++){
      await repeat.text();
      await pause(40);
      repeat=await call(path+'/result',auth);
    }
    assert.equal(repeat.status,404);
    const [before,after]=await Promise.all([bytes,output].map(x=>parse(new Blob([x]))));
    const packets=(b,t)=>Array.from(t.pos,(pos,i)=>hash(b.subarray(pos,pos+t.size[i])));
    const diff=(a,b)=>a.flatMap((v,i)=>v===b[i]?[]:[i+1]);
    const audio=diff(packets(bytes,before.audio[0]),packets(output,after.audio[0]));
    assert.equal(before.audio[0].n,76);assert.deepEqual(audio,[73,74,75,76]);
    const encode=bytes===big&&mode==='optimize';
    assert.equal(state.result.encoded,encode);assert.equal(after.video.n,96);assert.equal(after.video.fps,60);
    const rate=v=>optimizationFor(v).sourceBitrate;
    if(encode){
      assert(rate(after.video)<=1e7&&rate(after.video)<rate(before.video));
      assert.deepEqual(Array.from(after.video.display),Array.from(before.video.display));
    }else assert.deepEqual(packets(output,after.video),packets(bytes,before.video));
    console.log('PASS',mode,rate(before.video),'->',rate(after.video),hash(output),'AAC diff',audio);
  }
  for(const bytes of [input,patched]){
    const seekable=join(dir,'audio-check.mp4');writeFileSync(seekable,bytes);
    const r=spawnSync('ffmpeg',[...ff,'-i',seekable,'-map','0:a:0','-f','null','-']);
    if(bytes===input)assert.equal(r.status,0);
    console.log('AAC decode',bytes===input?'source':'processed',r.status,r.stderr.toString().slice(0,240));
  }
  for(const bytes of [Buffer.from('<html>error</html>'),patched]){
    const path=await upload(bytes);await processJob(path);assert.equal((await poll(path)).state,'failed');await cancel(path);
  }
  p=await upload(big,'optimize');await processJob(p);
  const running=svc.jobs.get(p.slice(5));assert(running.child);running.child.kill('SIGKILL');
  assert.equal((await poll(p)).error,'worker_failed');await cancel(p);
  p=await upload(big,'optimize');await processJob(p);await cancel(p);
  assert.equal((await call(p,auth)).status,404);
  p=await upload(input);await processJob(p);assert.equal((await poll(p)).state,'ready');await cancel(p);
  console.log('PASS malformed input, repeat protection, worker death, cancellation, fresh worker');
  await svc.close();
  const stale=join(dir,'job-'+randomUUID());mkdirSync(stale);writeFileSync(join(stale,'partial'),'partial');
  await boot({jobs:1,seconds:1});auth=await pair();
  const limited=await upload(input);
  assert.equal((await create('obx',1024)).status,429);
  await processJob(limited);
  assert.equal((await poll(limited)).error,'invalid_media');await cancel(limited);
  const partial=await (await create('obx',16)).json();
  const mismatched=await call('jobs/'+partial.jobId+'/input',auth,'PUT',input,{'content-type':'application/octet-stream'});
  assert.equal(mismatched.status,413);await cancel('jobs/'+partial.jobId);
  console.log('PASS queue saturation, duration and actual body length');
  await svc.close();
  await boot({ttl:200});auth=await pair();
  assert(!readdirSync(dir).some(name=>name.startsWith('job-')));
  const short=await (await create('obx',100)).json();
  await pause(300);assert.equal((await call('jobs/'+short.jobId,auth)).status,410);
  console.log('PASS crash cleanup, expiry, production origin validation');
}finally{await svc?.close();rmSync(dir,{recursive:true,force:true,maxRetries:5})}

import {createServer} from 'node:http';
import {randomUUID,randomBytes} from 'node:crypto';
import {mkdirSync,readdirSync,rmSync,readFileSync,unlinkSync,createReadStream,createWriteStream,statfsSync,existsSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {pipeline} from 'node:stream/promises';
import {Transform} from 'node:stream';
import {once} from 'node:events';
import {verifyEngine,hash} from './build.mjs';
import {dataDir,privateDir,pairCode,limits} from './config.mjs';
import {run} from './queue.mjs';
export {pairCode};
const fail=(status,error='bad_request')=>{throw Object.assign(Error(),{status,error})};
const expect=(ok,status=400,reason)=>{if(!ok)fail(status,reason)};
async function json(req){
  expect(req.headers['content-type']==='application/json'&&+req.headers['content-length']<=1024);
  const chunks=[];for await(const chunk of req)chunks.push(chunk);
  try{return JSON.parse(Buffer.concat(chunks))}catch{fail(400)}
}
const view=j=>({jobId:j.id,mode:j.mode,state:j.state,expires:j.expires,stage:j.stage,progress:j.progress,error:j.error,result:j.result});
const owned=/^job-[a-f0-9-]{36}$/;
export async function start({dir=dataDir,port,options={}}={}){
  verifyEngine();privateDir(dir);
  const config={...limits(),...options};
  const jobs=new Map(),sessions=new Map(),requests=new Map(),rates=new Map(),queue=[];
  let running=false,closing=false;
  function wipe(j){
    try{rmSync(j.dir,{recursive:true,force:true})}catch{/* retry in sweep */}
  }
  function discard(j){
    jobs.delete(j.id);j.canceled=true;
    j.child?.kill('SIGKILL');j.stream?.destroy();wipe(j);
  }
  function sweep(){
    const now=Date.now();
    for(const j of jobs.values())if(j.expires<=now)discard(j);
    for(const map of [sessions,requests,rates])for(const [k,v] of map)if(v.expires<=now)map.delete(k);
    for(const name of readdirSync(dir)){
      try{
        if(owned.test(name)){
          const j=jobs.get(name.slice(4));
          if(!j||j.state==='failed')wipe({dir:join(dir,name)});
        }else if(/^pair-[a-f0-9]{64}$/.test(name)&&Number(readFileSync(join(dir,name)))<=now)unlinkSync(join(dir,name));
      }catch{}
    }
  }
  function rate(key,max){
    const now=Date.now();
    let v=rates.get(key);
    if(!v||v.expires<=now)rates.set(key,v={count:0,expires:now+60000});
    expect(++v.count<=max,429,'rate');
  }
  async function pump(){
    if(running||closing)return;
    running=true;
    try{
      while(queue.length&&!closing){
        const j=queue.shift();
        if(!jobs.has(j.id)||j.state!=='queued')continue;
        if(j.expires<=Date.now()){discard(j);continue}
        j.state='processing';j.stage='inspect';
        const out=await run(j,config).catch(()=>({error:'worker_failed'}));
        if(j.canceled||out.error)wipe(j);
        if(!j.canceled){
          Object.assign(j,out);j.state=out.result?'ready':'failed';j.stage=j.state;
          j.progress=out.result?1:null;j.expires=Math.min(j.expires,Date.now()+120000);
        }
      }
    }finally{running=false}
  }
  async function handle(req,res){
    const {url,method,headers}=req;
    const send=(code,obj)=>{
      res.writeHead(code,{'Content-Type':'application/json'});res.end(JSON.stringify(obj));
    };
    expect(!closing,503);
    rate('all',800);
    if(url==='/api/v1/pair'&&method==='POST'){
      rate('pair',15);
      const {code}=await json(req);
      expect(typeof code==='string'&&/^[0-9a-f]{48}$/.test(code),401);
      const path=join(dir,'pair-'+hash(code));
      expect(existsSync(path),401);
      const valid=Number(readFileSync(path));unlinkSync(path);expect(valid>Date.now(),401);
      const token=randomBytes(32).toString('hex'),expires=Date.now()+3600000;
      sessions.set(hash(token),{owner:randomUUID(),expires});
      return send(201,{token,expires});
    }
    const bearer=/^Bearer ([a-f0-9]{64})$/.exec(headers.authorization||'');
    const session=bearer&&sessions.get(hash(bearer[1]));
    expect(session?.expires>Date.now(),401,'pair');
    const {owner}=session;rate(owner,200);
    if(url==='/api/v1/jobs'&&method==='POST'){
      const key=headers['idempotency-key'];
      expect(/^[0-9a-f-]{36}$/.test(key));
      const {mode,bytes,mediaType}=await json(req);
      expect(['obx','optimize'].includes(mode)&&Number.isSafeInteger(bytes)&&bytes>0);
      expect(bytes<=config.bytes,413,'size');
      expect(typeof mediaType==='string'&&/^(video\/[a-z0-9.+-]{1,40}|application\/octet-stream)$/i.test(mediaType));
      const signature=JSON.stringify([mode,bytes,mediaType]),index=owner+':'+key;
      const prior=requests.get(index);
      if(prior){
        expect(prior.signature===signature,409);
        const original=jobs.get(prior.id);
        expect(original&&original.expires>Date.now(),410);return send(200,view(original));
      }
      rate('create:'+owner,12);
      expect(jobs.size<config.jobs&&[...jobs.values()].filter(j=>j.owner===owner).length<2,429,'queue');
      const fs=statfsSync(dir);
      expect((jobs.size+1)*config.bytes*2<=config.disk&&fs.bavail*fs.bsize>config.bytes*2*(jobs.size+1)+67108864,503,'disk');
      expect(session.expires-Date.now()>30000,401);
      const id=randomUUID(),path=join(dir,'job-'+id);
      mkdirSync(path,{mode:0o700});
      const j={id,dir:path,owner,mode,bytes,webm:mediaType.toLowerCase()==='video/webm',state:'created',expires:Math.min(Date.now()+config.ttl,session.expires)};
      jobs.set(id,j);requests.set(index,{signature,id,expires:session.expires});
      return send(201,view(j));
    }
    const path=/^\/api\/v1\/jobs\/([a-f0-9-]{36})(?:\/(input|process|result))?$/.exec(url);
    expect(path,404);
    const [,id,action]=path,j=jobs.get(id);
    if(method==='DELETE'&&!action){
      if(j?.owner===owner)discard(j);
      return send(200,{canceled:true});
    }
    expect(j&&j.owner===owner,404);
    if(Date.now()>=j.expires){discard(j);fail(410)}
    if(!action&&method==='GET')return send(200,view(j));
    if(action==='input'&&method==='PUT'){
      expect(j.state==='created',409);
      expect(headers['content-type']==='application/octet-stream'&&Number(headers['content-length'])===j.bytes&&!headers['content-encoding'],413);
      j.state='uploading';
      let length=0;
      const count=new Transform({transform(chunk,_,next){
        length+=chunk.length;
        if(length>j.bytes||j.canceled)return next(Error());
        next(null,chunk);
      }});
      const stream=j.stream=createWriteStream(join(j.dir,'input'),{flags:'wx',mode:0o600});
      try{
        await pipeline(req,count,stream,{signal:AbortSignal.timeout(120000)});
        expect(length===j.bytes&&!j.canceled&&Date.now()<j.expires);
        j.state='uploaded';return send(200,view(j));
      }catch{discard(j);fail(400)}
      finally{j.stream=null}
    }
    if(action==='process'&&method==='POST'){
      expect(['uploaded','queued','processing','ready','failed'].includes(j.state),409);
      if(j.state==='uploaded'){j.state='queued';queue.push(j);setImmediate(pump)}
      return send(202,view(j));
    }
    if(action==='result'&&method==='GET'){
      expect(j.state==='ready'&&j.result,409);
      j.state='transferring';
      res.writeHead(200,{'Content-Type':'video/mp4','Content-Length':j.result.size,'X-Job-Id':id,'X-Mode':j.mode});
      j.stream=createReadStream(join(j.dir,'result'));
      try{await pipeline(j.stream,res,{signal:AbortSignal.timeout(120000)})}
      finally{discard(j)}
      return;
    }
    fail(404);
  }
  const server=createServer({requestTimeout:125000,headersTimeout:10000,maxHeaderSize:8192},(req,res)=>{
    res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');
    handle(req,res).catch(e=>{
      if(res.headersSent||res.destroyed)return res.destroy();
      if([429,503].includes(e.status))res.setHeader('Retry-After','5');
      res.writeHead(e.status||500,{'Content-Type':'application/json'});res.end(JSON.stringify({error:e.error||'request_failed'}));
    });
  });
  server.maxConnections=48;server.setTimeout(130000);
  server.listen(port??config.port,'127.0.0.1');await once(server,'listening');
  // This backend uses one process per private store. Fail closed on restart.
  sweep();const timer=setInterval(sweep,10000);timer.unref();
  return {dir,origin:'http://127.0.0.1:'+server.address().port,jobs,close:async()=>{
    closing=true;clearInterval(timer);
    for(const job of jobs.values())discard(job);
    server.closeAllConnections();await new Promise(done=>server.close(done));
  }};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  if(process.argv.includes('--production')&&process.env.NODE_ENV!=='production')throw Error('Production configuration required');
  const service=await start();console.log('SakuraFPS API listening on',service.origin);
  for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>service.close());
}

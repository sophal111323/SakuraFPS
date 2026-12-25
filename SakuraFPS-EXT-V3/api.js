import {api} from './config.js';
import {parse,describe,patchComment} from './js/mp4.js';
const base=api+'/api/v1/jobs',cap=128*1024*1024;
export const pause=ms=>new Promise(r=>setTimeout(r,ms));
const check=(ok,reason='invalid')=>{if(!ok)throw Error(reason)};
const hex=bytes=>Array.from(new Uint8Array(bytes),x=>x.toString(16).padStart(2,'0')).join('');
/** @typedef {{jobId:string,mode:'obx'|'optimize',state:string,stage:string,progress:number,expires:number,result?:object}} Job */
export class Client{
  constructor(auth,stage){
    this.headers={Authorization:'Bearer '+auth.token};
    this.controller=new AbortController();this.stage=stage;
    this.signal=this.controller.signal;
  }
  dispose(){
    this.controller.abort();
    if(!this.url||this.deleted)return;
    this.deleted=true;
    fetch(this.url,{method:'DELETE',keepalive:true,credentials:'omit',redirect:'error',headers:this.headers}).catch(()=>{});
  }
  async request(url,init={},ms=12000){
    for(let i=0;i<3;i++){
      this.signal.throwIfAborted();
      const signal=AbortSignal.any([this.signal,AbortSignal.timeout(ms)]);
      const r=await fetch(url,{cache:'no-store',credentials:'omit',redirect:'error',signal,...init,
        headers:{...this.headers,...init.headers}}).catch(()=>null);
      if(r?.ok)return r;
      if(r&&![429,502,503,504].includes(r.status))throw Error(({401:'pair',403:'pair',410:'expired',413:'size'})[r.status]||'backend');
      if(i===2)throw Error('backend');
      const after=r?.headers.get('Retry-After');
      const delay=after?(Number.isFinite(+after)?Number(after)*1000:Date.parse(after)-Date.now()):0;
      check(Number.isFinite(delay)&&delay<=30000,'backend');
      await pause(Math.max(400*2**i,delay));
    }
  }
  upload(file){
    return new Promise((resolve,reject)=>{
      const xhr=new XMLHttpRequest(),signal=this.signal;
      signal.throwIfAborted();
      xhr.open('PUT',this.url+'/input');
      xhr.timeout=120000;
      xhr.setRequestHeader('Authorization',this.headers.Authorization);
      xhr.setRequestHeader('Content-Type','application/octet-stream');
      xhr.upload.onprogress=e=>this.stage('upload',e.lengthComputable?e.loaded/e.total:null);
      signal.addEventListener('abort',()=>xhr.abort(),{once:true});
      xhr.onerror=xhr.ontimeout=xhr.onabort=()=>reject(Error('backend'));
      xhr.onload=()=>xhr.status>=200&&xhr.status<300&&xhr.responseURL===this.url+'/input'?resolve():reject(Error([401,403].includes(xhr.status)?'pair':xhr.status===413?'size':'backend'));
      xhr.send(file);
    });
  }
  /** @param {File} file @param {'obx'|'optimize'} mode @returns {Promise<Blob>} */
  async process(file,mode){
    check(file.size>0&&file.size<=cap,'size');
    this.stage('create');
    const init=await this.request(base,{method:'POST',headers:{'Content-Type':'application/json','Idempotency-Key':crypto.randomUUID()},
      body:JSON.stringify({mode,bytes:file.size,mediaType:file.type||'application/octet-stream'})});
    const job=await init.json();
    check(/^[0-9a-f-]{36}$/.test(job.jobId)&&job.mode===mode&&job.expires>Date.now()&&job.state==='created');
    this.url=base+'/'+job.jobId;
    if(this.signal.aborted){this.dispose();throw Error('expired')}
    this.stage('upload',0);await this.upload(file);
    this.stage('queued');
    const started=await this.request(this.url+'/process',{method:'POST'});
    check(started.status===202);
    for(;;){
      this.signal.throwIfAborted();
      check(Date.now()<job.expires,'expired');
      /** @type {Job} */
      const j=await (await this.request(this.url)).json();
      check(j.jobId===job.jobId&&j.mode===mode&&j.expires<=job.expires&&j.expires>Date.now());
      if(j.state==='ready')return this.download(j,file);
      if(j.state==='failed')throw Error(j.error==='invalid_media'?'media':'worker');
      check(['queued','processing'].includes(j.state));
      this.stage(j.state==='queued'?'queued':j.stage==='inspect'?'inspect':'processing',j.progress);
      await pause(750);
    }
  }
  async download(j,source){
    const meta=j.result;
    check(Number.isSafeInteger(meta?.size)&&meta.size>0&&meta.size<=cap&&/^[a-f0-9]{64}$/.test(meta.sha256));
    this.stage('download',0);
    const r=await this.request(this.url+'/result',{},120000);
    check(r.status===200&&r.headers.get('Content-Type')==='video/mp4'&&Number(r.headers.get('Content-Length'))===meta.size&&
      r.headers.get('X-Job-Id')===j.jobId&&r.headers.get('X-Mode')===j.mode);
    const bytes=new Uint8Array(meta.size),reader=r.body.getReader();let n=0;
    for(;;){
      const {value,done}=await reader.read();if(done)break;
      check(n+value.length<=bytes.length);bytes.set(value,n);n+=value.length;
      this.stage('download',n/bytes.length);
    }
    this.stage('verify');check(n===meta.size);
    check(hex(await crypto.subtle.digest('SHA-256',bytes))===meta.sha256);
    if(source.size===n)check(hex(await crypto.subtle.digest('SHA-256',await source.arrayBuffer()))!==meta.sha256);
    const blob=new Blob([bytes],{type:'video/mp4'}),movie=await parse(blob),info=describe(movie);
    check(movie.comment===patchComment&&movie.audio[0]?.compatible&&movie.audio[0].n>4);
    for(const k of ['frames','duration','fps','width','height','size'])check(Number.isFinite(info[k])&&info[k]>0&&info[k]===meta[k]);
    check(info.rotation===meta.rotation&&info.codec===meta.codec);
    this.signal.throwIfAborted();return blob;
  }
}

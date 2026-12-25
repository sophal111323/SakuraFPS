import {join,resolve,sep} from 'node:path';
import {homedir} from 'node:os';
import {mkdirSync,writeFileSync,statSync} from 'node:fs';
import {randomBytes} from 'node:crypto';
import assert from 'node:assert/strict';
import {origin,hash} from './build.mjs';
export const dataDir=resolve(process.env.DATA_DIR||join(homedir(),'.sakurafps-v3'));
export function privateDir(dir){
  const root=resolve(import.meta.dirname,'..');
  assert(!resolve(dir).startsWith(root+sep)&&resolve(dir)!==root,'Storage must be outside the website');
  mkdirSync(dir,{recursive:true,mode:0o700});
  if(process.platform!=='win32')assert((statSync(dir).mode&0o077)===0,'Storage must be private');
}
export function pairCode(dir=dataDir){
  privateDir(dir);
  const code=randomBytes(24).toString('hex');
  writeFileSync(join(dir,'pair-'+hash(code)),String(Date.now()+300000),{flag:'wx',mode:0o600});
  return code;
}
export function limits(){
  const prod=process.env.NODE_ENV==='production';
  if(prod){
    origin(process.env.API_ORIGIN,true);
    assert(process.platform==='linux'&&process.getuid()>0&&process.env.DATA_DIR,'Use the unprivileged Linux service');
  }
  function setting(key,def,max){
    const n=Number(process.env[key]??def);assert(Number.isSafeInteger(n)&&n>0&&n<=max,key);return n;
  }
  return {prod,port:setting('PORT',8787,65535),bytes:setting('MAX_MIB',128,128)*1048576,
    seconds:setting('MAX_SECONDS',180,600),edge:setting('MAX_EDGE',4096,8192),pixels:setting('MAX_PIXELS',8847360,33554432),
    jobs:setting('MAX_JOBS',4,10),wall:setting('WORKER_TIMEOUT',180,420),cpu:setting('CPU_SECONDS',150,400),
    ttl:setting('JOB_SECONDS',600,900)*1000,disk:setting('DISK_MIB',1152,8192)*1048576};
}

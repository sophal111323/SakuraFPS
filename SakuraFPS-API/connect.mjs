import {createInterface} from 'node:readline/promises';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import {start,pairCode} from './server.mjs';
import {dataDir} from './config.mjs';

// Reuse a running service. Never send the pairing code in the readiness check.
export async function ensureLocal(port=8787,dir=dataDir){
  let response;
  try{
    response=await fetch('http://127.0.0.1:'+port+'/api/v1/jobs',{
      redirect:'error',signal:AbortSignal.timeout(3000)
    });
  }catch(e){
    if(e.cause?.code!=='ECONNREFUSED')throw e;
    return start({dir,port});
  }
  if(response.status!==401||(await response.json()).error!=='pair'){
    throw Error('Another program is using the SakuraFPS port.');
  }
  return null;
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  if(!process.stdin.isTTY||!process.stdout.isTTY)throw Error('Use an interactive terminal.');
  if(process.env.NODE_ENV==='production'||Number(process.env.PORT||8787)!==8787)throw Error('Local port 8787 only.');
  const service=await ensureLocal();
  console.log(service?'API started. Keep this window open while using SakuraFPS.':'SakuraFPS API is already running.');
  const terminal=createInterface({input:process.stdin,output:process.stdout});
  try{
    for(;;){
      console.log('\nPaste this one-time code in the SakuraFPS extension popup within 5 minutes.\n');
      console.log(pairCode());
      const answer=await terminal.question('\nEnter for a new code, or Q to '+(service?'stop this API':'close this window')+': ');
      if(answer.trim().toLowerCase()==='q')break;
    }
  }finally{
    terminal.close();
    await service?.close();
  }
}

import {inspectFile,prepareFile} from './processor.js';

self.onmessage=async ({data:task})=>{
  try {
    const progress=(text,fraction)=>self.postMessage({type:'progress',text,fraction});
    const result=task.kind==='inspect'?await inspectFile(task.file):
      await prepareFile(task.file,task.mode,task.options,progress);
    self.postMessage({type:'done',result});
  } catch(e) {
    const message=e instanceof RangeError?'The file is truncated or too large for available memory. Try a shorter MP4.':
      e?.name==='QuotaExceededError'?'There is not enough local storage or memory. Free some space and retry.':
      (e?.message||'Local processing failed. Try a shorter MP4.');
    self.postMessage({type:'error',message});
  }
};

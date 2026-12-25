// Same canonical engine and task contract, without the Studio-only inspection
// preview Blob. This entry point also works if the primary worker entry fails.
import {inspectFile,prepareFile} from './js/processor.js';

self.onmessage=async({data:task})=>{
  try {
    const progress=(text,fraction)=>self.postMessage({type:'progress',text,fraction});
    const result=task.kind==='inspect'?await inspectFile(task.file):
      await prepareFile(task.file,task.mode,task.options,progress);
    if(task.kind==='inspect') delete result.preview;
    self.postMessage({type:'done',result});
  } catch(e){
    const message=e.name==='DataCloneError'?'transferError':
      e instanceof RangeError?'The file is truncated or too large for available memory. Try a shorter MP4.':
      e.message||'Local processing failed. Try a shorter MP4.';
    self.postMessage({type:'error',message});
  }
};

import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {budgetFor,optimizationFor} from '../js/budget.js';
import {inspectFile,prepareFile} from '../js/processor.js';
import {levelRate} from '../js/compress.js';

// A short gap in an otherwise 60 FPS recording must not force a software
// transcode. A real sustained burst still needs the higher encoder level.
const display=Array.from({length:120},(_,i)=>i*1000);
display[1]=150;
const variable={display,n:display.length,scale:60000,fps:60,peak:400,variable:true};
assert.equal(levelRate(variable),60);
assert.equal(levelRate({...variable,display:display.map(t=>Math.round(t/2))}),120);
assert.equal(levelRate({variable:false,peak:30}),30);
console.log('PASS variable frame rate encoder levels');

for(const [w,h,fps,mbps] of [
  [1280,720,30,7],[1280,720,59.94,8],[1920,1080,29.97,8],[1920,1080,60,10],
  [2560,1440,30,10],[3840,2160,60,10]
]) {
  for(const [width,height] of [[w,h],[h,w]]) {
    const v={width,height,fps,ticks:180000,scale:90000,total:8750000};
    const plan=optimizationFor(v);
    assert.equal(plan.bitrate,mbps*1e6);
    assert.equal(plan.sourceBitrate,35e6);
    assert.equal(plan.skip,false);
    for(const delta of [-1,0,1]) {
      assert.equal(optimizationFor({...v,total:plan.bitrate/4+delta}).skip,delta<=0);
    }
    const target=budgetFor({...v,seconds:2,audioBytes:32000,videoBytes:v.total,indexBytes:5000,
      frames:Math.round(fps*2),audioFrames:94,maxBytes:80*1024**2},{bitrate:plan.bitrate});
    assert.equal(target.error,'');
    assert.deepEqual([target.width,target.height,target.bitrate],[width,height,plan.bitrate]);
  }
}
console.log('PASS portrait and landscape bitrate targets and skip thresholds');

// The low-rate path must also work without WebCodecs.
const file=new Blob([readFileSync(new URL('../sample/test-60fps.mp4',import.meta.url))],{type:'video/mp4'});
const info=await inspectFile(file);
assert.equal(info.optimize.skip,true);
const standard=await prepareFile(file,'obx');
const progress=[];
const optimized=await prepareFile(file,'optimize',{},(_,ratio)=>{
  if(Number.isFinite(ratio)) progress.push(ratio);
});
assert.equal(optimized.encoded,false);
assert.equal(optimized.mode,'optimize');
assert.deepEqual(await optimized.file.arrayBuffer(),await standard.file.arrayBuffer());
assert.equal(progress.at(-1),1);
assert.ok(progress.every((n,i)=>!i || n>=progress[i-1]));
await assert.rejects(prepareFile(optimized.file,'optimize'),/second patch/);
await assert.rejects(prepareFile(file,'optimize',{},undefined,AbortSignal.abort()),{name:'AbortError'});
console.log('PASS low-bitrate video, SakuraFPS parity, progress, repeat protection and cancellation');

import {khmer} from './khmer.js';

const preference='SakuraFPS.language';
let language='km';
try {
  if(localStorage.getItem(preference)==='en') language='en';
} catch { /* Storage is optional. */ }

export const localize=(km,en)=>language==='en'?en:km;

// Keep both versions of the current status, without restarting the job or media.
const live=new Map();
export function setCopy(id,km,en=km) {
  const node=document.getElementById(id);
  live.set(node,[km,en]);
  const value=localize(km,en);
  if(node.textContent!==value) node.textContent=value;
}

// The processor uses internal method names and can mention unavailable modes.
const englishMessages=new Map([
  ['OBX needs audio. This clip is silent. Use Prepare for streaming.','This clip is silent. Choose a video with audio for SakuraFPS.'],
  ['OBX needs ordinary mono or stereo AAC-LC as the first audio track.','The first audio track must be mono or stereo AAC-LC.'],
  ['This file already has an OBX comment. Select the original to avoid a second patch.','This file has already been processed. Select the original video.'],
  ['This index is too large for the local OBX method. Use Prepare for streaming.','This index is too large for SakuraFPS. Choose a shorter video.'],
  ['OBX is unavailable. Check the local OBX module or use Prepare for streaming.','SakuraFPS is unavailable. Check the local app files.']
]);
export function workerCopy(text) {
  const en=englishMessages.get(text)??text.replace(/\bOBX\b/g,'SakuraFPS');
  return [khmer(text),en];
}

export function initLanguage(onChange) {
  const button=document.getElementById('language');
  const bindings=[];
  // Translate only the label's own text, preserving icons, counters and controls.
  for(const element of document.querySelectorAll('[data-en]')) {
    const text=Array.from(element.childNodes).find(n=>n.nodeType===Node.TEXT_NODE && n.data.trim());
    const km=text.data;
    bindings.push(()=>{text.data=localize(km,element.dataset.en);});
  }
  for(const [key,attribute] of [['label','aria-label'],['title','title'],['content','content']]) {
    const selector='data-en-'+key;
    for(const element of document.querySelectorAll('['+selector+']')) {
      const km=element.getAttribute(attribute);
      bindings.push(()=>element.setAttribute(attribute,localize(km,element.getAttribute(selector))));
    }
  }
  function apply() {
    document.documentElement.lang=language;
    button.lang=localize('en','km');
    button.querySelector('span').textContent=localize('English','ខ្មែរ');
    button.setAttribute('aria-label',localize('Switch to English','ប្ដូរទៅភាសាខ្មែរ'));
    for(const update of bindings) update();
    for(const [node,copy] of live) node.textContent=localize(...copy);
    onChange();
  }
  button.addEventListener('click',()=>{
    language=localize('en','km');
    try { localStorage.setItem(preference,language); } catch { /* Use this tab only. */ }
    apply();
  });
  apply();
}

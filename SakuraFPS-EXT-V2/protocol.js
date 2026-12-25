export const upload='https://www.tiktok.com/tiktokstudio/upload';
export const studio=chrome.runtime.getURL('studio.html');
export const popup=chrome.runtime.getURL('popup.html');
export const uuid=s=>typeof s==='string'&&/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(s);
const docId=s=>uuid(s)||(typeof s==='string'&&/^[a-f0-9]{32}$/i.test(s));
export const modeOk=m=>m==='obx'||m==='optimize';
export function supported(url) {
  try {
    const u=new URL(url);
    return !u.username&&!u.password&&u.origin==='https://www.tiktok.com'&&/^\/tiktokstudio\/upload\/?$/.test(u.pathname);
  } catch {return false}
}
export const fromPage=s=>s.id===chrome.runtime.id&&s.frameId===0&&s.tab?.id>=0&&docId(s.documentId)&&supported(s.url);

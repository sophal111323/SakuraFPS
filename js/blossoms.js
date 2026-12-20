// Decorative only. No video data or controls are modified.
const field=document.querySelector('.petal-field');
const flowers=document.querySelector('.floral');
const art=document.querySelector('.art');
const job=document.querySelector('#job');
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
const mouse=matchMedia('(hover: hover) and (pointer: fine)');
const narrow=matchMedia('(max-width: 760px)');
const random=(lo,hi)=>lo+Math.random()*(hi-lo);

function scatter() {
  const count=narrow.matches?7:16;
  const petals=document.createDocumentFragment();
  for(let i=0;i<count;i++) {
    const petal=document.createElement('i');
    const duration=random(18,33);
    const size=random(11,29);
    petal.style.left=((i+Math.random())*100/count)+'%';
    petal.style.width=size+'px';
    petal.style.setProperty('--period',duration+'s');
    petal.style.setProperty('--phase',-random(0,duration)+'s');
    petal.style.setProperty('--wind',random(24,84)+'px');
    petal.style.setProperty('--spin',random(5,12)+'s');
    petal.style.opacity=random(.55,.96);
    if(size>25) petal.style.filter='blur(1px)';
    petals.append(petal);
  }
  field.replaceChildren(petals);
}

// Petal planes open around a shared pivot. The stamens sit above the petals.
const bloom=document.querySelector('.rosette');
bloom.querySelectorAll('svg').forEach((petal,n)=>{
  petal.style.setProperty('--angle',n*72+'deg');
  petal.style.setProperty('--cup',(18+n%3*5)+'deg');
});
for(let n=0;n<10;n++) {
  const stamen=document.createElement('b');
  stamen.style.setProperty('--angle',n*36+'deg');
  bloom.append(stamen);
}

const stack=document.querySelector('.film-stack');
const air=document.querySelector('.sakura-air');
let frame=0,last=0,x=0,y=0,vx=0,vy=0,tx=0,ty=0;
function paint() {
  flowers.style.setProperty('--rx',(-y*13)+'deg');
  flowers.style.setProperty('--ry',(x*20)+'deg');
  flowers.style.setProperty('--glint',(50+x*40)+'%');
  stack.style.transform='rotateX('+(9-y*18)+'deg) rotateY('+(-18+x*28)+'deg) rotateZ(-6deg)';
  art.style.transform='translate3d('+(-x*6)+'px,'+(-y*5)+'px,0)';
  field.style.transform='translate3d('+(x*12)+'px,'+(y*7)+'px,0)';
  air.style.transform='translate3d('+(-x*21)+'px,'+(-y*16)+'px,0) rotateY('+x*7+'deg)';
}
// Integrate a damped spring on input, then stop requesting frames at rest.
function spring(now) {
  const dt=Math.min((now-last)/1000,1/30);
  last=now;
  vx+=(175*(tx-x)-23*vx)*dt;
  vy+=(175*(ty-y)-23*vy)*dt;
  x+=vx*dt;
  y+=vy*dt;
  if(Math.abs(tx-x)+Math.abs(ty-y)+Math.abs(vx)+Math.abs(vy)<.002) {
    frame=0;
    vx=vy=0;
    x=tx;
    y=ty;
  } else frame=requestAnimationFrame(spring);
  paint();
}
function aim(a,b) {
  tx=a;
  ty=b;
  if(!frame) {
    last=performance.now();
    frame=requestAnimationFrame(spring);
  }
}
function follow(event) {
  if(event.pointerType==='touch') return;
  aim(2*event.clientX/innerWidth-1,2*event.clientY/innerHeight-1);
}
function center() { aim(0,0); }
function syncMotion() {
  const paused=document.hidden || !job.hidden || reduce.matches;
  document.body.classList.toggle('quiet',paused);
  document.body.classList.toggle('asleep',document.hidden);
  if(!paused && mouse.matches) {
    window.addEventListener('pointermove',follow,{passive:true});
    document.documentElement.addEventListener('pointerleave',center);
  } else {
    window.removeEventListener('pointermove',follow);
    document.documentElement.removeEventListener('pointerleave',center);
    cancelAnimationFrame(frame);
    frame=x=y=vx=vy=tx=ty=0;
    paint();
  }
}
new MutationObserver(syncMotion).observe(job,{attributes:true,attributeFilter:['hidden']});
document.addEventListener('visibilitychange',syncMotion);
reduce.addEventListener('change',syncMotion);
mouse.addEventListener('change',syncMotion);
narrow.addEventListener('change',scatter);
scatter();
syncMotion();

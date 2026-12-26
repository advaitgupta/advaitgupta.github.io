'use strict';
const one = s => document.querySelector(s);
const all = s => [...document.querySelectorAll(s)];
const time = one('#time'), toggle = one('#toggle'), fps = 30000 / 1001;
let interval;
function frame(n) {
  n = 475 + (n - 475 + 16) % 16;
  time.value = n;
  const i = n - 475;
  all('.strip').forEach(p => p.style.backgroundPosition = (i % 4 * 100 / 3) + '% ' + (Math.floor(i / 4) * 100 / 3) + '%');
  one('#clock').textContent = (n / fps).toFixed(2) + ' s';
  one('#cue').textContent = n < 479 ? 'Before the flash' : n === 479 ? 'The marks line up' : n < 487 ? 'Watch the triangle' : 'Both lights are off';
}
function stop() {
  clearInterval(interval);
  interval = null;
  toggle.textContent = 'Play slowly';
}
toggle.onclick = () => {
  if (interval) return stop();
  if (+time.value >= 485) frame(475);
  interval = setInterval(() => frame(+time.value + 1), 12000 / fps);
  toggle.textContent = 'Pause';
};
one('#prev').onclick = () => {stop();frame(+time.value-1)};
one('#next').onclick = () => {stop();frame(+time.value+1)};
time.oninput = () => {stop();frame(+time.value)};
frame(485);
const vids = all('video'), tabs = all('[data-id]');
let which = 0, pending = 0;
function to(v,t,run) {
  const id = ++pending;
  function go() {
    if(id !== pending) return;
    v.currentTime = t;
    if(run) v.play().catch(()=>{});
  }
  if(v.readyState) go();
  else {v.addEventListener('loadedmetadata',go,{once:true});v.preload='auto';v.load()}
}
function select(k,from) {
  const prev=vids[which], v=vids[k],run=!prev.paused;
  const t=prev.currentTime;
  prev.pause();
  which=k;
  vids.forEach((x,i)=>{x.hidden=i!==k;tabs[i].setAttribute('aria-pressed',String(i===k))});
  one('#file').href=v.getAttribute('src');
  one('#file').textContent='Download '+['original','edit A','edit B'][k]+' ↓';
  if(from!==undefined || t>0 || run || v.currentTime>0) to(v,from??t,run || from!==undefined);
  else ++pending;
}
tabs.forEach((b,k)=>b.onclick=()=>select(k));
all('[data-open]').forEach(a=>a.onclick=()=>select(+a.dataset.open,15));
one('#play-from').onclick=()=>to(vids[which],15,true);
vids.forEach(v=>v.onplay=stop);
document.addEventListener('visibilitychange',()=>{if(document.hidden) stop()});

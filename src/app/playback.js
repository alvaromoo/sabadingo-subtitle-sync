// ---- Playback ----
// mode: stop, fwd or rev (simulated by jumping back). Without a video, an internal clock acts as the player.
let mode='stop',rate=1,lastT=0,rl=0;
const ICON={play:'M8 5v14l11-7z',pause:'M6 5h4v14H6zm8 0h4v14h-4z'};
function playUI(){
  const on=mode!=='stop';
  $('bPlay').innerHTML=`<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="currentColor" d="${on?ICON.pause:ICON.play}"/></svg>`;
  $('bPlay').setAttribute('aria-label',msg(on?'pause':'play'));
  $('rate').textContent=on&&(rate!==1||mode==='rev')?(mode==='rev'?'◀ ':'')+'×'+rate:'';
}
function loop(){
  cancelAnimationFrame(rl);
  const t=performance.now(),dt=t-lastT;lastT=t;
  if(mode==='fwd'&&!hasVid()){now=Math.min(dur(),now+dt*rate);if(now>=dur()){pause();return}paintNow()}
  else if(mode==='rev'){
    const tg=Math.max(0,now-dt*rate);
    if(hasVid()){if(!vid.seeking){vid.currentTime=tg/1000;now=tg}}else now=tg;
    paintNow();if(tg<=0){pause();return}
  }else return;
  rl=requestAnimationFrame(loop);
}
function play(r=1){
  rate=r;mode='fwd';lastT=performance.now();
  if(hasVid()){vid.playbackRate=r;vid.play().catch(()=>{mode='stop';playUI()})}else loop();
  playUI();
}
function reverse(r=1){rate=r;if(hasVid())vid.pause();mode='rev';lastT=performance.now();loop();playUI()}
function pause(){mode='stop';rate=1;cancelAnimationFrame(rl);if(hasVid()){vid.pause();vid.playbackRate=1}playUI();paintNow()}
const toggle=()=>mode==='stop'?play(1):pause();
const frame=()=>1000/fpsV(vf);
function step(n){pause();seek(Math.min(dur(),Math.max(0,now+n*frame())))}
// Where the playhead was when the selected subtitle was selected: render keeps it.
let navC=null,navT=0;
function jumpSub(d){
  const a=adjusted();let i=-1;
  // If the playhead has not moved since then, start from the selected one: after moving it later or dragging it, ↓ does not land on it again.
  const k=!pmOn&&mode==='stop'&&sel&&sel===navC&&Math.abs(now-navT)<2?doc.cues.indexOf(sel):-1;
  if(k>=0){for(let j=k+d;j>=0&&j<a.length;j+=d)if(a[j].s>=0){i=j;break}}
  else if(d>0)i=a.findIndex(c=>c.s>=0&&c.s>now+5);else for(let j=a.length-1;j>=0;j--)if(a[j].s>=0&&a[j].s<now-250){i=j;break}
  // In the movie, jumping between subtitles doesn't pause, like ← and →; in the editor it does, so the line can be fixed.
  if(i>=0){if(!pmOn)pause();grp=null;sel=doc.cues[i];seek(a[i].s);render()}
}
$('bPlay').addEventListener('click',toggle);
$('bBack').addEventListener('click',()=>step(-1));$('bFwd').addEventListener('click',()=>step(1));
$('bPrev').addEventListener('click',()=>jumpSub(-1));$('bNext').addEventListener('click',()=>jumpSub(1));
// When muted, the crossed-out speaker.
function muteUI(){$('bMute').setAttribute('aria-pressed',vid.muted);$('bMute').innerHTML=`<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="currentColor" d="${vid.muted?'M16.5 12A4.5 4.5 0 0 0 14 8v2.2l2.4 2.4c.1-.2.1-.4.1-.6zm2.5 0c0 .9-.2 1.8-.5 2.6l1.5 1.5A8.8 8.8 0 0 0 21 12a9 9 0 0 0-7-8.8v2.1a7 7 0 0 1 5 6.7zM4.3 3 3 4.3 7.7 9H3v6h4l5 5v-6.7l4.3 4.3c-.7.5-1.4.9-2.3 1.2v2.1a9 9 0 0 0 3.7-1.8l2 2 1.3-1.3-9-9zM12 4 9.9 6.1 12 8.2z':'M3 9v6h4l5 5V4L7 9zm13.5 3A4.5 4.5 0 0 0 14 8v8a4.5 4.5 0 0 0 2.5-4z'}"/></svg>`;$('bMute').setAttribute('aria-label',msg(vid.muted?'unmute':'mute'))}
$('bMute').addEventListener('click',()=>{vid.muted=!vid.muted;muteUI()});
$('vol').addEventListener('input',e=>{vid.volume=+e.target.value;if(vid.muted&&vid.volume>0){vid.muted=false;muteUI()}});


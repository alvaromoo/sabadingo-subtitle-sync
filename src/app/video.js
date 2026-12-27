// ---- Video ----
const vid=$('vid');
$('fvid').addEventListener('change',e=>{
  const f=e.target.files[0];if(!f)return;
  if(vid.src)URL.revokeObjectURL(vid.src);
  vid.src=URL.createObjectURL(f);vid.hidden=false;$('screen').classList.add('hasvid');vfile={name:f.name,meta:''};revRange=null;readVf(f);loadAudio(f);
  $('vidinfo').textContent=msg('videoInfo',f.name);pause();
  // Privacy is mentioned once, when the first video is opened, which is when it matters; it isn't a permanent text on the page.
  if(!privSaid){privSaid=true;say(msg('videoPrivate'))}
  e.target.value='';
});
vid.addEventListener('loadedmetadata',()=>render());
vid.addEventListener('error',()=>{if(vid.src&&vfile){vfile.err='videoUnplayable';render()}if(vid.src)say(msg('videoUnplayableSay'),true)});
let raf=0;
function tick(){now=vid.currentTime*1000;paintNow();if(!vid.paused)raf=requestAnimationFrame(tick)}
vid.addEventListener('play',()=>{if(mode!=='rev')mode='fwd';playUI();cancelAnimationFrame(raf);tick()});
vid.addEventListener('pause',()=>{if(mode==='fwd')mode='stop';playUI()});
vid.addEventListener('seeked',tick);vid.addEventListener('timeupdate',()=>{if(vid.paused)tick()});
const hasVid=()=>!vid.hidden&&vid.readyState>0;
// With no video or subtitles there is nothing with a length: the clock shows 0, not the length of the empty line.
const dur=()=>hasVid()&&isFinite(vid.duration)?vid.duration*1000:doc.cues.length?span()-2000:0;


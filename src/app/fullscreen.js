// ---- Full screen ----
// The whole editor goes full screen, not just the video, so the subtitles and the timeline are visible.
let ntrack=null;
function syncTrack(){
  if(!ntrack)ntrack=vid.addTextTrack('subtitles',msg('trackLabel'),lang);
  while(ntrack.cues&&ntrack.cues.length)ntrack.removeCue(ntrack.cues[0]);
  for(const c of adjusted())if(c.e>0)ntrack.addCue(new VTTCue(Math.max(0,c.s)/1000,c.e/1000,vttText(c.text)));
}
function nativeFs(){syncTrack();ntrack.mode='showing';vid.webkitEnterFullscreen()}
vid.addEventListener('webkitendfullscreen',()=>{if(ntrack)ntrack.mode='hidden'});
async function fullscreen(){
  const w=$('work'),fe=document.fullscreenElement||document.webkitFullscreenElement;
  if(fe){(document.exitFullscreen||document.webkitExitFullscreen).call(document);return}
  const rq=w.requestFullscreen||w.webkitRequestFullscreen;
  if(rq){try{await rq.call(w);return}catch(e){}}
  if(hasVid()&&vid.webkitEnterFullscreen){nativeFs();return}
  say(msg('fullscreenBlocked'),true);
}
$('bFs').addEventListener('click',fullscreen);
// On iPhone only the video can go full screen: the button would do the same as the movie one, so it isn't shown.
if(!($('work').requestFullscreen||$('work').webkitRequestFullscreen)&&$('vid').webkitEnterFullscreen)$('bFs').hidden=true;

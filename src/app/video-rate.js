// ---- Frame rate of the video ----
// It is read from the header of an MP4 or MOV.
// If it can't be read, it is measured during playback: each frame's timestamp is exact, and the smallest difference is the duration of one frame.
let measuring=false;
function measure(){
  if(measuring||!('requestVideoFrameCallback' in HTMLVideoElement.prototype))return;
  measuring=true;let last=null;const ds=[];
  const cb=(t,m)=>{
    if(last!=null){const d=m.mediaTime-last;if(d>0.001&&d<0.2)ds.push(d)}
    last=m.mediaTime;
    if(ds.length>=30){measuring=false;setVf(snap(1/Math.min(...ds)),'measure');return}
    if(vid.paused){measuring=false;return}
    vid.requestVideoFrameCallback(cb);
  };
  vid.requestVideoFrameCallback(cb);
}
vid.addEventListener('play',()=>{if(vfHow==='wait')measure()});
async function readVf(f){
  setVf(vf,'read');
  let r=null;
  if(/\.(mp4|m4v|mov|3gp)$/i.test(f.name)||/mp4|quicktime/.test(f.type)){try{r=await mp4Fps(f)}catch(e){r=null}}
  if(r)setVf(snap(r.fps),r.vfr?'vfr':'file');else setVf(vf,'wait');
}



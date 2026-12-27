// ---- Audio ----
// The waveform is stored as peaks in 5 s blocks, at 200 values per second.
const WB=5,WR=200;
let wfail=false,vblocks=new Map(),wav=null,wblocks=new Map(),wq=[],wbusy=false,wtok=0,wkey='';
// What the waveform area says, by key: wlNow and wsNow let it be written again when the language changes.
let wlNow=['audioNone'],wsNow='';
function wlSet(...k){wlNow=k;$('wl').textContent=k[0]?msg(...k):''}
function wstat(k){wsNow=k;$('wstat').textContent=k?msg(k):''}
async function loadAudio(f){
  const tok=++wtok;wav=null;wfail=false;wnext=null;wblocks=new Map();vblocks=new Map();wq=[];wkey='';wkStop();wkin=new Map();wlSet('audioReading');wstat('');drawWave();
  let why=null;
  if(/\.(mp4|m4v|mov|3gp)$/i.test(f.name)||/mp4|quicktime/.test(f.type)){
    try{const a=await mp4Audio(f);if(tok!==wtok)return;if(a.ok){wav=a;wkStart(a);wlSet('');wstat('');drawTL(true);render();return}why=a.why}
    catch(e){why=null}
  }
  if(f.size>600e6){wfail=true;wlSet(...(why||['audioTooBig']));render();return}
  try{
    wlSet('audioReading');
    const buf=await f.arrayBuffer();if(tok!==wtok)return;
    const ab=await new OfflineAudioContext(1,1,8000).decodeAudioData(buf);if(tok!==wtok)return;
    const ch=[...Array(ab.numberOfChannels).keys()].map(c=>ab.getChannelData(c)),sr=ab.sampleRate;
    const nb=Math.ceil(ab.length/sr*WR);
    for(let b=0;b<nb;b++){
      const k=Math.floor(b/(WB*WR));let a=wblocks.get(k);if(!a){a=new Float32Array(WB*WR);wblocks.set(k,a)}
      let v=0;for(const c of ch)for(let i=Math.floor(b/WR*sr),e=Math.min(ab.length,Math.floor((b+1)/WR*sr));i<e;i++){const x=Math.abs(c[i]);if(x>v)v=x}
      a[b-k*WB*WR]=v;
    }
    // Speech energy every 10 ms: center channel (with 3 or more) and downmix, filtered to the voice band.
    {const fc=dgVoice(sr),fm=dgVoice(sr),nv=Math.ceil(ab.length/sr*100),C=ch[ch.length>=3?2:0];
     const ec=new Float64Array(nv),em=new Float64Array(nv),cn=new Uint32Array(nv);
     for(let i=0;i<ab.length;i++){let m=0;for(const c of ch)m+=c[i];m/=ch.length;const y=fc(ch.length>=3?C[i]:m),z=fm(m),b=Math.floor(i/sr*100);ec[b]+=y*y;em[b]+=z*z;cn[b]++}
     for(let b=0;b<nv;b++){const k=Math.floor(b/(WB*100));let o=vblocks.get(k);if(!o){o={c:new Float32Array(WB*100),m:new Float32Array(WB*100)};vblocks.set(k,o)}const j=b-k*WB*100;o.c[j]=cn[b]?ec[b]/cn[b]:0;o.m[j]=cn[b]?em[b]/cn[b]:0}}
    wav={full:true};wlSet('');wstat('');drawTL(true);render();
  }catch(e){if(tok===wtok){wfail=true;wlSet(...(why||['audioUnreadable']));render()}}
}
const lowerB=(a,x,n)=>{let lo=0,hi=n;while(lo<hi){const m=(lo+hi)>>1;if(a[m]<x)lo=m+1;else hi=m}return lo};
// The samples of a block: which ones they are and where they sit in the file. The bytes are read in a promise, so the next
// block's can be requested while this one is being decoded.
function blockRead(a,k){
  const t0=k*WB,t1=t0+WB,i0=Math.max(0,lowerB(a.pt,t0,a.n)-3),i1=Math.min(a.n,lowerB(a.pt,t1,a.n)+1);
  let lo=Infinity,hi=0;for(let i=i0;i<i1;i++){lo=Math.min(lo,a.off[i]);hi=Math.max(hi,a.off[i]+a.size[i])}
  const big=hi-lo>64e6,buf=i0>=i1||big?Promise.resolve(null):a.f.slice(lo,hi).arrayBuffer().then(b=>new Uint8Array(b));
  buf.catch(()=>{});return{a,k,i0,i1,lo,big,buf};
}
// A 5 s block of the MP4: waveform peaks (w, WR per second) and speech energy every 10 ms, from the center channel (c) and the
// downmix (m). It only uses what it receives, dgVoice, lowerB and blockRead, so it runs the same in an audio worker as here.
async function blockData(a,k,r=blockRead(a,k)){
  const t0=k*WB,{i0,i1,lo,big}=r;
  const arr=new Float32Array(WB*WR),NV=WB*100,ec=new Float64Array(NV),cn=new Uint32Array(NV);let em=null,fc=null,fm=null;
  const out=()=>{const c=new Float32Array(NV);for(let j=0;j<NV;j++)c[j]=cn[j]?ec[j]/cn[j]:0;let m=c;if(em){m=new Float32Array(NV);for(let j=0;j<NV;j++)m[j]=cn[j]?em[j]/cn[j]:0}return{w:arr,c,m}};
  if(i0>=i1)return out();
  const buf=await r.buf;
  await new Promise(async(res,rej)=>{
    const dec=new AudioDecoder({output:d=>{
      const sr=d.sampleRate,fr=d.numberOfFrames,ts=d.timestamp/1e6,ch=[];
      for(let c=0;c<d.numberOfChannels;c++){const b=new Float32Array(fr);d.copyTo(b,{planeIndex:c,format:'f32-planar'});ch.push(b)}
      d.close();
      // With a center channel (5.1 or more) there are two sources: the center and the downmix. Without one, both would be the same
      // downmix through the same filter, so it is filtered once and the two share the energy.
      const nc=ch.length;
      if(!fc){fc=dgVoice(sr);if(nc>=3){fm=dgVoice(sr);em=new Float64Array(NV)}}
      const two=!!fm&&nc>=3,C=ch[two?2:0];
      for(let j=0;j<fr;j++){
        let m=0,v=0;for(let c=0;c<nc;c++){const x=ch[c][j];m+=x;const ax=x<0?-x:x;if(ax>v)v=ax}m/=nc;
        const y=fc(two?C[j]:m),tj=ts+j/sr-t0,q=Math.floor(tj*100);
        const z=fm?fm(m):0;if(q>=0&&q<NV){ec[q]+=y*y;if(em)em[q]+=z*z;cn[q]++}
        const b=Math.floor(tj*WR);if(b>=0&&b<arr.length&&v>arr[b])arr[b]=v}
    },error:e=>rej(e)});
    try{
      dec.configure(a.cfg);
      for(let i=i0;i<i1;i++){
        const data=big?new Uint8Array(await a.f.slice(a.off[i],a.off[i]+a.size[i]).arrayBuffer()):buf.subarray(a.off[i]-lo,a.off[i]-lo+a.size[i]);
        dec.decode(new EncodedAudioChunk({type:'key',timestamp:Math.round(a.pt[i]*1e6),duration:Math.round((a.pt[i+1]-a.pt[i])*1e6),data}));
      }
      await dec.flush();dec.close();res();
    }catch(e){try{dec.close()}catch(_){}rej(e)}
  });
  return out();
}
// Here, without workers: while one block is being decoded, the bytes of the next are already being read, as it is what the
// waveform and the measurements usually ask for. Workers don't need it: the analysis requests all the blocks of a section at once.
let wnext=null;
function blockHere(a,k){
  const r=wnext&&wnext.a===a&&wnext.k===k?wnext:blockRead(a,k);
  wnext=(k+1)*WB<a.pt[a.n]&&!vblocks.has(k+1)?blockRead(a,k+1):null;
  return blockData(a,k,r);
}
// The audio workers decode the blocks off the main thread and return only the waveform and the energy, transferring their
// ArrayBuffers. There are WKN of them; each handles WKP blocks at a time, in request order, and every block goes to the one with
// the fewest pending. They are created from a blob with these same functions, for each video: when the video changes they are
// terminated and pending work is dropped. If one fails (doesn't start within 10 s, lacks AudioDecoder, can't read this audio or
// throws), its blocks go to the others or, if none are left, are decoded here one after another. A block that can't be decoded
// in a worker is tried once here before giving up on it.
// Four, or one fewer than the machine's cores: on a real movie, 1 worker gained nothing, 2 gained 25% and 4 gained 45%.
const WKN=Math.max(1,Math.min(4,(navigator.hardwareConcurrency||2)-1)),WKP=1;
let wkURL=null,wk=null,wkin=new Map();
function wkSrc(){return`const WB=${WB},WR=${WR},WKP=${WKP};const lowerB=${lowerB};${dgVoice};${blockRead};${blockData};
let A=null,run=0;const q=[];
const next=()=>{while(A&&run<WKP&&q.length){const k=q.shift();run++;
  blockData(A,k).then(r=>postMessage({k,r},[...new Set([r.w.buffer,r.c.buffer,r.m.buffer])]),e=>postMessage({k,err:String(e&&e.message||e)})).finally(()=>{run--;next()})}};
onmessage=async e=>{const d=e.data;if(d.a){let ok=false;try{ok=(await AudioDecoder.isConfigSupported(d.a.cfg)).supported}catch(_){}postMessage({ok});if(ok){A=d.a;next()}return}q.push(d.k);next()};`}
function wkStop(){if(!wk)return;for(const x of wk.ws){clearTimeout(x.t);x.w.terminate();for(const p of x.wait.values())p.rej(0)}wk=null}
// Here, without workers, blocks go one after another; if the video has changed, they are no longer decoded.
let wkMain=Promise.resolve();
function wkHere(a,k,p){wkMain=wkMain.then(()=>wav===a?blockHere(a,k):Promise.reject(0)).then(p.res,p.rej)}
function wkSend(o,k,p){const x=o.ws.reduce((m,y)=>!m||y.wait.size<m.wait.size?y:m,null);if(!x){wkHere(o.a,k,p);return}x.wait.set(k,p);x.w.postMessage({k})}
function wkStart(a){
  wkStop();if(typeof Worker==='undefined')return;
  const o={a,ws:[]};
  try{wkURL=wkURL||URL.createObjectURL(new Blob([wkSrc()],{type:'text/javascript'}));
    for(let i=0;i<WKN;i++){const x={w:new Worker(wkURL),wait:new Map()};o.ws.push(x);
      const fail=()=>{clearTimeout(x.t);const j=o.ws.indexOf(x);if(j<0)return;o.ws.splice(j,1);x.w.terminate();const ps=[...x.wait];x.wait.clear();if(wk===o)for(const[k,p]of ps)wkSend(o,k,p)};
      x.w.onerror=e=>{e.preventDefault();fail()};x.w.onmessageerror=fail;
      x.w.onmessage=e=>{if(wk!==o)return;const d=e.data;if('ok'in d){clearTimeout(x.t);if(!d.ok)fail();return}const p=x.wait.get(d.k);if(!p)return;x.wait.delete(d.k);d.err?wkHere(a,d.k,p):p.res(d.r)};
      x.t=setTimeout(fail,10000);x.w.postMessage({a:{f:a.f,cfg:a.cfg,off:a.off,size:a.size,pt:a.pt,n:a.n}})}
    wk=o;
  }catch(e){for(const x of o.ws)x.w.terminate();wk=null}
}
// Decodes block k of the open video and stores it in wblocks and vblocks; if the video changes first, nothing is stored.
// A block that is already being decoded isn't requested twice.
function decodeBlock(k){
  const a=wav;let p=wkin.get(k);if(p&&p.a===a)return p.p;
  const o=wk&&wk.a===a&&wk.ws.length?wk:null;
  p={a,p:(o?new Promise((res,rej)=>wkSend(o,k,{res,rej})):blockHere(a,k)).then(r=>{if(wav===a){wblocks.set(k,r.w);vblocks.set(k,{c:r.c,m:r.m})}}).finally(()=>{if(wkin.get(k)===p)wkin.delete(k)})};
  wkin.set(k,p);return p.p;
}
async function pump(){
  if(wbusy||!wav||wav.full)return;wbusy=true;
  const tok=wtok;
  while(wq.length&&tok===wtok){
    const k=wq.shift();if(wblocks.has(k))continue;
    try{await decodeBlock(k)}catch(e){if(tok!==wtok)break;wblocks.set(k,new Float32Array(WB*WR));wstat('audioGap')}
    wkey='';drawWave();
  }
  wbusy=false;
}
function drawWave(){
  const cv=$('wave'),W=tlw.clientWidth,L=tlw.scrollLeft,dpr=devicePixelRatio||1;
  if(!W)return;
  const key=[L,W,pps,wblocks.size,!!wav,cv.clientHeight].join();if(key===wkey)return;wkey=key;
  cv.style.left=L+'px';cv.style.width=W+'px';
  const CH=cv.clientHeight||48;
  if(cv.width!==Math.round(W*dpr)||cv.height!==Math.round(CH*dpr)){cv.width=Math.round(W*dpr);cv.height=Math.round(CH*dpr)}
  const g=cv.getContext('2d');g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,W,CH);
  if(!wav)return;
  const need=new Set();
  g.fillStyle=getComputedStyle(document.documentElement).getPropertyValue('--mute').trim()||'#a79fb0';
  for(let x=0;x<W;x++){
    const ta=(L+x)/pps,tb=(L+x+1)/pps;let v=-1;
    for(let b=Math.floor(ta*WR);b<=Math.max(Math.floor(ta*WR),Math.ceil(tb*WR)-1);b++){
      const k=Math.floor(b/(WB*WR)),a=wblocks.get(k);
      if(!a){if(!wav.full)need.add(k);continue}
      const y=a[b-k*WB*WR];if(y>v)v=y;
    }
    if(v<0)continue;
    const h=Math.max(1,Math.min(1,v/0.6)**0.6*(CH/2-2));g.fillRect(x,CH/2-h,1,h*2);
  }
  if(need.size&&!wav.full){const want=[...need].sort((a,b)=>a-b);wq=want.concat(wq.filter(k=>!need.has(k))).slice(0,40);pump()}
}


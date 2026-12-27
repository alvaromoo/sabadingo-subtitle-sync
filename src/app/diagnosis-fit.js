// ---- Diagnosis: from the measurements to the fix ----
let dgLast=null,dgKeep=null,dgStill=false,dgRes=null,dgTok=0,dgSeq=0,dgFor=null;
// Audio energy (dB at 10 Hz) in [t0, t0+W], from the waveform blocks.
async function dgEnv(t0,W,src){
  const k0=Math.floor(t0/WB),k1=Math.floor((t0+W)/WB),a=wav,miss=[];
  for(let k=k0;k<=k1;k++)if(!vblocks.has(k)&&!wav.full)miss.push(k);
  // With the workers all the blocks of the section are requested at once; without them, one after another. If the video changes, it stops.
  const one=async k=>{if(!vblocks.has(k))try{await decodeBlock(k)}catch(e){if(wav!==a)throw 0;wblocks.set(k,new Float32Array(WB*WR))}if(wav!==a)throw 0;if(!vblocks.has(k)){const z=new Float32Array(WB*100);vblocks.set(k,{c:z,m:z})}};
  if(wk&&wk.a===a&&wk.ws.length)await Promise.all(miss.map(one));else for(const k of miss)await one(k);
  const n=Math.floor(W*10),env=new Float32Array(n);
  for(let f=0;f<n;f++){
    const b0=Math.round((t0+f/10)*100);let v=0,c=0;
    for(let b=b0;b<b0+10;b++){const k=Math.floor(b/(WB*100)),o=vblocks.get(k);if(o){v+=o[src][b-k*WB*100];c++}}
    env[f]=10*Math.log10((c?v/c:0)+1e-10);
  }
  return env;
}
const dgSg=v=>(v>=0?'+':'−')+dec(Math.abs(v).toFixed(1))+' s';
const dgMm=t=>`${Math.floor(t/60)}:${String(Math.floor(t%60)).padStart(2,'0')}`;
// The pair of rates behind that ratio, "24 → 23.976", or nothing.
function dgPair(r){let best='';if(Math.abs(r-1)>=1e-9)for(const a of FPS)for(const b of FPS)if(Math.abs(fpsV(a)/fpsV(b)-r)<1e-9&&(!best||b===vf))best=`${dec(a)} → ${dec(b)}`;return best}
function dgFps(r){if(Math.abs(r-1)<1e-9)return'';const p=dgPair(r);return p?p+' fps':msg('rate',dec(r.toFixed(4)))}
// The fix last applied, to tell whether it is still the one in place; it is never applied without the person's say.
let dgApplied=null;
const dgNull=t=>t.scale===1&&!t.offset&&!(t.pts&&t.pts.length)&&!(t.cut&&t.cut.length)&&!(t.one&&t.one.length)&&!(t.trim&&t.trim.length);
function dgAt(t,x){const o=tf,q=pv;tf=t;pv=null;const y=T(x);tf=o;pv=q;return y}
// The suggested fix. A confirmed local offset is added with two points at each edge: it moves into place without moving what's around it.
// It never creates overlaps or reversed points: if the offset is larger than the gap at the edge, dgLocPts and dgTrim resolve it.
function dgTf(R){const b=dgTf0(R),o=tf,op=pv;pv=null;
  try{tf=b;const n=R.loc&&R.loc.length?{scale:b.scale,offset:b.offset,pts:dgLocPts(R)}:b;tf=n;const tr=dgTrim();if(tr.length)n.trim=tr;return n}finally{tf=o;pv=op}}
// The points, with tf as the base fit. With refined edges, the step happens in the gap between the last line in place and the first
// one that is off. If the offset is larger than that gap, the two points of the edge would be reversed: the one at the end of a
// line (outside, on the left; inside, on the right) moves along its own curve to 1 ms before the other, so nothing changes on its
// side. If moving it went past that line's start, squashing the line, it goes to that start, with another point 2 s before.
function dgLocPts(R){const end=Math.max(0,...doc.cues.map(c=>c.e))+60000,RP=2000,S=doc.cues.map(c=>c.s).sort((p,q)=>p-q);
  const sB=v=>{let m=null;for(const s of S)if(s<v)m=s;else break;return m};
  let P=npts()>=2?tf.pts.map(p=>[p[0],p[1]]):[[0,T(0)],[end,T(end)]];
  for(const x of R.loc){const a1=Tinv(x.t0*1000),a2=Tinv(x.t1*1000),a0=x.o0!=null?Math.min(a1-1,Tinv(x.o0*1000)):Math.max(0,a1-RP),a3=x.o1!=null?Math.max(a2+1,Tinv(x.o1*1000)):a2+RP,dm=Math.round(x.d*1000);
    const yi=T(a1)+dm,yo=T(a3);let L=[[a0,T(a0)]],Rt=[[a2,T(a2)+dm]];
    if(L[0][1]>=yi){const x0=Tinv(yi-1),s=sB(a1);if(s==null||s<=x0)L=[[x0,yi-1]];else{const xa=Math.min(s-RP,Tinv(yi-1-RP));L=[[xa,T(xa)],[s,yi-1]]}}
    if(Rt[0][1]>=yo){const x2=Tinv(yo-1-dm),s=sB(a2);if(s==null||s<=x2)Rt=[[x2,yo-1]];else{const xb=Math.min(s-RP,Tinv(yo-1-RP-dm));Rt=(xb>a1?[[xb,T(xb)+dm]]:[]).concat([[s,yo-1]])}}
    const lo=L[0][0],hi=Rt.length?Rt[0][0]:a2;
    P=P.filter(p=>!(p[0]>=lo&&p[0]<a1)&&!(p[0]>=hi&&p[0]<=a3)).map(p=>p[0]>=a1&&p[0]<hi?[p[0],p[1]+dm]:p).concat(L,[[a1,yi]],Rt,[[a3,yo]])}
  P=P.map(p=>[Math.round(p[0]),Math.round(p[1])]).sort((a,b)=>a[0]-b[0]);
  const Q=[];for(const p of P){const l=Q[Q.length-1];if(!l||p[0]>l[0]+1&&p[1]>l[1])Q.push(p)}return Q}
// What the fix leaves over the next line when the file didn't: the end of the earlier one is trimmed to the start of the next
// minus two video frames (80 ms if unknown), if at least half a second is left; otherwise the overlap stays.
function dgTrim(){const cs=[...doc.cues].sort((p,q)=>p.s-q.s),g=['file','manual'].includes(vfHow)?Math.round(2*frame()):80,out=[];
  for(let i=0;i+1<cs.length;i++){const c=cs[i],n=cs[i+1];if(c.e>n.s)continue;const a=T(c.s),e=endT(c),z=T(n.s)-g;if(e>z+g&&z-a>=500)out.push([c.s,Math.round(z-e)])}return out}
const dgTf0=R=>R.kind==='lin'?{scale:R.S,offset:Math.round(R.B*1000)}:{scale:R.r,offset:0,pts:R.pts.map(([x,y])=>[Math.round(x*1000),Math.round(y*1000)]),...(R.curve?{curve:1}:{})};
// Two fixes are the same if almost all the lines fall within 0.2 s.
function dgSame(a,b,cs=doc.cues){const st=Math.max(1,Math.floor(cs.length/200)),d=[];for(let i=0;i<cs.length;i+=st)d.push(Math.abs(dgAt(a,cs[i].s)-dgAt(b,cs[i].s)));d.sort((x,y)=>x-y);return d[Math.floor(d.length*.95)]<200}
// The same, and also at each local offset: a section of a few minutes in a long movie is under 5% of the lines,
// and without looking at it separately the suggestion would be taken as already applied.
function dgSameR(a,b,R){return dgSame(a,b)&&(R.loc||[]).every(x=>{const c=doc.cues.filter(q=>{const t=dgAt(a,q.s);return t>=x.t0*1000&&t<=x.t1*1000});return!c.length||dgSame(a,b,c)})}
const dgDesc=t=>t.pts&&t.pts.length?msg('points',t.pts.length):t.scale!==1?msg('descFps'):(t.offset>=0?'+':'−')+dec((Math.abs(t.offset)/1000).toFixed(3))+' s';

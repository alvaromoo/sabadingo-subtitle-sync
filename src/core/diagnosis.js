// ---- Diagnosis ----
// Measures how early or late the subtitles are against the speech in several sections of the video, and works out the fix: offset, frame rate, jumps.
export const dgMed=a=>{const b=[...a].sort((x,y)=>x-y),n=b.length;return n?(n%2?b[n>>1]:(b[n/2-1]+b[n/2])/2):NaN};
// Best offset b (s) of the subtitles, at rate r, against the audio energy (dB at 10 Hz from t0 s): it should be louder where there is a subtitle than where there isn't.
export function dgLag(env,t0,cs,r,L){
  const n=env.length,P=new Float64Array(n+1);for(let i=0;i<n;i++)P[i+1]=P[i]+env[i];
  const t1=t0+n/10,cc=[];
  for(const c of cs){const s=r*c.s/1000,e=r*c.e/1000;if(e+L>t0&&s-L<t1)cc.push([s,e])}
  cc.sort((a,b)=>a[0]-b[0]);
  const sc=b=>{let S=0,N=0,last=0;for(const[s,e]of cc){let i0=Math.max(last,Math.round((s+b-t0)*10)),i1=Math.min(n,Math.round((e+b-t0)*10));if(i1>i0){S+=P[i1]-P[i0];N+=i1-i0;last=i1}}return N<n*.1||N>n*.9?NaN:S/N-(P[n]-S)/(n-N)};
  const bs=[],v=[];for(let b=-L;b<=L+1e-9;b+=.2){bs.push(b);v.push(sc(b))}
  const ok=v.filter(Number.isFinite);if(ok.length<20)return null;
  let k=-1;v.forEach((x,i)=>{if(Number.isFinite(x)&&(k<0||x>v[k]))k=i});
  let b=bs[k],best=v[k];for(let d=-.3;d<=.3+1e-9;d+=.02){const x=sc(bs[k]+d);if(x>best){best=x;b=bs[k]+d}}
  const md=dgMed(ok),mad=dgMed(ok.map(x=>Math.abs(x-md)))*1.4826||1e-6;
  let sec=-Infinity;v.forEach((x,i)=>{if(Number.isFinite(x)&&Math.abs(bs[i]-b)>1.5&&x>sec)sec=x});
  const z=(best-md)/mad,sharp=(best-sec)/Math.max(best-md,1e-6);
  return{b,z,sharp,ok:z>=4&&sharp>=.12,cv:Float32Array.from(v,x=>Number.isFinite(x)?(x-md)/mad:0),L};
}
// Robust fit y = S·x + B (Theil–Sen).
function dgLine(p){
  const sl=[];for(let i=0;i<p.length;i++)for(let j=i+1;j<p.length;j++){const dx=p[j][0]-p[i][0];if(Math.abs(dx)>60)sl.push((p[j][1]-p[i][1])/dx)}
  const S=sl.length?dgMed(sl):1;return{S,B:dgMed(p.map(q=>q[1]-S*q[0]))};
}
// cs: lines with s and e in ms (file times). D: video duration (s). R: possible rates (subtitle fps / video fps).
// measure(t0, W, rs, L): for each rate in rs, the result of dgLag on the section [t0, t0+W] of the video.
// Sections measured in a movie of D seconds.
// How many sections at most, and how long.
function dgWin(D){const N=Math.min(24,Math.max(3,Math.floor(D/75))),W=Math.min(120,D*.96/N);return{N,W}}
// Where to measure: the movie is split into T strata and, in each one not measured yet, the window with the most alternating
// dialogue according to the subtitles is chosen, as that is the one with clear peaks.
function dgPick(D,cs,ws,T,W){
  const out=[],lo=D*.02,st=D*.96/T;
  for(let j=0;j<T;j++){const a=lo+j*st,b=a+st;if(ws.some(w=>w.c>=a&&w.c<b))continue;
    let best=null;const h=Math.min(W,st)/2;
    for(let c=a+h;c<=b-h+1e-9;c+=Math.max(5,(st-2*h)/10||st)){const t0=Math.max(0,c-W/2),t1=Math.min(D,t0+W);let on=0,n=0;
      for(const q of cs){const s=q.s/1000,e=q.e/1000;if(e>t0&&s<t1){on+=Math.min(e,t1)-Math.max(s,t0);n++}}
      const f=on/Math.max(1,t1-t0),sc=(f<.12||f>.88?-100:0)+n*(1-Math.abs(f-.45));if(!best||sc>best.sc)best={sc,t0,W:t1-t0,c:(t0+t1)/2};if(c+1e-9>=b-h)break}
    if(best)out.push(best)}
  return out}
// Sum of the curves of all the sections at one rate: weak sections pointing at the same offset add up to a clear peak.
function dgAcc(ws,s,k){let S=null,n=0,L=90;for(const w of ws){const m=w.m[s]&&w.m[s][k];if(!m||!m.cv)continue;L=m.L;if(!S)S=new Float32Array(m.cv.length);for(let i=0;i<S.length;i++)S[i]+=Math.max(-3,Math.min(8,m.cv[i]));n++}
  if(!S||n<3)return null;let k0=0;for(let i=1;i<S.length;i++)if(S[i]>S[k0])k0=i;
  const so=Float32Array.from(S).sort(),md=so[so.length>>1],mad=dgMed(Array.from(S,x=>Math.abs(x-md)))*1.4826||1e-6;
  let sec=-Infinity;for(let i=0;i<S.length;i++)if(Math.abs(i-k0)*.2>1.5&&S[i]>sec)sec=S[i];
  return{b:-L+k0*.2,z:(S[k0]-md)/mad,sharp:(S[k0]-sec)/Math.max(S[k0]-md,1e-6),n}}
// Local peak of a section near b0 (±1.5 s), interpolated between samples.
function dgNear(m,b0,r=1.5){const L=m.L,i0=Math.max(1,Math.round((b0-r+L)/.2)),i1=Math.min(m.cv.length-2,Math.round((b0+r+L)/.2));let k=-1;for(let i=i0;i<=i1;i++)if(k<0||m.cv[i]>m.cv[k])k=i;if(k<0)return null;
  const a=m.cv[k-1],b=m.cv[k],c=m.cv[k+1],d=a-2*b+c,o=d<0?Math.max(-.5,Math.min(.5,.5*(a-c)/d)):0;return{b:-L+(k+o)*.2,z:b}}
// The peak of a measurement between offsets a and b, as demanding as a clear peak (dgLag): it must stand out (z) and
// there must be no other almost as high more than 1.5 s away within that window.
function dgPeakIn(m,a,b){if(!m||!m.cv)return null;const q=dgNear(m,(a+b)/2,(b-a)/2);if(!q)return null;
  const L=m.L;let sec=-Infinity;for(let i=Math.max(0,Math.round((a+L)/.2));i<=Math.min(m.cv.length-1,Math.round((b+L)/.2));i++)if(Math.abs(-L+i*.2-q.b)>1.5&&m.cv[i]>sec)sec=m.cv[i];
  const sharp=(q.z-sec)/Math.max(q.z,1e-6);return q.z>=4&&sharp>=.12?q.b:null}
// Sections that confirm the candidate; those with a clear peak somewhere else are set aside (jumps).
function dgVotes(ws,s,k,b0){let agree=0;const fa=[];for(const w of ws){const m=w.m[s]&&w.m[s][k];if(m&&m.ok&&Math.abs(m.b-b0)>1)fa.push(m.b)}
  // A single clear section at another offset is noise; two that agree, a jump or a drift.
  const fb=fa.filter((b,i)=>fa.some((o,j)=>j!==i&&Math.abs(o-b)<=.6)),far=fb.length;
  const marks=[];for(const w of ws){const m=w.m[s]&&w.m[s][k];if(!m||!m.cv)continue;if(m.ok&&Math.abs(m.b-b0)>1)continue;
    const q=dgNear(m,b0);if(!q||q.z<2.5||Math.abs(q.b-b0)>.5)continue;if(!m.ok&&fb.some(b=>{const o=dgNear(m,b,.6);return o&&o.z>=2.5}))continue;agree++;marks.push([m,q.b])}
  return{agree,far,marks}}
// The best candidate across both sources (center channel, downmix) and all the rates.
function dgCand(ws,R){let best=null;for(let s=0;s<2;s++)R.forEach((r,k)=>{const a=dgAcc(ws,s,k);if(!a)return;const sc=a.z-(Math.abs(r-1)<1e-9?0:.15);if(!best||sc>best.sc)best={...a,s,k,r,sc}});
  if(best){const v=dgVotes(ws,best.s,best.k,best.b);best.agree=v.agree;best.far=v.far;best.marks=v.marks}return best}
// Analysis in batches: starts with a few sections and only adds more if the evidence is weak or some sections don't fit.
// energy(t0, W, s), optional: the audio energy (dB at 10 Hz) of source s (0, center channel; 1, downmix), to refine edges.
export async function dgRun(cs,D,R,measure,plan,note,energy){
  const{N,W}=dgWin(D),L=90;let ws=[],T=Math.min(6,N),c=null;
  for(;;){
    const add=dgPick(D,cs,ws,T,W);if(plan&&add.length)plan(add);
    for(const p of add)ws.push({c:p.c,t0:p.t0,W:p.W,m:await measure(p.t0,p.W,R,L)});
    c=dgCand(ws,R);
    const strict=s=>ws.filter(w=>w.m[s]&&w.m[s].some(m=>m&&m.ok)).length,any=Math.max(strict(0),strict(1));
    const clear=c&&c.z>=4&&c.sharp>=.15&&c.agree>=Math.min(5,ws.length)&&c.agree>=.6*ws.length&&c.far===0;
    if(clear||T>=N)break;
    if(T>=12&&(!c||c.z<3)&&any<2)break;
    if(T>=12&&any>=8)break;
    T=Math.min(N,T+6);
  }
  // Source: the candidate's or, without one, the one with more clear sections.
  let s=c?c.s:0;if(!c){const n0=ws.filter(w=>w.m[0].some(m=>m&&m.ok)).length,n1=ws.filter(w=>w.m[1].some(m=>m&&m.ok)).length;s=n1>n0?1:0}
  // From the candidate to the fit: the supporting sections, the far search, the second measurement on each side and the fit. Done at
  // the candidate's rate (empty RR: the fit chooses among all) and, if a rate other than 1 comes out, also at rate 1 (RR=[1]).
  const k1=R.findIndex(r=>Math.abs(r-1)<1e-9),nW=ws.length;
  const pass=async(ws,c,k0,RR,measure)=>{let R2;
    // Sections that confirm a solid candidate count even if their peak doesn't stand out by itself.
    if(c&&c.s===s&&c.far===0&&c.z>=3.3&&c.sharp>=.1&&c.agree>=Math.max(4,3+.12*ws.length)){
      for(const[m,b]of c.marks)if(!m.ok){m.ok=true;m.b=b;m.soft=true}
      // Without a group at another offset, a single clear section far from the candidate doesn't enter the fit; it is checked later
      // with the five measurements, like a section that is off (lost).
      for(const w of ws){const m=w.m[s][c.k];if(m&&m.ok&&Math.abs(m.b-c.b)>1){m.ok=false;w.lost=true}}}
    // At rate 1 the sections may split between two offsets (a jump): each group of two or more clear sections recruits
    // the sections with a visible peak near its offset, as the candidate recruits its own.
    if(RR){const ok=ws.filter(w=>w.m[s][k0]&&w.m[s][k0].ok).map(w=>w.m[s][k0].b),gs=[];
      for(const b of ok){const g=ok.filter(o=>Math.abs(o-b)<=.6);if(g.length>=2){const md=dgMed(g);if(!gs.some(x=>Math.abs(x-md)<=.6))gs.push(md)}}
      for(const w of ws){const m=w.m[s][k0];if(!m||m.ok||!m.cv)continue;let best=null;
        for(const g of gs){const q=dgNear(m,g,.6);if(q&&q.z>=2.5&&Math.abs(q.b-g)<=.5&&(!best||q.z>best.z))best=q}
        if(best){m.ok=true;m.b=best.b;m.soft=true}}}
    // Sections with speech that don't fit: they are searched far away (up to ±7 min), in case the subtitles have a missing or extra scene.
    // A far peak only counts if another section gives the same offset.
    const okb=w=>{const m=w.m[s][k0];return m&&m.ok?m.b:null};
    // Far away there are many more possible offsets: one is valid if a normal section confirms it, or if three sections have their peak there and one gives it clearly.
    // Then every section with a peak near that offset counts, as with the common offset.
    const wide=[],wc=new Map();for(const w of ws){const m=(await measure(w.t0,w.W,[R[k0]],DGWL,true))[s][0];if(m&&m.cv){wc.set(w,m);if(okb(w)==null)wide.push([w,m])}}
    const tops=wide.filter(([,m])=>m.z>=2),done=new Set();
    for(const[,m]of[...tops].sort((a,b)=>b[1].z-a[1].z)){if(!m.ok)continue;const cl=tops.filter(([,x])=>Math.abs(x.b-m.b)<=.6);
      if(!(ws.some(o=>okb(o)!=null&&Math.abs(okb(o)-m.b)<=.6)||cl.length>=3))continue;const bc=dgMed(cl.map(([,x])=>x.b));
      for(const[w,x]of wide){if(done.has(w))continue;const q=dgNear(x,bc,.6);if(!q||q.z<3)continue;done.add(w);w.wr=!x.ok||Math.abs(x.b-bc)>.6;w.m[s]=w.m[s].slice();w.m[s][k0]={...x,ok:true,b:q.b,wide:true,soft:!x.ok||Math.abs(x.b-bc)>.6}}}
    // Levels by consecutive sections: if a scene is missing or extra, the sections on each side of the jump share an offset, and the sum
    // of their curves finds it even if none gives it clearly, as with the common offset. The movie is split where the sum gains
    // most, into up to three levels; each level needs a clear peak and two sections with their peak there. If a level is supported
    // by a single section, up to four more sections are measured in its part of the movie before discarding it.
    {const W0=ws.length?ws[0].W:120;let sq=[],nb=0,Pf=null;
      const prep=()=>{sq=ws.filter(w=>wc.has(w)).sort((a,b)=>a.c-b.c);nb=sq.length?wc.get(sq[0]).cv.length:0;if(sq.some(w=>wc.get(w).cv.length!==nb))sq=[];
        Pf=[new Float32Array(nb)];for(const w of sq){const cv=wc.get(w).cv,p=Pf[Pf.length-1],q=new Float32Array(nb);for(let i=0;i<nb;i++)q[i]=p[i]+Math.max(-3,Math.min(8,cv[i]));Pf.push(q)}};
      const lev=(i,j)=>{const S=new Float32Array(nb);let k=0;for(let x=0;x<nb;x++){S[x]=Pf[j][x]-Pf[i][x];if(S[x]>S[k])k=x}return{i,j,k,b:-DGWL+k*.2,pk:S[k],S}};
      const clear=g=>{if(g.ok!=null)return g.ok;const S=g.S,md=dgMed(S),mad=dgMed(Array.from(S,x=>Math.abs(x-md)))*1.4826||1e-6;let sec=-Infinity;for(let x=0;x<nb;x++)if(Math.abs(x-g.k)*.2>1.5&&S[x]>sec)sec=S[x];
        g.z=(g.pk-md)/mad;g.sharp=(g.pk-sec)/Math.max(g.pk-md,1e-6);const lz=sq.slice(g.i,g.j).map(w=>{const q=dgNear(wc.get(w),g.b,.6);return q&&Math.abs(q.b-g.b)<=.5?q.z:-9});g.sup=lz.filter(z=>z>=2.5).length;g.sup2=lz.filter(z=>z>=2).length;
        g.lz=g.sup>=2?2.5:2;return g.ok=g.sup>=2&&(g.z>=4&&g.sharp>=.15||g.z>=3.5&&g.sharp>=.25)||g.sup2>=2&&g.z>=4.5&&g.sharp>=.4};
      // What the split gives: the levels and, if there are none, the promising level that deserves more sections.
      const split=()=>{const segs=[lev(0,sq.length)];let weak=null;
        for(let it=0;it<2;it++){const cand=[];
          segs.forEach((g,si)=>{for(let m=g.i+2;m<=g.j-2;m++){const A=lev(g.i,m),B=lev(m,g.j);if(Math.abs(A.b-B.b)>=DGVJ)cand.push({gain:A.pk+B.pk-g.pk,si,A,B})}});
          cand.sort((a,b)=>b.gain-a.gain);const top=cand.slice(0,6),ok=top.find(x=>clear(x.A)&&clear(x.B));
          if(!ok){for(const x of top){const[A,B]=clear(x.A)?[x.A,x.B]:clear(x.B)?[x.B,x.A]:[];if(A&&B.j-B.i>=3&&B.z>=3.5&&B.sharp>=.12&&B.sup2>=1){weak=B;break}}break}
          segs.splice(ok.si,1,ok.A,ok.B)}
        return{segs,weak}};
      prep();let r=sq.length>=4?split():{segs:[]};
      if(r.segs.length<2&&r.weak){const g=r.weak,cut=[g.i>0?sq[g.i-1].c:W0/2,...sq.slice(g.i,g.j).map(w=>w.c),g.j<sq.length?sq[g.j].c:D-W0/2],gaps=[];
        for(let i=1;i<cut.length;i++)if(cut[i]-cut[i-1]>=1.1*W0)gaps.push([cut[i-1],cut[i]]);
        gaps.sort((x,y)=>(y[1]-y[0])-(x[1]-x[0]));
        for(const[a,b]of gaps.slice(0,4)){let best=null;
          for(let cc=a+W0/2;cc<=b-W0/2+1e-9;cc+=5){const t0=Math.max(0,Math.min(D-W0,cc-W0/2)),t1=t0+W0;let on=0,k=0;
            for(const q of cs){const qs=q.s/1000,qe=q.e/1000;if(qe>t0&&qs<t1){on+=Math.min(qe,t1)-Math.max(qs,t0);k++}}
            const f=on/W0,sc=(f<.12||f>.88?-100:0)+k*(1-Math.abs(f-.45));if(!best||sc>best.sc)best={sc,t0}}
          if(!best)continue;const m=(await measure(best.t0,W0,[R[k0]],DGWL,true))[s][0];if(!m||!m.cv)continue;
          const mm=[null,null].map(()=>new Array(R.length).fill(null));mm[s][k0]={...m,ok:false};const w={c:best.t0+W0/2,t0:best.t0,W:W0,m:mm,extra:true};ws.push(w);wc.set(w,m)}
        prep();r=split()}
      if(r.segs.length>1)for(const g of r.segs)for(const w of sq.slice(g.i,g.j)){const x=wc.get(w),q=dgNear(x,g.b,.6);if(!q||q.z<g.lz||Math.abs(q.b-g.b)>.5||okb(w)!=null)continue;
        w.wr=!(c&&Math.abs(g.b-c.b)<=1);w.m[s]=w.m[s].slice();w.m[s][k0]={...x,ok:true,b:q.b,wide:true,soft:true}}}
    // An offset given by a single section is measured again on each side before believing or discarding it.
    {const pts=ws.filter(w=>okb(w)!=null).sort((a,b)=>a.c-b.c);
      for(let i=0;i<pts.length;i++){const w=pts[i],b=okb(w),nb=[pts[i-1],pts[i+1]].filter(Boolean).map(okb);if(!nb.length||nb.some(x=>Math.abs(x-b)<=.6))continue;
        for(const d of[-w.W/3,w.W/3,-2*w.W/3,2*w.W/3]){const t0=Math.max(0,Math.min(D-w.W,w.t0+d)),m=(await measure(t0,w.W,[R[k0]],Math.max(L,Math.abs(b)+30),true))[s][0];
          if(m&&m.ok&&Math.abs(m.b-b)<=.6){const mm=[null,null].map(()=>new Array(R.length).fill(null));mm[s][k0]=m;ws.push({c:t0+w.W/2,t0,W:w.W,m:mm,extra:true})}}}}
    // The fit walks the sections in time order; the batches leave them unordered.
    const ord=ws.map((w,i)=>i).sort((a,b)=>ws[a].c-ws[b].c);
    R2=await dgFit(ord.map(i=>({c:ws[i].c,m:RR?[ws[i].m[s][k0]]:ws[i].m[s]})),RR||R,async(t0,W_,rs,L_)=>(await measure(t0,W_,rs,L_))[s]);
    if(energy&&R2.kind==='pw'&&!R2.ver)await dgCutEdges(R2,cs,t=>energy(t[0],t[1]-t[0],s));
    return{ws,R2,ord}};
  let k0=c&&c.s===s?c.k:Math.max(0,k1),P0=await pass(ws,c,k0,null,measure);
  // A frame rate change is more than a jump: at rate 1, each section with its own supporting sections. Rate 1 wins if it explains
  // the sections clearly better (0.1 s less mean error), or as well (up to 0.05 s more) with no more pieces, without losing more than one measured section. A straight-line fit at rate 1 that slopes like another rate isn't rate 1: it doesn't compete.
  // That way a jump of just over 1 s isn't taken for a different frame rate with several jumps.
  const pc=R=>R.kind==='lin'?1:R.kind==='pw'?R.pts.length-1:Infinity,A=P0.R2,
    nu=(P,k)=>P.ws.filter(w=>!w.extra&&w.m[s][k]&&w.m[s][k].ok).length;
  if(k1>=0&&(A.kind==='lin'||A.kind==='pw')&&!A.ver&&Math.abs((A.mr||A.r||A.S)-1)>1e-9){
    const w1=ws.slice(0,nW).map(w=>({...w,lost:false,wr:false,m:w.m.map(a=>a.map(m=>m&&{...m}))})),a1=dgAcc(w1,s,k1);let c1=null;
    if(a1){const v=dgVotes(w1,s,k1,a1.b);c1={...a1,s,k:k1,r:1,agree:v.agree,far:v.far,marks:v.marks}}
    const P1=await pass(w1,c1,k1,[R[k1]],(t0,W_,rs,L_)=>measure(t0,W_,rs,L_,true)),B=P1.R2;
    if((B.kind==='lin'&&Math.abs(B.S-1)<5e-4||B.kind==='pw')&&!B.ver&&nu(P1,k1)>=nu(P0,k0)-1&&(B.err+.1<A.err||B.err<=A.err+.05&&pc(B)<=pc(A))){P0=P1;k0=k1;P1.R2.r1=true}}
  ws=P0.ws;const{R2,ord}=P0;
  // Confirmation measurements aren't sections of the animation: their data doesn't come from the fit.
  for(const key of['okw','res','we','sf'])if(R2[key]){const o=new Array(ws.length);ord.forEach((i,j)=>o[i]=R2[key][j]);o.length=nW;R2[key]=o}
  // A clear-peak section that is off the fit is measured again before flagging it: five measurements, in place and shifted to
  // either side, at the fit's rate. Each one only counts if its peak falls nearby: between the fit's offset and the one the
  // section gave, with a margin of DGNR seconds; a peak farther away is a false match, and the peak is searched within that
  // window. If they have almost no speech, the section is left as no clear speech (nv); if most fall on the fit, it was
  // measurement noise; if almost all say the same, it's a local offset (loc), with its edges and size. With three or more valid
  // measurements that agree (same side and within 0.4 s of each other), their median decides: below DGT, it was noise; from DGT up,
  // a local offset of that size. If they are split, it needs review (rv). A clear section set aside before the fit (lost)
  // goes through the same and, unless it has no clear speech, counts as measured again, with the offset of its measurements.
  if(R2.res&&R2.mr&&!R2.ver){const lost=i=>ws[i].lost&&R2.res[i]==null&&!(R2.okw&&R2.okw[i]);
    const I=R2.res.map((r,i)=>i).filter(i=>R2.res[i]!=null&&R2.res[i]>=DGT&&!(R2.sf&&R2.sf[i])||lost(i));
    if(I.length&&note)note(I.length);const Rm={...R2,r:R2.mr};
    for(const i of I){const w=ws[i],mm=[],lo=lost(i),o=w.m[s][k0],so=o&&o.b!=null?dgResS(Rm,w.c,o.b):null;
      // The window: from the fit's offset in this section (o.b - so) to the one the section gave (o.b), with a margin.
      const win=so==null?null:[Math.min(o.b,o.b-so)-DGNR,Math.max(o.b,o.b-so)+DGNR],
        pk=m=>!m?null:!win?(m.ok?m.b:null):m.ok&&m.b>=win[0]&&m.b<=win[1]?m.b:dgPeakIn(m,win[0],win[1]);
      for(const d of[-2*w.W/3,-w.W/3,0,w.W/3,2*w.W/3]){const t0=Math.max(0,Math.min(D-w.W,w.t0+d)),m=(await measure(t0,w.W,[R2.mr],L,true))[s][0],b=pk(m);mm.push({t0,b,s:b!=null?dgResS(Rm,t0+w.W/2,b):null})}
      const g=mm.filter(x=>x.s!=null),fit=g.filter(x=>Math.abs(x.s)<DGT),off=g.filter(x=>Math.abs(x.s)>=DGT),up=off.filter(x=>x.s>0).length;
      // Same side: all above 0 or none; a measurement right at 0 counts as below, and the median, already below
      // DGT, leaves it as noise.
      const gs=g.map(x=>x.s),gu=gs.filter(v=>v>0).length,gm=g.length?dgMed(gs):0,
        agree=g.length>=3&&(gu===0||gu===g.length)&&Math.max(...gs)-Math.min(...gs)<=.4;
      const back=q=>{if(!lo)return;R2.res[i]=Math.abs(dgMed(q.map(x=>x.s)));if(R2.okw)R2.okw[i]=true;if(R2.we)R2.we[i]=(w.c-dgMed(q.map(x=>x.b)))/R2.mr-w.c;if(R2.sf)R2.sf[i]=false};
      if(g.length<=2){(R2.nv||(R2.nv=[]))[i]=true;R2.res[i]=null}
      else if(fit.length>=3){back(fit);R2.res[i]=Math.max(...fit.map(x=>Math.abs(x.s)))}
      else if(agree&&Math.abs(gm)<DGT){back(g);R2.res[i]=Math.abs(gm)}
      else{const q=off.length>=4&&(up===0||up===off.length)&&Math.max(...off.map(x=>x.s))-Math.min(...off.map(x=>x.s))<=.4?off:agree?g:null;
        if(q){back(q);const x={i,d:dgMed(q.map(x=>x.s)),t0:Math.min(...q.map(x=>x.t0)),t1:Math.max(...q.map(x=>x.t0))+w.W};if(energy)await dgEdges(x,R2,cs,w.W,t=>energy(t[0],t[1]-t[0],s));(R2.loc||(R2.loc=[])).push(x)}
        else{back(g);(R2.rv||(R2.rv=[])).push({i,t0:Math.min(...mm.map(x=>x.t0)),t1:Math.max(...mm.map(x=>x.t0))+w.W})}}}}
  // How far it has been checked: the first and the last clear section. Supporting ones count; those recruited far away don't.
  if(R2.okw){const cs_=ws.slice(0,nW).filter((w,i)=>R2.okw[i]&&!w.wr).map(w=>w.c);if(cs_.length)R2.span=[Math.min(...cs_),Math.max(...cs_)]}
  R2.src=s;
  // If the offset goes up and down, neither a line nor a few jumps explain it: it is followed line by line, and that curve replaces the fit only if it wins.
  if(energy&&!R2.ver){const cv=await dgCurve(cs,D,R2,energy,()=>note&&note(0));if(cv&&cv.use)return dgCurveR(cv,R2,ws.slice(0,nW))}
  return R2;
}
// The offset line by line, for one that goes up and down along the movie.
// Each line scores the speech that falls inside it at every possible offset, within ±3 s of the fit, and the path with the highest total
// is found, with a cost for each change (Viterbi). With LM at 8 it didn't follow half-second changes lasting half a minute. Moving earlier never exceeds the gap between lines: no broken order and no new overlaps.
// It replaces the fit (use) only if it wins in cross-validation, over blocks of lines it hasn't seen (t and gain per line), and
// moves at least 20% of the lines by more than 0.3 s.
async function dgCurve(cs,D,R,energy,note){
  const ST=.05,M=3,ND=121,KP=.2,LM=5,BK=8,good=R.kind==='lin'||R.kind==='pw',line=cs.filter(c=>c.e-c.s>=300).sort((a,b)=>a.s-b.s),src=good?[R.src||0]:[0,1];
  if(line.length<80)return null;
  if(note)note();
  // Running sum of the energy, normalized with the mean and deviation of ±20 s. Requested in chunks, so the whole movie isn't decoded at once.
  const X=[],N=Math.floor(D*10);
  for(const s of src){const e=new Float32Array(N);for(let i=0;i<N;i+=1200){const k=Math.min(1200,N-i);e.set((await energy(i/10,k/10+.05,s)).subarray(0,k),i)}
    const P=new Float64Array(N+1),Q=new Float64Array(N+1),x=new Float64Array(N+1);for(let i=0;i<N;i++){P[i+1]=P[i]+e[i];Q[i+1]=Q[i]+e[i]*e[i]}
    for(let i=0;i<N;i++){const a=Math.max(0,i-200),b=Math.min(N,i+200),m=(P[b]-P[a])/(b-a),sd=Math.max(3,Math.sqrt(Math.max(0,(Q[b]-Q[a])/(b-a)-m*m)));x[i+1]=x[i]+Math.max(-2.5,Math.min(2.5,(e[i]-m)/sd))}X[s]=x}
  const at=(x,t)=>{const u=Math.max(0,Math.min(x.length-1.001,t*10)),k=Math.floor(u);return x[k]+(x[k+1]-x[k])*(u-k)};
  // Where it starts from: the fit, or a line at rate 1 or the fit's rate with the offset that scores highest within ±20 s.
  const bases=good?[{f:x=>dgY(R,x),r:R.mr||R.r||1,s:src[0]}]:[];
  for(const r of new Set([1,R.mr||R.r||1]))for(const s of src){const v=[];for(let i=0;i<=400;i++){const b=-20+i*.1;let S=0;for(const c of line)S+=at(X[s],r*c.e/1000+b)-at(X[s],r*c.s/1000+b);v.push(S)}
    let k=5,q=-Infinity;for(let i=5;i<v.length-5;i++){let S=0;for(let j=-5;j<=5;j++)S+=v[i+j];if(S>q){q=S;k=i}}const b=-20+k*.1;bases.push({f:x=>r*x+b,r,s})}
  const score=b=>line.map(c=>{const a=b.f(c.s/1000),z=b.f(c.e/1000),S=new Float32Array(ND);for(let k=0;k<ND;k++){const d=-M+k*ST;S[k]=KP*(at(X[b.s],z+d)-at(X[b.s],a+d))}return{xs:c.s/1000,xe:c.e/1000,a,z,S}});
  const path=L=>{let C=new Float64Array(ND);const bk=[];
    L.forEach((l,i)=>{const A=new Float64Array(ND),B=new Int16Array(ND);
      if(i){const gap=Math.max(0,Math.floor((l.a-L[i-1].z)/ST+1e-6));
        for(let k=0,m=0;k<ND;k++){if(k&&C[k]>C[m]-LM*ST*(k-m))m=k;A[k]=C[m]-LM*ST*(k-m);B[k]=m;for(let j=k+1;j<=Math.min(ND-1,k+gap);j++){const v=C[j]-LM*ST*(j-k);if(v>A[k]){A[k]=v;B[k]=j}}}}
      for(let k=0;k<ND;k++)A[k]+=l.S[k];bk.push(B);C=A});
    let k=0;for(let j=1;j<ND;j++)if(C[j]>C[k])k=j;const v=C[k],p=[];for(let i=L.length-1;i>=0;i--){p[i]=k;k=bk[i][k]}return{p,v}};
  let B=null;for(const b of bases){b.L=score(b);const q=path(b.L);if(!B||q.v>B.v+3){B=b;B.v=q.v;B.p=q.p}}
  const L=B.L,p=B.p,ref=good?bases[0].L:L,co=I=>{let k=0,q=-Infinity;for(let j=0;j<ND;j++){let S=0;for(const i of I)S+=ref[i].S[j];if(S>q){q=S;k=j}}return k};
  // Cross-validation: the curve from half of the blocks, scored on the other half, against the fit. half: both curves, on every line.
  const g=[],half=[];
  for(const f of[0,1]){const tr=[],te=[];L.forEach((_,i)=>(Math.floor(i/BK)%2===f?te:tr).push(i));const q=path(tr.map(i=>L[i])).p,k0=co(tr);let j=0;
    const all=L.map((l,i)=>{while(j<tr.length&&tr[j]<i)j++;if(tr[j]===i)return q[j];const a=j?q[j-1]:q[0],b=j<tr.length?q[j]:q[q.length-1],ta=j?L[tr[j-1]].z:0,tb=j<tr.length?L[tr[j]].a:ta,w=j&&j<tr.length&&tb>ta?(l.a-ta)/(tb-ta):0;return Math.round(a+(b-a)*Math.max(0,Math.min(1,w)))});
    half.push(all);for(const i of te){const n=Math.floor(i/BK);g[n]=(g[n]||0)+L[i].S[all[i]]-ref[i].S[k0]}}
  const sum=g.reduce((a,b)=>a+b,0),t=sum/Math.sqrt(g.reduce((a,b)=>a+b*b,0)||1),per=sum/L.length,kc=good?0:-M+co(L.map((_,i)=>i))*ST,
    frac=L.filter((l,i)=>Math.abs(l.a-M+p[i]*ST-(good?ref[i].a:l.a+kc))>.3).length/L.length;
  // Sync points: the start and end of each line, minus those not needed within 0.1 s (Douglas–Peucker).
  const Z=[];L.forEach((l,i)=>{const d=-M+p[i]*ST;for(const[x,y]of[[l.xs,l.a+d],[l.xe,l.z+d]]){const q=Z[Z.length-1];if(!q||x>q[0]+.001&&y>q[1]+.0015)Z.push([x,y])}});
  const keep=new Set([0,Z.length-1]),st=[[0,Z.length-1]];while(st.length){const[a,b]=st.pop(),s=(Z[b][1]-Z[a][1])/(Z[b][0]-Z[a][0]);let m=.1,k=-1;for(let i=a+1;i<b;i++){const e=Math.abs(Z[i][1]-Z[a][1]-s*(Z[i][0]-Z[a][0]));if(e>m){m=e;k=i}}if(k>0){keep.add(k);st.push([a,k],[k,b])}}
  // Before the first line and after the last, the starting rate: with two or more points, the last piece is extended.
  const Q=Z.filter((_,i)=>keep.has(i)),q0=Q[0],q1=Q[Q.length-1],pts=[[q0[0]-60,q0[1]-60*B.r],...Q,[q1[0]+60,q1[1]+60*B.r]];
  // Per line: where it ends up (y–z), how much speech it holds (in deviations, per sample) and how much the curves of each half differ.
  const ln=L.map((l,i)=>({x:l.xs,y:l.a-M+p[i]*ST,z:l.z-M+p[i]*ST,v:l.S[p[i]]/KP/Math.max(1,(l.z-l.a)*10),h:Math.abs(half[0][i]-half[1][i])*ST}));
  return{use:t>=3&&per>=.05&&frac>=.2,t,per,frac,pts,ln,r:B.r,s:B.s}}
// The curve, shaped like a fit. Each section is judged by its lines: no clear speech if they hold almost none; if the curves of
// each half don't agree there, it needs review. What needs review isn't the measured window: it's the consecutive lines, also
// outside it, where the two curves differ by at least two thirds of their largest difference in the section.
export function dgCurveR(cv,R,ws){
  const doubt=(i,w)=>{const L=cv.ln;let k=-1;L.forEach((l,j)=>{if(l.y>=w.t0&&l.y<w.t0+w.W&&(k<0||l.h>L[k].h))k=j});const m=Math.max(DGT,L[k].h*2/3)-1e-6;let a=k,b=k;while(a>0&&L[a-1].h>=m)a--;while(b<L.length-1&&L[b+1].h>=m)b++;return{i,t0:L[a].y,t1:L[b].z}};
  const out={kind:'pw',r:cv.r,mr:cv.r,pts:cv.pts,cuts:[],n:ws.length,src:cv.s,ver:null,r1:true,okw:[],res:[],we:[],sf:[]},rv=[];
  ws.forEach((w,i)=>{const q=cv.ln.filter(l=>l.y>=w.t0&&l.y<w.t0+w.W),ok=q.length>=3&&dgMed(q.map(l=>l.v))>=DGCV,h=ok?dgMed(q.map(l=>l.h)):null;
    out.okw[i]=ok;out.res[i]=h;out.we[i]=ok?dgMed(q.map(l=>l.x-l.y)):null;out.sf[i]=false;if(ok&&h>=DGT)rv.push(doubt(i,w))});
  const c=ws.filter((_,i)=>out.okw[i]).map(w=>w.c),e=out.res.filter(x=>x!=null);out.used=c.length;out.err=e.length?e.reduce((a,b)=>a+b,0)/e.length:null;
  if(c.length)out.span=[Math.min(...c),Math.max(...c)];if(rv.length)out.rv=rv.sort((a,b)=>a.t0-b.t0);
  // Which offsets it moves between, positive if late; without the 2% of lines at each end.
  const d=cv.ln.map(l=>cv.r*l.x-l.y).sort((a,b)=>a-b),at=f=>d[Math.round(f*(d.length-1))];out.curve=[at(.02),at(.98)];return out}
// How much a line's speech stands out when placed at [a, b]: the energy inside minus that of half a second on each side.
// With lines almost back to back, the energy inside barely changes when moving it; that of the sides does.
function dgOn(eAt,a,b){const m=eAt(a,b),l=eAt(a-.5,a),r=eAt(b,b+.5);return m==null||l==null||r==null?null:m-(l+r)/2}
// The edges of a local offset, line by line: near each edge given by the measurements, every line compares how much its speech
// stands out where the fit puts it and where the local offset would; the edge is the point that best separates the two. It is
// changed only if at least two thirds of the lines that switch sides confirm it; otherwise the measured edges stay.
// If none switches sides, the edge was already good, but the step still happens in the gap between lines.
// t0 and t1, the first and last lines that are off; o0 and o1, the last and first that aren't, on the outside.
async function dgEdges(x,R,cs,W,energy){
  const d=x.d,lo=x.t0-W/3,hi=x.t1+W/3,mid=(x.t0+x.t1)/2,a0=Math.max(0,lo-Math.abs(d)-3),E=await energy([a0,hi+Math.abs(d)+3]);
  const eAt=(a,b)=>{let v=0,n=0;for(let i=Math.max(0,Math.round((a-a0)*10));i<Math.min(E.length,Math.round((b-a0)*10));i++){v+=E[i];n++}return n?v/n:null};
  const ln=[];for(const c of cs){const a=dgY(R,c.s/1000),b=dgY(R,c.e/1000);if(a==null||b-a<.4||b<lo||a>hi)continue;const e0=dgOn(eAt,a,b),e1=dgOn(eAt,a+d,b+d);if(e0!=null&&e1!=null)ln.push({a,b,dl:e1-e0})}
  ln.sort((p,q)=>p.a-q.a);
  // in: true if the lines inside come after the edge (left edge).
  const edge=(z,cur,inn)=>{if(z.length<2)return null;let best=null;
    for(let k=1;k<z.length;k++){let sc=0;z.forEach((q,j)=>sc+=(inn?j>=k:j<k)?q.dl:-q.dl);if(!best||sc>best.sc)best={sc,k}}
    const k=best.k,b=(z[k-1].b+z[k].a)/2,ch=z.filter(q=>q.a>Math.min(b,cur)&&q.a<Math.max(b,cur));
    const agree=ch.filter(q=>(inn?q.a>b:q.a<b)?q.dl>0:q.dl<0).length;return agree>=2/3*ch.length?{o:inn?z[k-1].b:z[k].a,t:inn?z[k].a:z[k-1].b}:null};
  const L=edge(ln.filter(q=>q.a>=lo&&q.a<Math.min(x.t0+2*W/3,mid)),x.t0,true),Rr=edge(ln.filter(q=>q.a>=Math.max(x.t1-2*W/3,mid)&&q.a<hi),x.t1,false);
  if(L){x.o0=L.o;x.t0=L.t}if(Rr){x.o1=Rr.o;x.t1=Rr.t}}
// Where each jump goes, line by line: between the two measured sections around it, every line compares how much its speech
// stands out at the offset before and at the one after, and the jump goes in the gap between lines that best separates them, with
// the same two-thirds rule. That way it happens in that gap instead of being spread over the whole space between measurements.
// The jumps of a different cut aren't touched: lines are missing or extra there, and there is no single point of change.
async function dgCutEdges(R,cs,energy){
  for(const cut of R.cuts){const P=R.pts,j=P.findIndex((p,k)=>k+1<P.length&&Math.abs(p[1]-cut.from)<1e-6&&Math.abs(P[k+1][1]-cut.to)<1e-6);if(j<0)continue;
    // Only between sections up to 150 s apart: beyond that too much audio would have to be decoded, and the jump is spread as before.
    if(P[j+1][0]-P[j][0]>150)continue;
    const r=R.r,[xa,ya]=P[j],[xc,yc]=P[j+1],yA=x=>ya+(x-xa)*r,yC=x=>yc+(x-xc)*r,lo=Math.min(yA(xa),yC(xa)),hi=Math.max(yA(xc),yC(xc)),a0=Math.max(0,lo-3),E=await energy([a0,hi+3]);
    const eAt=(a,b)=>{let v=0,n=0;for(let i=Math.max(0,Math.round((a-a0)*10));i<Math.min(E.length,Math.round((b-a0)*10));i++){v+=E[i];n++}return n?v/n:null};
    const z=[];for(const c of cs){const a=c.s/1000,b=c.e/1000;if(a<=xa||b>=xc||b-a<.4)continue;const e0=dgOn(eAt,yA(a),yA(b)),e1=dgOn(eAt,yC(a),yC(b));if(e0!=null&&e1!=null)z.push({a,b,dl:e1-e0})}
    z.sort((p,q)=>p.a-q.a);if(z.length<2)continue;
    let best=null;for(let k=0;k<=z.length;k++){let sc=0;z.forEach((q,i)=>sc+=i>=k?q.dl:-q.dl);if(!best||sc>best.sc)best={sc,k}}
    const k=best.k,agree=z.filter((q,i)=>i>=k?q.dl>0:q.dl<0).length;if(agree<2/3*z.length)continue;
    // The two new points: the end of the last line at the earlier offset and the start of the first at the later one.
    const x1=k?z[k-1].b:xa,x2=k<z.length?z[k].a:xc,p1=[x1,yA(x1)],p2=[x2,yC(x2)];if(!(x2>x1)||!(p2[1]>p1[1]))continue;
    R.pts=[...P.slice(0,j+1),...[p1,p2].filter(p=>p[0]>xa+1e-6&&p[0]<xc-1e-6),...P.slice(j+1)];cut.from=p1[1];cut.to=p2[1]}}
async function dgFit(ws,R,measure){
  const n=ws.length,L=90;
  // Rate: the one that leaves more sections agreeing on the same offset
  let pick=null;
  R.forEach((r,k)=>{
    const v=ws.filter(w=>w.m[k]&&w.m[k].ok).map(w=>w.m[k].b);if(v.length<3)return;
    // Groups of sections at the same offset: the largest counts and, at half weight, the others of two or more (a different cut has several).
    const so=[...v].sort((x,y)=>x-y),gs=[];for(let i=0;i<so.length;){let j=i;while(j+1<so.length&&so[j+1]-so[i]<=.6)j++;gs.push(so.slice(i,j+1));i=j+1}
    gs.sort((x,y)=>y.length-x.length);const md=dgMed(gs[0]),mad=dgMed(v.map(b=>Math.abs(b-md)));
    const sc=gs[0].length+.5*gs.slice(1).filter(g=>g.length>=2).reduce((a,g)=>a+g.length,0)-Math.min(mad,5)*.1-(Math.abs(r-1)<1e-9?0:.01);
    if(!pick||sc>pick.sc)pick={k,r,sc};
  });
  const k1=R.findIndex(r=>Math.abs(r-1)<1e-9),okw=k=>ws.map(w=>!!(w.m[k]&&w.m[k].ok));
  // How far each measured section still is from the suggested fix.
  const rsd=f=>ws.map(w=>{const m=w.m[pick.k];return m&&m.ok?Math.abs(w.c-f((w.c-m.b)/pick.r)):null});
  // And how far off it is now, without a fix: the offset seen in the animation.
  const we=()=>ws.map(w=>{const m=w.m[pick.k];return m&&m.ok?(w.c-m.b)/pick.r-w.c:null});
  // A section with a weak peak confirms the common offset, but isn't enough to flag one that is off.
  const sf=()=>ws.map(w=>{const m=w.m[pick.k];return!!(m&&m.soft)});
  if(!pick){const v1=k1<0?[]:ws.filter(w=>w.m[k1]&&w.m[k1].ok).map(w=>w.m[k1].b);return{kind:'none',n,used:v1.length,near:v1.length>0&&v1.every(b=>Math.abs(b)<.3),okw:k1<0?null:okw(k1)}}
  const r=pick.r,P=ws.filter(w=>w.m[pick.k]&&w.m[pick.k].ok).map(w=>{const b=w.m[pick.k].b;return{x:(w.c-b)/r,y:w.c,d:b,soft:!!w.m[pick.k].soft}});
  const used=P.length;
  // Levels: consecutive sections at the same offset. A level of a single unconfirmed section is noise.
  // A jump of 2 s or more between levels of two or more sections isn't an offset to correct: the subtitles are for a different cut.
  let lv=[];for(const q of P){const g=lv[lv.length-1];if(g&&Math.abs(q.d-g.md)<=.6){g.push(q);g.md=dgMed(g.map(z=>z.d))}else{const n=[q];n.md=q.d;lv.push(n)}}
  const lone=lv.filter(g=>g.length<2).map(g=>g[0]);lv=lv.filter(g=>g.length>=2);for(let i=1;i<lv.length;i++)if(Math.abs(lv[i].md-lv[i-1].md)<=.6){lv[i-1].push(...lv[i]);lv[i-1].md=dgMed(lv[i-1].map(z=>z.d));lv.splice(i,1);i--}
  let ver=lv.length>=2&&lv.some((g,i)=>i&&Math.abs(g.md-lv[i-1].md)>=DGVJ);
  // With few clear sections, a single one giving a very different offset is enough for doubt: the whole movie isn't corrected blindly.
  const far=lv.length===1?lone.filter(q=>Math.abs(q.d-lv[0].md)>=DGVJ):[];
  if(!ver&&far.length&&used<=6){const g=lv[0],st=far.map(q=>{const a=q.y<g[0].y;return{from:a?q.y:g[g.length-1].y,to:a?g[0].y:q.y,jump:a?g.md-q.d:q.d-g.md}});
    return{kind:'none',n,used,near:false,okw:okw(pick.k),ver:{steps:st,fix:false},we:we(),sf:sf()}}
  // Few clear sections in a long movie: nothing is suggested.
  if(used<4&&n>=10){return{kind:'none',n,used,near:false,okw:okw(pick.k)}}
  // Is a straight line enough (offset and maybe frame rate)?
  const lin=dgLine(P.map(q=>[q.x,q.y]));let S=lin.S,B=lin.B;
  const res=(S_,B_)=>P.map(q=>Math.abs(q.y-S_*q.x-B_));
  let rr=res(S,B);
  const near=R.reduce((a,x)=>Math.abs(x-S)<Math.abs(a-S)?x:a,R[0]);
  if(Math.abs(near-S)<4e-4){const Bn=dgMed(P.map(q=>q.y-near*q.x)),rn=res(near,Bn);if(dgMed(rn)<=dgMed(rr)+.05){S=near;B=Bn;rr=rn}}
  // Two consecutive clear-peak sections off the line on the same side aren't noise: there is a jump.
  const sg=P.map((q,i)=>{const d=q.y-S*q.x-B;return P[i].soft||Math.abs(d)<=.35?0:Math.sign(d)}),jump=sg.some((v,i)=>v&&v===sg[i+1]);
  // The line is valid if it explains almost everything; even so it is compared with the sections, in case a jump explains it better.
  const linR=!ver&&!jump&&rr.filter(e=>e<=.3).length>=.8*used?{kind:'lin',S,B,snap:R.some(x=>Math.abs(x-S)<1e-9),n,used,err:rr.reduce((a,e)=>a+e,0)/used,okw:okw(pick.k),mr:pick.r,res:rsd(x=>S*x+B),we:we(),sf:sf()}:null;
  // By sections: consecutive groups at the same offset; between groups, a jump
  let runs=[];if(ver)runs=lv.map(g=>[...g]);else for(const q of P){const g=runs[runs.length-1];if(g&&Math.abs(q.d-g[g.length-1].d)<=.4)g.push(q);else runs.push([q])}
  for(let i=1;i<runs.length-1;i++)if(runs[i].length===1&&Math.abs(runs[i-1][runs[i-1].length-1].d-runs[i+1][0].d)<=.4){runs[i-1].push(...runs[i+1]);runs.splice(i,2);i--}
  if(runs.length>1&&runs[0].length===1)runs.shift();
  if(runs.length>1&&runs[runs.length-1].length===1)runs.pop();
  // A jump smaller than the measurement noise isn't a jump: the groups are merged.
  for(let i=1;i<runs.length;i++){const a=dgMed(runs[i-1].map(q=>q.d)),c=dgMed(runs[i].map(q=>q.d));if(Math.abs(c-a)<.35){runs[i-1].push(...runs[i]);runs.splice(i,1);i--}}
  // Against a line that is already valid, only long groups count: a jump seen in several sections on each side.
  if(linR&&(runs.length<2||runs.some(g=>g.length<3)))return linR;
  // A single group without jumps: it's an offset (maybe with frame rate) with measurement noise, not a drift.
  if(runs.length===1){const g=runs[0],B=dgMed(g.map(q=>q.d)),dv=g.map(q=>Math.abs(q.d-B));if(Math.max(...dv)<=.6)return{kind:'lin',S:r,B,snap:true,n,used,err:dv.reduce((a,e)=>a+e,0)/g.length,okw:okw(pick.k),mr:pick.r,res:rsd(x=>x*r+B),we:we(),sf:sf()}}
  // Before measuring more: if the line was already valid, the sections must explain it clearly better.
  const ptsOf=()=>{const q=[];for(const g of runs){q.push([g[0].x,g[0].y]);if(g.length>1)q.push([g[g.length-1].x,g[g.length-1].y])}for(let i=1;i<q.length;i++)if(q[i][0]<=q[i-1][0]||q[i][1]<=q[i-1][1]){q.splice(i,1);i--}return q};
  const fOf=q=>x=>{let j=1;while(j<q.length-1&&x>q[j][0])j++;const p0=q[j-1],p1=q[j]||p0,k=p1===p0?r:(p1[1]-p0[1])/(p1[0]-p0[0]);return p0[1]+(x-p0[0])*k};
  if(linR){const q=ptsOf(),f=fOf(q),e0=P.reduce((a,p)=>a+Math.abs(p.y-f(p.x)),0)/used;if(!(q.length>=2&&e0<.6*linR.err))return linR}
  const cuts=[];
  for(let i=0;i+1<runs.length;i++){
    const A=runs[i],C=runs[i+1],dA=dgMed(A.map(q=>q.d)),dC=dgMed(C.map(q=>q.d));
    for(let it=0;it<5;it++){
      const ya=A[A.length-1].y,yc=C[0].y;if(yc-ya<150)break;
      // If the center has no clear speech, a third and two thirds are tried before giving up.
      let mid=0,m=null;const Lc=Math.max(L,Math.abs(dA)+30,Math.abs(dC)+30);for(const f of[.5,1/3,2/3]){mid=ya+(yc-ya)*f;m=(await measure(mid-30,60,[r],Lc))[0];if(m&&m.ok)break}if(!m||!m.ok)break;
      const q={x:(mid-m.b)/r,y:mid,d:m.b};
      if(Math.abs(m.b-dA)<=.4){const i=A.findIndex(z=>z.y>mid);if(i<0)A.push(q);else A.splice(i,0,q)}else if(Math.abs(m.b-dC)<=.4){const i=C.findIndex(z=>z.y>mid);if(i<0)C.push(q);else C.splice(i,0,q)}else break;
    }
    cuts.push({from:A[A.length-1].y,to:C[0].y,jump:dC-dA});
  }
  const pts=ptsOf(),pwf=fOf(pts);
  const err=P.reduce((a,q)=>a+Math.abs(q.y-pwf(q.x)),0)/used;
  // A different cut: it says where each missing or extra scene is; fixing is offered only if each level has several sections and almost nothing is left out.
  const vr=ver?{steps:cuts.filter(x=>Math.abs(x.jump)>=DGVJ),fix:pts.length>=2&&used>=5&&err<=.5&&used-lv.reduce((a,g)=>a+g.length,0)<=Math.max(1,Math.round(.15*used))}:null;
  if(!vr&&err>1)return{kind:'none',n,used,near:false,okw:okw(pick.k),we:we(),sf:sf()};
  return{kind:pts.length>=2?'pw':'none',r,pts,cuts,n,used,err,okw:okw(pick.k),mr:pick.r,res:pts.length>=2?rsd(pwf):null,we:we(),sf:sf(),ver:vr};
}
// Voice band filter (250–3500 Hz): returns f(x), which filters sample by sample.
export function dgVoice(sr){
  const bq=(hp,f)=>{const w=2*Math.PI*f/sr,c=Math.cos(w),al=Math.sin(w)*Math.SQRT1_2,a0=1+al,b=hp?[(1+c)/2,-(1+c),(1+c)/2]:[(1-c)/2,1-c,(1-c)/2];return[b[0]/a0,b[1]/a0,b[2]/a0,-2*c/a0,(1-al)/a0]};
  const A=bq(1,250),B=bq(0,Math.min(3500,sr*.45));let x1=0,x2=0,y1=0,y2=0,u1=0,u2=0,z1=0,z2=0;
  return x=>{const y=A[0]*x+A[1]*x1+A[2]*x2-A[3]*y1-A[4]*y2;x2=x1;x1=x;y2=y1;y1=y;const z=B[0]*y+B[1]*u1+B[2]*u2-B[3]*z1-B[4]*z2;u2=u1;u1=y;z2=z1;z1=z;return z};
}
// How far a section is from the fit; from DGT up, it is flagged as off. DGCV: the minimum speech inside a section's lines to count it as measured.
export const DGT=.3;
export const DGVJ=2;
const DGWL=420,DGNR=2,DGCV=.15;
// How far a measurement is from the fit, signed: positive, the speech comes after where the fit puts the line.
function dgResS(R,c,b){if(b==null)return null;const y=dgY(R,(c-b)/(R.r||R.S||1));return y==null?null:c-y}
// Where the fit puts a moment x of the subtitles (s).
function dgY(R,x){const r=R.r||R.S||1;if(R.kind==='lin')return R.S*x+R.B;if(R.kind!=='pw')return null;
  const P=R.pts;let j=1;while(j<P.length-1&&x>P[j][0])j++;const p0=P[j-1],p1=P[j]||p0,k=p1===p0?r:(p1[1]-p0[1])/(p1[0]-p0[0]);return p0[1]+(x-p0[0])*k}
export function dgResAt(R,c,b){const v=dgResS(R,c,b);return v==null?null:Math.abs(v)}

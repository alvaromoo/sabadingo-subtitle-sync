// A more realistic synthetic 5.1 movie: dialogue only in the center channel, music and effects in the rest, louder than the speech.
const fs=require('fs'),path=require('path');
module.exports=function(out,D=900){const SR=8000,CH=6;
let seed=11;const rnd=()=>((seed=(seed*16807)%2147483647)/2147483647);
const truth=[];for(let t=5;t<D-10;){const d=1+rnd()*2.5;truth.push([t,t+d]);t+=d+(rnd()<0.7?0.3+rnd()*1.7:3+rnd()*12)}
const n=D*SR,pcm=new Int16Array(n*CH);
const set=(i,c,v)=>{const k=i*CH+c;pcm[k]=Math.max(-32767,Math.min(32767,pcm[k]+v*32767))};
// continuous music in L, R, Ls, Rs and LFE: low chords and noise, changing every 8 s, with hits
let ph=[0,0,0];for(let i=0;i<n;i++){const t=i/SR,seg=Math.floor(t/8),f=[110,165,220].map((x,j)=>x*(1+((seg*7+j*3)%5)/10));let m=0;for(let j=0;j<3;j++){ph[j]+=2*Math.PI*f[j]/SR;m+=Math.sin(ph[j])}m=m*0.12+(rnd()-.5)*0.15;const hit=(t%2.7)<0.05?(rnd()-.5)*0.9:0;for(const c of[0,1,4,5])set(i,c,m+hit);set(i,3,m*0.5)}
// speech in the center: speech-band noise modulated at 4 Hz
let lp=0,hp=0;for(const[a,b]of truth)for(let i=Math.floor(a*SR);i<Math.min(n,b*SR);i++){const w=(rnd()-.5);lp+=0.5*(w-lp);const v=lp-hp;hp+=0.05*(lp-hp);const env=0.6+0.4*Math.sin(2*Math.PI*4*i/SR);set(i,2,v*0.5*env)}
for(let i=0;i<n;i++)set(i,2,(rnd()-.5)*0.01);
const wav=Buffer.alloc(44+pcm.length*2);wav.write('RIFF',0);wav.writeUInt32LE(36+pcm.length*2,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(CH,22);wav.writeUInt32LE(SR,24);wav.writeUInt32LE(SR*2*CH,28);wav.writeUInt16LE(2*CH,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(pcm.length*2,40);Buffer.from(pcm.buffer).copy(wav,44);
fs.writeFileSync(path.join(out,'p51.wav'),wav);
const ts=s=>{const ms=Math.max(0,Math.round(s*1000)),p=(v,k=2)=>String(v).padStart(k,'0');return`${p(Math.floor(ms/3600000))}:${p(Math.floor(ms/60000)%60)}:${p(Math.floor(ms/1000)%60)},${p(ms%1000,3)}`};
const S=24/(24000/1001),x=y=>(y+0.9)/S;
fs.writeFileSync(path.join(out,'p51.srt'),truth.map(([a,b],i)=>`${i+1}\n${ts(x(a))} --> ${ts(x(b))}\nL\n`).join('\n'));
return{wav:path.join(out,'p51.wav'),srt:path.join(out,'p51.srt')}};

// ---- MP4/MOV: frame rate and audio samples, read from its header ----
// Reads the moov box and gives access to its child boxes, without loading the rest of the file.
async function mp4Moov(f){
  const rd=async(o,n)=>new DataView(await f.slice(o,o+n).arrayBuffer());
  const ty=(dv,p)=>String.fromCharCode(dv.getUint8(p),dv.getUint8(p+1),dv.getUint8(p+2),dv.getUint8(p+3));
  let o=0,mv=null;
  while(o+8<=f.size){
    const h=await rd(o,16);let sz=h.getUint32(0),hs=8;
    if(sz===1){sz=Number(h.getBigUint64(8));hs=16}else if(sz===0)sz=f.size-o;
    if(sz<8)return null;
    if(ty(h,4)==='moov'){if(sz>256e6)return null;mv=await rd(o+hs,sz-hs);break}
    o+=sz;
  }
  if(!mv)return null;
  const kids=(s,e)=>{const out=[];let p=s;while(p+8<=e){let sz=mv.getUint32(p),hs=8;if(sz===1){sz=Number(mv.getBigUint64(p+8));hs=16}else if(sz===0)sz=e-p;if(sz<8||p+sz>e)break;out.push({t:ty(mv,p+4),s:p+hs,e:p+sz});p+=sz}return out};
  const find=(l,t)=>l.find(b=>b.t===t);
  const tracks=[];
  for(const tr of kids(0,mv.byteLength).filter(b=>b.t==='trak')){
    const tk=kids(tr.s,tr.e),md=find(tk,'mdia');if(!md)continue;
    const mk=kids(md.s,md.e),hd=find(mk,'hdlr'),mh=find(mk,'mdhd'),mi=find(mk,'minf');
    if(!hd||!mh||!mi)continue;
    const sb=find(kids(mi.s,mi.e),'stbl');if(!sb)continue;
    const st={};for(const b of kids(sb.s,sb.e))st[b.t]=b;
    tracks.push({type:ty(mv,hd.s+8),ts:mv.getUint32(mh.s+(mv.getUint8(mh.s)===1?20:12)),st,edts:find(tk,'edts')});
  }
  const mvhd=find(kids(0,mv.byteLength),'mvhd');
  return{mv,kids,find,ty,tracks,mts:mvhd?mv.getUint32(mvhd.s+(mv.getUint8(mvhd.s)===1?20:12)):1000};
}
// Exact video frame rate: the stts table of its track.
export async function mp4Fps(f){
  const m=await mp4Moov(f);const t=m?.tracks.find(x=>x.type==='vide');if(!t||!t.st.stts)return null;
  const mv=m.mv,tt=t.st.stts,n=mv.getUint32(tt.s+4);let best=0,bd=0,tot=0;
  for(let i=0;i<n;i++){const c=mv.getUint32(tt.s+8+i*8),d=mv.getUint32(tt.s+12+i*8);tot+=c;if(c>best){best=c;bd=d}}
  if(!bd||!t.ts)return null;
  return{fps:t.ts/bd,vfr:best<tot*0.9};
}
// Prepares the audio track of an MP4/MOV: sample table and decoder configuration.
export async function mp4Audio(f){
  if(typeof AudioDecoder==='undefined')return{ok:false};
  const m=await mp4Moov(f);if(!m)return{ok:false};
  const t=m.tracks.find(x=>x.type==='soun');if(!t)return{ok:false,why:['audioMissing']};
  const mv=m.mv,S=t.st;if(!S.stsd||!S.stts||!S.stsz||!S.stsc||!(S.stco||S.co64))return{ok:false};
  // Codec description
  const en=S.stsd.s+8,etype=m.ty(mv,en+4),ver=mv.getUint16(en+16),chs=mv.getUint16(en+24);
  let sr=mv.getUint32(en+32)>>>16,cs=en+36;
  if(ver===1)cs+=16;else if(ver===2){sr=Math.round(mv.getFloat64(en+40));cs+=36}
  const sub=m.kids(cs,en+mv.getUint32(en));
  let codec='',desc;
  if(etype==='mp4a'){
    const es=m.find(sub,'esds')||m.find(m.kids(m.find(sub,'wave')?.s??0,m.find(sub,'wave')?.e??0),'esds');
    if(!es)return{ok:false};
    let p=es.s+4;const len=()=>{let n=0,b;do{b=mv.getUint8(p++);n=(n<<7)|(b&127)}while(b&128);return n};
    if(mv.getUint8(p++)!==3)return{ok:false};len();p+=2;const fl=mv.getUint8(p++);if(fl&128)p+=2;if(fl&64)p+=1+mv.getUint8(p);if(fl&32)p+=2;
    if(mv.getUint8(p++)!==4)return{ok:false};len();const oti=mv.getUint8(p);p+=13;
    if(oti===0x69||oti===0x6B)codec='mp3';
    else{
      if(mv.getUint8(p++)!==5)return{ok:false};const n=len();desc=new Uint8Array(mv.buffer,mv.byteOffset+p,n).slice();
      let aot=desc[0]>>3;if(aot===31)aot=32+(((desc[0]&7)<<3)|(desc[1]>>5));
      codec=`mp4a.${oti.toString(16)}.${aot}`;
    }
  }else if(etype==='Opus'){
    codec='opus';const d=m.find(sub,'dOps');
    if(d){const h=new Uint8Array(19),dv=new DataView(h.buffer);h.set([79,112,117,115,72,101,97,100]);h[8]=1;h[9]=mv.getUint8(d.s+1);dv.setUint16(10,mv.getUint16(d.s+2),true);dv.setUint32(12,mv.getUint32(d.s+4),true);dv.setInt16(16,mv.getInt16(d.s+8),true);h[18]=0;desc=h}
  }else if(etype==='.mp3')codec='mp3';
  else{const nm={'ac-3':'AC-3','ec-3':'E-AC-3','dtsc':'DTS','alac':'ALAC'}[etype]||etype;return{ok:false,why:['audioCodec',nm]}}
  const cfg={codec,sampleRate:sr,numberOfChannels:chs||2};if(desc)cfg.description=desc;
  try{if(!(await AudioDecoder.isConfigSupported(cfg)).supported)return{ok:false,why:['audioUnreadable']}}catch(e){return{ok:false}}
  // Sample table: position, size and time of each sample
  const g32=o=>mv.getUint32(o);
  const z=S.stsz,fix=g32(z.s+4),n=g32(z.s+8),size=new Uint32Array(n);for(let i=0;i<n;i++)size[i]=fix||g32(z.s+12+i*4);
  const co=S.stco||S.co64,nc=g32(co.s+4),cofs=new Float64Array(nc);for(let i=0;i<nc;i++)cofs[i]=S.co64?Number(mv.getBigUint64(co.s+8+i*8)):g32(co.s+8+i*4);
  const sc=S.stsc,ne=g32(sc.s+4),ent=[];for(let i=0;i<ne;i++)ent.push([g32(sc.s+8+i*12),g32(sc.s+12+i*12)]);
  const off=new Float64Array(n);let i=0;
  for(let c=1,e=0;c<=nc&&i<n;c++){while(e+1<ent.length&&ent[e+1][0]<=c)e++;let o=cofs[c-1];for(let k=0;k<ent[e][1]&&i<n;k++){off[i]=o;o+=size[i];i++}}
  // Presentation time, applying the edit list (leading gaps and initial offset)
  let mtime=0,empty=0;
  if(t.edts){const el=m.find(m.kids(t.edts.s,t.edts.e),'elst');if(el){const v1=mv.getUint8(el.s)===1,cnt=g32(el.s+4);let q=el.s+8;for(let k=0;k<cnt;k++){const dur=v1?Number(mv.getBigUint64(q)):g32(q),mt=v1?Number(mv.getBigInt64(q+8)):mv.getInt32(q+4);q+=v1?20:12;if(mt===-1)empty+=dur/m.mts;else{mtime=mt;break}}}}
  const pt=new Float64Array(n+1),tt=S.stts,nt=g32(tt.s+4);let d=0;i=0;
  for(let k=0;k<nt;k++){const c=g32(tt.s+8+k*8),dl=g32(tt.s+12+k*8);for(let j=0;j<c&&i<n;j++){pt[i++]=(d-mtime)/t.ts+empty;d+=dl}}
  pt[n]=(d-mtime)/t.ts+empty;
  return{ok:true,f,cfg,off,size,pt,n};
}

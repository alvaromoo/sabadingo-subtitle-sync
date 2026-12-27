// ---- Overview ----
// The whole movie: the window is what is visible (its width shows the zoom), the playhead, the sync points, where there is dialogue and, in red, what would land before the start.
const ov=$('ov'),ovc=$('ovc'),ovw=$('ovw');let ovKey='',ovd=null;
const ovF=()=>(ov.clientWidth||600)/tli.offsetWidth;
function drawOv(){
  const OW=ov.clientWidth||600,W=tlw.clientWidth||600,f=ovF();
  ovw.style.left=tlw.scrollLeft*f+'px';ovw.style.width=W*f+'px';
  $('ovp').style.left=X(now)*f+'px';
  const vis=W/pps*1000,S=dur();
  $('zlab').textContent=X(span())<=W+1?'':msg('timeOf',durS(vis),durS(S));
  const fxs=dv==='ok'&&wm==='auto'&&!editing&&dgOkMoved&&dgFixes(dgOkR).length>0;
  const eds=editing?doc.cues.map(c=>isEd(c)?1:0).join(''):'',mk=movSet(),key=[OW,pps,tli.offsetWidth,doc.cues.length,fxs,eds,mk&&mk.how+mk.P.map(c=>c.s)].join();
  if(key===ovKey)return;ovKey=key;
  const H=ov.clientHeight||24,dpr=devicePixelRatio||1;ovc.width=OW*dpr;ovc.height=H*dpr;
  const g=ovc.getContext('2d');g.scale(dpr,dpr);g.clearRect(0,0,OW,H);
  const px=ms=>X(ms)*f;
  const pvo=mk,pvo2=new Set(pvo?pvo.P.map(c=>doc.cues.indexOf(c)):[]);
  for(const[k,c]of adjusted().entries()){const x=px(Math.max(0,c.s));g.fillStyle=pvo2.has(k)?(pvo.how==='one'?'#f2b84b':'#4fa8e8'):'rgba(69,196,184,.45)';g.fillRect(x,H/2-4,Math.max(1,px(c.e)-x),8)}
  g.fillStyle='#ff5a4e';for(const c of adjusted())if(c.s<0)g.fillRect(0,2,3,H-4);
  // In Edit, an amber mark for each changed subtitle.
  if(eds){const A=adjusted();g.fillStyle='#f2b84b';doc.cues.forEach((c,i)=>{if(eds[i]==='1')g.fillRect(px(Math.max(0,A[i].s))-1.5,1,3,H-2)})}
  g.fillStyle='#f3efe8';g.font='600 10px system-ui,sans-serif';
  if(!fxs&&!tf.curve)(tf.pts||[]).forEach((p,k)=>{const x=px(Math.max(0,p[1]));g.fillRect(x-1,1,2,H-2)});
}
function durS(ms){const s=Math.round(ms/1000);if(s<60)return s+' s';const h=Math.floor(s/3600),m=Math.floor(s/60)%60;return h?`${h}:${pad(m)}:${pad(s%60)}`:`${m}:${pad(s%60)}`}
ov.addEventListener('pointerdown',e=>{
  if(e.button!==0)return;e.preventDefault();
  const r=ov.getBoundingClientRect(),x=e.clientX-r.left,W=tlw.clientWidth,f=ovF();
  // With a narrow window, its edges would cover it: touching it moves it, and zooming is left to the buttons.
  let k=ovw.offsetWidth<40?null:e.target.closest('.g')?.dataset.g;
  if(!k){k='m';const wl=ovw.offsetLeft,ww=ovw.offsetWidth;if(x<wl||x>wl+ww){tlw.scrollLeft=x/f-W/2;drawTL()}}
  ovd={k,x0:e.clientX,L0:tlw.scrollLeft,f,a:tlw.scrollLeft/pps*1000,b:(tlw.scrollLeft+W)/pps*1000,mpp:1/f/pps*1000};
  ov.setPointerCapture(e.pointerId);if(k==='m')ovw.style.cursor='grabbing';
});
ov.addEventListener('pointermove',e=>{
  if(!ovd)return;const dx=e.clientX-ovd.x0,W=tlw.clientWidth;
  if(ovd.k==='m'){tlw.scrollLeft=ovd.L0+dx/ovd.f;drawTL();return}
  if(ovd.k==='l'){const a=Math.min(ovd.b-W/PMAX*1000,ovd.a+dx*ovd.mpp);setZoom(W/((ovd.b-a)/1000),ovd.b,W)}
  else{const b=Math.max(ovd.a+W/PMAX*1000,ovd.b+dx*ovd.mpp);setZoom(W/((b-ovd.a)/1000),ovd.a,0)}
});
for(const ev of['pointerup','pointercancel'])ov.addEventListener(ev,()=>{ovd=null;ovw.style.cursor=''});
const ro=new ResizeObserver(()=>drawTL(true));ro.observe(tlw);


// ---- Decoding ----
function loadText(text,fname,encName){
  const d=parseSubs(text);
  if(!d.cues.length){subErr={name:fname,err:'noTimes'};say(msg('noSubsInFile'),true);render();return false}
  doc=d;name=fname;src=text;isSample=false;subErr=null;encUsed=encName||'utf-8';tf={scale:1,offset:0};hist=[];fut=[];sel=null;grp=null;scope='all';revRange=null;pv=null;sf=null;renderChips();now=d.cues[0].s+300;
  $('fmt').value='same';savedSig=workSig();
  $('fileinfo').textContent=`${fname} · ${nSub(d.cues.length)} · ${encUsed.toUpperCase()}`;
  say('');render();return true;
}
const badTxt=n=>n?' '+msg('badBlocks',n):'';
async function openSub(f){
  const b=await f.arrayBuffer(),k=unsaved()?snapAll():null,b0=bytes;bytes=b;
  const [e,t]=decode(b,$('enc').value);
  if(!loadText(t,f.name,e)){bytes=b0;return}
  const bad=doc.bad;
  if(k)lostWarn(k,()=>msg('openedOver',f.name)+badTxt(bad));
  else if(bad)say(msg('badBlocks',bad),true);
  else if(e==='windows-1252'&&$('enc').value==='auto')say(msg('readAs1252'));
}
$('fsub').addEventListener('change',e=>{const f=e.target.files[0];if(f)openSub(f);e.target.value=''});
$('enc').addEventListener('change',()=>{
  if(!bytes){$('enc').value=encPrev;say(msg('openFirst'));return}
  const keep={...tf},sc=scope,k=JSON.stringify(doc.cues)!==JSON.stringify(parseSubs(src).cues)?snapAll():null;const [e,t]=decode(bytes,$('enc').value);
  if(!loadText(t,name,e)){$('enc').value=encPrev;return}
  tf=keep;scope=sc;savedSig=k?k.savedSig:workSig();render();const bad=doc.bad;if(k)lostWarn(k,()=>msg('reread',encName(e))+badTxt(bad));else if(bad)say(msg('badBlocks',bad),true);
  encPrev=$('enc').value;
});


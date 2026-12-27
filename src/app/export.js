// ---- Export ----
function build(fmt){return formatSubs(doc,adjusted(),fmt)}
// If the file was already downloaded from here, in any language, the suffix isn't repeated.
const OURS=new RegExp(`(\\.(${Object.values(I18N).map(t=>t.fileSuffix).join('|')}))+$`,'i');
function outName(){
  const vtt=$('fmt').value==='vtt'||($('fmt').value==='same'&&doc.vtt);
  return name.replace(/\.(srt|vtt|txt)$/i,'').replace(OURS,'')+`.${msg('fileSuffix')}.`+(vtt?'vtt':'srt');
}
$('copy').addEventListener('click',async()=>{
  try{await navigator.clipboard.writeText(build($('fmt').value));savedSig=workSig();say(msg('copied'))}
  catch(e){say(msg('copyFailed'),true)}
});
$('save').addEventListener('click',()=>{
  const data=build($('fmt').value),fn=outName();
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([data],{type:'text/plain;charset=utf-8'}));a.download=fn;
  document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),4000);
  savedSig=workSig();say(msg('downloaded'));
});


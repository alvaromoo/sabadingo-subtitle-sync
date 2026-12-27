// ---- Drag and drop ----
addEventListener('dragover',e=>{e.preventDefault();document.body.classList.add('drop')});
addEventListener('dragleave',e=>{if(!e.relatedTarget)document.body.classList.remove('drop')});
addEventListener('drop',e=>{
  e.preventDefault();document.body.classList.remove('drop');
  for(const f of e.dataTransfer.files){
    if(/\.(srt|vtt|txt)$/i.test(f.name))openSub(f);
    else if(f.type.startsWith('video/')||/\.(mkv|mp4|webm|mov)$/i.test(f.name)){const dt=new DataTransfer();dt.items.add(f);$('fvid').files=dt.files;$('fvid').dispatchEvent(new Event('change'))}
  }
});


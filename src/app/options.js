// ---- Options ----
function opts(show){const b=$('optbox');show=show??b.hidden;b.hidden=!show;$('opts').setAttribute('aria-expanded',show)}
$('opts').addEventListener('click',e=>{e.stopPropagation();opts()});
addEventListener('pointerdown',e=>{if(!$('optbox').hidden&&!e.target.closest('#optw'))opts(false)});
for(const id of['enc','fmt'])$(id).addEventListener('change',()=>opts(false));


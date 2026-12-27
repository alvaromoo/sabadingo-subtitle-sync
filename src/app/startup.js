// ---- Sample and startup ----
// When each subtitle of the sample starts, in seconds; its text is in src/i18n.
const SAMPLE=[62.4,65.1,69.8,75.2,80.6,148.3,151,156.7,161.9,240.5,244.2,249.8,372.1,377.6,512.9,518.4,523,701.6,706.2];
function sampleText(){const k=1000/(25/(24000/1001));const L=msg('sampleLines');return SAMPLE.map((t,i)=>{const x=L[i],s=t*k-1400,n=SAMPLE[i+1]?SAMPLE[i+1]*k-1400-150:Infinity,e=Math.min(n,s+Math.min(4200,900+x.length*70));return `${i+1}\n${fmtT(s)} --> ${fmtT(e)}\n${x}`}).join('\n\n')+'\n'}

function start(){
  setVf(vf,'');
  now=doc.cues.length?T(doc.cues[0].s)+500:0;setTab('sync');render();follow();drawTL();
}

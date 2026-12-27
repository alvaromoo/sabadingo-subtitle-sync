// ---- Undo ----
function undo(){if(!hist.length)return;if(dgApplied&&hist.length===dgHi)revRange=null;docV++;pv=null;sf=null;fut.push(keep());if(fut.length>100)fut.shift();const h=hist.pop();tf=h.tf;doc.cues=h.cues;sel=doc.cues[h.sel]||null;grpBack(h);say(msg('undone'));render()}
// With "In sync" in the box, undoing also takes the box back to the suggested fix.
// Only if fixing was the last thing done: a later change is undone first, and the box stays on "In sync".
const undoAny=()=>dv==='ok'&&dgApplied&&hist.length===dgHi?dgUndo():undo();
// Redo: what was undone comes back, except after undoing a diagnosis fix, which is redone with "Fix".
function redo(){if(!fut.length||dgFixing)return;docV++;pv=null;sf=null;hist.push(keep());const h=fut.pop();tf=h.tf;doc.cues=h.cues;sel=doc.cues[h.sel]||null;grpBack(h);say(msg('redone'));render()}
$('undo').addEventListener('click',undoAny);
$('reset').addEventListener('click',()=>setTf({scale:1,offset:0},msg('resetDone')));

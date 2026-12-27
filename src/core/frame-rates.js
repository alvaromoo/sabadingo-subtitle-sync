// The usual frame rates and the exact value behind each name.
export const FPS=['23.976','24','25','29.97','30','50','59.94','60'];
export const fpsV=v=>({'23.976':24000/1001,'29.97':30000/1001,'59.94':60000/1001}[v]||+v);
export const snap=f=>FPS.find(k=>Math.abs(fpsV(k)-f)/f<0.002)||f.toFixed(3);
// Every ratio between two usual rates that a wrong conversion could leave, from lowest to highest.
export const RATIOS=(()=>{const o=[];for(const a of FPS)for(const b of FPS){const r=fpsV(a)/fpsV(b);if(r>.9&&r<1.1&&!o.some(x=>Math.abs(x-r)<1e-9))o.push(r)}return o.sort((a,b)=>a-b)})();

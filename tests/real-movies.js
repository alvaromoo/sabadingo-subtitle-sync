// Analyzes real movies in the browser, several at once, and saves the verdict and the map of each section.
// If a movie fails, its row in the result has “error” and the others go on.
// Usage: node tests/real-movies.js movies.json output.json [how many at once, 3 by default]
// movies.json: a list of rows [name, video, subtitles], with absolute paths.
// Playwright: the playwright package, or the path to another one in the PLAYWRIGHT variable.
const { chromium } = require(process.env.PLAYWRIGHT || "playwright");
const fs = require("fs");
const os = require("os");
const path = require("path");

const [LIST, OUT, N] = process.argv.slice(2);
if (!LIST || !OUT) {
  console.error("Usage: node tests/real-movies.js movies.json output.json [how many at once]");
  process.exit(2);
}
const films = JSON.parse(fs.readFileSync(LIST, "utf8"));
const CONC = +(N || 3);

// A copy of the page that exposes the result and the map of sections when the analysis ends.
let html = fs.readFileSync(path.resolve(__dirname, "..", "site", "index.html"), "utf8");
const patch = (a, b) => {
  if (html.split(a).length !== 2) throw new Error("The page has changed: can't find “" + a + "”");
  html = html.replace(a, a + b);
};
patch("async function vzEnd(R){\n  if(!vz)return;", "window.__R=R;");
patch(
  "let vz=null,vzRaf=0;",
  "window.__map=()=>{const R=window.__R;if(!vz||!R)return null;const ef=R.kind==='lin'||R.kind==='pw'?dgErrFn(R):null,D=vz.D;" +
    "return{D,kind:R.kind,S:R.S,B:R.B,r:R.r,pts:R.pts,cuts:R.cuts,src:R.src," +
    "ws:vz.ws.map((w,i)=>({t0:+w.t0.toFixed(1),W:+w.W.toFixed(1),st:w.st,e:w.e==null?null:+w.e.toFixed(3),soft:!!(R.sf&&R.sf[i]),res:R.res&&R.res[i]!=null?+R.res[i].toFixed(3):null})).sort((a,b)=>a.t0-b.t0)," +
    "fit:ef?Array.from({length:121},(_,k)=>{const t=D*k/120;return[+t.toFixed(1),+ef(t).toFixed(3)]}):null}};",
);
const PAGE = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "subsync-")), "index.html");
fs.writeFileSync(PAGE, html);

const all = {};
(async () => {
  const b = await chromium.launch();
  let next = 0;
  // Each movie is on its own: if it fails, the result records it and the others go on.
  const one = async ([n, v, s]) => {
    const t0 = Date.now(),
      js = [];
    let p = null;
    try {
      p = await b.newPage({ locale: "en-US", viewport: { width: 1280, height: 900 } });
      p.on("pageerror", (e) => {
        js.push(e.message);
        console.log(n, "JS", e.message);
      });
      await p.goto("file://" + PAGE);
      await p.setInputFiles("#fsub", s);
      await p.setInputFiles("#fvid", v);
      // The analysis never starts by itself: “Analyze” is pressed as soon as the box offers it.
      await p.click("#pbox [data-a=diag]", { timeout: 600000 });
      await p.waitForFunction(
        () =>
          ["res", "ok", "nc", "warn"].includes(document.getElementById("pbox").dataset.dg) &&
          !document.querySelector("#fz.out"),
        null,
        { timeout: 900000 },
      );
      await p.waitForTimeout(1500);
      const out = await p.evaluate(() => ({
        st: document.getElementById("pbox").dataset.dg,
        fig: document.querySelector("#pbox .fig")?.innerText,
        lab: document.querySelector("#pbox .lab")?.innerText,
        probs: document.querySelector("#pbox .probs")?.innerText?.replace(/\n/g, " "),
        det: document.getElementById("dgDet")?.dataset.t,
        fix: !!document.getElementById("dgOk"),
        map: window.__map && window.__map(),
      }));
      out.secs = Math.round((Date.now() - t0) / 1000);
      if (js.length) out.js = js;
      all[n] = out;
      console.log(
        "=== " + n + " · " + out.secs + " s · " + out.st + " · " + out.fig + " · " +
          (out.probs || out.lab) + " · " + (out.det || "") + (out.fix ? " · [fix]" : ""),
      );
    } catch (e) {
      const error = String((e && e.message) || e).split("\n")[0];
      all[n] = { error, secs: Math.round((Date.now() - t0) / 1000), ...(js.length ? { js } : {}) };
      console.log("=== " + n + " FAILED " + error);
    } finally {
      fs.writeFileSync(OUT, JSON.stringify(all));
      if (p) await p.close().catch(() => {});
    }
  };
  await Promise.all(
    Array.from({ length: CONC }, async () => {
      while (next < films.length) await one(films[next++]);
    }),
  );
  await b.close();
  console.log("END");
})();

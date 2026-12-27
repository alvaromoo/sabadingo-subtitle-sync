// Checks of the bilingual interface: same keys everywhere, language detection, switching in place and layout.
// Usage: node tests/i18n.js  (needs the playwright package and Chromium)
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
// The published page, served from disk under a made-up address, with one addition: a way for the checks to read its state.
const PAGE = "http://subtitle-sync.test/";
const HTML = fs.readFileSync(path.join(ROOT, "site", "index.html"), "utf8").replace(/\}\s*<\/script>\s*<\/body>/, "window.inside=(c)=>eval(c);\n$&");
const inside = (p, fn, arg) => p.evaluate(([c, a]) => window.inside(`(${c})`)(a), [String(fn), arg]);
const failures = [];
const ok = (cond, name, detail = "") => {
  console.log(`${cond ? "✓" : "✗"} ${name}${detail ? " — " + detail : ""}`);
  if (!cond) failures.push(name);
};
const read = (...p) => fs.readFileSync(path.join(ROOT, "src", ...p), "utf8");

function dictionaries() {
  const langs = fs.readdirSync(path.join(ROOT, "src", "i18n")).map((f) => path.basename(f, ".js"));
  const I18N = new Function(`const I18N={};${langs.map((l) => read("i18n", l + ".js")).join("")};return I18N`)();
  const keys = Object.keys(I18N.en);
  const code = [read("index.html"), ...langs.map((l) => read("i18n", l + ".js")), ...["core", "app"].flatMap((d) => fs.readdirSync(path.join(ROOT, "src", d)).map((f) => read(d, f)))].join("\n");
  for (const l of langs.filter((l) => l !== "en")) {
    const diff = [...keys.filter((k) => !(k in I18N[l])), ...Object.keys(I18N[l]).filter((k) => !keys.includes(k))];
    ok(!diff.length, `${l} has the same keys as en`, diff.join(", "));
    const kinds = keys.filter((k) => typeof I18N[l][k] !== typeof I18N.en[k] || I18N[l][k].length !== I18N.en[k].length && typeof I18N.en[k] !== "string");
    ok(!kinds.length, `${l}: every key takes the same data as in en`, kinds.join(", "));
  }
  const used = [...code.matchAll(/msg\('(\w+)'/g), ...code.matchAll(/data-i18n[\w-]*="(\w+)"/g)].map((m) => m[1]);
  const missing = [...new Set(used)].filter((k) => k !== "key" && !keys.includes(k));
  ok(used.length > 300 && !missing.length, "every key used in the page exists", missing.join(", "));
  // rateFrom_* and *_why are built from another name.
  const unused = keys.filter((k) => !/^rateFrom_|_why$/.test(k) && !new RegExp(`['"]${k}['"]`).test(code));
  ok(!unused.length, "no leftover keys", unused.join(", "));
  const quotes = keys.filter((k) => typeof I18N.en[k] === "string" && langs.some((l) => /["<>]/.test(I18N[l][k])));
  ok(!quotes.length, "no text breaks out of an attribute", quotes.join(", "));
}

const SPANISH = /[áéíóúñ¿¡«»]|\b(subtítulos?|desfase|tramos?|vídeo|deshacer|cerrar|quitar|elegidos?|corregir|movidos?|recortado|editado|los|las|del|para|con)\b/i;
const ENGLISH = /\b(subtitles?|offset|moved|trimmed|edited|the|with|undo|close|remove|selected|download|this)\b/i;
// Everything a person can read or hear on the page, except the subtitles themselves and the language names. The timeline blocks do count for their titles.
const texts = (p) => p.evaluate(() => {
  const skip = "script,style,#sub,#orig,.gt,.gtx,.q,#lnTx,#lang option,.fn,h1,#fileinfo,#vidinfo,kbd,.cr", out = [];
  for (const e of document.querySelectorAll("body *")) {
    if (e.closest(skip) || !e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
    for (const a of ["title", "aria-label", "placeholder"]) if (e.getAttribute(a)) out.push(e.getAttribute(a).replace(" (Del)", ""));
    for (const n of e.childNodes) if (n.nodeType === 3 && n.data.trim() && !e.closest("#trk")) out.push(n.data.trim());
  }
  return out.filter((t) => !/\.(srt|mp4|wav)\b/.test(t));
});

// A made-up movie: speech wherever the subtitles say, moved by `off` seconds. The diagnosis runs on it as on a real one.
async function movie(p, off) {
  await inside(p, (off) => {
    const N = 90, cues = [];
    let t = 12, seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < N * 6; i++) { const d = 1 + rnd() * 2.5; cues.push([t, t + d]); t += d + 0.6 + rnd() * 9; }
    const D = t + 20, f = (ms) => fmtT(ms * 1000);
    loadText(cues.map(([a, b], i) => `${i + 1}\n${f(a)} --> ${f(b)}\nLine ${i + 1}`).join("\n\n"), "movie.srt");
    Object.defineProperty(vid, "readyState", { get: () => 4, configurable: true });
    Object.defineProperty(vid, "duration", { get: () => D, configurable: true });
    vid.hidden = false; vfile = { name: "movie.mp4", meta: "" };
    vblocks = new Map();
    for (let k = 0; k * WB < D; k++) {
      const c = new Float32Array(WB * 100).map(() => 1e-7 * (0.5 + rnd()));
      vblocks.set(k, { c, m: c });
    }
    for (const [a, b] of cues) for (let i = Math.floor((a + off) * 100); i < (b + off) * 100; i++) {
      const o = vblocks.get(Math.floor(i / (WB * 100))); if (o) o.c[i % (WB * 100)] = 1e-2 * (0.4 + rnd());
    }
    wav = { full: true }; wlSet(""); wm = "auto"; dv = ""; render();
  }, off);
}

const until = (p, view, opts) => p.waitForFunction((v) => window.inside("dv") === v, view, opts);

(async () => {
  dictionaries();
  const browser = await chromium.launch();
  const open = async (opts = {}) => {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, locale: "en-US", ...opts });
    await ctx.route(PAGE + "**", (r) => {
      const file = path.join(ROOT, "site", new URL(r.request().url()).pathname);
      if (file.endsWith("site/")) return r.fulfill({ contentType: "text/html", body: HTML });
      return fs.existsSync(file) ? r.fulfill({ path: file }) : r.fulfill({ status: 404 });
    });
    const p = await ctx.newPage(), errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    await p.goto(PAGE);
    await p.waitForTimeout(200);
    return { ctx, p, errors };
  };
  const state = (p) => p.evaluate(() => ({ lang: document.documentElement.lang, save: document.getElementById("save").textContent, code: document.getElementById("langNow").textContent }));

  const jobs = [];
  for (const [locale, lang, save] of [["en-US", "en", "Download"], ["es-MX", "es", "Descargar"], ["fr-FR", "en", "Download"]]) jobs.push(async () => {
    const { ctx, p } = await open({ locale });
    const s = await state(p);
    ok(s.lang === lang && s.save === save && s.code === lang.toUpperCase(), `a ${locale} browser opens in ${lang}`, JSON.stringify(s));
    await ctx.close();
  });

  jobs.push(async () => {
    const { ctx, p, errors } = await open();
    await p.click("[data-a=sample]");
    await p.waitForTimeout(200);
    await inside(p, () => { shift(-500); sel = doc.cues[3]; render(); });
    const before = await inside(p, () => JSON.stringify([tf, doc.cues, hist.length, doc.cues.indexOf(sel)]));
    ok((await p.inputValue("#offin")) === "+0.900", "decimal point in English", await p.inputValue("#offin"));
    await p.selectOption("#lang", "es");
    await p.waitForTimeout(200);
    ok((await p.inputValue("#offin")) === "+0,900", "decimal comma in Spanish", await p.inputValue("#offin"));
    ok((await inside(p, () => JSON.stringify([tf, doc.cues, hist.length, doc.cues.indexOf(sel)]))) === before, "switching keeps the timing, the text, the history and the selection");
    await p.reload();
    await p.waitForTimeout(200);
    ok((await state(p)).lang === "es", "the choice is remembered");
    ok(!errors.length, "no JS errors when switching", errors.join("; "));
    await ctx.close();
  });

  // Every view, in both directions: nothing stays in the other language.
  for (const [from, to, foreign] of [["es", "en", SPANISH], ["en", "es", ENGLISH]]) jobs.push(async () => {
    const { ctx, p, errors } = await open({ locale: from === "es" ? "es-ES" : "en-US" });
    const flip = async (view) => {
      await inside(p, (l) => setLang(l), to);
      await p.waitForTimeout(350);
      const left = [...new Set((await texts(p)).filter((t) => foreign.test(t)))];
      ok(!left.length, `${from} → ${to}, ${view}: all in ${to}`, left.slice(0, 6).join(" | "));
      await inside(p, (l) => setLang(l), from);
      await p.waitForTimeout(350);
    };
    await flip("nothing open");
    await movie(p, 0);
    await inside(p, () => { setWm("man"); sel = doc.cues[4]; render(); anchorNow(); moveBy(doc.cues[9], 700, "one"); moveBy(doc.cues[20], 400, "from"); });
    await flip("Manual, with a sync point and moved subtitles");
    await inside(p, () => { setWm("edit"); sel = doc.cues[2]; sel.text = "Changed"; docV++; pushHist(keep()); delSel(); gCh = true; render(); });
    await flip("Edit, with changes");
    await inside(p, () => { grp = null; sel = doc.cues[5]; pickTo(doc.cues[8]); moveAp(picked(), 100); });
    await flip("a notice with buttons");
    ok(await inside(p, () => { const h = hist.length; const u = actUndo(); return u && hist.length === h - 1; }), `${from}: the notice still undoes after switching`);
    await inside(p, () => { setTf({ scale: 1, offset: 0 }, ""); setWm("auto"); });
    await movie(p, 2.5);
    await inside(p, () => { dgForced = true; return dgGo(); });
    await until(p, "res", { timeout: 60000 }).catch(() => {});
    ok((await inside(p, () => dv)) === "res", `${from}: the diagnosis proposes a fix`, await inside(p, () => dv + " " + $("fz").textContent));
    await flip("a proposed fix");
    const orig = await inside(p, () => { abSet(false); setLang(lang === "es" ? "en" : "es"); const o = abOrig; setLang(lang === "es" ? "en" : "es"); return [o, abOrig]; });
    ok(!orig[0] && !orig[1], `${from}: switching keeps the Original / Synced view`);
    await inside(p, () => dgApply());
    await until(p, "ok", { timeout: 20000 }).catch(() => {});
    await p.waitForTimeout(1500);
    await flip("fixed");
    await inside(p, () => { const t = (i) => cS(doc.cues[i]) / 1000; dgOkR = { rv: [{ t0: t(2), t1: t(4) + 0.1 }, { t0: t(8), t1: t(10) + 0.1 }] }; dgReview(); });
    await flip("reviewing a section");
    await inside(p, () => { togglePick(doc.cues[6]); render(); });
    await flip("separate subtitles selected");
    await inside(p, () => keyHelp(true));
    await flip("keyboard shortcuts");
    ok(!errors.length, `${from} → ${to}: no JS errors`, errors.join("; "));
    await ctx.close();
  });

  jobs.push(async () => {
    const { ctx, p } = await open();
    await p.click("[data-a=sample]");
    const en = await inside(p, () => { name = "x.ajustado.srt"; const a = outName(); name = "x.synced.srt"; return [a, outName()]; });
    ok(en.every((n) => n === "x.synced.srt"), "the download suffix is not repeated, whatever its language", en.join(", "));
    await ctx.close();
  });

  // Layout: nothing overflows the page or its button, in either language.
  for (const locale of ["en-US", "es-ES"]) for (const [width, height] of [[320, 700], [390, 844], [844, 390], [667, 375], [1024, 700], [1440, 900]]) jobs.push(async () => {
    const { ctx, p } = await open({ locale, viewport: { width, height }, hasTouch: width < 900, isMobile: width < 900 });
    const bad = [];
    const look = async (view) => bad.push(...(await inside(p, (view) => {
      const out = [];
      if (document.documentElement.scrollWidth > innerWidth + 1) out.push(`${view}: the page is ${document.documentElement.scrollWidth} px wide`);
      for (const b of document.querySelectorAll("button:not(.sr),.langw")) {
        if (!b.offsetWidth || !b.checkVisibility({ visibilityProperty: true, opacityProperty: true }) || b.closest(".fchip,#trk")) continue;
        const r = b.getBoundingClientRect();
        if (b.scrollWidth > b.clientWidth + 1 || r.right > innerWidth + 1 || r.left < -1) out.push(`${view}: ${b.id || b.textContent.trim()} (${b.scrollWidth}/${b.clientWidth})`);
      }
      return out;
    }, view)));
    await look("empty");
    await movie(p, 2.5);
    for (const m of ["auto", "man", "edit"]) { await inside(p, (m) => { setWm(m); sel = doc.cues[3]; render(); if (m === "man") shift(100); }, m); await p.waitForTimeout(300); await look(m); }
    await inside(p, () => { setWm("auto"); setTf({ scale: 1, offset: 0 }, ""); dgForced = true; dgGo(); });
    await until(p, "res", { timeout: 60000 }).catch(() => bad.push("no proposal"));
    await p.waitForTimeout(400);
    await look("proposal");
    await inside(p, () => dgApply());
    await until(p, "ok", { timeout: 20000 }).catch(() => bad.push("not fixed"));
    await p.waitForTimeout(1500);
    await look("fixed");
    await inside(p, () => { const t = (i) => cS(doc.cues[i]) / 1000; dgOkR = { rv: [{ t0: t(2), t1: t(4) + 0.1 }, { t0: t(8), t1: t(10) + 0.1 }] }; dgReview(); });
    await p.waitForTimeout(300);
    await look("review");
    ok(!bad.length, `${locale} at ${width}×${height}: everything fits`, bad.join(" · "));
    if (process.env.SHOTS) await p.screenshot({ path: path.join(process.env.SHOTS, `${locale}-${width}.png`) });
    await ctx.close();
  });

  // A few at a time: each one has its own browser context.
  await Promise.all([...Array(4)].map(async () => { while (jobs.length) await jobs.shift()(); }));

  await browser.close();
  console.log(failures.length ? `\n${failures.length} failure(s)` : "\nAll good");
  process.exit(failures.length ? 1 : 0);
})();

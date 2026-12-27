// Layout at several sizes, the phone and its controls.
const { PAGE, openPage, subCount } = require("./helpers.js");

module.exports = async (browser, ok) => {
  // Layout: no horizontal overflow at several sizes.
  for (const vp of [
    { width: 1920, height: 1080 },
    { width: 1280, height: 800 },
    { width: 900, height: 640 },
    { width: 400, height: 860 },
  ]) {
    const { p, pageErrors } = await openPage(browser, vp);
    const boxWidth = await p.evaluate(() => document.documentElement.scrollWidth);
    ok(
      boxWidth <= vp.width,
      `no horizontal scroll at ${vp.width}×${vp.height}`,
      `${boxWidth}px`,
    );
    ok(
      pageErrors.length === 0,
      `no JS errors at ${vp.width}×${vp.height}`,
      pageErrors.join("; "),
    );
    await p.close();
  }

  // Phone: touch, 320 px, and landscape in two columns.
  {
    const openPhone = async (viewport) => {
      const p = await browser.newPage({ locale: "en-US", viewport, isMobile: true, hasTouch: true });
      const pageErrors = [];
      p.on("pageerror", (e) => pageErrors.push(e.message));
      await p.goto(PAGE);
      await p.waitForTimeout(300);
      await p.tap('[data-a="sample"]');
      await p.waitForTimeout(400);
      return { p, pageErrors };
    };
    // A synthetic touch drag on a block: down, move sideways, up.
    const touchDrag = (p, sel, dx) =>
      p.evaluate(
        ([sel, dx]) => {
          const b = document.querySelector(sel), r = b.getBoundingClientRect();
          const x = r.left + r.width / 2, y = r.top + r.height / 2;
          const ev = (t, el, cx) =>
            el.dispatchEvent(new PointerEvent(t, { bubbles: true, pointerType: "touch", pointerId: 5, isPrimary: true, button: 0, clientX: cx, clientY: y }));
          const tlw = document.getElementById("tlw");
          ev("pointerdown", b, x);
          for (let k = 1; k <= 6; k++) ev("pointermove", tlw, x + (dx * k) / 6);
          ev("pointerup", tlw, x + dx);
        },
        [sel, dx],
      );
    for (const vp of [
      { width: 320, height: 568 },
      { width: 667, height: 375 },
      { width: 844, height: 390 },
    ]) {
      const { p, pageErrors } = await openPhone(vp);
      const boxWidth = await p.evaluate(() => document.documentElement.scrollWidth);
      ok(boxWidth <= vp.width, `phone: no horizontal scroll at ${vp.width}×${vp.height}`, `${boxWidth}px`);
      if (vp.width > vp.height) {
        const vis = await p.evaluate(() =>
          ["#vid", "#tlw", "#sw"].map((s) => {
            const e = s === "#vid" ? document.querySelector(".vcol .screen") : document.querySelector(s);
            const r = e.getBoundingClientRect();
            return r.top >= 0 && r.bottom <= innerHeight + 1;
          }),
        );
        ok(vis.every(Boolean), `landscape ${vp.width}×${vp.height}: video, timeline and modes in view`, vis.join(","));
      }
      ok(pageErrors.length === 0, `phone: no JS errors at ${vp.width}×${vp.height}`, pageErrors.join("; "));
      await p.close();
    }
    {
      const { p, pageErrors } = await openPhone({ width: 390, height: 844 });
      await p.tap('[data-wm="man"]');
      await p.waitForTimeout(200);
      await p.evaluate(() => { const s = document.querySelector(".cb.sel"); if (s) s.classList.remove("sel"); });
      const before = await p.textContent("#state");
      const freeBlock = await p.evaluate(() => {
        const b = [...document.querySelectorAll(".cb")].find((x) => !x.classList.contains("sel") && x.getBoundingClientRect().left > 20 && x.getBoundingClientRect().right < innerWidth - 80);
        b.id = "free";
        return !!b;
      });
      await touchDrag(p, "#free", 60);
      await p.waitForTimeout(150);
      ok(freeBlock && (await p.textContent("#state")) === before, "touch: dragging a subtitle that isn't selected doesn't move it");
      await p.evaluate(() => { const b = document.getElementById("free"); b.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerType: "touch", pointerId: 6, isPrimary: true, button: 0, clientX: b.getBoundingClientRect().left + 10, clientY: b.getBoundingClientRect().top + 10 })); document.getElementById("tlw").dispatchEvent(new PointerEvent("pointerup", { bubbles: true, pointerType: "touch", pointerId: 6, isPrimary: true, button: 0, clientX: b.getBoundingClientRect().left + 10, clientY: b.getBoundingClientRect().top + 10 })); });
      await p.waitForTimeout(150);
      ok(await p.isVisible("#lnBox"), "touch: tapping a subtitle selects it");
      await touchDrag(p, ".cb.sel", 60);
      await p.waitForTimeout(150);
      ok((await p.textContent("#state")) !== before, "touch: the selected subtitle does get dragged");
      await p.tap("#lnPin");
      await p.waitForTimeout(150);
      ok((await p.locator("#pts .ap").count()) === 1, "“Sync here” creates a sync point");
      ok(pageErrors.length === 0, "touch: no JS errors", pageErrors.join("; "));
      await p.close();
    }
    {
      const { p, pageErrors } = await openPhone({ width: 844, height: 390 });
      await p.tap('[data-wm="edit"]');
      await p.waitForTimeout(200);
      const n0 = await subCount(p);
      // Select it and tap its center again: the card adds nothing.
      const row = p.locator('#guion .gl[data-i="2"]');
      for (let k = 0; k < 2; k++) {
        await row.scrollIntoViewIfNeeded();
        const r = await row.boundingBox();
        await p.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2);
        await p.waitForTimeout(250);
      }
      ok((await subCount(p)) === n0 && (await p.locator('#guion .gl.sel[data-i="2"]').count()) === 1, "Edit on touch: tapping the row opens it as a card, and tapping again doesn't create a subtitle");
      ok((await p.locator('#guion .gl[data-i="5"] .ga').count()) === 0 && (await p.locator("#guion .ga").count()) === 1, "Edit on touch: the buttons are only in the selected card");
      ok(pageErrors.length === 0, "Edit on touch: no JS errors", pageErrors.join("; "));
      await p.close();
    }
    {
      // Split and merge on touch, at 320 px: the four buttons fit in the selected row and the text cursor is remembered when tapping “Split”.
      const { p, pageErrors } = await openPhone({ width: 320, height: 568 });
      await p.tap('[data-wm="edit"]');
      await p.waitForTimeout(200);
      const n0 = await subCount(p);
      const row = p.locator('#guion .gl[data-i="2"]');
      await row.scrollIntoViewIfNeeded();
      const r = await row.boundingBox();
      await p.touchscreen.tap(r.x + r.width / 2, r.y + 10);
      await p.waitForTimeout(250);
      const fit = await p.$eval('#guion .gl.sel[data-i="2"]', (f0) => {
        const f = f0.getBoundingClientRect(), b = [...f0.querySelectorAll(".ga button")].map((x) => x.getBoundingClientRect());
        return b.length === 4 && b.every((x) => x.width > 0 && x.left >= f.left - 1 && x.right <= f.right + 1 && x.height >= 44 && Math.abs(x.top - b[0].top) < 1);
      });
      ok(fit, "Edit on touch at 320 px: the card's four buttons fit in one row and measure 44 px");
      ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "Edit on touch at 320 px: no sideways scrolling");
      const tx = await p.inputValue('#guion .gl.sel[data-i="2"] .gtx'), nl = tx.indexOf("\n");
      await p.tap('#guion .gl.sel[data-i="2"] .gtx');
      await p.$eval('#guion .gl.sel[data-i="2"] .gtx', (e, n) => e.setSelectionRange(n, n), nl);
      await p.tap('#guion .gl.sel [data-ga="split"]');
      await p.waitForTimeout(250);
      ok(
        (await subCount(p)) === n0 + 1 && (await p.inputValue('#guion .gl.sel[data-i="3"] .gtx')) === tx.slice(nl + 1),
        "Edit on touch: “Split” cuts at the cursor that was in the text",
      );
      await p.evaluate(() => document.activeElement.blur());
      await p.tap('#guion .gl[data-i="2"]');
      await p.waitForTimeout(250);
      await p.tap('#guion .gl.sel[data-i="2"] [data-ga="join"]');
      await p.waitForTimeout(250);
      ok(
        (await subCount(p)) === n0 && (await p.inputValue('#guion .gl.sel[data-i="2"] .gtx')) === tx,
        "Edit on touch: “Merge ↓” joins it again",
      );
      ok(pageErrors.length === 0, "Edit on touch, split and merge: no JS errors", pageErrors.join("; "));
      await p.close();
    }
  }

  // Phone: the sample is in view on opening, Auto without video explains why, and the list is readable (4.5:1).
  {
    // WCAG contrast of an element's text (or its ::before), with opacity composited over the background behind it.
    const contrast = (p, sel, pseudo) =>
      p.evaluate(([sel, pseudo]) => {
        const el = document.querySelector(sel);
        if (!el) return null;
        const rgb = (c) => { const m = c.match(/rgba?\(([^)]+)\)/); const v = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return [v[0], v[1], v[2], v[3] ?? 1]; };
        const mix = (f, b, a) => [0, 1, 2].map((i) => f[i] * a + b[i] * (1 - a));
        const lum = (c) => c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
        let layers = [], op = 1;
        for (let e = el; e; e = e.parentElement) { const c = rgb(getComputedStyle(e).backgroundColor); if (c[3] > 0) { layers.push(c); if (c[3] >= 1) break; } }
        for (let e = el; e; e = e.parentElement) op *= +getComputedStyle(e).opacity;
        let bg = [0, 0, 0];
        for (let i = layers.length - 1; i >= 0; i--) bg = mix(layers[i], bg, layers[i][3]);
        const cs = getComputedStyle(el, pseudo || null), fg = rgb(cs.color);
        if (pseudo && (cs.content === "none" || cs.content === "normal")) return "missing";
        const ef = mix(fg, bg, fg[3] * op * (pseudo ? +cs.opacity : 1)), a = lum(ef), b = lum(bg);
        return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      }, [sel, pseudo]);
    for (const vp of [
      { width: 320, height: 568 },
      { width: 360, height: 740 },
      { width: 390, height: 844 },
      { width: 844, height: 390 },
      { width: 667, height: 375 },
    ]) {
      const size = `${vp.width}×${vp.height}`;
      const p = await browser.newPage({ locale: "en-US", viewport: vp, isMobile: true, hasTouch: true });
      const pageErrors = [];
      p.on("pageerror", (e) => pageErrors.push(e.message));
      await p.goto(PAGE);
      await p.waitForTimeout(300);
      const ej = await p.evaluate(() => [...document.querySelectorAll('[data-a="sample"]')].filter((b) => b.getClientRects().length && !b.closest("[hidden]")).map((b) => Math.round(b.getBoundingClientRect().bottom)));
      ok(ej.length === 1 && ej[0] <= vp.height, `startup ${size}: a single “Try a sample”, in view without scrolling`, ej.join(","));
      const playhead = await p.evaluate(() => ["#opts", "#opts svg", "#keys"].map((q) => Math.round(document.querySelector(q).getBoundingClientRect().width)));
      ok(playhead[0] >= 44 && playhead[1] >= 16 && playhead[2] >= 44, `header ${size}: options and shortcuts measure 44 px and the gear is fully visible`, playhead.join(","));
      await p.tap('[data-a="sample"]');
      await p.waitForTimeout(500);
      ok(await p.isVisible("#sw") && (await p.isHidden("#smpRow")), `startup ${size}: with the sample, the switch takes its place`);
      // aria-disabled: Playwright treats it as disabled, but a finger can still tap it.
      await p.tap('[data-wm="auto"]', { force: true });
      await p.waitForTimeout(250);
      const notice = await p.evaluate(() => ({ t: document.getElementById("toast").textContent, on: document.getElementById("toast").classList.contains("show"), m: document.querySelector(".sw-o[aria-checked=true]").dataset.wm, pulse: !!document.querySelector("#chv.pulse") }));
      ok(notice.on && notice.t === "Auto needs the video" && notice.m === "man" && notice.pulse, `Auto without video ${size}: explains it, highlights the video and stays in Manual`, JSON.stringify(notice));
      const cAuto = await contrast(p, '[data-wm="auto"]');
      ok(cAuto >= 4.5, `Auto without video ${size}: is readable (4.5:1)`, cAuto.toFixed(2));
      await p.tap('[data-wm="edit"]');
      await p.waitForTimeout(250);
      const shape = await p.evaluate(() => {
        const r = [...document.querySelectorAll("#guion .gl[data-i]")].find((x) => !/\b(sel|cur|ed)\b/.test(x.className));
        if (r) r.id = "fGl";
        return r ? [...r.children].map((c) => c.className).join(" ") : "";
      });
      const cs = [];
      for (const c of [".gt", ".gs", ".gn"]) cs.push(await contrast(p, `#fGl ${c}`));
      ok(cs.every((c) => typeof c === "number" && c >= 4.5), `list ${size}: the text, the start and the number are readable (4.5:1)`, cs.map((c) => c && c.toFixed(2)).join(","));
      ok(shape === "gn gt gs", `list ${size}: the same short row as on desktop, with no labels`, shape);
      ok(pageErrors.length === 0, `phone layout: no JS errors at ${size}`, pageErrors.join("; "));
      await p.close();
    }
  }

  // Phone: a double tap doesn't zoom the page on any control (iOS does with touch-action auto), and the zoom's “−” and “+” are centered.
  {
    const p = await browser.newPage({ locale: "en-US", viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
    const pageErrors = [];
    p.on("pageerror", (e) => pageErrors.push(e.message));
    await p.goto(PAGE);
    await p.waitForTimeout(300);
    await p.tap('[data-a="sample"]');
    await p.waitForTimeout(400);
    // The effective value is the intersection with the ancestors: it is enough that the control or any of its ancestors isn't “auto”.
    const unguarded = await p.evaluate(() => {
      const bad = [];
      for (const el of document.querySelectorAll('button,.btn,select,label,a[href],[role=radio],[role=tab],input[type=range],.tlw')) {
        let ok = false;
        for (let e = el; e && e.nodeType === 1; e = e.parentElement) if (getComputedStyle(e).touchAction !== "auto") { ok = true; break; }
        if (!ok) bad.push(el.id || el.className || el.tagName);
      }
      return bad;
    });
    ok(unguarded.length === 0, "phone: no control is left with touch-action auto, so a double tap doesn't zoom the page", unguarded.slice(0, 12).join(", "));
    const gestures = await p.evaluate(() => ["#trk .cb", "#rul", "#ov"].map((s) => getComputedStyle(document.querySelector(s)).touchAction).join(","));
    ok(gestures === "pan-y,pan-y,none", "phone: the custom gestures of the blocks, the ruler and the overview don't change", gestures);
    const bodyTouch = await p.evaluate(() => getComputedStyle(document.body).touchAction + "," + getComputedStyle(document.documentElement).touchAction);
    ok(bodyTouch === "auto,auto", "phone: the page still allows pinch zoom", bodyTouch);
    // The center of the ink, measured on a screenshot of the button, matches the button's (±0.5 px).
    const inkOffset = async (q, sel) => {
      const L = q.locator(sel);
      await L.evaluate((e) => e.scrollIntoView({ block: "center" }));
      await q.waitForTimeout(80);
      const bx = await L.boundingBox();
      const buf = await q.screenshot({ clip: bx });
      return q.evaluate(async ([b64, bw]) => {
        const im = new Image();
        im.src = "data:image/png;base64," + b64;
        await im.decode();
        const cv = document.createElement("canvas");
        cv.width = im.width; cv.height = im.height;
        const g = cv.getContext("2d");
        g.drawImage(im, 0, 0);
        const d = g.getImageData(0, 0, cv.width, cv.height).data, W = cv.width, H = cv.height, s = W / bw, m = Math.round(4 * s);
        const px = (x, y) => { const i = (y * W + x) * 4; return [d[i], d[i + 1], d[i + 2]]; }, bg = px(Math.round(W / 2), m);
        let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
        for (let y = m; y < H - m; y++) for (let x = m; x < W - m; x++) { const c = px(x, y); if (Math.abs(c[0] - bg[0]) + Math.abs(c[1] - bg[1]) + Math.abs(c[2] - bg[2]) > 90) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } }
        return x1 < 0 ? null : { dx: ((x0 + x1 + 1) / 2 - W / 2) / s, dy: ((y0 + y1 + 1) / 2 - H / 2) / s };
      }, [buf.toString("base64"), bx.width]);
    };
    const desktop = await browser.newPage({ locale: "en-US", viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
    await desktop.goto(PAGE);
    await desktop.waitForTimeout(300);
    await desktop.click('[data-a="sample"]');
    await desktop.waitForTimeout(400);
    for (const [q, label] of [[p, "390"], [desktop, "1440"]]) {
      const r = [];
      for (const s of ["#zout", "#zin"]) r.push(await inkOffset(q, s));
      ok(r.every((m) => m && Math.abs(m.dx) <= 0.5 && Math.abs(m.dy) <= 0.5), `at ${label}, the zoom's “−” and “+” are centered in their button`, JSON.stringify(r));
      const x = await inkOffset(q, ".fchip .x");
      ok(!!x && Math.abs(x.dx) <= 0.5 && Math.abs(x.dy) <= 0.5, `at ${label}, the “×” of the file chip is centered`, JSON.stringify(x));
    }
    await desktop.close();
    ok(pageErrors.length === 0, "no JS errors (double tap and centering)", pageErrors.join("; "));
    await p.close();
  }
};

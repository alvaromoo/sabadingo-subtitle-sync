// Edit on a phone.
const { PAGE, subs, ms } = require("./helpers.js");

module.exports = async (browser, ok) => {
  // Edit on a phone: the list is part of the page, with the small video, the search bar and the footer stuck in place.
  {
    const openOnPhone = async (viewport) => {
      const p = await browser.newPage({ locale: "en-US", viewport, isMobile: true, hasTouch: true });
      const pageErrors = [];
      p.on("pageerror", (e) => pageErrors.push(e.message));
      await p.goto(PAGE);
      await p.waitForTimeout(300);
      await p.tap('[data-a="sample"]');
      await p.waitForTimeout(400);
      return { p, pageErrors };
    };
    const boxOf = (p, s) => p.evaluate((s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { t: r.top, b: r.bottom, l: r.left, r: r.right, h: r.height }; }, s);
    const hasClass = (p, c) => p.evaluate((c) => document.getElementById("work").classList.contains(c), c);
    const scrollToList = async (p) => {
      await p.evaluate(() => scrollTo(0, document.getElementById("guion").getBoundingClientRect().top + scrollY));
      await p.waitForTimeout(300);
    };
    // “Go to the current subtitle” is in the bar: it covers no row.
    const current = (p) => p.evaluate(() => {
      const n = document.getElementById("gNow"), h = n.hidden;
      n.hidden = false;
      const r = n.getBoundingClientRect(), t = document.getElementById("gTool").getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
      const en = document.elementFromPoint(x, y), fullyVisible = r.width > 0 && r.top >= t.top - 1 && r.bottom <= t.bottom + 1 && !!en && n.contains(en) && r.height >= 44;
      n.hidden = h;
      return fullyVisible;
    });
    {
      const { p, pageErrors } = await openOnPhone({ width: 390, height: 844 });
      // Entering with the page scrolled down, the video doesn't move and the timeline stays in view.
      await p.evaluate(() => scrollTo(0, 239));
      await p.waitForTimeout(200);
      const e0 = await boxOf(p, "#screen");
      // Halfway through the switch, when the total time is written, the page can't be shorter: the browser would cut the scroll.
      await p.evaluate(() => {
        const d = document.getElementById("dur"), text = Object.getOwnPropertyDescriptor(Node.prototype, "textContent"), root = document.documentElement;
        window.heights = [root.scrollHeight];
        Object.defineProperty(d, "textContent", { configurable: true, get() { return text.get.call(this); }, set(v) { window.heights.push(root.scrollHeight); text.set.call(this, v); } });
      });
      await p.tap('[data-wm="edit"]');
      await p.waitForTimeout(400);
      const e1 = await boxOf(p, "#screen"), tl = await boxOf(p, "#tlw");
      ok(Math.abs(e1.t - e0.t) < 2 && !(await hasClass(p, "gmini")) && tl.b > 0 && tl.t < 844, "390: on entering Edit the video neither moves nor shrinks and the timeline stays in view", `${e0.t} → ${e1.t}`);
      const heights = await p.evaluate(() => { delete document.getElementById("dur").textContent; return window.heights; });
      ok(heights.length > 1 && Math.min(...heights) >= heights[0] && (await p.evaluate(() => document.documentElement.style.minHeight)) === "", "390: the page doesn't get shorter while entering Edit", heights.join(" → "));
      // With the page at the top, the footer is in its place, without covering the bar.
      await p.evaluate(() => scrollTo(0, 0));
      await p.waitForTimeout(250);
      const ft = await boxOf(p, ".foot2"), tb = await boxOf(p, "#gTool");
      ok(!(await hasClass(p, "gfoot")) && (ft.b <= tb.t + 1 || ft.t >= tb.b - 1), "390: with the page at the top, the footer neither sticks nor overlaps the search bar");
      // On reaching the list, the small video, the bar and the footer stick, and 9 rows fit.
      await scrollToList(p);
      const v = await boxOf(p, "#screen"), t2 = await boxOf(p, "#gTool"), f2 = await boxOf(p, ".foot2");
      ok((await hasClass(p, "gmini")) && Math.abs(v.h - 112) <= 2 && v.t >= -1 && (await hasClass(p, "gfoot")), "390: in the list, the video stays at the top, small (112 px), and the footer sticks", JSON.stringify(v));
      ok(t2.h <= 56 && t2.t >= v.b - 1, "390: the search bar, stuck below the video, measures 56 px at most", JSON.stringify(t2));
      const rows = await p.evaluate(([a, b]) => [...document.querySelectorAll("#guion .gl[data-i]")].filter((r) => { const q = r.getBoundingClientRect(); return q.top >= a - 1 && q.bottom <= b + 1; }).length, [t2.b, f2.t]);
      ok(rows >= 9, `390: between the bar and the footer there are ${rows} full rows (9 or more)`);
      ok(await current(p), "390: “Go to the current subtitle” is in the bar and covers no row");
      await p.tap("#frQ");
      await p.waitForTimeout(300);
      ok(await p.evaluate(() => document.activeElement.id === "frQ"), "390: the tap on the search reaches the field");
      await p.evaluate(() => document.activeElement.blur());
      await p.waitForTimeout(300);
      await scrollToList(p);
      ok((await hasClass(p, "gmini")) && Math.abs((await boxOf(p, "#screen")).h - 112) <= 2, "390: on closing the keyboard, the small video comes back");
      await p.setViewportSize({ width: 844, height: 390 });
      await p.waitForTimeout(400);
      ok(!(await hasClass(p, "gmini")), "rotating to landscape, the video doesn't shrink");
      await p.setViewportSize({ width: 390, height: 844 });
      await p.waitForTimeout(400);
      await scrollToList(p);
      ok(await hasClass(p, "gmini"), "and back in portrait, the small video again");
      // Enter and F2, same as on desktop, with a keyboard connected.
      const fi = await p.evaluate(() => { const b = document.getElementById("gTool").getBoundingClientRect().bottom; const r = [...document.querySelectorAll("#guion .gl[data-i]")].find((x) => x.getBoundingClientRect().top > b + 4); const q = r.getBoundingClientRect(); return { i: r.dataset.i, y: q.top + Math.min(12, q.height / 2) }; });
      await p.touchscreen.tap(195, fi.y);
      await p.waitForTimeout(300);
      ok(await p.evaluate((i) => !!document.querySelector(`#guion .gl.sel[data-i="${i}"]`), fi.i), "390: tapping a row opens it as a card");
      for (const k of ["Enter", "F2"]) {
        await p.evaluate(() => document.activeElement && document.activeElement.blur());
        await p.keyboard.press(k);
        await p.waitForTimeout(150);
        ok(await p.evaluate((i) => !!document.activeElement?.classList.contains("gtx") && document.activeElement.closest(".gl").dataset.i === i, fi.i), `390 with a keyboard: ${k} goes to the card's text`);
      }
      // The amber strip and “N before the start” on a phone too.
      await p.keyboard.press("End");
      await p.keyboard.type(" Oops.");
      await p.evaluate(() => document.activeElement.blur());
      await p.waitForTimeout(250);
      ok((await p.locator(`#trk .cb.ed[data-i="${fi.i}"]`).count()) === 1, "390: the changed block has the amber strip");
      ok((await p.textContent("#edTabN")) === "1", "390: the Edit tab counts 1 changed");
      await p.evaluate(() => scrollTo(0, 0));
      await p.tap('[data-wm="man"]');
      await p.waitForTimeout(250);
      const s = await subs(p);
      await p.fill("#offin", (-(ms(s[1].s) + ms(s[2].s)) / 2000).toFixed(1));
      await p.press("#offin", "Enter");
      await p.waitForTimeout(300);
      const negCount = (await subs(p)).filter((f) => f.s === "00:00:00,000").length;
      ok(negCount >= 1 && (await p.textContent("#state")).includes(`${negCount} before the start`), "390: in Manual, “N before the start” in the status line", `${negCount} · ${await p.textContent("#state")}`);
      ok(pageErrors.length === 0, "no JS errors (list on a phone at 390)", pageErrors.join("; "));
      await p.close();
    }
    // Following moves the page when the list is in view, also at 375 and in landscape.
    for (const vp of [{ width: 390, height: 844 }, { width: 375, height: 667 }, { width: 844, height: 390 }]) {
      const { p, pageErrors } = await openOnPhone(vp);
      const size = `${vp.width}×${vp.height}`;
      await p.tap('[data-wm="edit"]');
      await p.waitForTimeout(300);
      await scrollToList(p);
      if (vp.width > vp.height) ok(await current(p), `${size}: “Go to the current subtitle” is in the bar and covers no row`);
      await p.waitForTimeout(4300);
      const y0 = await p.evaluate(() => scrollY);
      const s = await subs(p);
      await p.evaluate((t) => { seek(t); play(1); }, ms(s[2].s) - 600);
      await p.waitForTimeout(1500);
      await p.evaluate(() => pause());
      const y1 = await p.evaluate(() => scrollY);
      ok(Math.abs(y1 - y0) > 20, `${size}: during playback with the list in view, the page follows the current line`, `${y0} → ${y1}`);
      ok(pageErrors.length === 0, `no JS errors (following at ${size})`, pageErrors.join("; "));
      await p.close();
    }
    // At 320: the bar in one row and its placeholder not cut off.
    {
      const { p, pageErrors } = await openOnPhone({ width: 320, height: 568 });
      await p.tap('[data-wm="edit"]');
      await p.waitForTimeout(300);
      await scrollToList(p);
      const t = await boxOf(p, "#gTool"), ph = await p.evaluate(() => { const q = document.getElementById("frQ"), c = document.createElement("canvas").getContext("2d"); c.font = getComputedStyle(q).font; return { ph: q.placeholder, w: q.clientWidth, fits: c.measureText(q.placeholder).width <= q.clientWidth - 12 }; });
      ok(t.h <= 56 && ph.fits, "320: the search bar measures 56 px at most and its placeholder isn't cut off", `${t.h} · ${ph.ph} · ${ph.w} px`);
      ok(await current(p), "320: “Go to the current subtitle” is in the bar and covers no row");
      ok(pageErrors.length === 0, "no JS errors (list at 320)", pageErrors.join("; "));
      await p.close();
    }
    // With 1400 subtitles, selecting is immediate and the list doesn't bloat the page.
    {
      const { p, pageErrors } = await openOnPhone({ width: 390, height: 844 });
      let srt = "";
      for (let i = 0; i < 1400; i++) {
        const t = (s) => `${String(Math.floor(s / 3600)).padStart(2, "0")}:${String(Math.floor(s / 60) % 60).padStart(2, "0")}:${String(s % 60).padStart(2, "0")},000`;
        srt += `${i + 1}\n${t(10 + i * 4)} --> ${t(12 + i * 4)}\nLine ${i + 1} of the script,\nwith a second part\n\n`;
      }
      await p.setInputFiles("#fsub", { name: "long.srt", mimeType: "text/plain", buffer: Buffer.from(srt) });
      await p.waitForTimeout(500);
      await p.tap('[data-wm="edit"]');
      await p.waitForTimeout(500);
      // Selecting doesn't rebuild the list: each tap changes a few nodes, not the 1400 rows. That is what makes it immediate, and it doesn't depend on the machine. The time is measured separately with the median of nine taps: the first one, cold, and a stray one on a busy machine can go over 40 ms with nothing wrong.
      const m = await p.evaluate(async () => {
        const G = document.getElementById("guion"), r = [];
        for (const i of [700, 703, 1200, 10, 500, 900, 1300, 250, 1100]) {
          const f = G.querySelector(`.gl[data-i="${i}"]`);
          f.scrollIntoView({ block: "center" });
          await new Promise((k) => requestAnimationFrame(() => requestAnimationFrame(k)));
          let nodes = 0;
          const countNodes = (l) => l.forEach((x) => (nodes += x.addedNodes.length + x.removedNodes.length));
          const mo = new MutationObserver(countNodes);
          mo.observe(G, { childList: true, subtree: true });
          const t = performance.now();
          f.querySelector(".gt").dispatchEvent(new MouseEvent("click", { bubbles: true, clientX: 10, clientY: 10, detail: 1 }));
          void document.body.offsetHeight;
          const ms = performance.now() - t;
          countNodes(mo.takeRecords());
          mo.disconnect();
          r.push({ ms, nodes, ok: !!G.querySelector(`.gl.sel[data-i="${i}"]`) });
        }
        return { r, nodes: document.getElementsByTagName("*").length };
      });
      const median = m.r.map((x) => x.ms).sort((a, b) => a - b)[4];
      ok(m.r.every((x) => x.ok && x.nodes < 20), "with 1400 subtitles, selecting one doesn't rebuild the list: fewer than 20 nodes change", m.r.map((x) => x.nodes).join(" · "));
      ok(median < 40, "with 1400 subtitles at 390, selecting one takes less than 40 ms (median of nine taps)", `${median.toFixed(1)} ms · ${m.r.map((x) => x.ms.toFixed(1)).join(" · ")}`);
      ok(m.nodes < 7000, `with 1400 subtitles, the page has ${m.nodes} nodes (fewer than 7000)`);
      ok(pageErrors.length === 0, "no JS errors (1400 subtitles)", pageErrors.join("; "));
      await p.close();
    }
  }
};

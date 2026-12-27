// Touch: long press, the Manual bar and selecting several.
const fs = require("fs");
const os = require("os");
const path = require("path");
const { PAGE, silentWav, openPage, subs, startOf, ms, subCount, selectSub } = require("./helpers.js");

module.exports = async (browser, ok) => {
  // The list row that doesn't jump, the edge of the timeline, the long press, “+ Add” after the selection, the Manual bar
  // and the card's buttons.
  {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "subsync-lp-"));
    const SR = 8000, n = 240 * SR, wav = Buffer.alloc(44 + n * 2);
    wav.write("RIFF", 0); wav.writeUInt32LE(36 + n * 2, 4); wav.write("WAVEfmt ", 8); wav.writeUInt32LE(16, 16);
    wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22); wav.writeUInt32LE(SR, 24); wav.writeUInt32LE(SR * 2, 28);
    wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34); wav.write("data", 36); wav.writeUInt32LE(n * 2, 40);
    fs.writeFileSync(path.join(dir, "lp.wav"), wav);
    const tt = (v) => { const h = Math.floor(v / 3600000), m = Math.floor(v / 60000) % 60, s = Math.floor(v / 1000) % 60; return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")},${String(v % 1000).padStart(3, "0")}`; };
    // 80 two-line subtitles, 1.5 s long, every 2.5 s; between 6 and 7 (indexes 5 and 6) there is only 0.2 s.
    let srt = "";
    for (let i = 0; i < 80; i++) {
      const s0 = 1000 + i * 2500 + (i >= 6 ? -800 : 0);
      srt += `${i + 1}\n${tt(s0)} --> ${tt(s0 + 1500 + (i === 5 ? 0 : 0))}\nLine ${i + 1}, which is long\nand has a second line\n\n`;
    }
    fs.writeFileSync(path.join(dir, "lp.srt"), srt);
    const setUp = async (p, video = true) => {
      if (video) await p.setInputFiles("#fvid", path.join(dir, "lp.wav"));
      await p.setInputFiles("#fsub", path.join(dir, "lp.srt"));
      if (video) await p.waitForFunction(() => document.getElementById("vid").readyState > 0);
      await p.waitForTimeout(300);
    };
    const starts = async (p) => (await subs(p)).map((x) => Math.round(ms(x.s)));
    const movedIdx = (a, b) => a.map((x, i) => (x !== b[i] ? i : -1)).filter((i) => i >= 0);
    const selected = (p) => p.evaluate(() => [...new Set([...document.querySelectorAll("#trk .cb.sel, #trk .cb.grp, #guion .gl.sel, #guion .gl.grp")].map((e) => +e.dataset.i))].sort((a, b) => a - b).join());
    const toastText = (p) => p.evaluate(() => (document.getElementById("toast").classList.contains("show") ? document.querySelector("#toast .tx")?.textContent || "" : ""));
    const openOnPhone = async (viewport) => {
      const q = await browser.newPage({ locale: "en-US", viewport, isMobile: true, hasTouch: true });
      const err = [];
      q.on("pageerror", (e) => err.push(e.message));
      await q.goto(PAGE);
      await q.waitForTimeout(300);
      const cdp = await q.context().newCDPSession(q);
      // A real finger, over CDP: steps [x, y, wait in ms]; the first one touches down and the last one lifts.
      const finger = async (trail) => {
        for (let k = 0; k < trail.length; k++) {
          const [x, y, w] = trail[k];
          await cdp.send("Input.dispatchTouchEvent", { type: k ? "touchMove" : "touchStart", touchPoints: [{ x, y, id: 1 }] });
          if (w) await q.waitForTimeout(w);
        }
        await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
        await q.waitForTimeout(250);
      };
      return { q, err, finger };
    };
    // The center of a block or a row, already in view; waits for the grace period after scrolling.
    const inkOffset = async (q, s, reveal = true) => {
      const r = await q.evaluate(([s, reveal]) => { const e = document.querySelector(s); if (reveal) e.scrollIntoView({ block: "center", inline: "center" }); const b = e.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + Math.min(14, b.height / 2), t: b.top }; }, [s, reveal]);
      await q.waitForTimeout(320);
      return r;
    };
    const bq = (i) => `#trk .cb[data-i="${i}"]`, row = (i) => `#guion .gl[data-i="${i}"]`;
    // A block, brought to the center of the timeline without moving the page.
    const blockAt = async (q, i) => {
      const r = await q.evaluate((i) => { const w = document.getElementById("tlw"), e = document.querySelector(`#trk .cb[data-i="${i}"]`); let b = e.getBoundingClientRect(); const W = w.getBoundingClientRect(); w.scrollLeft += b.left + b.width / 2 - (W.left + W.width / 2); b = e.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2, t: b.top }; }, i);
      await q.waitForTimeout(320);
      return r;
    };
    const hold = (finger, r, ms = 650) => finger([[r.x, r.y, ms]]);
    const tapAt = (finger, r) => finger([[r.x, r.y, 60]]);

    // 0. Desktop: the clicked row of the list doesn't jump when the range changes, and dragging to the edge doesn't hang the tab.
    {
      const p = await browser.newPage({ locale: "en-US", viewport: { width: 1440, height: 900 } });
      const pageErrors = [];
      p.on("pageerror", (e) => pageErrors.push(e.message));
      await p.goto(PAGE);
      await p.waitForTimeout(300);
      await setUp(p);
      await p.click('[data-wm="edit"]');
      await p.waitForTimeout(400);
      // The row doesn't jump: neither with Shift+click nor with the click that drops the range.
      await p.click(`${row(30)} .gn`);
      await p.waitForTimeout(300);
      await p.evaluate(() => { const G = document.getElementById("guion"); G.scrollTop += document.querySelector('#guion .gl[data-i="30"]').getBoundingClientRect().top - G.getBoundingClientRect().top - 60; });
      await p.waitForTimeout(300);
      let y = await p.evaluate(() => document.querySelector('#guion .gl[data-i="32"]').getBoundingClientRect().top);
      await p.click(`${row(32)} .gn`, { modifiers: ["Shift"] });
      await p.waitForTimeout(300);
      let y2 = await p.evaluate(() => document.querySelector('#guion .gl[data-i="32"]').getBoundingClientRect().top);
      ok((await selected(p)) === "30,31,32" && Math.abs(y2 - y) < 2, "1440: Shift+click in the list doesn't make the clicked row jump", `${y} → ${y2}`);
      y = await p.evaluate(() => document.querySelector('#guion .gl[data-i="31"]').getBoundingClientRect().top);
      await p.click(`${row(31)} .gn`);
      await p.waitForTimeout(300);
      y2 = await p.evaluate(() => document.querySelector('#guion .gl[data-i="31"]').getBoundingClientRect().top);
      ok((await selected(p)) === "31" && Math.abs(y2 - y) < 2, "1440: nor does the click that drops the range", `${y} → ${y2}`);
      // Dragging to the right edge of the timeline and staying there doesn't hang the tab: the view moves at a steady pace.
      await p.click('[data-wm="man"]');
      await p.waitForTimeout(300);
      await p.evaluate(() => { for (let k = 0; k < 4; k++) document.getElementById("zin").click(); });
      await p.waitForTimeout(300);
      await p.evaluate(() => { document.getElementById("tlw").scrollLeft = 0; });
      await p.waitForTimeout(300);
      const b0 = await p.evaluate(() => { const tlw = document.getElementById("tlw"); const w = tlw.getBoundingClientRect(), e = [...document.querySelectorAll("#trk .cb")].find((x) => x.getBoundingClientRect().left > w.left + 60 && x.getBoundingClientRect().left < w.right - 300), r = e.getBoundingClientRect(); return { i: +e.dataset.i, x: Math.min(r.left + r.width / 2, r.left + 20), y: r.top + r.height / 2, R: w.right, L: tlw.scrollLeft }; });
      const s0 = await startOf(p, b0.i);
      await p.mouse.move(b0.x, b0.y);
      await p.mouse.down();
      await p.mouse.move(b0.R - 10, b0.y, { steps: 8 });
      await p.waitForTimeout(1500);
      const live = await Promise.race([p.evaluate(() => document.getElementById("tlw").scrollLeft), new Promise((r) => setTimeout(() => r(null), 4000))]);
      if (live !== null) await p.mouse.up();
      const d = live === null ? null : (ms(await startOf(p, b0.i)) - ms(s0)) / 1000;
      ok(live !== null && live - b0.L < 4000 && d < 60, "dragging to the right edge and waiting 1.5 s scrolls at a steady pace, without hanging the tab", `${live === null ? "no response" : `${Math.round(live - b0.L)} px · +${d} s`}`);
      ok(pageErrors.length === 0, "no JS errors (the list row and the edge)", pageErrors.join("; "));
      if (live === null) await p.close({ runBeforeUnload: false }).catch(() => {});
      else await p.close();
    }

    // 1. In the phone's list: tapping one and holding another selects the range, without the row moving; one inside shrinks it.
    {
      const { q, err, finger } = await openOnPhone({ width: 390, height: 844 });
      await q.evaluate(() => localStorage.removeItem("ssLp"));
      await setUp(q, false);
      await q.tap('[data-wm="edit"]');
      await q.waitForTimeout(400);
      await q.evaluate(() => scrollTo(0, document.getElementById("guion").getBoundingClientRect().top + scrollY - 200));
      await q.waitForTimeout(400);
      await tapAt(finger, await inkOffset(q, row(3), false));
      const track = await toastText(q);
      ok(/^Touch and hold a subtitle to select several/.test(track) && (await q.evaluate(() => localStorage.getItem("ssLp"))) === "1", "phone: the first time a finger selects, in the list, a notice teaches the long press", track);
      await q.waitForTimeout(3000);
      const r6 = await inkOffset(q, row(6), false);
      await hold(finger, r6);
      const afterwards = await q.evaluate(() => document.querySelector('#guion .gl[data-i="6"]').getBoundingClientRect().top);
      ok((await selected(q)) === "3,4,5,6" && Math.abs(afterwards - r6.t) < 2, "phone, list: holding another row selects the range up to it, and the row doesn't move", `${await selected(q)} · ${r6.t} → ${afterwards}`);
      ok(/Subtitles 4–7 · 4 selected/.test(await q.textContent("#guion .gl.sel .gst")), "and the card names it");
      const deleteBtn = await q.evaluate(() => [...document.querySelectorAll("#guion .gl.sel .ga button:not(.sr)")].map((b) => `${b.textContent.trim()}=${b.getAttribute("aria-label")}`).join("|"));
      ok(deleteBtn === "Delete 4=Delete subtitles 4–7", "with a range, the card only has “Delete 4”, with its full name for screen readers", deleteBtn);
      await hold(finger, await inkOffset(q, row(4), false));
      ok((await selected(q)) === "3,4", "holding one inside the range shrinks it up to there", await selected(q));
      await hold(finger, await inkOffset(q, row(3), false));
      ok((await selected(q)) === "3", "holding the first one leaves only that one", await selected(q));
      // Selecting several: after the long press, a tap adds or removes, and “Done” brings the usual taps back.
      const done = async () => { await q.tap("#smDone"); await q.waitForTimeout(250); };
      const sm = () => q.evaluate(() => document.body.classList.contains("sm") && getComputedStyle(document.getElementById("smDone")).display !== "none");
      const trail = [];
      for (const [f, want] of [[7, "3,4,5,6,7"], [7, "3,4,5,6"], [3, "4,5,6"], [5, "4,5"]]) {
        await tapAt(finger, await inkOffset(q, row(f), false));
        trail.push(`${f}→${await selected(q)}${(await selected(q)) === want ? "" : " (wanted " + want + ")"}`);
      }
      ok(trail.every((x) => !x.includes("wanted")) && (await sm()), "selecting several: tapping outside extends, tapping an end removes it and tapping one in the middle leaves the range up to it, with “Done” in view", trail.join(" · "));
      await done();
      await tapAt(finger, await inkOffset(q, row(8)));
      ok(!(await sm()) && (await selected(q)) === "8", "“Done” ends selecting several and a tap selects just one again", await selected(q));
      await tapAt(finger, await inkOffset(q, row(3)));
      // A 6 px tremor is fine; moving 24 px and then holding still isn't; a 250 ms tap is a tap.
      let r = await inkOffset(q, row(5), false);
      await finger([[r.x, r.y, 100], [r.x + 4, r.y + 4, 100], [r.x + 6, r.y + 1, 500]]);
      ok((await selected(q)) === "3,4,5", "with a 6 px tremor, the long press works", await selected(q));
      await done();
      await tapAt(finger, await inkOffset(q, row(3), false));
      r = await inkOffset(q, row(5), false);
      await finger([[r.x, r.y, 50], [r.x + 24, r.y, 650]]);
      ok((await selected(q)) !== "3,4,5", "moving 24 px and then holding still doesn't arm it", await selected(q));
      await tapAt(finger, await inkOffset(q, row(3), false));
      r = await inkOffset(q, row(5), false);
      await finger([[r.x, r.y, 250]]);
      ok((await selected(q)) === "5", "a 250 ms tap is a tap: it selects just that one", await selected(q));
      ok(!/^Touch and hold/.test(await toastText(q)), "the notice that teaches it appears only once");
      // 320×640: holding another row doesn't make the page jump, and the range's card cuts nothing off.
      await q.setViewportSize({ width: 320, height: 640 });
      await q.waitForTimeout(400);
      await q.evaluate(() => scrollTo(0, document.getElementById("guion").getBoundingClientRect().top + scrollY - 150));
      await q.waitForTimeout(400);
      await tapAt(finger, await inkOffset(q, row(3), false));
      await q.evaluate(() => scrollBy(0, document.querySelector('#guion .gl[data-i="3"]').getBoundingClientRect().top - 110));
      await q.waitForTimeout(400);
      const r7 = await inkOffset(q, row(6), false), y0 = await q.evaluate(() => scrollY);
      await hold(finger, r7);
      const t7 = await q.evaluate(() => document.querySelector('#guion .gl[data-i="6"]').getBoundingClientRect().top);
      ok((await selected(q)) === "3,4,5,6" && Math.abs(t7 - r7.t) < 2, "320: holding another row selects the range and the page doesn't jump", `${await selected(q)} · ${y0} → ${await q.evaluate(() => scrollY)} · ${r7.t} → ${t7}`);
      const cutOff = () => q.evaluate(() => [...document.querySelectorAll("#guion .gl.sel .ga button, #lnBox button")].filter((b) => b.offsetParent && !b.classList.contains("sr")).filter((b) => { const r = b.getBoundingClientRect(); return b.scrollWidth > b.clientWidth + 1 || r.right > innerWidth + 0.5 || r.left < -0.5; }).map((b) => b.textContent.trim() || b.getAttribute("aria-label")));
      ok((await cutOff()).length === 0, "320: with a range, nothing cut off in the card", (await cutOff()).join());
      await done();
      await tapAt(finger, await inkOffset(q, row(10)));
      ok((await cutOff()).length === 0 && (await q.evaluate(() => [...document.querySelectorAll("#guion .gl.sel .ga button:not(.sr)")].length)) === 3, "320: with one, “Split”, “Merge ↓” and the trash can fit without being cut off", (await cutOff()).join());
      await q.tap('[data-wm="man"]');
      await q.waitForTimeout(300);
      ok((await cutOff()).length === 0, "320: in Manual, nothing cut off in the card", (await cutOff()).join());
      ok(err.length === 0, "no JS errors (long press in the list)", err.join("; "));
      await q.close();
    }

    // 2. On the phone's timeline: the one-time notice from a block, extending and shrinking, and press, wait and drag.
    {
      const { q, err, finger } = await openOnPhone({ width: 390, height: 844 });
      await q.evaluate(() => localStorage.removeItem("ssLp"));
      await setUp(q);
      await q.tap('[data-wm="auto"]');
      await q.waitForTimeout(300);
      await q.evaluate(() => { for (let k = 0; k < 2; k++) document.getElementById("zout").click(); });
      await q.waitForTimeout(300);
      await tapAt(finger, await blockAt(q, 1));
      const track = await toastText(q);
      ok(/^Touch and hold a subtitle to select several/.test(track), "phone: the one-time notice also appears when selecting a block", track);
      await hold(finger, await blockAt(q, 3));
      ok((await selected(q)) === "1,2,3" && /Subtitles 2–4 · 3 selected/.test(await toastText(q)), "timeline: holding another block selects the range, and a notice says so", `${await selected(q)} · ${await toastText(q)}`);
      // Pressing one inside, waiting and dragging moves the whole range and keeps it.
      const a0 = await starts(q);
      let r = await blockAt(q, 2);
      await finger([[r.x, r.y, 700], [r.x + 15, r.y, 30], [r.x + 30, r.y, 30], [r.x + 45, r.y, 30], [r.x + 60, r.y, 30]]);
      const a1 = await starts(q);
      ok(movedIdx(a0, a1).join() === "1,2,3" && a1[1] - a0[1] === a1[3] - a0[3] && (await selected(q)) === "1,2,3", "pressing one of the range, waiting and dragging moves the whole range and keeps it", JSON.stringify({ m: movedIdx(a0, a1), e: await selected(q) }));
      // A 6 px tremor on one inside shrinks it, without moving anything.
      r = await blockAt(q, 2);
      await finger([[r.x, r.y, 100], [r.x + 6, r.y, 600]]);
      ok(movedIdx(a1, await starts(q)).length === 0 && (await selected(q)) === "1,2", "a 6 px tremor on one of the range shrinks it and moves nothing", `${await selected(q)} · ${JSON.stringify(movedIdx(a1, await starts(q)))}`);
      await hold(finger, await blockAt(q, 2));
      ok((await selected(q)) === "1,2", "holding the selected one changes nothing", await selected(q));
      ok(err.length === 0, "no JS errors (long press on the timeline)", err.join("; "));
      await q.close();
    }

    // 3. The Manual bar on touch: with a subtitle selected and “Sync here” off screen.
    {
      const { q, err, finger } = await openOnPhone({ width: 390, height: 844 });
      await q.evaluate(() => localStorage.setItem("ssLp", "1"));
      await setUp(q);
      await q.tap('[data-wm="man"]');
      await q.waitForTimeout(300);
      await q.evaluate(() => scrollTo(0, 0));
      await q.waitForTimeout(300);
      await tapAt(finger, await blockAt(q, 2));
      await q.waitForTimeout(400);
      const barBox = () => q.evaluate(() => { const b = document.querySelector(".selbar"); if (!b || b.hidden) return null; const r = b.getBoundingClientRect(); return { tx: b.querySelector("b").textContent, bt: [...b.querySelectorAll("button")].filter((x) => !x.hidden).map((x) => x.textContent).join("|"), t: r.top, b: r.bottom, l: r.left, r: r.right }; });
      const pinOffscreen = await q.evaluate(() => document.getElementById("lnPin").getBoundingClientRect().top > innerHeight - 64);
      let bar = await barBox();
      ok(pinOffscreen && bar && bar.tx === "Subtitle 3" && bar.bt === "Sync here" && bar.b <= 844, "Manual on touch: with “Sync here” off screen, a bar at the bottom brings it, with the name of the selected one", JSON.stringify({ pinOffscreen, bar }));
      await q.tap(".selbar [data-sb=pin]");
      await q.waitForTimeout(300);
      ok((await q.evaluate(() => document.querySelectorAll("#pts .ap").length)) === 1, "the bar's “Sync here” creates the sync point");
      ok(!(await barBox()), "a visible notice hides the bar: they don't overlap");
      await q.waitForTimeout(3200);
      ok(!!(await barBox()), "and when the notice goes, the bar comes back");
      await q.evaluate(() => document.getElementById("lnPin").scrollIntoView({ block: "center" }));
      await q.waitForTimeout(400);
      ok(!(await barBox()), "with the card's “Sync here” in view, there is no bar");
      await q.evaluate(() => scrollTo(0, 0));
      await q.waitForTimeout(300);
      // Moved separately: the bar has “Reset this”.
      await q.evaluate(() => { document.activeElement?.blur(); setScope("one"); });
      await q.keyboard.press("Period");
      await q.waitForTimeout(3200);
      bar = await barBox();
      ok(bar && bar.bt === "Sync here|Reset this" && /moved separately/.test(bar.tx), "with the selected one moved separately, the bar has “Reset this”", JSON.stringify(bar));
      // With a range, in Edit or in Auto, there is no bar.
      await hold(finger, await blockAt(q, 3));
      ok((await selected(q)) === "2,3" && !(await barBox()), "with a range there is no bar", await selected(q));
      await tapAt(finger, await blockAt(q, 2));
      for (const m of ["edit", "auto"]) {
        await q.tap(`[data-wm="${m}"]`);
        await q.waitForTimeout(3200);
        await q.evaluate(() => scrollTo(0, 0));
        await q.waitForTimeout(300);
        ok(!(await barBox()), `in ${m === "edit" ? "Edit" : "Auto"} there is no bar`);
      }
      // 844×390: the bar goes over the panel's column and doesn't cover the video's transport controls.
      await q.setViewportSize({ width: 844, height: 390 });
      await q.tap('[data-wm="man"]');
      await q.waitForTimeout(3200);
      await q.evaluate(() => scrollTo(0, 0));
      await q.waitForTimeout(400);
      bar = await barBox();
      const tr = await q.evaluate(() => { const r = document.querySelector(".transport").getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom }; });
      const pinVisible = await q.evaluate(() => { const r = document.getElementById("lnPin").getBoundingClientRect(); return r.top < innerHeight - 64 && r.bottom > 0; });
      ok(pinVisible || (bar && (bar.l >= tr.r || bar.t >= tr.b || bar.b <= tr.t)), "844×390: the bar doesn't cover the video's transport controls", JSON.stringify({ pinVisible, bar, tr }));
      ok(err.length === 0, "no JS errors (Manual bar)", err.join("; "));
      await q.close();
    }

    // 4. Desktop: “+ Add” after the selection, with no gap and at the playhead; the range without Split or Merge; focus and names.
    {
      const p = await browser.newPage({ locale: "en-US", viewport: { width: 1440, height: 900 } });
      const pageErrors = [];
      p.on("pageerror", (e) => pageErrors.push(e.message));
      await p.goto(PAGE);
      await p.waitForTimeout(300);
      await setUp(p);
      await p.click('[data-wm="edit"]');
      await p.waitForTimeout(400);
      const undoAll = async () => { await p.evaluate(() => { document.activeElement?.blur(); undo(); }); await p.waitForTimeout(200); };
      // Drops the selection with Esc, without leaving Edit.
      const deselect = async () => { await p.evaluate(() => document.activeElement?.blur()); for (let k = 0; k < 2 && (await p.$("#guion .gl.sel")); k++) { await p.mouse.click(5, 5); await p.keyboard.press("Escape"); await p.waitForTimeout(150); } };
      const isAlone = async (i) => { const A = (await subs(p)).map((x) => [ms(x.s), ms(x.e)]); return A.every((x, j) => j === i || x[1] <= A[i][0] || x[0] >= A[i][1]); };
      await p.click(`${row(2)} .gn`);
      await p.waitForTimeout(200);
      let n0 = await subCount(p), f0 = await subs(p);
      await p.click("#edAdd");
      await p.waitForTimeout(200);
      let f1 = await subs(p);
      ok(f1.length === n0 + 1 && ms(f1[3].s) === ms(f0[2].e) + 100 && (await isAlone(3)), "“+ Add” with one selected creates it in the gap after it, without overlapping", `${f1[3].s} → ${f1[3].e}`);
      await undoAll();
      await p.click(`${row(5)} .gn`);
      await p.waitForTimeout(200);
      n0 = await subCount(p);
      await p.click("#edAdd");
      await p.waitForTimeout(200);
      ok((await subCount(p)) === n0 && /^There’s no room for a new subtitle after subtitle 6/.test(await toastText(p)), "with no gap after the selected one, it says so and creates nothing", await toastText(p));
      await p.mouse.click(5, 5);
      await p.keyboard.press("n");
      await p.waitForTimeout(200);
      ok((await subCount(p)) === n0, "N does the same as “+ Add”");
      // With nothing selected: at the playhead, if there is a gap; inside a subtitle, it says so.
      await deselect();
      await p.evaluate(() => { seek(2600); render(); });
      await p.waitForTimeout(200);
      await p.click("#edAdd");
      await p.waitForTimeout(200);
      f1 = await subs(p);
      ok(f1.length === n0 + 1 && f1[1].s === "00:00:02,600" && (await isAlone(1)), "with nothing selected, “+ Add” creates it at the playhead", `${f1[1].s} → ${f1[1].e}`);
      await undoAll();
      await deselect();
      await p.evaluate(() => { seek(1500); render(); });
      await p.waitForTimeout(200);
      n0 = await subCount(p);
      await p.click("#edAdd");
      await p.waitForTimeout(200);
      ok((await subCount(p)) === n0 && /^There’s no room for a new subtitle at the playhead/.test(await toastText(p)), "with the playhead inside a subtitle and nothing selected, it says so and creates nothing", await toastText(p));
      // With a range: only “Delete N”; Ctrl+Enter and U say so and do nothing.
      await p.click(`${row(10)} .gn`);
      await p.waitForTimeout(200);
      await p.click(`${row(13)} .gt`, { modifiers: ["Shift"] });
      await p.waitForTimeout(250);
      const f2 = await subs(p);
      await p.mouse.click(5, 5);
      await p.keyboard.press("u");
      await p.waitForTimeout(150);
      const tu = await toastText(p);
      await p.keyboard.press("Control+Enter");
      await p.waitForTimeout(150);
      const tdv = await toastText(p);
      ok(JSON.stringify(await subs(p)) === JSON.stringify(f2) && /^Merge joins/.test(tu) && /^Select a single subtitle to split/.test(tdv), "with a range, U and Ctrl+Enter say so and neither merge nor split", `${tu} · ${tdv}`);
      // “Also select the next one” becomes visible on focus; “Now” says what it sets.
      const focused = await p.evaluate(() => { const b = document.querySelector('#guion .gl.sel [data-ga="grow"]'); b.focus({ focusVisible: true }); const r = b.getBoundingClientRect(); return { w: r.width, h: r.height, f: b.matches(":focus-visible") }; });
      ok(!focused.f || (focused.w > 40 && focused.h > 20), "“Also select the next one” becomes visible on keyboard focus", JSON.stringify(focused));
      ok((await p.evaluate(() => [...document.querySelectorAll("#lnBox [data-ln]")].map((b) => b.getAttribute("aria-label")).join("|"))) === "Now: start|Now: end", "the two “Now” buttons of the Manual card say what they set");
      ok(pageErrors.length === 0, "no JS errors (+ Add and the range)", pageErrors.join("; "));
      await p.close();
    }
    fs.rmSync(dir, { recursive: true, force: true });
  }

  // The overview row outside Manual: on desktop the overview takes the selector's place and nothing
  // jumps; on a phone the row says what moves; and “Done” is visible in all three modes. Opacity is checked: isVisible() counts an element with opacity 0 as visible.
  {
    const { p, pageErrors } = await openPage(browser, { width: 1470, height: 956 });
    const measure = async (m) => {
      await p.evaluate((x) => setWm(x), m);
      await p.waitForTimeout(400);
      return p.evaluate(() => {
        const r = (s) => document.querySelector(s).getBoundingClientRect(), t = r("#tlw"), c = document.getElementById("ovc");
        return { fixed: [r("#screen").height, t.top, t.height, r("#tli").left + document.getElementById("tlw").scrollLeft].map(Math.round).join(), ov: Math.round(r("#ov").width), gap: Math.round(r(".zctl").left - r("#ov").right), sel: r("#scrow").width > 0, canvasFit: Math.abs(c.width / devicePixelRatio - document.getElementById("ov").clientWidth) <= 1 };
      });
    };
    const man = await measure("man"), edit = await measure("edit");
    await selectSub(p, 9);
    const edit2 = await measure("edit");
    const man2 = await measure("man");
    ok(man.fixed === edit.fixed, "1470: going from Manual to Edit moves neither the video nor the timeline", `${man.fixed} · ${edit.fixed}`);
    ok(man.sel && !edit.sel && edit.gap <= 10 && edit.ov > man.ov && edit.canvasFit, "1470: in Edit the overview takes the selector's place", JSON.stringify(edit));
    ok(edit2.ov === edit.ov, "1470: selecting a subtitle doesn't change the width of the overview", `${edit.ov} · ${edit2.ov}`);
    ok(man2.sel && man2.ov === man.ov && man2.canvasFit, "1470: back in Manual the selector returns", JSON.stringify(man2));
    await measure("edit");
    const row = () => p.evaluate(() => document.getElementById("scrow").getBoundingClientRect().height > 0);
    await p.setViewportSize({ width: 768, height: 1024 });
    await p.waitForTimeout(300);
    const narrow = await row();
    await p.setViewportSize({ width: 1470, height: 956 });
    await p.waitForTimeout(300);
    ok(narrow && !(await row()), "in Edit, narrowing the window shows the row that says what moves, and widening it removes it");
    ok(pageErrors.length === 0, "no JS errors (the row outside Manual)", pageErrors.join("; "));
    await p.close();
  }
  // On a phone, the browser fires “resize” when it hides its bar during a scroll: with the Manual bar over the selected block, the page doesn't move.
  {
    const ctx = await browser.newContext({ locale: "en-US", viewport: { width: 390, height: 700 }, hasTouch: true, isMobile: true });
    const q = await ctx.newPage();
    await q.goto(PAGE);
    await q.waitForTimeout(300);
    await q.click('[data-a="sample"]');
    await q.waitForTimeout(400);
    await q.evaluate(() => setWm("man"));
    await q.waitForTimeout(400);
    await q.tap("#trk .cb.cur");
    await q.waitForFunction(() => !document.querySelector(".selbar").hidden, null, { timeout: 20000 });
    const r = await q.evaluate(async () => {
      const wait = (t) => new Promise((f) => setTimeout(f, t)), bottomOf = () => document.querySelector("#trk .cb.sel").getBoundingClientRect().bottom, barBox = () => document.querySelector(".selbar").getBoundingClientRect().top;
      document.body.style.paddingTop = Math.max(0, barBox() + 20 - bottomOf() + scrollY) + "px";
      scrollTo(0, 0);
      await wait(400);
      const covered = bottomOf() > barBox() && !document.querySelector(".selbar").hidden;
      dispatchEvent(new Event("resize"));
      await wait(400);
      return { covered, y: scrollY };
    });
    ok(r.covered && r.y === 0, "390: a resize doesn't scroll the page, even if the Manual bar covers the block", JSON.stringify(r));
    await ctx.close();
  }
  for (const [w, h] of [[390, 844], [844, 390], [1024, 768], [1366, 1024]]) {
    const ctx = await browser.newContext({ locale: "en-US", viewport: { width: w, height: h }, hasTouch: true, isMobile: true });
    const q = await ctx.newPage(), pageErrors = [];
    q.on("pageerror", (e) => pageErrors.push(e.message));
    await q.goto(PAGE);
    await q.waitForTimeout(300);
    await q.click('[data-a="sample"]');
    await q.waitForTimeout(300);
    // Any video at all is enough to be able to use Auto.
    await q.setInputFiles("#fvid", { name: "v.wav", mimeType: "audio/wav", buffer: silentWav(750) });
    await q.waitForFunction(() => document.querySelector('[data-wm="auto"]').getAttribute("aria-disabled") !== "true");
    await q.waitForTimeout(500);
    const cdp = await ctx.newCDPSession(q);
    // Visible: with a size, inside the screen and with no ancestor or animation leaving it transparent.
    const inView = (s) => q.evaluate((s) => { let e = document.querySelector(s); const r = e.getBoundingClientRect(); let o = 1; for (; e; e = e.parentElement) o *= +getComputedStyle(e).opacity; return r.width > 0 && r.height > 0 && r.left >= 0 && r.right <= innerWidth && o === 1; }, s);
    const res = [];
    for (const m of ["auto", "man", "edit"]) {
      await q.evaluate((x) => setWm(x), m);
      await q.waitForTimeout(400);
      const getMode = await q.evaluate(() => document.querySelector("[data-wm][aria-checked=true]").dataset.wm);
      const subText = w >= 900 || m === "man" || (await inView("#mvt"));
      await q.evaluate(() => { document.getElementById("tlw").scrollIntoView({ block: "center" }); });
      await q.waitForTimeout(400); // right after the page scrolls, the app doesn't take a touch for a long press
      const b = await q.evaluate(() => { const t = document.getElementById("tlw").getBoundingClientRect(); const e = [...document.querySelectorAll("#trk .cb")].map((x) => x.getBoundingClientRect()).find((r) => Math.min(r.right, t.right) - Math.max(r.left, t.left) > 40); return { x: (Math.max(e.left, t.left) + Math.min(e.right, t.right)) / 2, y: e.top + e.height / 2, id: 1 }; });
      await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [b] });
      await q.waitForTimeout(800);
      await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      await q.waitForTimeout(400);
      const done = await inView("#smDone");
      if (done) await q.tap("#smDone");
      const outside = await q.evaluate(() => !document.body.classList.contains("sm"));
      res.push([getMode === m, subText, done, outside].every(Boolean) ? "" : `${m}: mode ${getMode}, text ${subText}, Done ${done}, closes ${outside}`);
    }
    ok(res.every((x) => !x), `${w}×${h}: “Done” is visible and ends selecting several in all three modes${w < 900 ? ", and the row says what moves" : ""}`, res.filter(Boolean).join(" · "));
    ok(pageErrors.length === 0, `no JS errors (“Done” at ${w}×${h})`, pageErrors.join("; "));
    await ctx.close();
  }
};

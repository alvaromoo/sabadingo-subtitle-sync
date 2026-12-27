// Selecting one or several subtitles and moving only the selection.
const fs = require("fs");
const os = require("os");
const path = require("path");
const { PAGE, openPage, subs, startOf, ms, subCount, selectSub } = require("./helpers.js");

module.exports = async (browser, ok) => {
  // Outside Manual only the selection moves: in Auto and in Edit,
  // dragging or with comma and period, with the notice of “Undo” and “Move all”; and the contiguous range, in all three modes.
  {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "subsync-ap-"));
    const SR = 8000, n = 30 * SR, wav = Buffer.alloc(44 + n * 2);
    wav.write("RIFF", 0); wav.writeUInt32LE(36 + n * 2, 4); wav.write("WAVEfmt ", 8); wav.writeUInt32LE(16, 16);
    wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22); wav.writeUInt32LE(SR, 24); wav.writeUInt32LE(SR * 2, 28);
    wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34); wav.write("data", 36); wav.writeUInt32LE(n * 2, 40);
    fs.writeFileSync(path.join(dir, "ap.wav"), wav);
    const t2 = (ms) => `00:00:${String(Math.floor(ms / 1000)).padStart(2, "0")},${String(ms % 1000).padStart(3, "0")}`;
    let srt = "";
    for (let i = 0; i < 10; i++) srt += `${i + 1}\n${t2(1000 + i * 2500)} --> ${t2(2500 + i * 2500)}\nLine ${i + 1}\n\n`;
    fs.writeFileSync(path.join(dir, "ap.srt"), srt);
    const setUp = async (p) => {
      await p.setInputFiles("#fvid", path.join(dir, "ap.wav"));
      await p.setInputFiles("#fsub", path.join(dir, "ap.srt"));
      await p.waitForFunction(() => document.getElementById("vid").readyState > 0);
      await p.waitForTimeout(300);
    };
    const starts = async (p) => (await subs(p)).map((x) => Math.round(ms(x.s)));
    const getMode = (p) => p.evaluate(() => (document.querySelector(".sw-o[aria-checked=true]") || {}).dataset?.wm);
    const notice = (p) => p.evaluate(() => ({ tx: document.querySelector("#toast .tx")?.textContent || "", bt: [...document.querySelectorAll("#toast .acts button")].map((b) => b.textContent).filter(Boolean) }));
    const blockAt = (p, i) => p.$eval(`#trk .cb[data-i="${i}"]`, (e) => { e.scrollIntoView({ block: "center", inline: "center" }); const b = e.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; });
    const dragBlock = async (p, i, dx) => {
      const r = await blockAt(p, i);
      await p.mouse.move(r.x, r.y);
      await p.mouse.down();
      await p.mouse.move(r.x + dx, r.y, { steps: 6 });
      await p.mouse.up();
      await p.waitForTimeout(150);
    };
    const clickBlock = async (p, i, mods = []) => {
      const r = await blockAt(p, i);
      for (const m of mods) await p.keyboard.down(m);
      await p.mouse.click(r.x, r.y);
      for (const m of mods) await p.keyboard.up(m);
      await p.waitForTimeout(150);
    };
    const movedIdx = (a, b) => a.map((x, i) => (x !== b[i] ? i : -1)).filter((i) => i >= 0);
    const p = await browser.newPage({ locale: "en-US", viewport: { width: 1280, height: 800 } });
    const pageErrors = [];
    p.on("pageerror", (e) => pageErrors.push(e.message));
    await p.goto(PAGE);
    await p.waitForTimeout(300);
    await setUp(p);
    await p.click('[data-wm="auto"]');
    await p.waitForTimeout(300);
    const a0 = await starts(p);
    // Auto: a block that isn't selected doesn't move when dragged; a click selects it.
    await dragBlock(p, 2, 80);
    let a1 = await starts(p);
    ok(movedIdx(a0, a1).length === 0 && (await getMode(p)) === "auto", "Auto: dragging a block that isn't selected moves nothing and doesn't switch to Manual", JSON.stringify(movedIdx(a0, a1)));
    await clickBlock(p, 2);
    const cur = await p.evaluate(() => [...document.querySelectorAll("#trk .cb")].slice(0, 4).map((b) => getComputedStyle(b).cursor).join(","));
    ok(cur === "pointer,pointer,grab,pointer", "Auto: the selected one shows the grabbing hand, and the others the pointing one", cur);
    await dragBlock(p, 2, 80);
    a1 = await starts(p);
    let av = await notice(p);
    ok(
      movedIdx(a0, a1).join() === "2" && a1[2] - a0[2] > 300 && (await getMode(p)) === "auto" && /^Subtitle 3 moved separately: \+\d\.\d{3} sEverything else stays put\.$/.test(av.tx) && av.bt.join() === "Undo,Move all",
      "Auto: dragging the selected one moves only that one, Auto stays on and the notice offers “Undo” and “Move all”",
      JSON.stringify({ m: movedIdx(a0, a1), av }),
    );
    const blockTitle = await p.$eval('#trk .cb[data-i="2"]', (e) => e.title);
    ok(/moved separately \+\d\.\d{3} s$/.test(blockTitle), "the block moved separately says so in its title, with the amount", blockTitle);
    // Comma and period move the selection; the notice adds up consecutive nudges.
    await p.mouse.click(5, 5);
    await p.keyboard.press("Period");
    await p.waitForTimeout(150);
    let a2 = await starts(p);
    av = await notice(p);
    const total = a2[2] - a0[2];
    ok(movedIdx(a1, a2).join() === "2" && a2[2] - a1[2] === 100 && av.tx.startsWith(`Subtitle 3 moved separately: +${(total / 1000).toFixed(3)} s`), "Auto: period moves the selection by +0.1 s, and the notice says the total", JSON.stringify({ d: a2[2] - a1[2], av }));
    // “Move all”: to Manual, and all of them by that amount, from where they were.
    await p.click("#toast .acts button:nth-child(2)");
    await p.waitForTimeout(200);
    const a3 = await starts(p);
    ok((await getMode(p)) === "man" && a3.every((x, i) => x - a0[i] === total), "“Move all” switches to Manual and moves everything by the same amount as the nudge", JSON.stringify(a3.map((x, i) => x - a0[i])));
    await p.keyboard.press("Control+z");
    await p.waitForTimeout(150);
    ok(JSON.stringify(await starts(p)) === JSON.stringify(a2), "Ctrl+Z after “Move all” goes back to the nudge");
    // I, O, 1, 2 and 3 switch to Manual from Auto.
    const switches = [];
    for (const k of ["i", "o", "1", "2", "3"]) {
      await p.click('[data-wm="auto"]');
      await p.waitForTimeout(150);
      await p.mouse.click(5, 5);
      await p.keyboard.press(k);
      await p.waitForTimeout(100);
      switches.push(await getMode(p));
    }
    ok(switches.every((m) => m === "man"), "Auto: I, O, 1, 2 and 3 switch to Manual, like A", switches.join());
    await p.click("#reset");
    await p.waitForTimeout(150);
    // Edit: the selected one is dragged and ends up moved separately; it counts in “N changed” and the card says so.
    await p.click('[data-wm="edit"]');
    await p.waitForTimeout(300);
    const e0 = await starts(p);
    await clickBlock(p, 4);
    await dragBlock(p, 4, -60);
    const e1 = await starts(p);
    av = await notice(p);
    const fi = await p.evaluate(() => ({ gm: document.querySelector("#guion .gl.sel .gst")?.textContent || "", tab: document.getElementById("edTabN").textContent, ch: document.getElementById("gCh").textContent }));
    ok(
      movedIdx(e0, e1).join() === "4" && e1[4] < e0[4] && (await getMode(p)) === "edit" && /^Subtitle 5 moved separately: −/.test(av.tx) && /Moved separately: −\d\.\d{3} s/.test(fi.gm) && /Reset this/.test(fi.gm) && fi.tab === "1" && fi.ch === "1 changed",
      "Edit: dragging the selected one moves it separately, the card says so and it counts in “1 changed”",
      JSON.stringify({ m: movedIdx(e0, e1), av, fi }),
    );
    await p.click("#gCh");
    await p.mouse.click(5, 5);
    await p.keyboard.press("Escape");
    await p.waitForTimeout(200);
    const was = await p.evaluate(() => [...document.querySelectorAll("#guion .gwas")].map((e) => e.textContent).join("|"));
    ok(/^Moved separately: −\d\.\d{3} s$/.test(was), "in “N changed”, the nudge says how much instead of “Was”", was);
    await p.click('#guion .gl[data-i="4"] .gn');
    await p.click("#gCh");
    await p.waitForTimeout(150);
    await p.click('#guion .gl.sel [data-ga="back"]');
    await p.waitForTimeout(150);
    ok(JSON.stringify(await starts(p)) === JSON.stringify(e0) && (await p.evaluate(() => document.getElementById("edTabN").textContent)) === "", "“Reset this” in the card puts it back with the rest");
    await p.mouse.click(5, 5);
    await p.keyboard.press("Comma");
    await p.waitForTimeout(150);
    const e2 = await starts(p);
    ok(movedIdx(e0, e2).join() === "4" && e0[4] - e2[4] === 100, "Edit: comma moves the selected one by −0.1 s, and nothing else", JSON.stringify(movedIdx(e0, e2)));
    await p.click("#edDrop");
    await p.waitForTimeout(300);
    ok(JSON.stringify(await starts(p)) === JSON.stringify(e0), "“Discard changes” also removes the nudge");
    // The contiguous range in Edit: Shift+click, comma and period, Delete, Ctrl+Z and Esc.
    await p.click('[data-wm="edit"]');
    await p.waitForTimeout(300);
    await p.click('#guion .gl[data-i="2"] .gn');
    await p.waitForTimeout(150);
    await p.click('#guion .gl[data-i="4"] .gt', { modifiers: ["Shift"] });
    await p.waitForTimeout(250);
    const tr = await p.evaluate(() => ({ grp: [...document.querySelectorAll("#guion .gl.grp")].map((e) => +e.dataset.i).join(), sel: document.querySelector("#guion .gl.sel")?.dataset.i, gm: document.querySelector("#guion .gl.sel .gst")?.textContent || "", tl: [...document.querySelectorAll("#trk .cb.grp")].map((e) => +e.dataset.i).join() }));
    ok(tr.grp === "2,3" && tr.sel === "4" && /Subtitles 3–5 · 3 selected/.test(tr.gm) && tr.tl === "2,3", "Edit: Shift+click in the list selects a contiguous range, and the card names it", JSON.stringify(tr));
    const g0 = await starts(p);
    await p.mouse.click(5, 5);
    await p.keyboard.press("Period");
    await p.waitForTimeout(150);
    const g1 = await starts(p);
    av = await notice(p);
    ok(movedIdx(g0, g1).join() === "2,3,4" && g1[2] - g0[2] === 100 && av.tx.startsWith("Subtitles 3–5 moved separately: +0.100 s"), "with a range, period moves the three and nothing else", JSON.stringify({ m: movedIdx(g0, g1), av }));
    await p.keyboard.press("Delete");
    await p.waitForTimeout(200);
    av = await notice(p);
    ok((await subCount(p)) === 7 && av.tx === "Subtitles 3–5 deleted" && av.bt.join() === "Undo", "Delete removes the whole range, with a notice that undoes it", JSON.stringify(av));
    await p.keyboard.press("Control+z");
    await p.waitForTimeout(200);
    const restored = await p.evaluate(() => [...document.querySelectorAll("#guion .gl.grp")].length);
    ok((await subCount(p)) === 10 && restored === 2, "Ctrl+Z brings the three back, with the range selected", String(restored));
    await p.mouse.click(5, 5);
    await p.keyboard.press("Escape");
    await p.waitForTimeout(150);
    const esc1 = await p.evaluate(() => ({ g: document.querySelectorAll("#guion .gl.grp").length, s: document.querySelector("#guion .gl.sel")?.dataset.i }));
    ok(esc1.g === 0 && esc1.s === "4", "Esc drops the range and keeps the selected one", JSON.stringify(esc1));
    // Manual with a range: Shift+↓, “Just these (N)”, the card without End or “Sync here”, dragging any of the range, and the tooltip.
    await p.click('[data-wm="man"]');
    await p.click("#reset");
    await p.waitForTimeout(200);
    await clickBlock(p, 1);
    await p.mouse.click(5, 5);
    await p.keyboard.press("Shift+ArrowDown");
    await p.focus("#lnAdd");
    await p.keyboard.press("Enter");
    await p.waitForTimeout(200);
    const mf = await p.evaluate(() => ({ n: document.getElementById("lnN").textContent, sc: document.querySelector('[data-sc="one"]').textContent.trim(), on: document.querySelector('[data-sc="one"]').getAttribute("aria-checked"), endField: getComputedStyle(document.getElementById("lnE")).display, pin: getComputedStyle(document.getElementById("lnPin")).display }));
    ok(mf.n === "Subtitles 2–4 · 3 selected" && mf.sc === "Just these (3)" && mf.on === "true" && mf.endField === "none" && mf.pin === "none", "Manual: Shift+↓ and “Also select the next one” (with focus) extend the range; the selector says “Just these (3)” and the card has neither End nor “Sync here”", JSON.stringify(mf));
    const m0 = await starts(p);
    await dragBlock(p, 2, 50);
    const m1 = await starts(p);
    ok(movedIdx(m0, m1).join() === "1,2,3" && m1[1] - m0[1] === m1[3] - m0[3] && (await p.evaluate(() => document.querySelector('[data-sc="one"]').textContent.trim())) === "Just these (3)", "Manual: dragging one of the range moves the range, and the selector stays on “Just these”", JSON.stringify(movedIdx(m0, m1)));
    const tip = await p.evaluate(() => mvRows("one").map((r) => r[1]).join("|"));
    ok(tip === "Subtitles 2–4", "the tooltip of what was moved groups consecutive ones with the same amount", tip);
    await p.click('[data-sc="all"]');
    await p.waitForTimeout(150);
    const endValue = await p.evaluate(() => ({ n: document.getElementById("lnN").textContent, sc: document.querySelector('[data-sc="one"]').textContent.trim() }));
    ok(/^Subtitle 4/.test(endValue.n) && endValue.sc === "Just this", "choosing “All” drops the range", JSON.stringify(endValue));
    ok(pageErrors.length === 0, "no JS errors (moving the selection and the range)", pageErrors.join("; "));
    await p.close();
    // On a phone: a tap selects, the selected one is dragged separately in Auto, and in Edit the range is dragged from any of its blocks.
    {
      const q = await browser.newPage({ locale: "en-US", viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
      const err = [];
      q.on("pageerror", (e) => err.push(e.message));
      await q.goto(PAGE);
      await q.waitForTimeout(300);
      await setUp(q);
      await q.tap('[data-wm="auto"]');
      await q.waitForTimeout(300);
      const touchBlock = (i, dx) =>
        q.evaluate(([i, dx]) => {
          const b = document.querySelector(`#trk .cb[data-i="${i}"]`);
          b.scrollIntoView({ block: "center", inline: "center" });
          const r = b.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
          const ev = (t, el, cx) => el.dispatchEvent(new PointerEvent(t, { bubbles: true, pointerType: "touch", pointerId: 7, isPrimary: true, button: 0, clientX: cx, clientY: y }));
          const tlw = document.getElementById("tlw");
          ev("pointerdown", b, x);
          for (let k = 1; k <= 6; k++) ev("pointermove", tlw, x + (dx * k) / 6);
          ev("pointerup", tlw, x + dx);
        }, [i, dx]);
      const t0 = await starts(q);
      await touchBlock(3, 60);
      const t1 = await starts(q);
      await touchBlock(3, 0);
      await touchBlock(3, 60);
      await q.waitForTimeout(150);
      const t2b = await starts(q);
      ok(movedIdx(t0, t1).length === 0 && movedIdx(t0, t2b).join() === "3" && (await getMode(q)) === "auto", "phone, Auto: dragging without selecting moves nothing; after a tap, the selected one moves separately", JSON.stringify(movedIdx(t0, t2b)));
      await q.tap('[data-wm="edit"]');
      await q.waitForTimeout(400);
      await q.evaluate(() => document.querySelector('#guion .gl.sel [data-ga="grow"]').click());
      await q.waitForTimeout(250);
      const u0 = await starts(q);
      await touchBlock(3, -50);
      await q.waitForTimeout(150);
      const u1 = await starts(q);
      ok(movedIdx(u0, u1).join() === "3,4" && u0[3] - u1[3] === u0[4] - u1[4], "phone, Edit: “Also select the next one” extends the selection and any of the range drags it", JSON.stringify(movedIdx(u0, u1)));
      // iOS scrolls the timeline on its own and cancels the drag: the browser doesn't take the first horizontal move on the selection; it does take a vertical one.
      const gesture = (i, dx, dy) =>
        q.evaluate(([i, dx, dy]) => {
          const b = document.querySelector(`#trk .cb[data-i="${i}"]`);
          b.scrollIntoView({ block: "center", inline: "center" });
          const r = b.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
          const tc = (cx, cy) => new Touch({ identifier: 9, target: b, clientX: cx, clientY: cy });
          b.dispatchEvent(new TouchEvent("touchstart", { bubbles: true, cancelable: true, touches: [tc(x, y)], changedTouches: [tc(x, y)] }));
          const m = new TouchEvent("touchmove", { bubbles: true, cancelable: true, touches: [tc(x + dx, y + dy)], changedTouches: [tc(x + dx, y + dy)] });
          b.dispatchEvent(m);
          b.dispatchEvent(new TouchEvent("touchend", { bubbles: true, cancelable: true, touches: [], changedTouches: [tc(x + dx, y + dy)] }));
          return m.defaultPrevented;
        }, [i, dx, dy]);
      const gH = await gesture(3, 12, 3), gV = await gesture(3, 2, 12), gF = await gesture(8, 12, 0);
      ok(gH && !gV && !gF, "phone: the browser doesn't take a horizontal drag of the selection; vertical, or on another block, it does scroll", JSON.stringify({ gH, gV, gF }));
      ok(err.length === 0, "no JS errors (moving the selection on a phone)", err.join("; "));
      await q.close();
    }
    fs.rmSync(dir, { recursive: true, force: true });
  }

  // What moves, on desktop: the selector, icons only in the overview row, without taking height from the video;
  // the active one has its number; 2 with a range starts from the first; a range up to the last one is stored as a moved section; 1, 2 and 3 work halfway through a drag.
  {
    const { p, pageErrors } = await openPage(browser, { width: 1470, height: 956 });
    await p.click('[data-wm="man"]');
    await p.waitForTimeout(300);
    await selectSub(p, 9);
    const place = await p.evaluate(() => { const s = document.getElementById("scrow"), r = s.getBoundingClientRect(); return { row: !!s.closest(".ovrow"), w: Math.round(r.width), h: Math.round(r.height) }; });
    ok(place.row && place.w <= 140 && place.h <= 40, "1470: the selector is in the overview row, icons only", JSON.stringify(place));
    const activeScope = () => p.evaluate(() => { const b = document.querySelector("#scope [aria-checked=true]"); return `${b.dataset.sc}:${b.dataset.n || ""}:${document.getElementById("lnN").textContent.trim()}`; });
    await p.keyboard.press("2");
    await p.waitForTimeout(200);
    ok((await activeScope()) === "from:10:Subtitle 10", "“From here” has the number of subtitles it would move", await activeScope());
    await p.keyboard.press("1");
    for (let k = 0; k < 3; k++) await p.keyboard.press("Shift+ArrowDown");
    await p.waitForTimeout(150);
    await p.keyboard.press("2");
    await p.waitForTimeout(200);
    ok((await activeScope()) === "from:10:Subtitle 10", "with a range, 2 starts from the first of the range", await activeScope());
    await p.keyboard.press("1");
    await selectSub(p, 15);
    for (let k = 0; k < 3; k++) await p.keyboard.press("Shift+ArrowDown");
    await p.waitForTimeout(200);
    ok((await activeScope()) === "one:4:Subtitles 16–19 · 4 selected", "a range that reaches the last one stays selected, with “Just these”", await activeScope());
    await p.keyboard.press("Period");
    await p.waitForTimeout(150);
    ok(/1 section moved$/.test((await p.textContent("#state")).trim()) && (await activeScope()).startsWith("one:4:"), "and moving it is stored as a moved section, not as separate subtitles", await p.textContent("#state"));
    await p.keyboard.press("Control+z");
    await p.keyboard.press("1");
    await selectSub(p, 9);
    await p.keyboard.press("1");
    const f0 = await subs(p);
    const b = await p.evaluate(() => { const e = document.querySelector('#trk .cb[data-i="9"]'), r = e.getBoundingClientRect(); return { x: r.left + Math.min(30, r.width / 2), y: r.top + r.height / 2 }; });
    await p.mouse.move(b.x, b.y);
    await p.mouse.down();
    for (let k = 1; k <= 4; k++) await p.mouse.move(b.x + k * 15, b.y);
    await p.keyboard.press("2");
    for (let k = 5; k <= 8; k++) await p.mouse.move(b.x + k * 15, b.y);
    await p.mouse.up();
    await p.waitForTimeout(250);
    const f1 = await subs(p), dv = (i) => Math.round(ms(f1[i].s) - ms(f0[i].s));
    ok(dv(8) === 0 && dv(9) !== 0 && dv(9) === dv(18), "pressing 2 halfway through a drag moves from that one on, not all", `${dv(8)} · ${dv(9)} · ${dv(18)}`);
    ok(pageErrors.length === 0, "no JS errors (what moves on desktop)", pageErrors.join("; "));
    await p.close();
  }

  // Adjusting several in a row and selecting scattered ones: “Just this” stays on, ↓ starts from the selected one and Ctrl+click adds or removes.
  {
    const { p, pageErrors } = await openPage(browser, { width: 1440, height: 900 });
    await p.click('[data-wm="man"]');
    await selectSub(p, 2);
    const shifts = async (a) => { const b = await subs(p); return b.map((x, i) => Math.round(ms(x.s) - ms(a[i].s))); };
    const press = async (...k) => { for (const x of k) await p.keyboard.press(x); await p.waitForTimeout(120); };
    const activeScope = () => p.getAttribute("#scope [aria-checked=true]", "data-sc");
    const selected = () => p.evaluate(() => [...document.querySelectorAll("#trk .cb.sel, #trk .cb.grp")].map((b) => +b.dataset.i).sort((a, b) => a - b).join());
    const f0 = await subs(p);
    // One by one, each by its own amount, choosing the mode only once. Moving the selected one later doesn't make ↓ land on it again.
    await press("3", "Period", "Period", "Period", "ArrowDown", "Comma", "Comma", "ArrowDown", "Period", "ArrowDown", "Comma");
    let d = await shifts(f0);
    ok(d.slice(0, 8).join() === "0,0,300,-200,100,-100,0,0" && (await activeScope()) === "one", "“Just this” stays on: four in a row, each by its own amount, and nothing else moves", d.join());
    await press("ArrowUp");
    ok((await selected()) === "4", "↑ starts from the selected one", await selected());
    await press("Escape", "Escape", "Period");
    ok((await shifts(f0)).join() === d.join() && (await activeScope()) === "one" && /Select a subtitle/.test(await p.textContent("#toast")), "with nothing selected, “Just this” stays and period moves nothing: it says so", await p.textContent("#toast"));
    // The −1 to +1 s buttons and the offset field move whatever the selector says.
    await p.click("#reset");
    const b0 = await subs(p), offsets = async () => (await shifts(b0)).slice(0, 7).join(), nudgeLabel = () => p.getAttribute("#nudge", "aria-label");
    const nudge = async (d, n = 1) => { for (let k = 0; k < n; k++) await p.click(`#nudge [data-d="${d}"]`); await p.waitForTimeout(120); };
    await nudge(100);
    ok((await offsets()) === "0,0,0,0,0,0,0" && /Select a subtitle/.test(await nudgeLabel()), "buttons, “Just this” with nothing selected: they move nothing", `${await offsets()} · ${await nudgeLabel()}`);
    await selectSub(p, 2);
    await nudge(500, 2);
    ok((await offsets()) === "0,0,1000,0,0,0,0" && (await nudgeLabel()) === "Move subtitle 3", "buttons, “Just this”: they move only the selected one", `${await offsets()} · ${await nudgeLabel()}`);
    await p.fill("#offin", "0.3");
    await p.press("#offin", "Enter");
    await p.waitForTimeout(120);
    ok((await offsets()) === "0,0,300,0,0,0,0", "the offset field moves the same as the buttons", await offsets());
    await press("Shift+ArrowDown");
    await nudge(-100);
    ok((await offsets()) === "0,0,200,-100,0,0,0" && (await nudgeLabel()) === "Move subtitles 3–4", "buttons, with several selected: they move those", `${await offsets()} · ${await nudgeLabel()}`);
    await p.click("#reset");
    await selectSub(p, 2);
    await press("2");
    await nudge(100, 3);
    ok((await offsets()) === "0,0,300,300,300,300,300" && (await activeScope()) === "from" && (await nudgeLabel()) === "Move from subtitle 3 onward", "buttons, “From here”: several clicks in a row always move from that one", `${await offsets()} · ${await activeScope()}`);
    await press("1");
    await nudge(-100);
    ok((await offsets()) === "-100,-100,200,200,200,200,200", "buttons, “All”: they move everything even with one selected", await offsets());
    // Selecting scattered ones.
    await p.click("#reset");
    await p.keyboard.press("1");
    await p.evaluate((t) => setZoom(40, t, 40), ms(await startOf(p, 0)));
    await p.waitForTimeout(300);
    const click = async (i, ...mod) => {
      const r = await p.locator(`#trk .cb[data-i="${i}"]`).boundingBox();
      for (const k of mod) await p.keyboard.down(k);
      await p.mouse.click(r.x + r.width / 2, r.y + r.height / 2);
      for (const k of mod) await p.keyboard.up(k);
      await p.waitForTimeout(120);
    };
    const g0 = await subs(p);
    await click(0);
    await click(2, "Control");
    await click(4, "Control");
    ok((await selected()) === "0,2,4" && (await activeScope()) === "one" && /^Subtitles 1, 3 and 5 · 3 selected/.test(await p.textContent("#lnN")), "Ctrl+click selects scattered ones and sets “Just these”", `${await selected()} · ${await p.textContent("#lnN")}`);
    await press("Period");
    d = await shifts(g0);
    ok(d.slice(0, 7).join() === "100,0,100,0,100,0,0", "period moves the scattered ones and not the ones in between", d.join());
    await press("Control+z");
    const z1 = await selected();
    await press("Control+y");
    ok(z1 === "0,2,4" && (await selected()) === "0,2,4", "undo and redo keep the scattered ones", `${z1} · ${await selected()}`);
    await click(4, "Control");
    await click(2, "Control");
    await click(2, "Control");
    await click(4, "Control", "Shift");
    ok((await selected()) === "0,2,3,4", "Ctrl+Shift+click adds the range", await selected());
    await click(2, "Control");
    ok((await selected()) === "0,3,4", "Ctrl+click on a selected one removes it", await selected());
    await p.keyboard.press("e");
    await p.waitForTimeout(200);
    await p.click('#guion .gl[data-i="1"]', { modifiers: ["Control"] });
    await p.waitForTimeout(150);
    ok((await selected()) === "0,1,3,4", "in Edit they are still selected, and Ctrl+click on a row adds it", await selected());
    const n0 = await subCount(p);
    await p.keyboard.press("Delete");
    await p.waitForTimeout(150);
    const n1 = await subCount(p);
    await p.keyboard.press("Control+z");
    await p.waitForTimeout(150);
    ok(n1 === n0 - 4 && (await subCount(p)) === n0 && (await selected()) === "0,1,3,4", "Delete removes only the scattered ones, and Ctrl+Z brings them back selected", `${n0} → ${n1}`);
    await p.keyboard.press("e");
    await p.waitForTimeout(200);
    await press("Escape", "Control+a");
    ok(/· (\d+) selected/.exec(await p.textContent("#lnN"))?.[1] === String(n0), "Ctrl+A selects all", await p.textContent("#lnN"));
    // The anchor: undo keeps it, and Shift+click doesn't carry over what was scattered before.
    await press("Escape");
    await click(0);
    await click(3, "Shift");
    await press("Period", "Control+z", "Shift+ArrowUp");
    ok((await selected()) === "0,1,2", "after undoing, Shift+↑ still shrinks the range", await selected());
    await click(0);
    await click(2, "Control");
    await click(3, "Shift");
    await press("Shift+ArrowDown");
    ok((await selected()) === "2,3,4", "Shift+click replaces the scattered ones, and Shift+↓ doesn't bring them back", await selected());
    // The selection comes back on undo even if the selector was on “All”: once dropped, “Just this” stays.
    await press("Period", "1", "Control+z", "Escape");
    ok((await activeScope()) === "one", "after dropping several brought back with Ctrl+Z, the selector stays on “Just this”", await activeScope());
    // With the playhead taken elsewhere, ↓ starts from it.
    await press("Escape", "Home", "ArrowDown");
    ok((await selected()) === "0", "if the playhead moves, ↓ starts from it", await selected());
    // Another file goes back to “All”.
    await p.setInputFiles("#fsub", { name: "other.srt", mimeType: "text/plain", buffer: Buffer.from("1\n00:00:01,000 --> 00:00:02,000\nHello\n\n2\n00:00:03,000 --> 00:00:04,000\nGoodbye\n") });
    await p.waitForTimeout(400);
    ok((await activeScope()) === "all", "opening another file goes back to “All”", await activeScope());
    await selectSub(p, 0);
    await press("3", "Period");
    await p.setInputFiles("#fsub", { name: "third.srt", mimeType: "text/plain", buffer: Buffer.from("1\n00:00:05,000 --> 00:00:06,000\nAnother\n") });
    await p.waitForTimeout(400);
    await p.click('#toast button:has-text("Undo")');
    await p.waitForTimeout(200);
    ok((await activeScope()) === "one", "and “Undo” also restores the selector", await activeScope());
    ok(pageErrors.length === 0, "no JS errors (adjusting several and selecting scattered ones)", pageErrors.join("; "));
    await p.close();
  }
};

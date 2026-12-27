// Keyboard, help, notices and focus.
const { PAGE, openPage, startOf, subCount, selectSub } = require("./helpers.js");

module.exports = async (browser, ok) => {
  // Keyboard: ←/→ after a click in Manual, Esc in a time field, \ with AltGr, and the help.
  {
    const { p, pageErrors } = await openPage(browser);
    await p.click('[data-wm="man"]');
    const t0 = await p.textContent("#tc");
    await p.keyboard.press("ArrowRight");
    await p.waitForTimeout(100);
    const m = await p.evaluate(() => document.querySelector(".sw-o[aria-checked=true]").dataset.wm);
    ok(m === "man" && (await p.textContent("#tc")) !== t0, "after a click in Manual, → moves the video and doesn't change mode", `${m} · ${t0}`);
    await p.click('[data-sc="from"]');
    await p.keyboard.press("ArrowRight");
    ok((await p.getAttribute('[data-sc="from"]', "aria-checked")) === "true", "after a click on the scope, → doesn't change it");
    await selectSub(p, 2);
    const v0 = await p.inputValue("#lnS");
    await p.fill("#lnS", "00:09:59,000");
    await p.keyboard.press("Escape");
    await p.waitForTimeout(100);
    ok((await p.inputValue("#lnS")) === v0 && (await startOf(p, 2)) === v0, "Esc in a time field leaves it as it was", `${v0} · ${await startOf(p, 2)}`);
    await p.evaluate(() => document.activeElement && document.activeElement.blur());
    await p.keyboard.press("+");
    const zIn = await p.textContent("#zlab");
    await p.evaluate(() => document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "\\", code: "Backquote", ctrlKey: true, altKey: true, bubbles: true })));
    await p.waitForTimeout(100);
    ok(zIn !== "" && (await p.textContent("#zlab")) === "", "\\ with AltGr (Ctrl+Alt) fits the timeline to the movie", zIn);
    await p.keyboard.press("?");
    const inside = [];
    inside.push(await p.evaluate(() => document.getElementById("keyhelp").contains(document.activeElement)));
    const links = [];
    for (let k = 0; k < 5; k++) {
      await p.keyboard.press("Tab");
      inside.push(await p.evaluate(() => document.getElementById("keyhelp").contains(document.activeElement)));
      links.push(await p.evaluate(() => document.activeElement.href || ""));
    }
    const REPO = "https://github.com/alvaromoo/sabadingo-subtitle-sync";
    ok(links.includes(REPO) && links.includes(REPO + "/blob/main/LICENSE"), "the help links to the source code and the license, also with the keyboard", links.join(" "));
    await p.keyboard.press("Escape");
    ok(inside.every(Boolean) && (await p.isHidden("#keyhelp")), "the help takes focus, Tab doesn't leave it and Esc closes it", inside.join(","));
    ok(pageErrors.length === 0, "no JS errors (keyboard)", pageErrors.join("; "));
    await p.close();
  }

  // The “?” help is fully readable on a phone: each shortcut above what it does, with nothing cut off and no sideways scrolling.
  for (const width of [390, 320]) {
    const p = await browser.newPage({ locale: "en-US", viewport: { width, height: 844 }, hasTouch: true, isMobile: true });
    const pageErrors = [];
    p.on("pageerror", (e) => pageErrors.push(e.message));
    await p.goto(PAGE);
    await p.waitForTimeout(300);
    await p.tap("#keys");
    const r = await p.evaluate(() => {
      const h = document.getElementById("keyhelp"), b = h.getBoundingClientRect();
      const clipped = [...h.querySelectorAll("td")].filter((td) => { const q = td.getBoundingClientRect(); return q.left < b.left - 0.5 || q.right > b.right + 0.5; }).length;
      return { visible: !h.hidden, boxWidth: h.clientWidth, contentWidth: h.scrollWidth, clipped, rows: h.querySelectorAll("tr").length };
    });
    ok(r.visible && r.rows > 20 && r.contentWidth <= r.boxWidth && r.clipped === 0, `at ${width} px, the “?” help is fully readable, with no column cut off`, `${r.contentWidth} of ${r.boxWidth} px · ${r.clipped} cells cut off`);
    // Laid out as blocks, the browser stops exposing the table to screen readers unless it has explicit roles: without them, Chromium gives no rows. This checks what is exposed (here, Chromium; Safari with VoiceOver is tested by hand).
    const table = p.getByRole("table", { name: "Keyboard shortcuts" });
    const rows = await table.getByRole("row").count(), cells = await table.getByRole("cell").count();
    const explicitRoles = await p.evaluate(() => { const t = document.querySelector("#keyhelp table"); return t.getAttribute("role") === "table" && [...t.querySelectorAll("tr")].every((tr) => tr.getAttribute("role") === "row" && [...tr.children].every((td) => td.getAttribute("role") === "cell")); });
    ok(explicitRoles && rows === r.rows && cells === 2 * r.rows, `at ${width} px, the help is still a table for screen readers, with explicit roles`, `${rows} rows · ${cells} cells`);
    ok(pageErrors.length === 0, `no JS errors (help at ${width})`, pageErrors.join("; "));
    await p.close();
  }

  // Redo, dragging with Esc, the wheel, notices that don't expire, a footer that doesn't cover, visible fields and keyboard order.
  {
    const { p, pageErrors } = await openPage(browser, { width: 1280, height: 720 });
    const pressKey = async (k) => {
      await p.evaluate(() => document.activeElement && document.activeElement.blur());
      await p.keyboard.press(k);
    };
    await p.click('[data-wm="man"]');
    const i0 = await startOf(p, 0);
    await pressKey("Period");
    const i1 = await startOf(p, 0);
    await pressKey("Control+z");
    const iz = await startOf(p, 0);
    await pressKey("Control+Shift+z");
    const ir = await startOf(p, 0);
    await pressKey("Control+z");
    await pressKey("Control+y");
    const iy = await startOf(p, 0);
    ok(iz === i0 && ir === i1 && iy === i1 && i1 !== i0, "Ctrl+Shift+Z and Ctrl+Y redo what was undone", `${i0} · ${i1} · ${iz} · ${ir} · ${iy}`);
    // Esc in the middle of a drag: the block goes back to its place.
    const bx = () => p.$eval('.cb[data-i="0"]', (e) => Math.round(e.getBoundingClientRect().left));
    const b = await p.$eval('.cb[data-i="0"]', (e) => { const q = e.getBoundingClientRect(); return { x: q.left + q.width / 2, y: q.top + q.height / 2 }; });
    const x0 = await bx();
    await p.mouse.move(b.x, b.y);
    await p.mouse.down();
    await p.mouse.move(b.x + 80, b.y, { steps: 5 });
    const x1 = await bx();
    await p.keyboard.press("Escape");
    await p.mouse.up();
    ok(x1 > x0 + 40 && (await bx()) === x0 && (await startOf(p, 0)) === i1, "Esc during a drag cancels it", `${x0} → ${x1} → ${await bx()}`);
    // Wheel: with no zoom, or at the edge, it scrolls the page; zoomed in, the timeline.
    const wheel = (dy) => p.evaluate((dy) => { const t = document.getElementById("tlw"), e = new WheelEvent("wheel", { deltaY: dy, cancelable: true, bubbles: true }); t.dispatchEvent(e); return e.defaultPrevented; }, dy);
    await pressKey("Backslash");
    const zoomedOut = await wheel(100);
    await pressKey("+");
    await pressKey("+");
    await p.$eval("#tlw", (e) => (e.scrollLeft = 0));
    const zoomedIn = await wheel(100);
    await p.$eval("#tlw", (e) => (e.scrollLeft = 0));
    const atStart = await wheel(-100);
    ok(!zoomedOut && zoomedIn && !atStart, "the wheel only stays on the timeline if it can scroll it", `${zoomedOut} · ${zoomedIn} · ${atStart}`);
    // The selected subtitle's card doesn't end up under the panel's footer.
    // With three sync points, the card lands below what fits: it is brought into view.
    for (const k of ["ArrowDown", "a", "ArrowDown", "ArrowDown", "ArrowDown", "a", "ArrowDown", "ArrowDown", "ArrowDown", "a", "ArrowDown"]) await pressKey(k);
    await p.waitForTimeout(300);
    const cover = await p.evaluate(() => { const b = document.getElementById("lnBox").getBoundingClientRect(), f = document.querySelector(".foot2"); return { b: Math.round(b.bottom), f: Math.round(f.getBoundingClientRect().top), y: scrollY, shadow: f.classList.contains("over") }; });
    ok(cover.y === 0 && cover.b > 0 && cover.b <= cover.f, "the card is brought into view above the footer", JSON.stringify(cover));
    // Fields look like fields (3:1 against the panel).
    const borderColor = await p.$eval("#lnS", (e) => getComputedStyle(e).borderTopColor);
    ok(borderColor === "rgb(122, 114, 133)", "the border of the fields stands out from the panel", borderColor);
    // Keyboard order: from the last video control to the timeline; then, the panel.
    await p.focus("#bFs");
    await p.keyboard.press("Tab");
    ok(await p.evaluate(() => !!document.activeElement.closest(".tlzone")), "Tab goes from the video to the timeline before the panel");
    // A notice with buttons doesn't expire, and the next change closes it.
    await p.setInputFiles("#fsub", { name: "a.srt", mimeType: "text/plain", buffer: Buffer.from("1\n00:00:10,000 --> 00:00:11,000\nA\n\n2\n00:00:14,000 --> 00:00:15,000\nB\n") });
    await p.waitForTimeout(300);
    await pressKey("Period");
    await p.setInputFiles("#fsub", { name: "b.srt", mimeType: "text/plain", buffer: Buffer.from("1\n00:00:20,000 --> 00:00:21,000\nC\n") });
    await p.waitForTimeout(300);
    await p.mouse.move(5, 700);
    await p.waitForTimeout(9500);
    const stillShown = await p.evaluate(() => document.getElementById("toast").className);
    await pressKey("Period");
    const afterwards = await p.evaluate(() => document.getElementById("toast").className);
    ok(/act/.test(stillShown) && /show/.test(stillShown) && !/act/.test(afterwards), "a notice with buttons doesn't expire, and the next change closes it", `${stillShown} → ${afterwards}`);
    ok(pageErrors.length === 0, "no JS errors (redo, drag and notices)", pageErrors.join("; "));
    await p.close();
  }

  // The idle clock, “Reset timing” with nothing to reset, the tinted switch and, in Edit, the counter while typing and Alt+↑/↓.
  {
    const p = await browser.newPage({ locale: "en-US", viewport: { width: 1280, height: 720 } });
    const pageErrors = [];
    p.on("pageerror", (e) => pageErrors.push(e.message));
    await p.goto(PAGE);
    await p.waitForTimeout(300);
    ok((await p.textContent("#dur")) === "00:00:00,000", "when idle, the clock doesn't show a length that doesn't exist", await p.textContent("#dur"));
    await p.setInputFiles("#fsub", { name: "c.srt", mimeType: "text/plain", buffer: Buffer.from("1\n00:00:10,000 --> 00:00:11,000\nOne\n\n2\n00:00:14,000 --> 00:00:15,000\nTwo\n\n3\n00:00:18,000 --> 00:00:19,000\nThree\n") });
    await p.waitForTimeout(300);
    await p.click('[data-wm="man"]');
    const r0 = await p.isDisabled("#reset");
    await p.evaluate(() => document.activeElement && document.activeElement.blur());
    await p.keyboard.press("Period");
    const r1 = await p.isDisabled("#reset");
    ok(r0 && !r1, "“Reset timing” can only be pressed when the timing changed", `${r0} → ${r1}`);
    await p.click("#reset");
    await p.waitForTimeout(100);
    // Comma and period follow the selector: with “From here” and 2 selected, 1 doesn't move.
    await selectSub(p, 1);
    await p.evaluate(() => document.activeElement && document.activeElement.blur());
    await p.keyboard.press("2");
    await p.keyboard.press("Period");
    await p.waitForTimeout(100);
    const tr = [await startOf(p, 0), await startOf(p, 1), await startOf(p, 2)];
    ok(tr[0] === "00:00:10,000" && tr[1] === "00:00:14,100" && tr[2] === "00:00:18,100", "with “From here”, period moves from the selected one on and not the ones before", tr.join(" · "));
    await p.keyboard.press("Period");
    await p.waitForTimeout(100);
    const tr2 = [await startOf(p, 0), await startOf(p, 1), await startOf(p, 2)];
    ok(tr2.join() === "00:00:10,000,00:00:14,200,00:00:18,200" && (await p.locator("#trk .cutm").count()) <= 1, "with the keys, “From here” stays on and adds to the same jump", tr2.join(" · "));
    await p.keyboard.press("1");
    await p.click("#reset");
    await p.waitForTimeout(100);
    const ab = await p.evaluate(() => { const b = document.querySelector('.ab button[aria-checked="true"]'); return b ? getComputedStyle(b).backgroundColor : ""; });
    ok(ab === "rgb(18, 49, 47)", "“Synced” is tinted, not a solid color", ab);
    await p.click('[data-wm="edit"]');
    await p.waitForTimeout(200);
    await p.click('#guion .gl[data-i="0"]');
    await p.focus("#guion .gl.sel .gtx");
    await p.press("#guion .gl.sel .gtx", "End");
    await p.keyboard.type(" more");
    const live = await p.evaluate(() => ({ c: document.getElementById("edCount").textContent, n: document.getElementById("edTabN").textContent }));
    ok(live.c === "1 change" && live.n === "1", "in Edit, the counter counts what is typed without leaving the field", JSON.stringify(live));
    await p.keyboard.press("Alt+ArrowDown");
    await p.waitForTimeout(200);
    const wentDown = await p.evaluate(() => ({ n: document.querySelector("#guion .gl.sel")?.dataset.i, f: document.activeElement.id || document.activeElement.className, t0: document.querySelector('#guion .gl[data-i="0"] .gt').textContent }));
    ok(wentDown.n === "1" && /gtx/.test(wentDown.f) && /One more/.test(wentDown.t0), "Alt+↓ saves the text and goes to the next subtitle, with the cursor in its text", JSON.stringify(wentDown));
    await p.keyboard.press("Alt+ArrowUp");
    await p.waitForTimeout(200);
    const wentUp = await p.evaluate(() => document.querySelector("#guion .gl.sel")?.dataset.i);
    ok(wentUp === "0", "Alt+↑ goes back to the previous one", wentUp);
    for (const t of ["Enter", "F2"]) {
      await p.evaluate(() => document.activeElement && document.activeElement.blur());
      await p.keyboard.press(t);
      await p.waitForTimeout(100);
      const f = await p.evaluate(() => document.activeElement.id || document.activeElement.className);
      ok(/gtx/.test(f), `in Edit, ${t} goes to the selected subtitle's text`, f);
    }
    ok(pageErrors.length === 0, "no JS errors (idle, period and typing)", pageErrors.join("; "));
    await p.close();
  }

  // The notice: a card in the header, with an icon, ✕, Ctrl+Z for its “Undo”, separate regions for screen readers and, on a phone, at the bottom.
  {
    const { p, pageErrors } = await openPage(browser, { width: 1024, height: 640 });
    const boxOf = (q) => p.evaluate((q) => { const r = document.querySelector(q).getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom }; }, q);
    const pressKey = async (k) => {
      await p.evaluate(() => document.activeElement && document.activeElement.blur());
      await p.keyboard.press(k);
    };
    await p.click('[data-wm="man"]');
    await p.setInputFiles("#fsub", { name: "movie.srt", mimeType: "text/plain", buffer: Buffer.from("1\n00:00:10,000 --> 00:00:11,000\nA\n\n2\n00:00:14,000 --> 00:00:15,000\nB\n") });
    await p.waitForTimeout(300);
    await pressKey("Period");
    await p.setInputFiles("#fsub", { name: "other.srt", mimeType: "text/plain", buffer: Buffer.from("1\n00:00:20,000 --> 00:00:21,000\nC\n") });
    await p.waitForTimeout(400);
    const tb = await boxOf("#toast"), fb = await boxOf(".bar .files"), hb = await p.evaluate(() => { const r = document.createRange(); r.selectNodeContents(document.querySelector(".bar h1")); return r.getBoundingClientRect().right; });
    const vb = await boxOf(".vcol");
    ok(tb.r <= fb.l - 4 && tb.l >= hb && tb.t < 60 && tb.b <= vb.t + 24, "1024: the notice is in the header, between the title and the buttons, without covering the video", JSON.stringify({ tb, fb, hb, vt: vb.t }));
    for (const [w, h] of [[1280, 720], [1440, 900]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.evaluate(() => tPlace());
      const t2 = await boxOf("#toast"), f2 = await boxOf(".bar .files"), v2 = await boxOf(".vcol"), h2 = await p.evaluate(() => { const r = document.createRange(); r.selectNodeContents(document.querySelector(".bar h1")); return r.getBoundingClientRect().right; });
      ok(t2.r <= f2.l - 4 && t2.l >= h2 && t2.t < 60 && t2.b <= v2.t + 24, `${w}: the notice stays in the header, between the title and the buttons, without covering the video`, JSON.stringify({ t2, f2, h2, vt: v2.t }));
    }
    await p.setViewportSize({ width: 1024, height: 640 });
    const toastState = await p.evaluate(() => { const t = document.getElementById("toast"), cs = getComputedStyle(t); return { bg: cs.backgroundColor, role: t.getAttribute("role"), live: document.getElementById("tlive").textContent, hasIcon: !!t.querySelector("svg.ti"), x: !!t.querySelector('button[aria-label="Dismiss"]') }; });
    ok(toastState.bg === "rgb(42, 37, 48)" && !toastState.role && toastState.hasIcon && toastState.x && /^Opened other\.srt\./.test(toastState.live) && !/Dismiss/.test(toastState.live), "the notice is a dark card with an icon and ✕, read by a separate region without the buttons", JSON.stringify(toastState));
    await p.keyboard.press("Control+z");
    await p.waitForTimeout(300);
    ok((await subCount(p)) === 2 && !(await p.locator("#toast.act").count()), "with the notice showing, Ctrl+Z does its “Undo”: the previous subtitles come back");
    await pressKey("Period");
    await p.setInputFiles("#fsub", { name: "other.srt", mimeType: "text/plain", buffer: Buffer.from("1\n00:00:20,000 --> 00:00:21,000\nC\n") });
    await p.waitForTimeout(400);
    await p.click('#toast button[aria-label="Dismiss"]');
    await p.waitForTimeout(300);
    ok(!(await p.locator("#toast.show").count()) && (await subCount(p)) === 1, "✕ closes the notice without undoing");
    await p.evaluate(() => say("Can't read this file", true));
    await p.waitForTimeout(250);
    const er = await p.evaluate(() => ({ b: getComputedStyle(document.getElementById("toast")).borderTopColor, a: document.getElementById("talert").textContent }));
    ok(er.b === "rgb(255, 90, 78)" && er.a === "Can't read this file", "an error has a red border and is read by the alert region", JSON.stringify(er));
    await p.setViewportSize({ width: 390, height: 844 });
    await p.evaluate(() => say("Saved", false));
    await p.waitForTimeout(250);
    const mb = await boxOf("#toast");
    ok(mb.l >= 10 && mb.r <= 380 && mb.b <= 844 - 10 && mb.t > 700, "390: the notice moves to the bottom, full width", JSON.stringify(mb));
    ok(pageErrors.length === 0, "no JS errors (notice)", pageErrors.join("; "));
    await p.close();
  }
};

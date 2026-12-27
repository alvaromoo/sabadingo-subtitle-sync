// Movie mode and full screen.
const fs = require("fs");
const os = require("os");
const path = require("path");
const { PAGE, openPage } = require("./helpers.js");

module.exports = async (browser, ok) => {
  // Movie mode: just the video with the synced subtitles, its keys, the “Aa” menu and the way out.
  {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "subsync-pm-"));
    const SR = 8000, n = 30 * SR, wav = Buffer.alloc(44 + n * 2);
    wav.write("RIFF", 0); wav.writeUInt32LE(36 + n * 2, 4); wav.write("WAVEfmt ", 8); wav.writeUInt32LE(16, 16);
    wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22); wav.writeUInt32LE(SR, 24); wav.writeUInt32LE(SR * 2, 28);
    wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34); wav.write("data", 36); wav.writeUInt32LE(n * 2, 40);
    fs.writeFileSync(path.join(dir, "movie.wav"), wav);
    fs.writeFileSync(path.join(dir, "movie.srt"), "1\n00:00:02,000 --> 00:00:04,000\nFirst\n\n2\n00:00:09,000 --> 00:00:11,000\nSecond\n");
    for (const noFullscreen of [false, true]) {
      const { p, pageErrors } = await openPage(browser);
      if (noFullscreen) await p.addInitScript(() => { Element.prototype.requestFullscreen = () => Promise.reject(new Error("no")); });
      if (noFullscreen) await p.reload();
      await p.setInputFiles("#fvid", path.join(dir, "movie.wav"));
      await p.setInputFiles("#fsub", path.join(dir, "movie.srt"));
      await p.waitForFunction(() => document.getElementById("vid").readyState > 0);
      // With a +1 s change and the “Original” view on: the movie shows the synced ones and, on leaving, “Original” comes back.
      await p.click("[data-wm=man]");
      await p.keyboard.press("Shift+Period");
      await p.evaluate(() => { seek(3500); abSet(true); });
      if (!noFullscreen) {
        const vis = await p.evaluate(() => getComputedStyle(document.getElementById("pmPlay")).visibility);
        ok(vis === "hidden", "outside the movie, its controls can't be focused", vis);
      }
      const variant = noFullscreen ? " (no full screen)" : "";
      await p.click("#bPm");
      await p.waitForTimeout(300);
      const r = await p.evaluate(() => {
        const s = document.getElementById("screen").getBoundingClientRect();
        return { on: pmOn, fs: !!document.fullscreenElement, panel: getComputedStyle(document.getElementById("pbox")).display, tr: getComputedStyle(document.querySelector(".transport")).display, sub: document.getElementById("sub").textContent, orig: document.querySelector('#ab [data-ab="0"]').getAttribute("aria-checked") === "true", focused: document.activeElement.id, w: s.width, h: s.height };
      });
      ok(
        r.on && r.focused === "pmPlay" && r.panel === "none" && r.tr === "none" && r.sub === "First" && !r.orig && r.w === 1280 && r.h === 800 && r.fs === !noFullscreen,
        "“Watch the movie” leaves just the video on the whole screen, with the synced subtitles" + variant,
        JSON.stringify(r),
      );
      await p.keyboard.press("ArrowRight");
      ok(Math.abs((await p.evaluate(() => document.getElementById("vid").currentTime)) - 8.5) < 0.05, "in the movie, → jumps 5 s" + variant);
      // Mouse over the seek bar: the bubble with the time and the line; after a click, the bar follows the movie and the arrows still jump 5 s.
      await p.mouse.move(640, 400);
      const rs = await p.evaluate(() => { const r = document.getElementById("pmSeek").getBoundingClientRect(); return { x: r.left, y: r.top + r.height / 2, w: r.width }; });
      const xEn = (t) => rs.x + 8 + (t / 30) * (rs.w - 16);
      await p.mouse.move(xEn(11.3), rs.y);
      const bubble = await p.evaluate(() => ({ v: !document.getElementById("pmTip").hidden, t: document.getElementById("pmTip").textContent }));
      ok(bubble.v && /^0:11 · Second$/.test(bubble.t), "in the movie, the bar's bubble shows the time and the line at that point" + variant, JSON.stringify(bubble));
      await p.mouse.click(xEn(11.3), rs.y);
      await p.keyboard.press("ArrowRight");
      const afterwards = await p.evaluate(() => ({ t: document.getElementById("vid").currentTime, focused: document.activeElement.id }));
      ok(afterwards.focused === "pmSeek" && Math.abs(afterwards.t - 16.3) < 0.3, "with focus on the bar, → jumps 5 s" + variant, JSON.stringify(afterwards));
      await p.evaluate(() => seek(20000));
      await p.waitForTimeout(100);
      const sv = await p.evaluate(() => +document.getElementById("pmSeek").value);
      ok(Math.abs(sv - 667) <= 2, "after a click on the bar, the bar follows the movie" + variant, String(sv));
      await p.mouse.move(640, 300);
      ok(await p.evaluate(() => document.getElementById("pmTip").hidden), "the bubble goes away on leaving the bar" + variant);
      await p.evaluate(() => seek(8500));
      // ↑ and ↓, and the previous and next subtitle buttons: in the movie they jump without pausing.
      await p.evaluate(() => document.getElementById("vid").play());
      await p.keyboard.press("ArrowDown");
      const wentDown = await p.evaluate(() => ({ t: document.getElementById("vid").currentTime, isPaused: document.getElementById("vid").paused }));
      ok(!wentDown.isPaused && Math.abs(wentDown.t - 10) < 0.3, "in the movie, ↓ jumps to the next subtitle without pausing" + variant, JSON.stringify(wentDown));
      await p.mouse.move(640, 400);
      await p.click("#pmPrev");
      const wentUp = await p.evaluate(() => ({ t: document.getElementById("vid").currentTime, isPaused: document.getElementById("vid").paused }));
      ok(!wentUp.isPaused && Math.abs(wentUp.t - 3) < 0.3, "in the movie, the previous subtitle button jumps without pausing" + variant, JSON.stringify(wentUp));
      await p.click("#pmNext");
      ok(Math.abs((await p.evaluate(() => document.getElementById("vid").currentTime)) - 10) < 0.3, "in the movie, the next subtitle button jumps" + variant);
      await p.evaluate(() => { document.getElementById("vid").pause(); seek(8500); });
      await p.mouse.move(640, 400);
      await p.click("#pmAa");
      await p.click('#pmo [data-pv="box"]');
      await p.click('#pmo [data-pv="top"]');
      const st = await p.evaluate(() => ({ bg: document.getElementById("work").dataset.pmbg, pos: document.getElementById("work").dataset.pmp, saved: JSON.parse(localStorage.getItem("ssFilmStyle") || "{}") }));
      ok(st.bg === "box" && st.pos === "top" && st.saved.bg === "box" && st.saved.p === "top", "the “Aa” menu changes the background and the position, and saves them" + variant, JSON.stringify(st));
      await p.evaluate(() => localStorage.removeItem("ssFilmStyle"));
      if (noFullscreen) {
        ok(await p.evaluate(() => document.getElementById("pmX").hidden), "without full screen, the bar has no corners: “Editor” is enough" + variant);
        await p.keyboard.press("Escape");
        await p.waitForTimeout(200);
        const m = await p.evaluate(() => ({ on: pmOn, menu: !document.getElementById("pmo").hidden }));
        ok(m.on && !m.menu, "with the “Aa” menu open, Esc only closes it" + variant, JSON.stringify(m));
        await p.keyboard.press("Escape");
        await p.waitForTimeout(200);
        const f = await p.evaluate(() => ({ on: pmOn, focused: document.activeElement.id, orig: document.querySelector('#ab [data-ab="0"]').getAttribute("aria-checked") }));
        ok(!f.on && f.focused === "bPm" && f.orig === "true", "Esc leaves the movie, and “Original” and focus on “Watch the movie” come back" + variant, JSON.stringify(f));
      } else {
        await p.keyboard.press("f");
        await p.waitForTimeout(300);
        const e = await p.evaluate(() => ({ on: pmOn, fs: !!document.fullscreenElement, isPaused: document.getElementById("vid").paused }));
        ok(!e.on && !e.fs && e.isPaused, "F, in the movie, leaves full screen and the movie, paused", JSON.stringify(e));
        // From the full screen editor, “Editor” and P go back to it with the subtitle that was showing selected.
        await p.click("#bFs");
        await p.waitForTimeout(300);
        await p.evaluate(() => seek(10500));
        for (const how of ["Editor", "P"]) {
          await p.keyboard.press("p");
          await p.waitForTimeout(300);
          if (how === "Editor") {
            await p.mouse.move(640, 400);
            await p.click("#pmEd");
          } else await p.keyboard.press("p");
          await p.waitForTimeout(300);
          const x = await p.evaluate(() => ({ on: pmOn, fs: !!document.fullscreenElement, bfs: document.getElementById("bFs").title, sel: document.querySelector("#trk .cb.sel")?.dataset.i }));
          ok(!x.on && x.fs && x.bfs === "Exit full screen (F)" && x.sel === "1", `“${how}” goes back to the full screen editor, with the subtitle that was showing selected`, JSON.stringify(x));
        }
        await p.keyboard.press("p");
        await p.waitForTimeout(300);
        await p.mouse.move(640, 400);
        await p.click("#pmX");
        await p.waitForTimeout(300);
        const y = await p.evaluate(() => ({ on: pmOn, fs: !!document.fullscreenElement, cls: document.getElementById("work").className, focused: document.activeElement.id }));
        ok(!y.on && !y.fs && !/film/.test(y.cls) && y.focused === "bPm", "the corners close the movie and full screen", JSON.stringify(y));
      }
      ok(pageErrors.length === 0, "no JS errors (movie)" + variant, pageErrors.join("; "));
      await p.close();
    }
  }

  // Simulated iPhone: only the video can go full screen, so the full screen button isn't shown; in a regular browser, it is.
  {
    const p = await browser.newPage({ locale: "en-US", viewport: { width: 390, height: 844 } });
    await p.addInitScript(() => {
      delete Element.prototype.requestFullscreen;
      Element.prototype.webkitRequestFullscreen = undefined;
      HTMLVideoElement.prototype.webkitEnterFullscreen = () => {};
    });
    await p.goto(PAGE);
    await p.waitForTimeout(300);
    const v = await p.evaluate(() => ({ fs: getComputedStyle(document.getElementById("bFs")).display, pm: getComputedStyle(document.getElementById("bPm")).display }));
    ok(v.fs === "none" && v.pm !== "none", "on iPhone the full screen button isn't shown, only the movie one", JSON.stringify(v));
    await p.close();
    const q = await browser.newPage({ locale: "en-US", viewport: { width: 390, height: 844 } });
    await q.goto(PAGE);
    await q.waitForTimeout(300);
    ok((await q.evaluate(() => getComputedStyle(document.getElementById("bFs")).display)) !== "none", "outside iPhone, the full screen button is still there");
    await q.close();
  }
};

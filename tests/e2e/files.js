// Opening, downloading, leaving with unsaved work, and what the page shows when shared.
const fs = require("fs");
const path = require("path");
const { PAGE, ROOT, openPage, download, subs, startOf, subCount } = require("./helpers.js");

module.exports = async (browser, ok) => {
  // Download: the synced .srt.
  {
    const { p, pageErrors } = await openPage(browser);
    // The sample comes with an offset to play with: once undone, there is nothing left to download.
    await p.mouse.click(5, 5);
    await p.keyboard.press("Control+z");
    await p.waitForTimeout(200);
    ok(
      !(await p.isVisible("#save")) || (await p.isDisabled("#save")),
      "with no timing change, the header doesn't offer “Download”",
    );
    ok(await p.isHidden("#ab"), "with no timing change there is no “Original / Synced”");
    await p.fill("#offin", "0,5");
    await p.press("#offin", "Enter");
    await p.waitForTimeout(200);
    ok(await p.isVisible("#dlMan"), "“Download” appears once the timing changes");
    ok(
      await p.isVisible("#ab"),
      "“Original / Synced” appears once the timing changes",
    );
    const currentSub = () => p.textContent("#sub");
    await p.click("#bNext");
    await p.waitForTimeout(150);
    const textAfter = await currentSub();
    const blockIndex = await p.$eval("#trk .cb", (e) => e.dataset.i);
    const blockX = () =>
      p.$eval(`#trk .cb[data-i="${blockIndex}"]`, (e) => parseFloat(e.style.left));
    const xAfter = await blockX();
    await p.click('[data-ab="0"]');
    const textBefore = await currentSub();
    ok(
      (await blockX()) < xAfter,
      "in “Original” the blocks go back to the file's times",
    );
    ok(
      (await p.locator("#trk .cbg").count()) > 0,
      "in “Original” the outline of the synced position stays",
    );
    ok(
      (await p.getAttribute('[data-ab="0"]', "aria-checked")) === "true",
      "“Original” is marked",
    );
    // The edge of the pill responds too: above the text on the right is “Synced”.
    const pr = await p.locator("#ab").boundingBox();
    await p.mouse.click(pr.x + pr.width * 0.75, pr.y + 1);
    ok(
      (await p.getAttribute('[data-ab="1"]', "aria-checked")) === "true",
      "the edge of the pill also changes the option",
    );
    await p.click('[data-ab="0"]');
    await p.keyboard.press("b");
    ok(
      (await p.getAttribute('[data-ab="1"]', "aria-checked")) === "true" &&
        (await currentSub()) === textAfter,
      "B goes back to “Synced” and to the synced subtitle",
      `${textBefore} | ${textAfter}`,
    );
    const saved = await download(p, "#dlMan");
    ok(saved.name.endsWith(".srt"), "the subtitles are downloaded as .srt", saved.name);
    ok(saved.text === (await p.evaluate(() => build("srt"))) && saved.text.includes(" --> "), "the file has the synced subtitles", `${saved.text.length} characters`);
    ok(
      pageErrors.length === 0,
      "no JS errors (download)",
      pageErrors.join("; "),
    );
    await p.close();
  }

  // On opening: nothing to download yet, the bundled fonts and no third-party requests.
  {
    const p = await browser.newPage({ locale: "en-US",
      viewport: { width: 1280, height: 800 },
    });
    const pageErrors = [],
      outside = [];
    p.on("pageerror", (e) => pageErrors.push(e.message));
    p.on("request", (r) => {
      if (
        !r.url().startsWith("file:") &&
        !r.url().startsWith("blob:") &&
        !r.url().startsWith("data:")
      )
        outside.push(r.url());
    });
    await p.goto(PAGE);
    await p.waitForTimeout(300);
    ok(
      (await p.getAttribute("#pbox", "data-dg")) === "idle",
      "on opening, the box waits for both files",
    );
    ok(await p.isDisabled("#save"), "with no subtitles there is nothing to download");
    ok(
      await p.locator(".tabrow").isHidden(),
      "with no subtitles the modes aren't visible",
    );
    await p.click('[data-a="sample"]');
    await p.waitForTimeout(300);
    await p.fill("#offin", "0,5");
    await p.press("#offin", "Enter");
    await p.waitForTimeout(200);
    await download(p, "#dlMan");
    await p.evaluate(() => document.fonts.ready);
    const loaded = await p.evaluate(() =>
      [...document.fonts]
        .filter((f) => f.status === "loaded")
        .map((f) => f.family.replace(/"/g, "") + " " + f.weight),
    );
    ok(
      loaded.some((f) => f.startsWith("Inter")) &&
        loaded.some((f) => f.startsWith("Barlow Condensed")),
      "the bundled fonts load",
      loaded.join(", "),
    );
    ok(outside.length === 0, "no third-party requests", outside.join(", "));
    ok(
      pageErrors.length === 0,
      "no JS errors (on opening)",
      pageErrors.join("; "),
    );
    await p.close();
  }

  // Work not downloaded: leaving warns, and removing the subtitles or opening others offers “Undo”.
  {
    const { p, pageErrors } = await openPage(browser);
    const srt = (n, txt = "Line", broken = false) =>
      Buffer.from(
        Array.from(
          { length: n },
          (_, i) => `${i + 1}\n00:00:${String(10 + i * 3).padStart(2, "0")},000 --> 00:00:${String(11 + i * 3).padStart(2, "0")},500\n${txt} ${i + 1}\n`,
        ).join("\n") + (broken ? "\n9\n00:00:xx --> 00:00:59,000\nBroken\n" : ""),
      );
    const leave = () =>
      p.evaluate(() => {
        const e = new Event("beforeunload", { cancelable: true });
        dispatchEvent(e);
        return e.defaultPrevented;
      });
    const pressKey = async (k) => {
      await p.evaluate(() => document.activeElement && document.activeElement.blur());
      await p.keyboard.press(k);
    };
    const notice = () => p.evaluate(() => ({ t: document.getElementById("toast").textContent, b: [...document.querySelectorAll("#toast button")].map((x) => x.textContent) }));
    await p.setInputFiles("#fsub", { name: "movie.synced.srt", mimeType: "text/plain", buffer: srt(8) });
    await p.waitForTimeout(200);
    const fresh = await leave();
    await pressKey("Period");
    const changed = await leave();
    ok(!fresh && changed, "leaving the page warns only with changes not downloaded", `${fresh} · ${changed}`);
    ok(
      (await p.getAttribute('[data-wm="edit"]', "aria-label")) === "Edit",
      "outside Edit, its button doesn't announce Manual changes",
      await p.getAttribute('[data-wm="edit"]', "aria-label"),
    );
    const { name: fn } = await download(p, "#dlMan");
    ok(fn === "movie.synced.srt", "downloading a .synced file doesn't repeat “.synced”", fn);
    ok(!(await leave()), "after downloading, leaving doesn't warn");
    await pressKey("Period");
    await p.click('button[aria-label="Remove subtitles"]');
    await p.waitForTimeout(200);
    const a1 = await notice();
    ok(/discarded/.test(a1.t) && a1.b.includes("Undo"), "removing subtitles with changes offers “Undo”", a1.t);
    await p.click('#toast button:has-text("Undo")');
    await p.waitForTimeout(300);
    ok(
      (await subCount(p)) === 8 && (await startOf(p, 0)) === "00:00:10,200" && (await leave()),
      "“Undo” recovers the subtitles with their changes, still not downloaded",
      await startOf(p, 0),
    );
    await p.setInputFiles("#fsub", { name: "other.srt", mimeType: "text/plain", buffer: srt(3, "Other", true) });
    await p.waitForTimeout(300);
    const a2 = await notice();
    ok(
      /^Opened other\.srt\. Unsaved changes to the previous file were discarded\. One entry has no readable timecodes and won’t be in the download\./.test(a2.t) && a2.b.includes("Undo"),
      "opening other subtitles with changes offers “Undo” and warns about the unreadable entry",
      a2.t,
    );
    await p.click('#toast button:has-text("Undo")');
    await p.waitForTimeout(300);
    ok((await subCount(p)) === 8 && (await startOf(p, 0)) === "00:00:10,200", "“Undo” goes back to the previous subtitles");
    await p.click("#dlMan");
    await p.waitForTimeout(300);
    await p.setInputFiles("#fsub", { name: "one.srt", mimeType: "text/plain", buffer: srt(1) });
    await p.waitForTimeout(300);
    const countNodes = await p.textContent("#dfiles");
    ok(/(^|\D)1 subtitle(?!s)/.test(countNodes) && !(await notice()).b.length, "one subtitle, in the singular, and no notice if there were no changes", countNodes);
    // Changing the encoding with a text edit discards it: the notice offers “Undo”, which also restores the encoding.
    await p.setInputFiles("#fsub", { name: "song.srt", mimeType: "text/plain", buffer: srt(6, "Café song") });
    await p.waitForTimeout(200);
    await pressKey("e");
    await p.click('#guion .gl[data-i="1"]');
    await p.fill("#guion .gl.sel .gtx", "New text");
    await p.evaluate(() => document.activeElement.blur());
    await pressKey("e");
    await p.evaluate(() => {
      const e = document.getElementById("enc");
      e.value = "windows-1252";
      e.dispatchEvent(new Event("change"));
    });
    await p.waitForTimeout(200);
    const a3 = await notice();
    await p.click('#toast button:has-text("Undo")');
    await p.waitForTimeout(200);
    const row = (await subs(p))[1].x;
    ok(
      /^Reopened as Windows-1252\. Your text edits were discarded\./.test(a3.t) && /New text/.test(row) && (await p.inputValue("#enc")) === "auto",
      "changing the encoding with edits offers “Undo”, which recovers them",
      `${a3.t} · ${row}`,
    );
    ok(pageErrors.length === 0, "no JS errors (work not downloaded)", pageErrors.join("; "));
    await p.close();
  }

  // Sharing: title, favicon, phone icon and preview image with an absolute address, and their files exist.
  {
    const { p, pageErrors } = await openPage(browser);
    const meta = await p.evaluate(() => {
      const m = (sel) => document.querySelector(sel)?.getAttribute("content") || document.querySelector(sel)?.getAttribute("href") || "";
      return {
        pageTitle: document.title,
        desc: m('meta[name="description"]'),
        ogTitle: m('meta[property="og:title"]'),
        ogDesc: m('meta[property="og:description"]'),
        ogImg: m('meta[property="og:image"]'),
        ogUrl: m('meta[property="og:url"]'),
        canonical: document.querySelector('link[rel="canonical"]')?.href,
        robots: document.querySelector('meta[name="robots"]')?.content || "",
        card: m('meta[name="twitter:card"]'),
        icons: [...document.querySelectorAll('link[rel="icon"],link[rel="apple-touch-icon"]')].map((l) => l.getAttribute("href")),
        header: document.querySelector(".ttl h1").textContent.replace(/\s+/g, " ").trim(),
        logo: !!document.querySelector(".ttl h1 svg.logo"),
      };
    });
    ok(meta.pageTitle === "Sabadingo Subtitle Sync", "the tab has the full name", meta.pageTitle);
    ok(meta.ogTitle === "Sabadingo Subtitle Sync", "the link preview has the full name", meta.ogTitle);
    ok(meta.desc.length > 0 && meta.ogDesc === meta.desc, "description for search engines and link previews", meta.desc);
    ok(/^https:\/\/.+\/og\.png$/.test(meta.ogImg), "the preview image has an absolute address", meta.ogImg);
    ok(meta.ogImg === meta.ogUrl + "og.png" && meta.canonical === meta.ogUrl, "the image and the canonical address are the page's", meta.ogUrl);
    ok(!meta.robots, "search engines can index the page", meta.robots);
    ok(meta.icons.every((h) => !h.startsWith("/")), "the icons also load when the page isn't at the root of its domain", meta.icons.join(", "));
    ok(meta.card === "summary_large_image", "large card when shared");
    ok(meta.header === "Sabadingo Subtitle Sync" && meta.logo, "inside the app, the symbol and “Sabadingo” with “Subtitle Sync” next to it", meta.header);
    const files = [...meta.icons, "og.png"].map((h) => path.join(ROOT, "site", h));
    const missing = files.filter((f) => !fs.existsSync(f));
    ok(missing.length === 0, "the icons and the image exist in site/", missing.join(", "));
    ok(pageErrors.length === 0, "no JS errors (sharing)", pageErrors.join("; "));
    await p.close();
  }
};

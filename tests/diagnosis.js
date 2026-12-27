// Tests “Analyze” with synthetic audio: speech where there is a subtitle, silence, and some music.
// Usage: node tests/diagnosis.js
const { chromium } = require("playwright");
const fs = require("fs");
const os = require("os");
const path = require("path");

const PAGE = "file://" + path.resolve(__dirname, "..", "site", "index.html");
const D = 2400; // s
const SR = 8000;
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "subsync-"));
let seed = 7;
let roundTrip = false;
let roundTripOk = false;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// Lines in video time (s)
const truth = [];
for (let t = 5; t < D - 10; ) {
  const d = 1 + rnd() * 2.5;
  truth.push([t, t + d]);
  t += d + (rnd() < 0.7 ? 0.3 + rnd() * 1.7 : 3 + rnd() * 12);
}

// Audio: speech (modulated noise) on every line, a faint background and two stretches of continuous music
const n = D * SR;
const pcm = new Int16Array(n);
const music = [
  [600, 720],
  [1500, 1560],
];
for (let i = 0; i < n; i++) pcm[i] = (rnd() - 0.5) * 0.02 * 32767;
for (const [a, b] of truth)
  for (let i = Math.floor(a * SR); i < Math.min(n, b * SR); i++) {
    const env = 0.6 + 0.4 * Math.sin((2 * Math.PI * 4 * i) / SR);
    pcm[i] += (rnd() - 0.5) * 0.5 * env * 32767;
  }
for (const [a, b] of music)
  for (let i = a * SR; i < b * SR; i++) pcm[i] += (rnd() - 0.5) * 0.5 * 32767;
const wav = Buffer.alloc(44 + n * 2);
wav.write("RIFF", 0);
wav.writeUInt32LE(36 + n * 2, 4);
wav.write("WAVEfmt ", 8);
wav.writeUInt32LE(16, 16);
wav.writeUInt16LE(1, 20);
wav.writeUInt16LE(1, 22);
wav.writeUInt32LE(SR, 24);
wav.writeUInt32LE(SR * 2, 28);
wav.writeUInt16LE(2, 32);
wav.writeUInt16LE(16, 34);
wav.write("data", 36);
wav.writeUInt32LE(n * 2, 40);
Buffer.from(pcm.buffer).copy(wav, 44);
const wavPath = path.join(dir, "movie.wav");
fs.writeFileSync(wavPath, wav);

const ts = (s) => {
  const ms = Math.max(0, Math.round(s * 1000));
  const p = (v, k = 2) => String(v).padStart(k, "0");
  return `${p(Math.floor(ms / 3600000))}:${p(Math.floor(ms / 60000) % 60)}:${p(Math.floor(ms / 1000) % 60)},${p(ms % 1000, 3)}`;
};
const parse = (srt) =>
  [...srt.matchAll(/(\d\d):(\d\d):(\d\d),(\d{3}) -->/g)].map(
    (m) => +m[1] * 3600 + +m[2] * 60 + +m[3] + +m[4] / 1000,
  );

// Cases: how the subtitles were broken (video time → file time)
const S24 = 24 / (24000 / 1001);
const cases = [
  {
    name: "constant offset",
    expected: /^Constant offset \+2\.5/,
    x: (y) => y - 2.5,
    manual: true,
  },
  {
    name: "frame rate and offset",
    expected: /^24 → 23\.976 fps and −0\.9/,
    x: (y) => (y + 0.9) / S24,
    intro: true,
  },
  // A regular 0.9 s jump, under the 2 s of a different cut: the box names the initial offset and the jump,
  // and the lines around the jump end up in place.
  {
    name: "timing jump",
    expected: /^Timing jump between .* \(\+0\.9 s\)/,
    problems: /^Offset 0\.5 s late Timing jump \+0\.9 s · 21:\d\d$/,
    margins: [[1240, 1360]],
    fixView: { summary: "1 timing jump", says: /^Timing jump · from 21:\d\d · \+0\.9 s$/ },
    x: (y) => (y < 1300 ? y + 0.5 : y - 0.4),
  },
  // A 1.2 s jump, the kind that used to look like another frame rate with several jumps: rate 1 explains it better, with a
  // single jump, and wins.
  {
    name: "1.2 s timing jump",
    expected: /^Timing jump between .* \(\+1\.2 s\)/,
    problems: /^Offset 0\.5 s late Timing jump \+1\.2 s · 21:\d\d$/,
    margins: [[1240, 1360]],
    x: (y) => (y < 1300 ? y + 0.5 : y - 0.7),
  },
  // Another frame rate and, near the end, a small jump that isn't noise.
  {
    name: "frame rate and small jump",
    expected: /^24 → 23\.976 fps · Timing jump between .* \(\+0\.6 s\)/,
    gesture: true,
    // The jump is refined line by line: the lines around it aren't moved halfway.
    margins: [[1440, 1560]],
    x: (y) => (y < 1500 ? y + 0.9 : y + 0.3) / S24,
  },
  // A few scenes, and only those, are 1 s late: they span two measured sections, so they show up as two jumps.
  // They are fixed in the same pass and no section is left in amber.
  {
    name: "shifted scenes: two jumps",
    margins: [
      [1540, 1660],
      [1840, 1960],
    ],
    expected: /timing jumps? · applied with sync points|local offset/,
    x: (y) => (y >= 1600 && y < 1900 ? y - 3.5 : y - 2.5),
  },
  // Local offset: only the lines of one measured section (26:10–30:10) are 0.5 s ahead of their speech; the rest are fine.
  // The section's five measurements agree: it is suggested as a “Local offset” and “Fix” takes care of it.
  {
    name: "local offset",
    expected: /^Constant offset [−+]0\.0 s · local offset in one section/,
    says: /^\+0\.5 s\s*One section is 0\.5 s early · 2[67]:\d\d–(29|30):\d\d/,
    header: "Local offset fixed",
    fixView: {
      summary: "1 local offset",
      says: /^Local offset · 2[67]:\d\d–(29|30):\d\d · \+0\.5 s$/,
    },
    x: (y) => (y >= 1570 && y < 1810 ? y - 0.5 : y),
  },
  // At the threshold: the section is 0.3 s early, exactly DGT. Its five measurements agree, but some fall below
  // 0.3 s and others above: the median decides, and it is a local offset, not a section to review.
  {
    name: "local offset at the threshold",
    expected: /^Constant offset [−+]0\.0 s · local offset in one section/,
    says: /^\+0\.3 s\s*One section is 0\.3 s early · 2[67]:\d\d–(29|30):\d\d/,
    header: "Local offset fixed",
    x: (y) => (y >= 1570 && y < 1810 ? y - 0.3 : y),
  },
  // Same with 3 s: a clear section that far from the common offset isn't dropped as noise; it is checked all the same.
  {
    name: "3 s local offset",
    expected: /^Constant offset [−+]0\.0 s · local offset in one section/,
    says: /^\+3\.0 s\s*One section is 3\.0 s early · 2[67]:\d\d–(29|30):\d\d/,
    header: "Local offset fixed",
    x: (y) => (y >= 1570 && y < 1810 ? y - 3 : y),
  },
  // A shifted stretch that doesn't line up with the measurement windows (26:40–29:20): its edges are refined line by line.
  // The box gives those edges, and the lines around them, which were already right, don't move.
  {
    name: "local offset with edges between windows",
    expected: /^Constant offset [−+]0\.0 s · local offset in one section/,
    says: /^\+3\.0 s\s*One section is 3\.0 s early · 26:[34]\d–29:[12]\d/,
    header: "Local offset fixed",
    margins: [
      [1540, 1600],
      [1760, 1830],
    ],
    x: (y) => (y >= 1600 && y < 1760 ? y - 3 : y),
  },
  // The offset goes up and down along the movie, with no straight line or jumps to explain it. It is followed
  // line by line, and they all end up in place with sync points that aren't marked on the timeline.
  {
    name: "uneven timing",
    expected:
      /^Uneven timing, from 0\.[78] s late to 0\.[45] s early · applied with sync points/,
    says: /^Uneven timing\s*From 0\.[78] s late to 0\.[45] s early/,
    margins: [[0, 2400]],
    curve: true,
    x: (y) => y + 0.15 + 0.6 * Math.sin((2 * Math.PI * y) / 1300),
  },
  // Needs review: in that same section the offset isn't constant, it grows from 0.1 to 0.9 s, and the five measurements disagree.
  // There is nothing to fix elsewhere: “Almost in sync”, with “Review section”, which goes to its lines in Manual.
  {
    name: "needs review",
    expected: /^Almost in sync · 1 section to review · 2[67]:\d\d–(29|30):\d\d$/,
    header: "Needs review",
    review: true,
    x: (y) =>
      y >= 1570 && y < 1810 ? y - (0.1 + (0.8 * (y - 1570)) / 240) : y,
    notApplied: true,
  },
  // The same section, with a 2.5 s offset in the whole movie: first it is fixed and then the section is left.
  {
    name: "fix and leave a section to review",
    expected: /2\.5 s/,
    fixes: true,
    x: (y) =>
      (y >= 1570 && y < 1810 ? y - (0.1 + (0.8 * (y - 1570)) / 240) : y) - 2.5,
    notApplied: true,
  },
  // Subtitles for a different cut: the video has an extra (or a missing) scene compared with the subtitles.
  // cut: video lines the subtitles don't have; add: [from, length, source], copied lines the video doesn't have.
  {
    name: "different cut: a 45 s scene missing",
    cut: /Missing scene ?≈45 s · 1[6-9]:/,
    remove: [[1100, 1145]],
    x: (y) => (y < 1100 ? y : y - 45),
  },
  {
    name: "different cut: a 3 min scene missing",
    cut: /Missing scene ?≈3 min · 1[4-7]:/,
    remove: [[1000, 1180]],
    x: (y) => (y < 1000 ? y : y - 180),
  },
  {
    name: "different cut: two scenes missing",
    cut:
      /Missing scene ?≈30 s · 1[01]:.*Missing scene ?≈60 s · 2[5-7]:/,
    remove: [
      [700, 730],
      [1600, 1660],
    ],
    x: (y) => (y < 700 ? y : y < 1600 ? y - 30 : y - 90),
  },
  {
    name: "different cut: an extra scene",
    cut: /Extra scene ?≈45 s · (19|20):/,
    insert: [1200, 45, 300],
    x: (y) => (y < 1200 ? y : y + 45),
  },
  // Subtitles that end very early (like the sample over a full movie): they aren't for this movie.
  { name: "subtitles for something else", short: true, x: (y) => y },
  {
    name: "already in sync",
    expected: /^In sync/,
    x: (y) => y,
    notApplied: true,
  },
];

// The diagnosis doesn't start by itself: if the box offers “Analyze”, press it; then wait for the result.
const untilDone = async (p) => {
  const end = () =>
    ["res", "ok", "nc", "warn"].includes(
      document.getElementById("pbox").dataset.dg,
    ) && !document.querySelector("#fz.out");
  await p.waitForFunction(
    `(${end})() || document.getElementById("pbox").dataset.dg === "work" || !!document.querySelector('#pbox [data-a="diag"]')`,
    null,
    { timeout: 120000 },
  );
  const b = await p.$('#pbox [data-a="diag"]');
  if (b) await b.click();
  return p.waitForFunction(end, null, { timeout: 120000 });
};
// The technical text of the result: in “Details” (data-t) or, if already in sync, “In sync”.
const technicalText = (p) =>
  p.evaluate(() => {
    const b = document.getElementById("pbox").dataset.dg,
      d = document.getElementById("dgDet");
    return b === "ok"
      ? (document.getElementById("cf")?.textContent || "") +
          " · " +
          (document.getElementById("cl")?.textContent || "")
      : (d && d.dataset.t) || (d && d.textContent) || "";
  });
const pressKey = async (p, k) => {
  await p.evaluate(
    () => document.activeElement && document.activeElement.blur(),
  );
  await p.keyboard.press(k);
};

// The header of the card of each bar in the emblem, in movie order. The first bar's card was pinned and then
// dismissed with a click outside: hovering that bar again opens its card again.
const cardHeaders = async (p) => {
  const n = await p.locator("#wbg rect").count(),
    out = [];
  for (let k = 0; k < n; k++) {
    for (let t = 0; t < 6; t++) {
      const xy = await p.evaluate((k) => {
        document.getElementById("ez").scrollIntoView({ block: "center" });
        const q = [...document.querySelectorAll("#wbg rect")]
          .map((r) => r.getBoundingClientRect())
          .sort((a, b) => a.left - b.left)[k];
        return [q.left + q.width / 2, q.top + q.height / 2];
      }, k);
      await p.mouse.move(xy[0] + (t % 2), xy[1]);
      await p.waitForTimeout(150);
      const h = await p.evaluate(
        () => document.querySelector("#dgTipx.on .cx b")?.textContent || "",
      );
      if (h.startsWith(`Section ${k + 1} · `)) {
        out[k] = h.replace(/^Section \d+ · /, "");
        break;
      }
    }
    if (out[k] == null) out[k] = "?";
  }
  await p.mouse.move(2, 2);
  return out;
};

// Waits for the switch to Manual after the analysis (8 s at most) and tells how the review of the section looks.
const reviewState = async (p) => {
  await p
    .waitForFunction(() => document.querySelector('[data-wm="man"]').getAttribute("aria-checked") === "true", null, { timeout: 8000 })
    .catch(() => {});
  await p.waitForTimeout(400);
  return p.evaluate(() => {
    const t = document.querySelector("video").currentTime,
      m = document.getElementById("lnS").value.split(/[:,]/).map(Number);
    return {
      man: document.querySelector('[data-wm="man"]').getAttribute("aria-checked") === "true",
      sc: document.querySelector("#scope [aria-checked=true]").dataset.sc,
      sel: !!document.querySelector("#trk .cb.sel.rv"),
      box: !document.getElementById("rvBox").hidden,
      rv: document.querySelectorAll("#trk .cb.rv").length,
      t,
      lead: +(m[0] * 3600 + m[1] * 60 + m[2] + m[3] / 1000 - t).toFixed(3),
    };
  });
};

const failures = [];
const ok = (c, name, detail = "") => {
  console.log(`${c ? "✓" : "✗"} ${name}${detail ? " — " + detail : ""}`);
  if (!c) failures.push(name);
};

(async () => {
  const browser = await chromium.launch();
  for (const testCase of cases) {
    // CASE=text runs only the cases whose name contains it.
    if (process.env.CASE && !testCase.name.includes(process.env.CASE)) continue;
    let lines = (testCase.short ? truth.filter(([a]) => a < 240) : truth)
      .filter(
        ([a]) => !(testCase.remove || []).some(([q0, q1]) => a >= q0 && a < q1),
      )
      .map(([a, b]) => [testCase.x(a), testCase.x(b)]);
    if (testCase.insert) {
      const [t, d, o] = testCase.insert;
      lines = lines.concat(
        truth
          .filter(([a]) => a >= o && a < o + d)
          .map(([a, b]) => [t + a - o, t + b - o]),
      );
      lines.sort((p, q) => p[0] - q[0]);
    }
    const srt = lines
      .map(([a, b], i) => `${i + 1}\n${ts(a)} --> ${ts(b)}\nLine ${i + 1}\n`)
      .join("\n");
    const srtPath = path.join(dir, "movie.srt");
    fs.writeFileSync(srtPath, srt);
    const p = await browser.newPage({ locale: "en-US", viewport: { width: 1440, height: 900 } });
    const pageErrors = [];
    p.on("pageerror", (e) => pageErrors.push(e.message));
    await p.goto(PAGE);
    await p.setInputFiles("#fsub", srtPath);
    await p.setInputFiles("#fvid", wavPath);
    const t0 = Date.now();
    await untilDone(p);
    if (testCase.short) {
      const st = await p.getAttribute("#pbox", "data-dg"),
        fig = await p.textContent("#pbox .fig");
      ok(
        st === "warn" && /right movie/.test(fig),
        `${testCase.name}: asks if it's the right movie without analyzing`,
        `${st} · ${fig} · ${((Date.now() - t0) / 1000).toFixed(1)} s`,
      );
      ok(
        pageErrors.length === 0,
        `${testCase.name}: no JS errors`,
        pageErrors.join("; "),
      );
      await p.close();
      continue;
    }
    if (testCase.cut) {
      const fig = await p.evaluate(
          () => document.querySelector("#pbox .fig")?.textContent || "",
        ),
        pr = (
          (await p.evaluate(
            () => document.querySelector("#pbox .probs")?.innerText,
          )) || ""
        ).replace(/\s+/g, " "),
        bt = (await p.locator("#dgOk").count())
          ? await p.textContent("#dgOk")
          : "";
      ok(
        /Looks like a different cut/.test(fig) && testCase.cut.test(pr),
        `${testCase.name}: says it looks like a different cut and where`,
        `${fig} · ${pr} · ${await technicalText(p)} · ${((Date.now() - t0) / 1000).toFixed(1)} s`,
      );
      ok(
        /Fix anyway/.test(bt) &&
          /find subtitles for this cut/.test(
            await p.textContent("#fz .warn"),
          ),
        `${testCase.name}: recommends other subtitles and offers to fix anyway`,
        bt,
      );
      if (bt)
        ok(
          await p.evaluate(
            () =>
              document
                .querySelector('#ab [data-ab="0"]')
                ?.getAttribute("aria-checked") === "true",
          ),
          `${testCase.name}: the suggestion starts in “Original”, like the others`,
        );
      if (bt) {
        await p.click("#dgOk");
        await p.waitForFunction(
          () => document.getElementById("pbox").dataset.dg === "ok",
        );
        await p.waitForTimeout(1200);
        const end = await p.textContent("#cf");
        ok(
          /In sync/.test(end),
          `${testCase.name}: after fixing, in sync`,
          end,
        );
      }
      ok(
        pageErrors.length === 0,
        `${testCase.name}: no JS errors`,
        pageErrors.join("; "),
      );
      await p.close();
      continue;
    }
    const result = await technicalText(p);
    ok(
      testCase.expected.test(result),
      `${testCase.name}: automatic diagnosis`,
      `${result} · ${((Date.now() - t0) / 1000).toFixed(1)} s`,
    );
    if (testCase.problems) {
      const pr = (
        (await p.evaluate(
          () => document.querySelector("#fz .probs")?.innerText,
        )) || ""
      ).replace(/\s+/g, " ");
      ok(
        testCase.problems.test(pr) &&
          !(await p.$eval("#fz", (e) => /different cut/.test(e.textContent))),
        `${testCase.name}: the box names each problem, and doesn't say “different cut”`,
        pr,
      );
    }
    if (testCase.says) {
      const shown = await p.evaluate(() =>
        [...document.querySelectorAll("#fz .fig, #fz .lab:not(#dgDet)")]
          .map((e) => e.textContent)
          .join(" "),
      );
      ok(
        testCase.says.test(shown) && (await p.locator("#dgOk").count()) === 1,
        `${testCase.name}: what the box says, and it offers “Fix”`,
        shown,
      );
      // Going to Manual and back doesn't lose the suggestion; touching a time in Manual does.
      if (!roundTrip) {
        roundTrip = true;
        await p.click('[data-wm="man"]');
        await p.waitForTimeout(300);
        await p.click('[data-wm="auto"]');
        await p.waitForTimeout(400);
        const shownAgain = await p.evaluate(() =>
          [...document.querySelectorAll("#fz .fig, #fz .lab:not(#dgDet)")]
            .map((e) => e.textContent)
            .join(" "),
        );
        ok(
          (await p.getAttribute("#pbox", "data-dg")) === "res" &&
            shownAgain === shown &&
            (await p.locator("#dgOk").count()) === 1,
          `${testCase.name}: the suggestion is still there on coming back from Manual`,
          shownAgain,
        );
        await p.click('[data-wm="man"]');
        await p.waitForTimeout(300);
        await p.click('.nudge button:nth-child(4)');
        await p.waitForTimeout(200);
        await p.click('[data-wm="auto"]');
        await p.waitForTimeout(400);
        ok(
          (await p.locator('#az [data-a="diag"]').count()) === 1,
          `${testCase.name}: if a time is touched in Manual, coming back offers “Analyze”`,
          await p.getAttribute("#pbox", "data-dg"),
        );
        await p.keyboard.press("Control+z");
        await p.waitForTimeout(200);
        await untilDone(p);
      }
    }
    ok(
      await p.locator("#dgv .emb").isVisible(),
      `${testCase.name}: emblem of the fix visible`,
    );
    // “Looks like a different cut” has no details; the regular suggestion does.
    if (
      (await p.getAttribute("#pbox", "data-dg")) === "res" &&
      !(await p.$eval("#fz", (e) => /different cut/.test(e.textContent)))
    ) {
      await p
        .waitForSelector("#dgMeta", {
          timeout: 2000,
        })
        .catch(() => {});
      await p.hover("#dgMeta");
      await p.waitForTimeout(200);
      ok(
        (await p.locator("#dgTipx .tr").count()) >= 2 &&
          /^\d+ sections/.test(await p.textContent("#dgMeta")) &&
          (await p.locator("#dgv .fig.hastip").count()) === 0,
        `${testCase.name}: a data line above the button opens the tooltip; the figure isn't underlined`,
      );
      await p.hover("#dgMeta");
      await p.waitForTimeout(300);
      const tip = await p.evaluate(() => {
        const r = document.getElementById("dgTipx").getBoundingClientRect();
        const s = getComputedStyle(document.getElementById("dgTipx"));
        return {
          fixView: s.visibility === "visible",
          inside:
            r.top >= 0 &&
            r.left >= 0 &&
            r.bottom <= innerHeight &&
            r.right <= innerWidth,
          detached:
            document.getElementById("dgTipx").parentElement === document.body,
        };
      });
      ok(
        tip.fixView && tip.inside && tip.detached,
        `${testCase.name}: hovering the figure, the tooltip is fully visible, not clipped`,
        JSON.stringify(tip),
      );
      await p.mouse.move(2, 2);
      // The bar's card: hovering the first one says which section it is and where; clicking it takes the video to its start.
      // The bars may still be settling: keep pointing until the card shows up.
      let bar = null;
      for (let k = 0; k < 6; k++) {
        bar = await p.evaluate(() => {
          // The page may have scrolled after the fix: bring the timeline into view.
          document.getElementById("ez").scrollIntoView({ block: "center" });
          const rs = [...document.querySelectorAll("#wbg rect")].sort(
            (a, b) =>
              a.getBoundingClientRect().left - b.getBoundingClientRect().left,
          );
          const q = rs[0].getBoundingClientRect();
          return [q.left + q.width / 2, q.top + q.height / 2];
        });
        await p.mouse.move(bar[0] + (k % 2), bar[1]);
        await p.waitForTimeout(250);
        if (/^Section/.test(await p.textContent("#dgTipx"))) break;
      }
      const header = await p.textContent("#dgTipx");
      await p.mouse.click(bar[0], bar[1]);
      await p.waitForTimeout(250);
      const tv = await p.evaluate(
        () => document.querySelector("video").currentTime,
      );
      ok(
        /^Section 1 · .*Where\d+:\d\d–\d+:\d\d/.test(header) && tv > 0,
        `${testCase.name}: the bar's card says which section it is and takes the video to it`,
        `${header} · ${tv}`,
      );
      await p.mouse.click(2, 2);
    }
    if (testCase.manual) {
      // With manual timing in place, the suggestion warns that it replaces it and doesn't start again by itself.
      await p.click('[data-wm="man"]');
      await p.click('[data-d="1000"]');
      await p.click('[data-d="1000"]');
      await p.waitForTimeout(300);
      ok(
        (await p.getAttribute("#pbox", "data-dg")) === "tool",
        `${testCase.name}: with manual timing it doesn't start again by itself`,
      );
      await pressKey(p, "d");
      await untilDone(p);
      const w = await p.textContent("#fz .warn");
      ok(
        /^Replaces your current timing \(\+2\.000 s\)/.test(w),
        `${testCase.name}: warns that it replaces the manual timing`,
        w,
      );
    }
    if (testCase.review) {
      // When it ends, it goes to Manual by itself and leaves it ready; back in Auto, the result is still there and it doesn't jump again.
      const auto = await reviewState(p);
      ok(
        auto.man && auto.sc === "one" && auto.sel && auto.box && auto.rv > 0 && Math.abs(auto.lead - 0.5) < 0.1,
        `${testCase.name}: when it ends it goes to Manual by itself, with “Just this” and the first line of the section selected`,
        JSON.stringify(auto),
      );
      await p.click('[data-wm="auto"]');
      await p.waitForTimeout(2800);
      ok(
        (await p.getAttribute('[data-wm="auto"]', "aria-checked")) === "true",
        `${testCase.name}: back in Auto it doesn't jump again`,
      );
      const h = await cardHeaders(p);
      ok(
        h.filter((x) => x === testCase.header).length === 1 &&
          h.every((x) => x === testCase.header || x === "In sync"),
        `${testCase.name}: one section “${testCase.header}” and the rest in sync`,
        h.join(", "),
      );
      const bt = await p.evaluate(() =>
        [...document.querySelectorAll("#az button[data-a]")].map((b) =>
          b.textContent.trim(),
        ),
      );
      ok(
        bt.join(",") === "Review section,Close",
        `${testCase.name}: offers “Review section” and “Close”, without “Fix” or “Download”`,
        bt.join(", "),
      );
      // “Review section” does the same at once, and a move only affects that line, also the second time.
      await p.click('#az [data-a="rev"]');
      await p.waitForTimeout(400);
      const rv = await reviewState(p);
      const [, m0, s0] = /· (\d+):(\d\d)–/.exec(result) || [];
      ok(
        rv.man && rv.sel && rv.rv > 0 && rv.t >= +m0 * 60 + +s0 - 1 && rv.t < +m0 * 60 + +s0 + 30,
        `${testCase.name}: “Review section” goes to the first line of the section, in Manual, with its lines in amber`,
        JSON.stringify(rv),
      );
      const t0 = await p.evaluate(() => build("srt"));
      await p.mouse.click(5, 5);
      for (const k of ["Period", "Period", "ArrowDown", "Comma"]) await pressKey(p, k);
      const x0 = parse(t0), x1 = parse(await p.evaluate(() => build("srt")));
      const mv = x1.map((v, i) => Math.round((v - x0[i]) * 1000)).filter((v) => v);
      ok(mv.join() === "200,-100", `${testCase.name}: adjusting a line and the next one doesn't move the rest`, mv.join());
      // Another analysis: a key before the jump cancels it.
      for (let k = 0; k < 3; k++) await p.keyboard.press("Control+z");
      await pressKey(p, "d");
      await untilDone(p);
      await pressKey(p, "Shift");
      await p.waitForTimeout(2800);
      ok(
        (await p.getAttribute('[data-wm="auto"]', "aria-checked")) === "true" &&
          (await p.locator('#az [data-a="rev"]').isVisible()),
        `${testCase.name}: pressing a key first cancels the switch to Manual, and “Review section” stays`,
      );
    }
    if (testCase.fixes) {
      // With something to fix in the rest: the switch to Manual comes after “Fix”, not before.
      await p.waitForTimeout(2800);
      ok((await p.locator("#dgOk").count()) === 1, `${testCase.name}: it doesn't jump while the suggestion is showing`);
      await p.click("#dgOk");
      const c = await reviewState(p);
      ok(
        c.man && c.sc === "one" && c.sel && c.box && c.rv > 0 && (await p.locator("#dlMan").isVisible()),
        `${testCase.name}: after fixing it goes to Manual by itself, with “Download” at hand`,
        JSON.stringify(c),
      );
    }
    if (!testCase.notApplied) {
      if (testCase.intro) await pressKey(p, "Enter");
      else await p.click("#dgOk");
      if (testCase.gesture) {
        // While fixing, each problem in the list is highlighted in turn as the bars fall into place.
        const marks = await p.evaluate(
          () =>
            new Promise((res) => {
              const seen = [];
              const t = setInterval(() => {
                const r = [...document.querySelectorAll("#fz .pr")];
                const i = r.findIndex((x) => x.classList.contains("now"));
                if (i >= 0 && seen[seen.length - 1] !== i) seen.push(i);
                if (document.getElementById("pbox").dataset.dg === "ok") {
                  clearInterval(t);
                  res(seen);
                }
              }, 30);
            }),
        );
        ok(
          marks.join(",") === "0,1,2",
          `${testCase.name}: when fixing, one gesture per problem and in order`,
          marks.join(","),
        );
      }
      await p.waitForTimeout(200);
      await p.waitForFunction(
        () => document.getElementById("pbox").dataset.dg === "ok",
      );
      ok(true, `${testCase.name}: the box changes to “In sync”`);
      await p.waitForTimeout(900);
      if (!roundTripOk) {
        roundTripOk = true;
        await p.waitForFunction(
          () => document.getElementById("cl")?.textContent,
        );
        const before = await technicalText(p);
        await p.click('[data-wm="man"]');
        await p.waitForTimeout(300);
        await p.click('[data-wm="auto"]');
        await p.waitForTimeout(400);
        const after = await technicalText(p);
        ok(
          (await p.getAttribute("#pbox", "data-dg")) === "ok" &&
            after === before,
          `${testCase.name}: “In sync” is still there on coming back from Manual`,
          `${before} → ${after}`,
        );
      }
      const bars = await p.evaluate(() => {
        const b = [...document.querySelectorAll(".emb .wb")];
        const x = b.map((r) => +r.getAttribute("x"));
        return {
          amber: b.filter((r) => r.classList.contains("off")).length,
          rev: b.filter(
            (r) => r.classList.contains("p") || r.classList.contains("cur"),
          ).length,
          ok: b.filter((r) => r.classList.contains("ok")).length,
          n: b.length,
          gap: Math.min(
            ...x
              .slice()
              .sort((p, q) => p - q)
              .map((v, i, a) => (i ? v - a[i - 1] : Infinity)),
          ),
          old: document.querySelectorAll(
            ".emb .b, .tks, #lf, .emb .chp, .emb .nd",
          ).length,
        };
      });
      ok(
        bars.n >= 6 && bars.gap > 2 && bars.old === 0,
        `${testCase.name}: one bar per section, apart from each other, with no marks or separate figure`,
        JSON.stringify(bars),
      );
      ok(
        bars.amber === 0 && bars.rev === 0 && bars.ok > 0,
        `${testCase.name}: after fixing, the measured bars in teal and none in amber or needing review`,
        JSON.stringify(bars),
      );
      if (testCase.header) {
        const h = await cardHeaders(p);
        ok(
          h.filter((x) => x === testCase.header).length === 1 &&
            h.every((x) => x === testCase.header || x === "In sync"),
          `${testCase.name}: after fixing, one section “${testCase.header}” and the rest in sync`,
          h.join(", "),
        );
      }
      // What was fixed separately: the emblem marks it, the box names it and “View fix” goes to it without changing state.
      if (testCase.fixView) {
        // “Fixed · …” arrives when the fixing animation ends: wait for it.
        await p.waitForFunction(() => document.getElementById("cl")?.textContent, null, { timeout: 5000 }).catch(() => {});
        const end = await p.evaluate(() => ({
          cl: document.getElementById("cl")?.textContent,
          bt: [...document.querySelectorAll("#az button[data-a]")]
            .map((b) => b.textContent.trim())
            .join(","),
          fx:
            document.querySelectorAll(".emb .wb.fx").length +
            document.querySelectorAll("#wcuts .gcut.fx").length,
        }));
        ok(
          end.cl === `Fixed · ${testCase.fixView.summary}` &&
            end.bt === "View fix,Download" &&
            end.fx === 1,
          `${testCase.name}: after fixing, the emblem marks what was fixed and the box offers “View fix”`,
          JSON.stringify(end),
        );
        await p.click('#az [data-a="see"]');
        await p.waitForTimeout(500);
        const vi = await p.evaluate(() => ({
          cl: document.getElementById("cl")?.textContent,
          dg: document.getElementById("pbox").dataset.dg,
          wm: document
            .querySelector('[data-wm="auto"]')
            .getAttribute("aria-checked"),
          see: document.querySelectorAll(".emb.seeing .see").length,
          tl: document.querySelectorAll("#trk .fxm, #trk .fxb, #trk .cb.fx")
            .length,
          t: document.querySelector("video").currentTime,
        }));
        const [, m1, s1] = /(\d+):(\d\d)/.exec(vi.cl || "") || [];
        ok(
          testCase.fixView.says.test(vi.cl) &&
            vi.dg === "ok" &&
            vi.wm === "true" &&
            vi.see === 1 &&
            vi.tl > 0 &&
            Math.abs(vi.t - (+m1 * 60 + +s1)) < 4,
          `${testCase.name}: “View fix” takes the video to what was fixed, marks it and names it, without leaving Auto`,
          JSON.stringify(vi),
        );
        await pressKey(p, "Escape");
        await p.waitForTimeout(200);
        const leaving = await p.evaluate(() => ({
          cl: document.getElementById("cl")?.textContent,
          see: document.querySelectorAll(".emb.seeing").length,
          dg: document.getElementById("pbox").dataset.dg,
        }));
        ok(
          leaving.cl === `Fixed · ${testCase.fixView.summary}` &&
            leaving.see === 0 &&
            leaving.dg === "ok",
          `${testCase.name}: Esc stops showing the fix and the box stays on “In sync”`,
          JSON.stringify(leaving),
        );
        if (vi.t) await p.evaluate(() => document.querySelector("video").pause());
      }
      if (testCase.intro) {
        await pressKey(p, "d");
        await untilDone(p);
        const t2 = await technicalText(p);
        ok(
          /^In sync · Already applied/.test(t2) &&
            (await p.locator("#dgOk").count()) === 0,
          `${testCase.name}: diagnose again after applying`,
          t2,
        );
        await pressKey(p, "Escape");
      }
      const downloading = p.waitForEvent("download");
      if (await p.locator('[data-a="dl"]').count()) {
        await p.waitForTimeout(400);
        ok(
          !(await p.locator("#save").isVisible()),
          `${testCase.name}: “Download” in the box after fixing, and not repeated in the header`,
        );
        await p.click('[data-a="dl"]');
      } else {
        await p.click('[data-wm="man"]');
        await p.click("#dlMan");
      }
      const out = parse(fs.readFileSync(await (await downloading).path(), "utf8"));
      const err = out
        .map((v, i) => Math.abs(v - truth[i][0]))
        .sort((a, b) => a - b);
      const med = err[err.length >> 1],
        p95 = err[Math.floor(err.length * 0.95)];
      ok(
        med < 0.15 && p95 < 0.5,
        `${testCase.name}: result applied`,
        `median error ${med.toFixed(3)} s, p95 ${p95.toFixed(3)} s`,
      );
      if (testCase.curve)
        ok(
          await p.evaluate(
            () =>
              document.querySelectorAll("#pts .ap").length > 10 &&
              !document.querySelector(".pm"),
          ),
          `${testCase.name}: its points aren't marked on the timeline`,
          `${await p.locator("#pts .ap").count()} points`,
        );
      if (testCase.margins) {
        const m = out
          .map((v, i) => [truth[i][0], Math.abs(v - truth[i][0])])
          .filter(([t]) => testCase.margins.some(([a, b]) => t >= a && t < b));
        const worst = Math.max(...m.map(([, e]) => e));
        ok(
          m.length >= 4 && worst < 0.15,
          `${testCase.name}: the lines around each edge, each in its place`,
          `${m.length} lines, maximum error ${worst.toFixed(3)} s`,
        );
      }
    }
    ok(
      pageErrors.length === 0,
      `${testCase.name}: no JS errors`,
      pageErrors.join("; "),
    );
    await p.close();
  }
  // MP4 with Opus audio: the analysis decodes the audio in the audio workers and gives the same result as with the WAV. Also when
  // the workers fail (what is left is decoded in the page) and when the video or the subtitles change halfway.
  const MP4 = "MP4 with Opus, audio workers";
  if (!process.env.CASE || MP4.includes(process.env.CASE)) {
    const mp4Path = await require("./mp4-opus.js")(browser, PAGE, wavPath, path.join(dir, "movie.mp4"));
    const shiftedSrt = (d, name) => {
      const f = path.join(dir, name);
      fs.writeFileSync(f, truth.map(([a, b], i) => `${i + 1}\n${ts(a + d)} --> ${ts(b + d)}\nLine ${i + 1}\n`).join("\n"));
      return f;
    };
    const earlier = shiftedSrt(-2.5, "mp4-earlier.srt"),
      later = shiftedSrt(1.5, "mp4-later.srt");
    // Counts the workers created, the blocks they return and the ones terminated. With a failure set, the workers are useless:
    // “error”, each one breaks on its first block; “throw”, they can't be created; “block”, every block comes back
    // with a decoding error.
    const workerSpy = (failure) => {
      const T = (window.__wk = { n: 0, msg: 0, end: 0 });
      const W = window.Worker;
      if (failure === "throw")
        window.Worker = class {
          constructor() {
            throw new Error("no workers");
          }
        };
      else if (failure === "error")
        window.Worker = class {
          constructor() {
            T.n++;
          }
          postMessage(d) {
            if (d.k != null && !this.broke) {
              this.broke = true;
              setTimeout(() => this.onerror && this.onerror({ preventDefault() {} }), 50);
            }
          }
          terminate() {
            T.end++;
          }
        };
      else if (failure === "block")
        window.Worker = class {
          constructor() {
            T.n++;
          }
          postMessage(d) {
            setTimeout(() => this.onmessage && this.onmessage({ data: d.a ? { ok: true } : { k: d.k, err: "it failed" } }), 5);
          }
          terminate() {
            T.end++;
          }
        };
      else
        window.Worker = class extends W {
          constructor(...a) {
            super(...a);
            T.n++;
            this.addEventListener("message", (e) => e.data.k != null && T.msg++);
          }
          terminate() {
            T.end++;
            super.terminate();
          }
        };
    };
    const openWith = async (failure) => {
      const p = await browser.newPage({ locale: "en-US", viewport: { width: 1440, height: 900 } });
      const pageErrors = [];
      p.on("pageerror", (e) => pageErrors.push(e.message));
      await p.addInitScript(workerSpy, failure);
      await p.goto(PAGE);
      return { p, pageErrors };
    };
    const wk = (p) => p.evaluate(() => window.__wk);
    // Halfway through the analysis: when, after pressing “Analyze”, the workers have already returned some blocks.
    const halfway = async (p) => {
      await p.waitForFunction(() => document.querySelector('#pbox [data-a="diag"]'), null, { timeout: 60000 });
      const n0 = (await wk(p)).msg;
      await p.click('#pbox [data-a="diag"]');
      await p.waitForFunction((n0) => window.__wk.msg >= n0 + 30, n0, { timeout: 60000 });
    };
    {
      const { p, pageErrors } = await openWith(null);
      await p.setInputFiles("#fsub", earlier);
      await p.setInputFiles("#fvid", mp4Path);
      await untilDone(p);
      const result = await technicalText(p),
        w = await wk(p);
      ok(/^Constant offset \+2\.5/.test(result), "MP4 with Opus: diagnosis", result);
      ok(w.n >= 1 && w.msg > 100, "MP4 with Opus: the audio is decoded in the workers", `${w.n} workers, ${w.msg} blocks`);
      ok(pageErrors.length === 0, "MP4 with Opus: no JS errors", pageErrors.join("; "));
      await p.close();
    }
    for (const [failure, name] of [
      ["error", "workers that break"],
      ["throw", "workers that can't be created"],
      ["block", "workers that decode no blocks"],
    ]) {
      const { p, pageErrors } = await openWith(failure);
      await p.setInputFiles("#fsub", earlier);
      await p.setInputFiles("#fvid", mp4Path);
      await untilDone(p);
      const result = await technicalText(p);
      ok(/^Constant offset \+2\.5/.test(result), `MP4, ${name}: the same diagnosis, decoded in the page`, result);
      ok(pageErrors.length === 0, `MP4, ${name}: no JS errors`, pageErrors.join("; "));
      await p.close();
    }
    // The new video has different audio and different subtitles: if any block of the previous one leaked into its data, the
    // diagnosis would change.
    {
      const f = require("./synthetic-51.js")(dir, 900);
      const { p, pageErrors } = await openWith(null);
      await p.setInputFiles("#fsub", earlier);
      await p.setInputFiles("#fvid", mp4Path);
      await halfway(p);
      await p.setInputFiles("#fvid", f.wav);
      await p.setInputFiles("#fsub", f.srt);
      await untilDone(p);
      const result = await technicalText(p),
        w = await wk(p);
      ok(/^24 → 23\.976 fps and −0\.9/.test(result), "MP4, changing the video halfway: analyzes the new video", result);
      ok(w.end >= w.n && w.n >= 1, "MP4, changing the video halfway: the previous one's workers are terminated", `${w.n} created, ${w.end} terminated`);
      ok(pageErrors.length === 0, "MP4, changing the video halfway: no JS errors", pageErrors.join("; "));
      await p.close();
    }
    {
      const { p, pageErrors } = await openWith(null);
      await p.setInputFiles("#fsub", earlier);
      await p.setInputFiles("#fvid", mp4Path);
      await halfway(p);
      await p.setInputFiles("#fsub", later);
      // The previous analysis stops at its next measurement; then the box offers “Analyze” again.
      await p.waitForFunction(() => document.querySelector('#pbox [data-a="diag"]'), null, { timeout: 60000 });
      await untilDone(p);
      const result = await technicalText(p);
      ok(/^Constant offset −1\.5/.test(result), "MP4, changing the subtitles halfway: analyzes the new ones", result);
      ok(pageErrors.length === 0, "MP4, changing the subtitles halfway: no JS errors", pageErrors.join("; "));
      await p.close();
    }
  }
  // 5.1 with continuous music: speech only in the center channel, weaker than the music (as in a real movie).
  {
    const f = require("./synthetic-51.js")(dir, 900);
    const p = await browser.newPage({ locale: "en-US", viewport: { width: 1440, height: 900 } });
    const pageErrors = [];
    p.on("pageerror", (e) => pageErrors.push(e.message));
    await p.goto(PAGE);
    await p.setInputFiles("#fsub", f.srt);
    await p.setInputFiles("#fvid", f.wav);
    await untilDone(p);
    const result = await technicalText(p);
    ok(
      /^24 → 23\.976 fps and −0\.9/.test(result),
      "5.1 with music: diagnosis",
      result,
    );
    ok(
      pageErrors.length === 0,
      "5.1 with music: no JS errors",
      pageErrors.join("; "),
    );
    await p.close();
  }
  // With the suggestion on screen: Esc deselects before closing it, and removing the subtitles closes it without errors.
  {
    const srt = truth
      .map(([a, b], i) => `${i + 1}\n${ts(a - 2.5)} --> ${ts(b - 2.5)}\nLine ${i + 1}\n`)
      .join("\n");
    const srtPath = path.join(dir, "suggestion.srt");
    fs.writeFileSync(srtPath, srt);
    const p = await browser.newPage({ locale: "en-US", viewport: { width: 1280, height: 720 } });
    const pageErrors = [];
    p.on("pageerror", (e) => pageErrors.push(e.message));
    await p.goto(PAGE);
    await p.setInputFiles("#fsub", srtPath);
    await p.setInputFiles("#fvid", wavPath);
    await untilDone(p);
    await pressKey(p, "ArrowDown");
    const hasSelection = await p.evaluate(() => !!document.querySelector("#trk .cb.sel"));
    await p.keyboard.press("Escape");
    await p.waitForTimeout(200);
    const afterEsc = await p.evaluate(() => ({
      sel: !!document.querySelector("#trk .cb.sel"),
      dg: document.getElementById("pbox").dataset.dg,
    }));
    ok(
      hasSelection && !afterEsc.sel && afterEsc.dg === "res",
      "suggestion: Esc deselects first and the suggestion stays",
      JSON.stringify({ hasSelection, ...afterEsc }),
    );
    await p.click('button[aria-label="Remove subtitles"]');
    await p.waitForTimeout(600);
    const removed = await p.evaluate(() => ({
      fix: !!document.querySelector('#pbox [data-a="fix"]'),
      dg: document.getElementById("pbox").dataset.dg,
    }));
    ok(
      !removed.fix && removed.dg !== "res",
      "suggestion: removing the subtitles closes it",
      JSON.stringify(removed),
    );
    ok(
      pageErrors.length === 0,
      "suggestion: no JS errors on removing the subtitles",
      pageErrors.join("; "),
    );
    await p.close();
  }
  // After fixing: Ctrl+Z undoes the latest change first (a typo in Edit) and the box stays on “In sync”, with “Download”;
  // and undoing in Manual what was moved later doesn't lose the result on returning to Auto.
  {
    const srt = truth
      .map(([a, b], i) => `${i + 1}\n${ts(a - 2.5)} --> ${ts(b - 2.5)}\nLine ${i + 1}\n`)
      .join("\n");
    const srtPath = path.join(dir, "undo.srt");
    fs.writeFileSync(srtPath, srt);
    const p = await browser.newPage({ locale: "en-US", viewport: { width: 1280, height: 720 } });
    const pageErrors = [];
    p.on("pageerror", (e) => pageErrors.push(e.message));
    await p.goto(PAGE);
    await p.setInputFiles("#fsub", srtPath);
    await p.setInputFiles("#fvid", wavPath);
    await untilDone(p);
    const applyFix = async () => {
      await p.click('#pbox [data-a="fix"]');
      await p.waitForFunction(() => document.getElementById("pbox").dataset.dg === "ok" && !!document.querySelector('#pbox [data-a="dl"]') && !document.getElementById("pbox").classList.contains("fixing"), null, { timeout: 10000 });
    };
    const boxState = () => p.evaluate(() => ({ dg: document.getElementById("pbox").dataset.dg, dl: !!document.querySelector('#pbox [data-a="dl"]'), wm: document.querySelector(".sw-o[aria-checked=true]").dataset.wm, firstTime: build("srt").split("\n")[1], tx: build("srt").split("\n\n")[1]?.split("\n")[2] }));
    await applyFix();
    const before = await boxState();
    await pressKey(p, "ArrowDown");
    await pressKey(p, "e");
    await p.waitForTimeout(300);
    await p.focus("#guion .gl.sel .gtx");
    await p.keyboard.type("x");
    await p.keyboard.press("Escape");
    await pressKey(p, "e");
    await p.waitForTimeout(300);
    const hasTypo = await p.evaluate(() => build("srt").includes("xLine 1"));
    await pressKey(p, "Control+z");
    await p.waitForTimeout(400);
    const afterEsc = await boxState();
    ok(
      hasTypo && afterEsc.dg === "ok" && afterEsc.dl && afterEsc.wm === "auto" && afterEsc.firstTime === before.firstTime && !(await p.evaluate(() => build("srt").includes("xLine 1"))),
      "after fixing, Ctrl+Z undoes a typo first and the box stays on “In sync”, with “Download”",
      JSON.stringify({ hasTypo, before, afterEsc }),
    );
    await pressKey(p, "Control+z");
    await p.waitForTimeout(600);
    const shownAgain = await boxState();
    ok(shownAgain.dg === "res" && shownAgain.firstTime !== before.firstTime, "the next Ctrl+Z undoes the fix and the suggestion comes back", JSON.stringify(shownAgain));
    await applyFix();
    if (await p.locator("#trk .cb.sel").count()) await pressKey(p, "Escape");
    await pressKey(p, "Period");
    await p.waitForTimeout(300);
    const man = await boxState();
    await pressKey(p, "Control+z");
    await p.click('[data-wm="auto"]');
    await p.waitForTimeout(500);
    const back = await boxState();
    ok(
      man.wm === "man" && back.wm === "auto" && back.dg === "ok" && back.dl && back.firstTime === before.firstTime,
      "undoing in Manual what was moved after fixing doesn't lose “In sync” on returning to Auto",
      JSON.stringify({ man, back }),
    );
    // With “In sync”, period moves only the selected one, separately: the box stays and “Download” saves the fix plus the nudge.
    const list = () => p.evaluate(() => build("srt").trim().split(/\n\n+/).map((b) => b.split("\n")[1]));
    const l0 = await list();
    await pressKey(p, "ArrowDown");
    await pressKey(p, "Period");
    await p.waitForTimeout(300);
    const l1 = await list(), nudged = await boxState(), changed = l1.map((x, i) => (x !== l0[i] ? i : -1)).filter((i) => i >= 0);
    ok(
      changed.length === 1 && nudged.dg === "ok" && nudged.dl && nudged.wm === "auto",
      "with “In sync”, period moves only the selected one and the box keeps “Download”",
      JSON.stringify({ changed, nudged }),
    );
    await pressKey(p, "Control+z");
    await p.waitForTimeout(300);
    const undone = await boxState();
    ok(JSON.stringify(await list()) === JSON.stringify(l0) && undone.dg === "ok" && undone.dl, "Ctrl+Z removes the nudge and the box stays on “In sync”", JSON.stringify(undone));
    ok(pageErrors.length === 0, "undo after fixing: no JS errors", pageErrors.join("; "));
    await p.close();
  }
  // What screen readers hear with the suggestion is what is shown, and leaving Auto during the analysis cancels it.
  {
    const srt = truth
      .map(([a, b], i) => `${i + 1}\n${ts(a - 2.5)} --> ${ts(b - 2.5)}\nLine ${i + 1}\n`)
      .join("\n");
    const srtPath = path.join(dir, "announce.srt");
    fs.writeFileSync(srtPath, srt);
    const p = await browser.newPage({ locale: "en-US", viewport: { width: 1280, height: 720 } });
    const pageErrors = [];
    p.on("pageerror", (e) => pageErrors.push(e.message));
    await p.goto(PAGE);
    await p.setInputFiles("#fsub", srtPath);
    await p.setInputFiles("#fvid", wavPath);
    await untilDone(p);
    const an = await p.evaluate(() => ({ fig: document.querySelector("#pbox .fig")?.textContent.trim(), live: document.getElementById("dglive").textContent }));
    ok(!!an.fig && an.live.startsWith(an.fig + " · "), "suggestion: screen readers hear the same signed figure that is shown", JSON.stringify(an));
    await p.goto(PAGE);
    await p.setInputFiles("#fsub", srtPath);
    await p.setInputFiles("#fvid", wavPath);
    await p.waitForFunction(() => document.getElementById("pbox").dataset.dg === "work" || !!document.querySelector('#pbox [data-a="diag"]'), null, { timeout: 120000 });
    const b = await p.$('#pbox [data-a="diag"]');
    if (b) await b.click();
    await p.waitForFunction(() => document.getElementById("pbox").dataset.dg === "work", null, { timeout: 120000 });
    const op = await p.evaluate(() => getComputedStyle(document.querySelector("#pbox .tabrow")).pointerEvents);
    await p.click('[data-wm="man"]');
    await p.waitForTimeout(1500);
    const afterEsc = await p.evaluate(() => ({ dg: document.getElementById("pbox").dataset.dg, live: document.getElementById("dglive").textContent, m: document.querySelector(".sw-o[aria-checked=true]").dataset.wm }));
    ok(op !== "none" && afterEsc.m === "man" && afterEsc.dg !== "res" && afterEsc.dg !== "work", "while analyzing, choosing Manual with the mouse cancels the analysis", JSON.stringify({ op, ...afterEsc }));
    ok(pageErrors.length === 0, "announcing and canceling: no JS errors", pageErrors.join("; "));
    await p.close();
  }
  // Movies already in sync with weak speech: few sections give a clear peak, but their offsets agree.
  for (const [name, o, expected = /^In sync/, remove] of [
    ["weak speech, two clear sections", { speech: 0.3, noise: 0.3, silent: 0.4 }],
    // The first 10 min, with no speech to measure: the rest is in place, but it doesn't just say “In sync”.
    [
      "no speech at the start",
      { speech: 0, noise: 0.3, silent: 0, clear: [[620, 1800]] },
    ],
    ["weak speech, no clear section", { speech: 0.25, noise: 0.3, silent: 0.4 }],
    // A single clear section, at 0 s, and nothing else that agrees: there is no fix, but the little that was measured says they are in sync.
    [
      "a single clear section",
      { speech: 0.05, noise: 0.3, silent: 0.4, seed: 7, clear: [[300, 420]] },
      /^Looks in sync/,
    ],
    // Weak speech and subtitles missing a 45 s scene: no section shows the second level clearly;
    // it only shows up when adding the curves of consecutive sections.
    [
      "weak speech, a 45 s scene missing",
      { speech: 0.3, noise: 0.3, silent: 0.4 },
      /^Looks like a different cut · Missing scene ?≈45 s/,
      [800, 45],
    ],
  ]) {
    const f = require("./synthetic-weak.js")(dir, o);
    if (remove) {
      const [q0, d] = remove;
      const lines = fs
        .readFileSync(f.srt, "utf8")
        .trim()
        .split(/\n\n+/)
        .map((b) =>
          b
            .split("\n")[1]
            .split(" --> ")
            .map((t) => parse(t + " -->")[0]),
        )
        .filter(([x]) => !(x >= q0 && x < q0 + d))
        .map(([x, y]) => (x >= q0 ? [x - d, y - d] : [x, y]));
      fs.writeFileSync(
        f.srt,
        lines
          .map(([x, y], i) => `${i + 1}\n${ts(x)} --> ${ts(y)}\nLine\n`)
          .join("\n"),
      );
    }
    const p = await browser.newPage({ locale: "en-US", viewport: { width: 1440, height: 900 } });
    const pageErrors = [];
    p.on("pageerror", (e) => pageErrors.push(e.message));
    await p.goto(PAGE);
    await p.setInputFiles("#fsub", f.srt);
    await p.setInputFiles("#fvid", f.wav);
    await untilDone(p);
    const result = remove
      ? await p.evaluate(
          () =>
            document.querySelector("#pbox .fig")?.textContent +
            " · " +
            document.querySelector("#pbox .probs")?.innerText.replace(/\s+/g, " "),
        )
      : (await p.evaluate(() => document.getElementById("pbox").dataset.dg)) ===
          "nc"
        ? await p.evaluate(
            () =>
              document.querySelector("#pbox .fig")?.textContent +
              " · " +
              document.querySelector("#pbox .lab")?.textContent,
          )
        : await technicalText(p);
    ok(
      expected.test(result),
      remove
        ? `${name}: says it looks like a different cut and where`
        : `${name}: says they are in sync`,
      result,
    );
    if (/^In sync/.test(result))
      ok(
        (name === "no speech at the start"
          ? /^They were already in sync · not checked before \d+:\d\d$/
          : /^They were already in sync$/
        ).test(await p.textContent("#cl")) &&
          (await p
            .hover("#dgMeta")
            .then(() => p.locator("#dgTipx .tr").count())) >= 2,
        `${name}: the sections and the precision go in the tooltip, not in view`,
        await p.textContent("#cl"),
      );
    ok(
      pageErrors.length === 0,
      `${name}: no JS errors`,
      pageErrors.join("; "),
    );
    await p.close();
  }
  await browser.close();
  fs.rmSync(dir, { recursive: true, force: true });
  console.log(
    failures.length ? `\n${failures.length} failure(s)` : "\nAll good",
  );
  process.exit(failures.length ? 1 : 0);
})();

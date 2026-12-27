// How local fixes are applied, named and listed.
const { openPage } = require("./helpers.js");

module.exports = async (browser, ok) => {
  // A 2 min local offset in a 110 min movie moves less than 5% of the lines: the suggestion isn't taken as applied.
  {
    const { p, pageErrors } = await openPage(browser);
    const t = (s) => new Date(s * 1000).toISOString().slice(11, 23).replace(".", ",");
    const srt = Array.from({ length: 1300 }, (_, i) => `${i + 1}\n${t(60 + i * 5)} --> ${t(62 + i * 5)}\nLine ${i + 1}\n`).join("\n");
    await p.setInputFiles("#fsub", { name: "long.srt", mimeType: "text/plain", buffer: Buffer.from(srt) });
    await p.waitForTimeout(300);
    const r = await p.evaluate(() => {
      const R = { kind: "lin", S: 1, B: 0, loc: [{ i: 0, d: 0.4, t0: 2907, t1: 3069 }] }, P = dgTf(R), cur = { scale: 1, offset: 0 };
      return { allLines: dgSame(P, cur), withLocal: dgSameR(P, cur, R), applied: dgSameR(P, P, R) };
    });
    ok(r.allLines && !r.withLocal && r.applied, "a short local offset in a long movie isn't taken as applied, and once applied it is", JSON.stringify(r));
    ok(pageErrors.length === 0, "no JS errors (short local offset)", pageErrors.join("; "));
    await p.close();
  }

  // A local offset larger than the gap at its edge (the “Almost in sync” case, real lines 728–733: 72 ms between 730 and 731,
  // and a section that moves 0.3 s earlier from 731 on). The fix leaves no reversed points and no line on top of another: it trims the end of
  // the previous one to 2 frames (80 ms when the video's rate is unknown) before the next. And the mirror case, a section that moves later.
  {
    const { p, pageErrors } = await openPage(browser);
    const t = (s) => new Date(Math.round(s * 1000)).toISOString().slice(11, 23).replace(".", ",");
    const realLines = [
      [3058.019, 3059.85, "It's ringing."],
      [3065.225, 3067.159, "<i>- Yes. Is that yov?\n- Yes. Hello.</i>"],
      [3067.227, 3069.457, "<i>- What's up?\n- I want to meet, ,.</i>"],
      [3069.529, 3072.827, "The kind of person\nwe talked about,"],
      [3072.898, 3074.991, "<i>- Oh, yes. Correcf.\n- You were right.</i>"],
      [3075.067, 3077.535, "<i>- Tell me when and where.\n- Tomorrow. Let's have lunch at the \"Plaza\"</i>"],
    ];
    const L = [];
    for (let s = 2900; s < 3055; s += 4) L.push([s, s + 2.5, "Before " + s]);
    L.push(...realLines);
    for (let s = 3080; s < 3300; s += 4) L.push([s, s + 2.5, "After " + s]);
    const srt = L.map(([a, b, x], i) => `${i + 1}\n${t(a)} --> ${t(b)}\n${x}\n`).join("\n");
    await p.setInputFiles("#fsub", { name: "Almost in sync.srt", mimeType: "text/plain", buffer: Buffer.from(srt) });
    await p.waitForTimeout(300);
    const variant = (loc) =>
      p.evaluate((loc) => {
        // The downloaded times, in ms, and the text of each line.
        const wentDown = () => build("srt").trim().split(/\n\n+/).map((b) => {
          const l = b.split("\n"), m = (v) => { const [h, mi, r] = v.split(":"); return Math.round((+h * 3600 + +mi * 60 + parseFloat(r.replace(",", "."))) * 1000); }, [s, e] = l[1].split(" --> ").map(m);
          return { s, e, x: l.slice(2).join("\n") };
        });
        const R = { kind: "lin", S: 1, B: 0, loc: [loc] }, before = wentDown(), P = dgTf(R);
        const inOrder = P.pts.every((q, k) => !k || (q[0] > P.pts[k - 1][0] && q[1] > P.pts[k - 1][1]));
        setTf(P, "");
        const A = wentDown();
        const overlaps = A.filter((a, i) => i + 1 < A.length && before[i].e <= before[i + 1].s && a.e > A[i + 1].s).map((a) => a.x);
        const rec = A.map((a, i) => ({ txt: a.x.split("\n")[0], trimmed: a.e - a.s < before[i].e - before[i].s - 100, gap: i + 1 < A.length ? A[i + 1].s - a.e : null })).filter((r) => r.trimmed);
        const stateText = document.getElementById("state").textContent;
        undo();
        return { inOrder, trim: P.trim || [], overlaps, rec, stateText, undone: JSON.stringify(wentDown()) === JSON.stringify(before), min: Math.min(...A.map((a) => a.e - a.s)) };
      }, loc);
    // Earlier: from 51:09,529 (731) to 52:59,5; 730 stays in place and its end is trimmed.
    const a = await variant({ i: 0, d: -0.3, o0: 3069.457, t0: 3069.529, t1: 3178.5, o1: 3180 });
    ok(a.inOrder, "a local offset that moves earlier by more than the gap keeps the points in order, in the file and on screen", JSON.stringify(a));
    ok(a.overlaps.length === 0 && a.rec.length === 1 && /What's up/.test(a.rec[0].txt) && a.rec[0].gap === 80 && a.stateText.indexOf("aparte") < 0,
      "in the download, the previous line ends 80 ms before the shifted one, with no overlaps and not counted as moved separately", JSON.stringify(a));
    ok(a.undone && a.trim.length === 1, "undoing puts everything back as it was", JSON.stringify(a));
    // Later: a section that ends at 730 moves 0.3 s later; 731 stays in place, and 730 is the one trimmed.
    const b = await variant({ i: 0, d: 0.3, o0: 2934.5, t0: 2936, t1: 3069.457, o1: 3069.529 });
    ok(b.inOrder && b.overlaps.length === 0 && b.rec.length === 1 && /What's up/.test(b.rec[0].txt) && b.rec[0].gap === 80 && b.undone,
      "a local offset that moves later by more than the gap: points in order; in the download, the last shifted line trimmed and no overlaps; undo", JSON.stringify(b));
    // Earlier by more than the whole previous line: the points stay in order and no line is squashed.
    const c = await variant({ i: 0, d: -2.5, o0: 3069.457, t0: 3069.529, t1: 3178.5, o1: 3180 });
    ok(c.inOrder && c.min >= 500 && c.undone, "a local offset longer than the previous line leaves no reversed points or squashed lines", JSON.stringify(c));
    // What the box says after fixing: the trim, by its name.
    const txt = await p.evaluate(async () => {
      const R = { kind: "lin", S: 1, B: 0, loc: [{ i: 0, d: -0.3, o0: 3069.457, t0: 3069.529, t1: 3178.5, o1: 3180 }] };
      setTf(dgTf(R), "");
      dgSuccess(true, R, "");
      await new Promise((r) => setTimeout(r, 1800));
      return { cl: document.getElementById("cl")?.textContent, live: document.getElementById("dglive").textContent };
    });
    ok(txt.cl === "Fixed · 1 local offset · 1 end trimmed" && /1 end trimmed/.test(txt.live), "after fixing, the box mentions the trimmed end", JSON.stringify(txt));
    ok(pageErrors.length === 0, "no JS errors (local offset larger than the gap)", pageErrors.join("; "));
    await p.close();
  }

  // What was fixed separately, in movie order: how each fix is named and its summary under “In sync”.
  {
    const { p, pageErrors } = await openPage(browser);
    const r = await p.evaluate(() => {
      const R = {
        kind: "pw",
        cuts: [
          { from: 1802, to: 1803.2, jump: -1.2 },
          { from: 600, to: 760, jump: 0.9 },
        ],
        loc: [{ i: 3, d: 0.5, t0: 1573, t1: 1805 }],
      };
      const F = dgFixes(R);
      return { inOrder: F.map((f) => f.k).join(","), txt: F.map(fixTxt), sum: fixSum(F), single: fixSum(dgFixes({ cuts: [], loc: R.loc })), otherCut: dgFixes({ ...R, ver: {} }).length };
    });
    ok(
      r.inOrder === "cut,loc,cut" &&
        r.txt[0] === "Timing jump 1 · between 10:00 and 12:40 · +0.9 s" &&
        r.txt[1] === "Local offset · 26:13–30:05 · +0.5 s" &&
        r.txt[2] === "Timing jump 2 · from 30:03 · −1.2 s" &&
        r.sum === "1 local offset and 2 timing jumps" &&
        r.single === "1 local offset" &&
        r.otherCut === 0,
      "separate fixes go in movie order, with their name and summary; a different cut doesn't count them",
      JSON.stringify(r),
    );
    ok(pageErrors.length === 0, "no JS errors (fixes)", pageErrors.join("; "));
    await p.close();
  }
};

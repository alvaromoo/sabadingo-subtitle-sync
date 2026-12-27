// Edit on desktop: texts, times, split and merge, search, and overlapping or formatted subtitles.
const fs = require("fs");
const os = require("os");
const path = require("path");
const { openPage, subs, ms, subCount, selectSub } = require("./helpers.js");

module.exports = async (browser, ok) => {
  // Basic shortcuts and Edit: only the content, never the timing.
  {
    const { p, pageErrors } = await openPage(browser, { width: 1440, height: 900 });
    const isEditing = () =>
      p.evaluate(() =>
        document.getElementById("work").classList.contains("editing"),
      );
    const allTimes = async () => (await subs(p)).map((f) => f.s + f.e).join("|");
    await p.mouse.click(5, 5);
    await p.keyboard.press("Shift+Slash");
    ok(await p.isVisible("#keyhelp"), "“?” opens the shortcuts help");
    await p.keyboard.press("Escape");
    await p.dblclick("#trk .cb >> nth=0");
    ok(!(await isEditing()), "outside Edit, a double-click doesn't change mode");
    ok(!(await p.isVisible("#guion")) && (await p.locator("#guion .gl").count()) === 0, "outside Edit there is no subtitle list");
    await p.mouse.click(5, 5);
    await p.keyboard.press("e");
    ok(await isEditing(), "E enters Edit");
    ok(
      (await p.textContent('[data-wm="edit"]')).includes("Edit") &&
        !(await p.isVisible("#edHead")) &&
        !(await p.isVisible("#edDone")),
      "the mode is called “Edit”, with no repeated “Editing” or “Done”",
    );
    ok(
      !(await p.isVisible("#reset")) && !(await p.isVisible("#state")),
      "in Edit the footer has neither “Reset timing” nor the timing status",
    );
    ok(await p.locator("#edS").count() === 0, "Edit has no time fields");
    const t0 = await allTimes();
    await p.click('#guion .gl[data-i="2"]');
    await p.mouse.click(5, 5);
    for (const k of ["i", "o", "a", "d"]) await p.keyboard.press(k);
    ok((await allTimes()) === t0, "in Edit, I, O, A and D don't touch the timing");
    ok(await isEditing(), "D doesn't leave Edit");
    await p.$eval("#tlw", (e) => e.scrollIntoView({ block: "center" }));
    const b = await p.$eval('#trk .cb[data-i="3"]', (e) => {
      const r = e.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    });
    await p.mouse.move(b.x, b.y);
    await p.mouse.down();
    await p.mouse.move(b.x + 80, b.y, { steps: 5 });
    await p.mouse.up();
    ok((await allTimes()) === t0, "in Edit, dragging a block that isn't selected doesn't move it");
    ok(await p.locator('#guion .gl.sel[data-i="2"] .gtx').isVisible(), "the selected subtitle is typed in its card, in the list");
    await p.fill('#guion .gl[data-i="2"] .gtx', "We have been here for three hours.");
    await p.locator('#guion .gl[data-i="2"] .gtx').blur();
    ok(/1/.test(await p.textContent("#edCount")), "changing the text counts one change", await p.textContent("#edCount"));
    ok((await p.textContent("#edTabN")) === "1" && (await p.textContent("#gCh")) === "1 changed", "the Edit tab and “1 changed” count the same thing: changed subtitles", await p.textContent("#edTabN"));
    ok(
      (await p.textContent('#trk .cb[data-i="2"]')).includes("been here"),
      "the timeline block has the new text",
    );
    ok(await p.isVisible("#dlMan"), "Edit allows downloading");
    const n0 = await subCount(p);
    await p.click("#edAdd");
    ok((await subCount(p)) === n0 + 1, "“+ Add” with a subtitle selected adds one");
    ok(
      (await p.inputValue('#guion .gl.sel[data-i="3"] .gtx')) === "New subtitle" &&
        (await p.evaluate(() => document.activeElement.classList.contains("gtx"))),
      "the new subtitle goes right after it, ready to type",
    );
    await p.click('#guion .gl.sel[data-i="3"] [data-ga="del"]');
    ok((await subCount(p)) === n0, "the card's trash can removes the subtitle");
    await p.fill("#frQ", "PLATFORM");
    ok(
      /(^|\D)of 1$|^1$/.test(await p.textContent("#gPos")) && (await p.locator("#guion .gl[data-i] mark, #guion .gl.sel .gk").count()) === 1,
      "search is case-insensitive: the list keeps the match, highlighted, and the field says how many there are",
      await p.textContent("#gPos"),
    );
    await p.click("#gRepT");
    ok((await p.isVisible("#frR")) && (await p.textContent("#frAll")) === "Replace all 1", "⇄ opens “Replace with”, and the button says how many it replaces", await p.textContent("#frAll"));
    await p.fill("#frR", "bench");
    await p.press("#frR", "Enter");
    ok(
      !(await subs(p)).some((f) => f.x.includes("sleeping on a bench")) &&
        /platform/i.test(await p.evaluate(() => document.querySelector("#guion .gl.sel .gtx")?.value || "")) &&
        (await p.textContent("#gPos")) === "1 of 1",
      "Enter in “Replace with” goes to the subtitle that contains it, without replacing",
    );
    await p.click("#frAll");
    ok(
      (await subs(p)).some((f) => f.x.includes("sleeping on a bench")),
      "“Replace all N” replaces in every subtitle",
    );
    await p.fill("#frQ", "zzzz");
    ok((await p.textContent("#gPos")) === "No results", "it says so when there is none");
    await p.fill("#frQ", "");
    ok((await allTimes()) === t0, "and none of this moves the timing");
    ok(
      /^\d+$/.test(await p.textContent("#edTabN")) && (await p.textContent("#gCh")) === `${await p.textContent("#edTabN")} changed`,
      "the Edit tab counts the changed subtitles, like “N changed”",
      `${await p.textContent("#edTabN")} · ${await p.textContent("#gCh")}`,
    );
    ok(
      await p.evaluate(() => !!document.querySelector(".foot2 #edDrop:not([hidden])")),
      "“Discard changes” is in the footer, next to “Download”",
    );
    await p.click('[data-wm="man"]');
    ok(!(await isEditing()), "pressing Manual leaves Edit");
    ok(pageErrors.length === 0, "no JS errors (edit)", pageErrors.join("; "));
    await p.close();
  }

  // Discarding the changes made in Edit, and recovering them with Ctrl+Z.
  {
    const { p, pageErrors } = await openPage(browser, { width: 1440, height: 900 });
    const subText = async () => (await subs(p))[2].x;
    const before = await subText();
    await p.mouse.click(5, 5);
    await p.keyboard.press("e");
    ok(
      !(await p.isVisible("#edDrop")),
      "“Discard changes” hidden with no changes",
    );
    await p.click('#guion .gl[data-i="2"]');
    await p.fill("#guion .gl.sel .gtx", "Something else.");
    await p.locator("#guion .gl.sel .gtx").blur();
    await p.click('#guion .gl[data-i="4"]');
    const edited = await subText();
    ok(edited !== before, "the card's text changes the subtitle", `${before} → ${edited}`);
    ok(
      await p.evaluate(() =>
        document.querySelector('#guion .gl[data-i="2"]').classList.contains("ed") && !!document.querySelector('#trk .cb.ed[data-i="2"]'),
      ),
      "the edited subtitle is marked, in the list and on its block",
    );
    await p.click("#edDrop");
    ok((await subText()) === before, "“Discard changes” goes back to how things were on entering");
    ok(
      !(await p.evaluate(() =>
        document.getElementById("work").classList.contains("editing"),
      )),
      "and leaves Edit",
    );
    await p.mouse.click(5, 5);
    await p.keyboard.press("Control+z");
    ok((await subText()) === edited, "Ctrl+Z recovers what was discarded");
    await p.click("#opts");
    ok(await p.isVisible("#copy"), "“Copy to clipboard” is in ⚙");
    ok(
      pageErrors.length === 0,
      "no JS errors (discard)",
      pageErrors.join("; "),
    );
    await p.close();
  }

  // Split and merge: the times on screen don't change, not even with “Just this” and “From here”, and the list isn't reordered.
  {
    const { p, pageErrors } = await openPage(browser, { width: 1440, height: 900 });
    const ms = (s) => { const m = /(\d+):(\d+):(\d+),(\d+)/.exec(s); return ((+m[1] * 60 + +m[2]) * 60 + +m[3]) * 1000 + +m[4]; };
    const rows = () => subs(p);
    const setField = async (field, d) => {
      const v = ms(await p.inputValue(field)) + d;
      const f = (n) => String(n).padStart(2, "0");
      await p.fill(field, `${f(Math.floor(v / 3600000))}:${f(Math.floor(v / 60000) % 60)}:${f(Math.floor(v / 1000) % 60)},${String(v % 1000).padStart(3, "0")}`);
      await p.press(field, "Enter");
    };
    // In Manual: subtitle 3 moved separately (start and end) and a “From here” jump at 5.
    await p.click('[data-wm="man"]');
    await selectSub(p, 2);
    await p.click('[data-sc="one"]');
    await setField("#lnS", 300);
    await setField("#lnE", 500);
    await selectSub(p, 4);
    await p.click('[data-sc="from"]');
    await setField("#lnS", 200);
    const stateBefore = await p.textContent("#state");
    ok(/moved separately/.test(stateBefore) && /section moved/.test(stateBefore), "setup: one subtitle moved separately and one section moved", stateBefore);
    const f0 = await rows();
    await p.mouse.click(5, 5);
    await p.keyboard.press("e");
    await p.click('#guion .gl[data-i="2"]');
    const tx = f0[2].x, nl = tx.indexOf("\n");
    ok(nl > 0, "subtitle 3 of the sample has two lines", tx);
    // Splitting at the cursor, with Ctrl+Enter from the card's text.
    await p.click('#guion .gl[data-i="2"] .gtx');
    await p.$eval('#guion .gl[data-i="2"] .gtx', (e, n) => e.setSelectionRange(n, n), nl);
    await p.keyboard.press("Control+Enter");
    let f1 = await rows();
    ok(f1.length === f0.length + 1, "Ctrl+Enter splits the subtitle in two");
    ok(f1[2].x === tx.slice(0, nl) && f1[3].x === tx.slice(nl + 1), "the text is split at the cursor", `${f1[2].x} / ${f1[3].x}`);
    ok(f1[2].s === f0[2].s && f1[3].e === f0[2].e && f1[2].e === f1[3].s, "the two halves take the same time on screen as the subtitle, with no gap", `${f1[2].s}–${f1[2].e} · ${f1[3].s}–${f1[3].e}`);
    ok(
      JSON.stringify(f1.slice(4).map((f) => f.s + f.e)) === JSON.stringify(f0.slice(3).map((f) => f.s + f.e)) &&
        JSON.stringify(f1.slice(0, 2)) === JSON.stringify(f0.slice(0, 2)),
      "splitting doesn't move any other subtitle, nor those of the jump",
    );
    ok(
      await p.evaluate(() => document.activeElement === document.querySelector('#guion .gl.sel[data-i="3"] .gtx')),
      "after splitting at the cursor, typing continues in the second half",
    );
    ok(
      await p.evaluate(() => ["2", "3"].every((i) => document.querySelector(`#guion .gl[data-i="${i}"]`).classList.contains("ed"))),
      "both halves are marked as edited",
    );
    // Merging with U brings the subtitle back as it was. The wait keeps the click from counting as a double-click, which goes to the text.
    await p.waitForTimeout(450);
    await p.click('#guion .gl[data-i="2"]');
    await p.mouse.click(5, 5);
    await p.keyboard.press("u");
    let f2 = await rows();
    ok(JSON.stringify(f2) === JSON.stringify(f0), "U merges with the next one: splitting and merging leaves times and text as they were");
    ok((await p.textContent("#state")) === stateBefore, "and the timing changes are still the same", await p.textContent("#state"));
    await p.keyboard.press("Control+z");
    const fz = await rows();
    ok(fz.length === f0.length + 1, "Ctrl+Z undoes the merge", `${fz.length} · ${await p.evaluate(() => document.activeElement.tagName + "." + document.activeElement.className)} · ${await p.textContent("#toast")}`);
    await p.keyboard.press("Control+z");
    ok(JSON.stringify(await rows()) === JSON.stringify(f0), "and once more, the split");
    // Merging two with “From here” on the second: the merged one ends where the second one did.
    await p.click('#guion .gl[data-i="3"]');
    await p.click('#guion .gl.sel[data-i="3"] [data-ga="join"]');
    f2 = await rows();
    ok(f2.length === f0.length - 1 && f2[3].s === f0[3].s && f2[3].e === f0[4].e, "“Merge ↓” joins the selected one and the next, from the start of one to the end of the other", `${f2[3].s}–${f2[3].e}`);
    ok(f2[3].x === f0[3].x + "\n" + f0[4].x, "the merged texts go on two lines", f2[3].x);
    ok(JSON.stringify(f2.slice(4).map((f) => f.s + f.e)) === JSON.stringify(f0.slice(5).map((f) => f.s + f.e)), "merging doesn't move the ones after it: the jump stays in place");
    // Splitting at the playhead, with the card's button.
    const j = f2.reduce((b, f, i) => (ms(f.e) - ms(f.s) > ms(f2[b].e) - ms(f2[b].s) ? i : b), 0);
    await p.waitForTimeout(450);
    await p.click(`#guion .gl[data-i="${j}"] .gn`);
    // If j was already selected, clicking its card enters its text, and focus arrives in a setTimeout: wait for it, so that the click outside takes it away and the arrows move the playhead and not the text cursor.
    await p.evaluate(() => new Promise((r) => setTimeout(r, 0)));
    await p.mouse.click(5, 5);
    for (let k = 0; k < 20; k++) await p.keyboard.press("ArrowRight");
    const playhead = await p.textContent("#tc");
    const inside = ms(playhead) - ms(f2[j].s) >= 300 && ms(f2[j].e) - ms(playhead) >= 300;
    await p.click('#guion .gl.sel [data-ga="split"]');
    const f3 = await rows();
    ok(inside && f3.length === f2.length + 1 && f3[j].e === playhead && f3[j + 1].s === playhead, "“Split” cuts at the playhead if it falls inside", `${playhead} · ${f3[j].e}`);
    ok(f3[j].x + " " + f3[j + 1].x === f2[j].x.replace(/\n/g, " ") || f3[j].x + "\n" + f3[j + 1].x === f2[j].x, "with no cursor, the text is split at a space or the line break", `${f3[j].x} / ${f3[j + 1].x}`);
    // The last one has nothing to merge with.
    const u = f3.length - 1;
    await p.waitForTimeout(450);
    await p.click(`#guion .gl[data-i="${u}"]`);
    ok(
      await p.isDisabled(`#guion .gl.sel[data-i="${u}"] [data-ga="join"]`),
      "on the last subtitle, “Merge ↓” is disabled but still there",
    );
    const fourButtons = await p.$$eval(`#guion .gl.sel[data-i="${u}"] .ga button`, (b) => b.map((x) => x.textContent.trim() || x.getAttribute("aria-label")).join("|"));
    ok(fourButtons === `Split|Merge ↓|Delete subtitle ${u + 1}`, "the card has its three buttons", fourButtons);
    // Outside Edit, neither Ctrl+Enter nor U do anything.
    await p.click('[data-wm="man"]');
    await selectSub(p, 2);
    await p.mouse.click(5, 5);
    const f4 = await rows();
    await p.keyboard.press("Control+Enter");
    await p.keyboard.press("u");
    ok(JSON.stringify(await rows()) === JSON.stringify(f4), "outside Edit, Ctrl+Enter and U neither split nor merge");
    ok(pageErrors.length === 0, "no JS errors (split and merge)", pageErrors.join("; "));
    await p.close();
  }

  // Splitting next to an overlapping subtitle: the second half doesn't go past the next one and the list isn't reordered.
  {
    const { p, pageErrors } = await openPage(browser, { width: 1440, height: 900 });
    const srt = "1\n00:00:01,000 --> 00:00:05,000\nOne two three four\n\n2\n00:00:02,000 --> 00:00:03,000\nOther\n\n3\n00:00:06,000 --> 00:00:07,000\nLast\n";
    await p.setInputFiles("#fsub", { name: "overlap.srt", mimeType: "application/x-subrip", buffer: Buffer.from(srt) });
    await p.waitForTimeout(300);
    await p.mouse.click(5, 5);
    await p.keyboard.press("e");
    await p.click('#guion .gl[data-i="0"]');
    await p.click('#guion .gl.sel [data-ga="split"]');
    const r = (await subs(p)).map((f) => f.x);
    ok(JSON.stringify(r) === JSON.stringify(["One two", "three four", "Other", "Last"]), "with an overlap, the halves stay before the overlapping one", r.join(" | "));
    const t0 = (await subs(p)).flatMap((f) => [f.s, f.e]);
    ok(t0[0] === "00:00:01,000" && t0[1] === t0[2] && t0[3] === "00:00:05,000", "and on screen they still go from 1 to 5 s", t0.join(" "));
    ok(pageErrors.length === 0, "no JS errors (split with overlap)", pageErrors.join("; "));
    await p.close();
  }

  // Edit is the subtitle list, on desktop: the card and its buttons, full rows, “N changed”, search, the keyboard, following and what it borrows from Manual.
  {
    const { p, pageErrors } = await openPage(browser, { width: 1280, height: 720 });
    const selIdx = () => p.evaluate(() => { const r = document.querySelector("#guion .gl.sel"); return r ? +r.dataset.i : -1; });
    const inText = () => p.evaluate(() => !!document.activeElement?.classList.contains("gtx"));
    const isEditing = () => p.evaluate(() => document.querySelector(".sw-o[aria-checked=true]").dataset.wm === "edit");
    const boxOf = (s) => p.evaluate((s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { t: r.top, b: r.bottom }; }, s);
    const inView = (s) => p.evaluate((s) => { const e = document.querySelector(s), g = document.getElementById("guion").getBoundingClientRect(); if (!e) return false; const r = e.getBoundingClientRect(); return r.top >= g.top - 1 && r.bottom <= g.bottom + 1; }, s);
    const st = () => p.evaluate(() => { const G = document.getElementById("guion"), s = G.querySelector(".gl.sel"); return { cur: lTarget(), sel: s ? +s.dataset.i : -1, scroll: G.scrollTop }; });
    ok(await p.evaluate(() => !document.querySelector(".band, #rows, #lbox, #edTx, #edN, #count")), "the old bottom list no longer exists");
    ok(await p.evaluate(() => document.documentElement.scrollHeight <= innerHeight + 1), "outside Edit the page is one screen");
    await selectSub(p, 5);
    await p.evaluate(() => document.activeElement && document.activeElement.blur());
    await p.keyboard.press("e");
    await p.waitForTimeout(300);
    ok(await p.evaluate(() => document.activeElement.id === "guion"), "on entering with E, focus goes to the list: ↑ ↓ select without touching anything first", await p.evaluate(() => document.activeElement.id || document.activeElement.className));
    ok((await selIdx()) === 5 && (await inView("#guion .gl.sel")), "the one selected in Manual is the open card in the list, fully visible");
    ok(await p.evaluate(() => document.documentElement.scrollHeight <= innerHeight + 1 && scrollY === 0), "the page neither grows nor moves on entering Edit");
    const buttons = await p.evaluate(() => [...document.querySelectorAll("#guion .gl.sel .ga button:not(.sr)")].map((b) => b.textContent.trim() || b.getAttribute("aria-label")).join("|"));
    ok(buttons === "Split|Merge ↓|Delete subtitle 6", "the card has “Split”, “Merge ↓” and the trash can", buttons);
    ok(await p.evaluate(() => { const f = document.querySelector("#guion .gl.sel"); return /\d\d:\d\d:\d\d,\d{3}/.test(f.querySelector(".gm").textContent) && !document.querySelector("#guion .gl:not(.sel) .gm"); }), "the exact times are only in the card");
    // Rows are never cut off.
    const allRowsFull = () => p.evaluate(() => [...document.querySelectorAll("#guion .gl:not(.sel) .gt")].every((t) => getComputedStyle(t).textOverflow !== "ellipsis" && t.scrollHeight <= t.clientHeight + 1 && t.scrollWidth <= t.clientWidth + 1));
    ok(await allRowsFull(), "1280×720: no row of the list is cut off");
    await p.setViewportSize({ width: 1024, height: 768 });
    await p.waitForTimeout(250);
    ok(await allRowsFull(), "1024×768: no row of the list is cut off");
    await p.setViewportSize({ width: 1280, height: 720 });
    await p.waitForTimeout(250);
    // At the start of the list, folding the card above doesn't make the clicked row jump.
    await p.click('#guion .gl[data-i="1"] .gt');
    await p.waitForTimeout(250);
    await p.evaluate(() => { document.getElementById("guion").scrollTop = 0; });
    await p.waitForTimeout(200);
    const f0 = await boxOf('#guion .gl[data-i="4"]');
    await p.click('#guion .gl[data-i="4"] .gt');
    await p.waitForTimeout(300);
    const f1 = await boxOf('#guion .gl[data-i="4"]');
    ok((await selIdx()) === 4 && Math.abs(f1.t - f0.t) <= 2, "at the start of the list, the clicked row stays under the pointer", `${f0.t} → ${f1.t}`);
    await p.dblclick('#guion .gl[data-i="2"] .gt');
    await p.waitForTimeout(250);
    ok((await selIdx()) === 2 && (await inText()), "double-click on a row: to the text of its card");
    await p.keyboard.press("End");
    await p.keyboard.type(" Oops.");
    await p.keyboard.press("Tab");
    await p.waitForTimeout(200);
    ok(await p.evaluate(() => document.querySelector('#guion .gl[data-i="2"]').classList.contains("ed")), "the changed one has the amber rule");
    ok(/^Was: /.test((await p.textContent('#guion .gl[data-i="2"] .gwas')) || ""), "the changed one's card says “Was: …”");
    ok(await p.evaluate(() => !!document.querySelector('#trk .cb.ed[data-i="2"]')), "the changed block has the amber strip on the timeline");
    const n0 = await p.locator("#guion .gl[data-i]").count();
    await p.click('#guion .gl[data-i="5"] .gt');
    await p.waitForTimeout(200);
    await p.click('#guion .gl.sel [data-ga="del"]');
    await p.waitForTimeout(250);
    const n1 = await p.locator("#guion .gl[data-i]").count();
    await p.evaluate(() => document.activeElement && document.activeElement.blur());
    await p.keyboard.press("Control+z");
    await p.waitForTimeout(300);
    ok(n1 === n0 - 1 && (await p.locator("#guion .gl[data-i]").count()) === n0, "Ctrl+Z after deleting brings the subtitle back and the list is rebuilt", `${n0} → ${n1}`);
    await p.click("#gCh");
    await p.waitForTimeout(200);
    ok(await p.evaluate(() => { const r = [...document.querySelectorAll("#guion .gl")]; return r.length >= 1 && r.every((x) => /\b(ed|sel|gone)\b/.test(x.className)); }), "“1 changed” leaves only the changed and the selected ones in the list");
    ok(await p.evaluate(() => [...document.querySelectorAll("#guion .gwas")].some((w) => /Was: /.test(w.textContent))), "with their previous text");
    await p.click("#gCh");
    await p.waitForTimeout(200);
    ok((await p.locator("#guion .gl[data-i]").count()) === n0, "another click on “1 changed” goes back to the whole list");
    // Search filters and highlights; Enter and Shift+Enter go through the matches; the matching card says so.
    await p.click("#frQ");
    await p.keyboard.type("the");
    await p.waitForTimeout(200);
    const N = +((await p.textContent("#gPos")).match(/(\d+)$/) || [0, 0])[1];
    const filtered = await p.evaluate(() => [...document.querySelectorAll("#guion .gl[data-i]")].map((r) => (r.querySelector("mark, .gk") ? 1 : 0)));
    ok(N >= 2 && filtered.filter(Boolean).length === N && filtered.length <= N + 1, `search filters the list: ${filtered.length} rows and ${N} with “the”, highlighted`);
    await p.keyboard.press("Enter");
    await p.waitForTimeout(150);
    const q1 = await p.textContent("#gPos");
    await p.keyboard.press("Enter");
    await p.waitForTimeout(150);
    const q2 = await p.textContent("#gPos");
    await p.keyboard.press("Shift+Enter");
    await p.waitForTimeout(150);
    const q3 = await p.textContent("#gPos");
    const endsWithTotal = (q) => q.endsWith(` of ${N}`);
    ok(endsWithTotal(q1) && endsWithTotal(q2) && q2 !== q1 && q3 === q1, "Enter and Shift+Enter go through the matches", `${q1} → ${q2} → ${q3}`);
    ok(/match/.test((await p.textContent("#guion .gl.sel .gm")) || "") && (await p.locator("#guion .gl.sel .gk").count()) === 1, "the matching card says so: “· match”");
    await p.click("#gNext");
    await p.waitForTimeout(150);
    ok((await p.textContent("#gPos")) === q2, "the field's ↓ arrow is “Next”");
    await p.click("#gPrev");
    await p.waitForTimeout(150);
    ok((await p.textContent("#gPos")) === q1, "and ↑, “Previous”");
    await p.click("#frQ");
    await p.keyboard.press("Escape");
    await p.waitForTimeout(150);
    ok((await p.inputValue("#frQ")) === "" && (await p.locator("#guion .gl[data-i]").count()) === n0 && (await p.isHidden("#gRep")), "Esc in the search field clears it and the whole list comes back");
    // The keyboard in the list.
    await p.click('#guion .gl[data-i="8"] .gt');
    await p.waitForTimeout(150);
    await p.click('#guion .gl[data-i="9"] .gt');
    await p.waitForTimeout(150);
    await p.focus("#guion");
    await p.keyboard.press("ArrowDown");
    await p.waitForTimeout(200);
    ok((await selIdx()) === 10 && (await inView("#guion .gl.sel")), "↓ in the list selects the next one and its card is visible");
    await p.keyboard.press("ArrowUp");
    await p.keyboard.press("ArrowUp");
    await p.waitForTimeout(200);
    ok((await selIdx()) === 8, "↑ selects the previous one");
    await p.keyboard.press("Enter");
    await p.waitForTimeout(150);
    ok(await inText(), "Enter: to the card's text");
    await p.keyboard.press("Escape");
    await p.waitForTimeout(150);
    ok(!(await inText()) && (await selIdx()) === 8, "Esc leaves the text and the card stays open");
    await p.keyboard.press("F2");
    await p.waitForTimeout(150);
    ok(await inText(), "F2: to the card's text");
    await p.keyboard.press("Alt+ArrowDown");
    await p.waitForTimeout(250);
    ok((await selIdx()) === 9 && (await inText()), "Alt+↓ from the text goes to the next one, with the cursor in its text");
    await p.keyboard.press("Escape");
    await p.keyboard.press("Escape");
    await p.waitForTimeout(200);
    ok((await selIdx()) === -1 && (await isEditing()), "another Esc drops the selection: no card is left");
    await p.keyboard.press("Escape");
    await p.waitForTimeout(250);
    ok(!(await isEditing()), "one more Esc leaves Edit");
    // While searching, ↑ ↓ go through what is visible.
    await p.keyboard.press("e");
    await p.waitForTimeout(250);
    await p.click("#frQ");
    await p.keyboard.type("the");
    await p.keyboard.press("Enter");
    await p.waitForTimeout(200);
    await p.focus("#guion");
    const vis = await p.evaluate(() => [...document.querySelectorAll("#guion .gl[data-i]")].map((r) => +r.dataset.i));
    const s0 = await selIdx();
    await p.keyboard.press("ArrowDown");
    await p.waitForTimeout(200);
    const s1 = await selIdx();
    ok(vis.indexOf(s1) === vis.indexOf(s0) + 1 && s1 !== s0 + 1, `searching for “the”, ↓ goes to the next visible row (${s0 + 1} → ${s1 + 1})`);
    await p.fill("#frQ", "");
    await p.waitForTimeout(150);
    // Following: only during playback, still while typing and for 4 s after scrolling by hand.
    await p.click('#guion .gl[data-i="1"] .gt');
    await p.waitForTimeout(200);
    await p.focus("#guion");
    await p.evaluate(() => { document.getElementById("guion").scrollTop = 0; });
    await p.waitForTimeout(4300);
    const a0 = await st(), s5 = await subs(p);
    await p.evaluate(() => play(4));
    await p.waitForTimeout(5000);
    const a = await st();
    ok(a.cur >= a0.cur + 2 && a.scroll > a0.scroll && (await inView(`#guion .gl[data-i="${a.cur}"]`)), `during playback, the list follows the current line (playing ${a.cur + 1}, ${Math.round(a.scroll - a0.scroll)} px)`);
    ok(a.sel === 1, "the selection doesn't change during playback");
    // While typing, and with a run of consecutive lines playing.
    await p.evaluate((t) => { document.querySelector("#guion .gl.sel .gtx").focus({ preventScroll: true }); seek(t); }, ms(s5[5].s) - 300);
    await p.waitForTimeout(200);
    const b0 = await st();
    await p.waitForTimeout(4000);
    const b1 = await st();
    ok(b1.cur > b0.cur && Math.abs(b1.scroll - b0.scroll) < 1, `with the cursor in the card, the list doesn't move (playing from ${b0.cur + 1} to ${b1.cur + 1})`);
    const pill = await p.evaluate(() => { const r = gRowEl(lTarget()), g = gView(), q = r && r.getBoundingClientRect(); return { see: !!(q && q.bottom > g.t && q.top < g.b), shown: !document.getElementById("gNow").hidden }; });
    ok(pill.shown === !pill.see, "“Go to the current subtitle” appears when the current line isn't visible", JSON.stringify(pill));
    await p.evaluate((t) => { document.activeElement.blur(); seek(t); }, ms(s5[9].s) - 300);
    await p.waitForTimeout(1200);
    const c1 = await st();
    ok(c1.scroll > b1.scroll + 1, "on leaving the text, it follows again");
    await p.waitForTimeout(600);
    await p.evaluate(() => { const G = document.getElementById("guion"); G.scrollTop = 0; G.dispatchEvent(new Event("scroll")); });
    await p.waitForTimeout(100);
    const d0 = await st();
    await p.waitForTimeout(3000);
    const d1 = await st();
    ok(d1.scroll === d0.scroll, "after scrolling by hand, it stays still", `${JSON.stringify(c1)} ${JSON.stringify(d0)} ${JSON.stringify(d1)}`);
    await p.evaluate(() => pause());
    // Outside Edit: “N before the start” in Manual; in the list, in red and with “Original: …”.
    await p.keyboard.press("e");
    await p.waitForTimeout(250);
    await p.click('[data-wm="man"]');
    await p.waitForTimeout(200);
    const s = await subs(p);
    const off = (-(ms(s[1].s) + ms(s[2].s)) / 2000).toFixed(1);
    await p.fill("#offin", off);
    await p.press("#offin", "Enter");
    await p.waitForTimeout(300);
    ok(/\b2 before the start/.test(await p.textContent("#state")) && (await p.locator('#state .mvk.ngk[data-mv="neg"]').count()) === 1, "Manual: “2 before the start” in the status line", await p.textContent("#state"));
    await p.hover("#state .ngk");
    await p.waitForTimeout(300);
    ok(/Subtitle 1\b/.test(await p.textContent("#dgTipx")) || /\b1\b/.test(await p.textContent("#dgTipx")), "hovering it, the tooltip names the ones before the start", await p.textContent("#dgTipx"));
    await p.mouse.click(5, 5);
    await p.keyboard.press("e");
    await p.waitForTimeout(250);
    const negative = await p.evaluate(() => { const g = document.querySelector('#guion .gl[data-i="0"] .gs'); return { c: getComputedStyle(g).color, t: g.textContent, o: document.querySelector('#guion .gl[data-i="3"] .gs').title }; });
    ok(negative.c === "rgb(255, 90, 78)" && /^−/.test(negative.t), "in the list, those that would land before zero are red and have a minus sign", JSON.stringify(negative));
    ok(/Original: \d\d:\d\d:\d\d,\d{3}/.test(negative.o), "the title of a moved subtitle's start says “Original: …”", negative.o);
    ok(pageErrors.length === 0, "no JS errors (list on desktop)", pageErrors.join("; "));
    await p.close();
  }

  // Overlaps, formatting and cursors: overlapping subtitles are all shown (in the movie too), <i>, <b> and <u> are shown
  // without the file's HTML, the list doesn't show the tags, “Original” doesn't stay on when entering Edit and the cursor doesn't promise stretching.
  {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "subsync-raro-"));
    const SR = 8000, n = 20 * SR, wav = Buffer.alloc(44 + n * 2);
    wav.write("RIFF", 0); wav.writeUInt32LE(36 + n * 2, 4); wav.write("WAVEfmt ", 8); wav.writeUInt32LE(16, 16);
    wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22); wav.writeUInt32LE(SR, 24); wav.writeUInt32LE(SR * 2, 28);
    wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34); wav.write("data", 36); wav.writeUInt32LE(n * 2, 40);
    fs.writeFileSync(path.join(dir, "odd.wav"), wav);
    const { p, pageErrors } = await openPage(browser);
    await p.setInputFiles("#fvid", path.join(dir, "odd.wav"));
    await p.waitForFunction(() => document.getElementById("vid").readyState > 0);
    const oddSrt =
      "1\n00:00:02,000 --> 00:00:04,200\n<i>A long time ago,</i> in <b>one</b> <u>galaxy</u>\n\n" +
      "2\n00:00:04,800 --> 00:00:05,100\nNow!\n\n" +
      "3\n00:00:05,000 --> 00:00:07,000\n[SUSPENSEFUL MUSIC]\n\n" +
      '4\n00:00:08,000 --> 00:00:09,000\n<font color="red">Red</font> <img src=x onerror="window.__xss=1">&lt;b&gt;\n\n' +
      "5\n00:00:10,000 --> 00:00:11,000\nOne\n\n6\n00:00:12,000 --> 00:00:13,000\nTwo\n";
    await p.setInputFiles("#fsub", { name: "odd.srt", mimeType: "application/x-subrip", buffer: Buffer.from(oddSrt) });
    await p.waitForTimeout(400);
    const sub = (t) => p.evaluate((t) => { seek(t); const e = document.getElementById("sub"); return { tx: e.textContent, i: [...e.querySelectorAll("i")].map((x) => x.textContent), b: [...e.querySelectorAll("b")].map((x) => x.textContent), u: [...e.querySelectorAll("u")].map((x) => x.textContent), styleOf: e.querySelector("i") ? getComputedStyle(e.querySelector("i")).fontStyle : "", others: e.querySelectorAll(":not(i):not(b):not(u)").length }; }, t);
    const s1 = await sub(5050);
    ok(s1.tx === "Now!\n[SUSPENSEFUL MUSIC]", "two overlapping subtitles are both shown, one below the other", JSON.stringify(s1.tx));
    const s2 = await sub(3000);
    ok(s2.i.join() === "A long time ago," && s2.b.join() === "one" && s2.u.join() === "galaxy" && s2.styleOf === "italic" && s2.tx === "A long time ago, in one galaxy", "over the video, the file's <i>, <b> and <u> show their formatting", JSON.stringify(s2));
    const s3 = await sub(8500);
    ok(s3.others === 0 && s3.tx === 'Red &lt;b&gt;' && !(await p.evaluate(() => window.__xss)), "other tags are removed and the file's HTML never gets in", JSON.stringify(s3));
    const track = await p.evaluate(() => vttText("<i>Hello</i> & <font>goodbye</font> < 3"));
    ok(track === "<i>Hello</i> &amp; goodbye &lt; 3", "the iPhone's native track gets the italics and the escaped text", track);
    // The movie uses the same text: with the overlap, both.
    await p.evaluate(() => { seek(5050); document.activeElement && document.activeElement.blur(); });
    await p.keyboard.press("p");
    await p.waitForTimeout(500);
    const movie = await p.evaluate(() => ({ film: document.getElementById("work").classList.contains("film"), tx: document.getElementById("sub").textContent }));
    ok(movie.film && movie.tx === "Now!\n[SUSPENSEFUL MUSIC]", "in the movie, overlapping subtitles are both shown too", JSON.stringify(movie));
    await p.keyboard.press("p");
    await p.waitForTimeout(400);
    fs.rmSync(dir, { recursive: true, force: true });
    // In Manual with a timing change, “Original” on; entering Edit goes back to “Synced”.
    await p.click('[data-wm="man"]');
    await p.mouse.click(5, 5);
    await p.keyboard.press("Period");
    await p.keyboard.press("b");
    await p.waitForTimeout(400);
    const orig = await p.evaluate(() => document.querySelector('#ab [data-ab="0"]').getAttribute("aria-checked"));
    await p.click('[data-wm="edit"]');
    await p.waitForTimeout(500);
    const ed = await p.evaluate(() => ({ ab: document.querySelector('#ab [data-ab="0"]').getAttribute("aria-checked"), cls: document.getElementById("sub").classList.contains("orig"), abA: document.getElementById("tlw").classList.contains("abA") }));
    ok(orig === "true" && ed.ab === "false" && !ed.cls && !ed.abA, "entering Edit with “Original” on goes back to “Synced”", JSON.stringify({ orig, ...ed }));
    // The list shows the formatting and not the tags.
    const row = await p.evaluate(() => { const r = document.querySelector('#guion .gl[data-i="0"] .gt') || null; return r ? { tx: r.textContent, i: r.querySelector("i")?.textContent, b: r.querySelector("b")?.textContent } : null; });
    ok(!!row && row.tx === "A long time ago, in one galaxy" && row.i === "A long time ago," && row.b === "one", "in the list, the row shows its italics and no tags", JSON.stringify(row));
    // The cursor doesn't promise moving or stretching in Edit: the pointing hand, and edges without “col-resize”.
    const cur = await p.evaluate(() => { const b = document.querySelector('#trk .cb:not(.sel)'); return { c: getComputedStyle(b).cursor, a: getComputedStyle(b, "::before").cursor, d: getComputedStyle(b, "::after").content }; });
    ok(cur.c === "pointer" && cur.a !== "col-resize", "in Edit, a block that isn't selected shows the pointing hand and has no edges to stretch", JSON.stringify(cur));
    ok(pageErrors.length === 0, "no JS errors (overlaps, formatting and cursors)", pageErrors.join("; "));
    await p.close();
  }
};

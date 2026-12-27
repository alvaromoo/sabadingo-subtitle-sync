// The timeline and what moves in Manual.
const { openPage, subs, ms, selectSub } = require("./helpers.js");

module.exports = async (browser, ok) => {
  // Timeline: dragging on the ruler moves the playhead; grabbing a block shows the guide at its start.
  {
    const { p, pageErrors } = await openPage(browser);
    const sl0 = await p.$eval("#tlw", (e) => e.scrollLeft);
    const r = await p.$eval("#rul", (e) => {
      const b = e.getBoundingClientRect(),
        w = document.getElementById("tlw").getBoundingClientRect();
      return { x: w.left, y: b.top + b.height / 2 };
    });
    const x0 = r.x + 200,
      x1 = r.x + 500;
    await p.mouse.move(x0, r.y);
    await p.mouse.down();
    await p.mouse.move(x0 + 100, r.y, { steps: 4 });
    await p.mouse.move(x1, r.y, { steps: 4 });
    const ph = await p.$eval("#phd", (e) => e.getBoundingClientRect().left);
    await p.mouse.up();
    const sl1 = await p.$eval("#tlw", (e) => e.scrollLeft);
    ok(sl1 === sl0, "ruler: dragging doesn't scroll the view", `${sl0} → ${sl1}`);
    ok(
      Math.abs(ph + 1 - x1) <= 3,
      "ruler: the playhead follows the mouse",
      `${ph.toFixed(0)} vs. ${x1.toFixed(0)}`,
    );
    const b = await p.$eval(".cb", (e) => {
      const q = e.getBoundingClientRect();
      return { x: q.left, y: q.top + q.height / 2, w: q.width };
    });
    await p.mouse.move(b.x + b.w / 2, b.y);
    await p.mouse.down();
    const g0 = await p.$eval("#gd", (e) => ({
      v: !e.hidden,
      x: e.getBoundingClientRect().left,
    }));
    ok(
      g0.v && Math.abs(g0.x - b.x) <= 2,
      "guide: appears when grabbing the block, at its start",
      `${g0.x.toFixed(0)} vs. ${b.x.toFixed(0)}`,
    );
    await p.mouse.move(b.x + b.w / 2 + 60, b.y, { steps: 5 });
    const g1 = await p.$eval("#gd", (e) => e.getBoundingClientRect().left);
    ok(
      g1 > g0.x + 30,
      "guide: follows the start while dragging",
      `${g0.x.toFixed(0)} → ${g1.toFixed(0)}`,
    );
    await p.mouse.up();
    ok(await p.$eval("#gd", (e) => e.hidden), "guide: disappears on release");
    // A gesture that starts on the ruler and is taken over by the browser (pointercancel) doesn't break the timing.
    const stateBefore = await p.textContent("#state");
    await p.$eval("#rul", (e) => {
      const r = e.getBoundingClientRect(),
        o = { bubbles: true, pointerId: 7, pointerType: "touch", clientX: r.left + 40, clientY: r.top + 5, button: 0 };
      e.dispatchEvent(new PointerEvent("pointerdown", o));
      e.dispatchEvent(new PointerEvent("pointercancel", o));
    });
    ok((await p.textContent("#state")) === stateBefore, "a canceled gesture on the ruler doesn't touch the timing", `${stateBefore} → ${await p.textContent("#state")}`);
    await p.click('[data-d="100"]');
    ok((await p.textContent("#state")) !== stateBefore, "and the quick nudges still work afterwards");
    ok(
      pageErrors.length === 0,
      "no JS errors (ruler and guide)",
      pageErrors.join("; "),
    );
    await p.close();
  }

  // Manual: the selector decides what moves when a block is dragged.
  {
    const { p, pageErrors } = await openPage(browser);
    const t = async (i) => ms((await subs(p))[i].s);
    const vis = () =>
      p.$$eval("#trk .cb", (a) =>
        a
          .map((e) => ({ i: +e.dataset.i, r: e.getBoundingClientRect() }))
          .filter((o) => o.r.width > 30 && o.r.left > 40 && o.r.right < innerWidth - 40)
          .map((o) => o.i),
      );
    const dragBlock = async (i, dx) => {
      await p.$eval("#tlw", (e) => e.scrollIntoView({ block: "center" }));
      const r = await p.$eval(`#trk .cb[data-i="${i}"]`, (e) => {
        const b = e.getBoundingClientRect();
        return { x: b.left + b.width / 2, y: b.top + b.height / 2 };
      });
      await p.mouse.move(r.x, r.y);
      await p.mouse.down();
      await p.mouse.move(r.x + dx, r.y, { steps: 6 });
      await p.mouse.up();
      await p.waitForTimeout(100);
    };
    ok(await p.locator("#scrow").isVisible(), "Manual: the selector of what moves is visible");
    ok(
      (await p.locator("#lnBox").isHidden()) && (await p.locator("#lnBack").isHidden()),
      "with no subtitle selected, neither the card nor “Reset this” is visible",
    );
    ok(
      (await p.getAttribute('[data-sc="all"]', "aria-checked")) === "true",
      "the selector starts on “All”",
    );
    let v = await vis();
    const k = v[1];
    let a0 = await t(k - 1), a1 = await t(k), a2 = await t(k + 1);
    await dragBlock(k, 60);
    let d0 = (await t(k - 1)) - a0, d1 = (await t(k)) - a1, d2 = (await t(k + 1)) - a2;
    ok(
      d1 > 100 && Math.abs(d0 - d1) < 2 && Math.abs(d2 - d1) < 2,
      "“All”: the dragged block and its neighbors move by the same amount",
      `${d0} · ${d1} · ${d2}`,
    );
    ok((await p.locator("#pts .ap").count()) === 0, "“All”: dragging doesn't create a sync point");
    {
      // A second drag on “All” puts the first one out of place: the notice says so and fixes it with “From here”.
      const b1 = await t(k), b2 = await t(k + 1);
      await dragBlock(k + 1, 40);
      ok(
        (await p.locator("#toast.act.show").isVisible()) &&
          /Subtitle \d+ is out of place again/.test(await p.textContent("#toast")),
        "“All”: moving a second subtitle warns that the first one is out of place",
        await p.textContent("#toast"),
      );
      await p.focus('#toast button:has-text("Move from")');
      await p.waitForTimeout(9500);
      ok(
        await p.locator("#toast.act.show").isVisible(),
        "the notice doesn't close while it has focus",
      );
      await p.click('#toast button:has-text("Move from")');
      await p.waitForTimeout(150);
      const e1 = (await t(k)) - b1, e2 = (await t(k + 1)) - b2;
      ok(
        Math.abs(e1) < 2 && e2 > 50 && (await p.locator("#trk .cutm").count()) > 0,
        "“Move from…” leaves the first one in place and moves from the second on",
        `${e1} · ${e2}`,
      );
      await p.keyboard.press("Control+z");
      await p.waitForTimeout(100);
      ok(
        Math.abs((await t(k)) - b1) < 2 && Math.abs((await t(k + 1)) - b2) < 2,
        "and Ctrl+Z undoes it in one go",
      );
      await dragBlock(k - 1, 30);
      await dragBlock(k, 30);
      await p.focus('#toast button:has-text("Undo")');
      await p.keyboard.press("Escape");
      await p.waitForTimeout(300);
      ok(
        !(await p.locator("#toast.act.show").isVisible()) &&
          !(await p.evaluate(() => document.getElementById("toast").contains(document.activeElement))),
        "Esc closes the notice and focus leaves it",
      );
      await p.keyboard.press("Control+z");
      await p.keyboard.press("Control+z");
      await p.waitForTimeout(100);
      ok(
        Math.abs((await t(k)) - b1) < 2 && Math.abs((await t(k + 1)) - b2) < 2,
        "Esc moves nothing: two Ctrl+Z leave everything as before",
      );
    }
    await p.mouse.click(5, 5);
    await p.keyboard.press("2");
    ok(
      (await p.getAttribute('[data-sc="from"]', "aria-checked")) === "true",
      "key 2 selects “From here”",
    );
    v = await vis();
    const m = v[1];
    a0 = await t(m - 1); a1 = await t(m); a2 = await t(m + 1);
    await dragBlock(m, 60);
    d0 = (await t(m - 1)) - a0; d1 = (await t(m)) - a1; d2 = (await t(m + 1)) - a2;
    ok(
      Math.abs(d0) < 2 && d1 > 100 && Math.abs(d2 - d1) < 2,
      "“From here”: that one and the ones after it move, not the ones before",
      `${d0} · ${d1} · ${d2}`,
    );
    ok((await p.locator("#trk .cutm").count()) > 0, "“From here”: the jump mark stays");
    ok(
      (await p.getAttribute('[data-sc="all"]', "aria-checked")) === "true",
      "after moving, the selector goes back to “All”",
    );
    await p.click('[data-sc="one"]');
    v = await vis();
    const n = v[1];
    a0 = await t(n - 1); a1 = await t(n); a2 = await t(n + 1);
    await dragBlock(n, -40);
    d0 = (await t(n - 1)) - a0; d1 = (await t(n)) - a1; d2 = (await t(n + 1)) - a2;
    ok(
      Math.abs(d0) < 2 && d1 < -100 && Math.abs(d2) < 2,
      "“Just this”: only that subtitle moves",
      `${d0} · ${d1} · ${d2}`,
    );
    ok(
      await p.$eval(`#trk .cb[data-i="${n}"]`, (e) => e.classList.contains("solo")),
      "“Just this”: the block is marked as moved separately",
    );
    // The status line names what was moved and leads to each one, also with “Download” visible.
    ok(
      (await p.locator("#dlMan").isVisible()) &&
        (await p.locator('#state .mvk[data-mv="cut"]').isVisible()) &&
        (await p.locator('#state .mvk[data-mv="one"]').isVisible()) &&
        (await p.locator("#state .sb").isHidden()),
      "with “Download” visible, the status line still says what was moved",
      await p.textContent("#state"),
    );
    await p.hover('#state .mvk[data-mv="cut"]');
    await p.waitForTimeout(250);
    ok(
      (await p.locator("#dgTipx.on").isVisible()) &&
        (await p.textContent("#dgTipx")).includes(`Subtitle ${m + 1} onward`),
      "hovering “1 section moved” shows where it starts in the tooltip",
      await p.textContent("#dgTipx"),
    );
    await p.click('#state .mvk[data-mv="one"]');
    await p.waitForTimeout(250);
    ok(
      (await p.textContent("#dgTipx")).includes(`Only subtitle ${n + 1}`),
      "clicking “1 subtitle moved separately” shows which one in the tooltip",
      await p.textContent("#dgTipx"),
    );
    await p.click("#dgTipx .mvr");
    await p.waitForTimeout(250);
    ok(
      (await p.textContent("#lnN")).startsWith(`Subtitle ${n + 1}`) &&
        (await p.locator("#dgTipx.on").count()) === 0,
      "clicking a tooltip row selects that subtitle and closes the tooltip",
      await p.textContent("#lnN"),
    );
    await p.focus('#state .mvk[data-mv="cut"]');
    await p.keyboard.press("Enter");
    await p.waitForTimeout(100);
    ok(
      await p.$eval("#dgTipx .mvr", (e) => e === document.activeElement),
      "with the keyboard, Enter opens the list and focuses the first row",
    );
    await p.keyboard.press("Escape");
    await p.waitForTimeout(250);
    ok(
      (await p.locator("#dgTipx.on").count()) === 0 &&
        (await p.$eval('#state .mvk[data-mv="cut"]', (e) => e === document.activeElement)),
      "Escape closes it and returns focus to the count",
    );
    await p.focus('#state .mvk[data-mv="cut"]');
    await p.keyboard.press("Enter");
    await p.waitForTimeout(100);
    await p.keyboard.press("Enter");
    await p.waitForTimeout(250);
    ok(
      (await p.textContent("#lnN")).startsWith(`Subtitle ${m + 1}`),
      "Enter on a row goes to that subtitle",
      await p.textContent("#lnN"),
    );
    await selectSub(p, n);
    ok(await p.locator("#lnBox").isVisible(), "the selected subtitle's card appears in Manual");
    ok((await p.textContent("#lnN")).includes("moved separately"), "the card says the subtitle was moved separately");
    await p.click("#lnBack");
    ok(Math.abs((await t(n)) - a1) < 2, "“Reset this” puts it back in line with the rest");
    await p.fill("#lnE", "99:00:00,000");
    await p.press("#lnE", "Enter");
    const endValue = await p.inputValue("#lnE");
    ok(endValue.startsWith("99:00:00"), "“End” changes the end of that subtitle", endValue);
    ok(Math.abs((await t(n + 1)) - a2) < 2, "“End” doesn't move the next one");
    await p.click("#reset");
    ok(
      (await p.locator("#trk .cutm").count()) === 0 &&
        (await p.locator("#trk .cb.solo").count()) === 0,
      "“Reset timing” also undoes the jump and the subtitles moved separately",
    );
    await p.click('[data-wm="edit"]');
    await p.waitForTimeout(200);
    ok(await p.locator("#scope").isHidden(), "the selector is hidden in Edit");
    ok(pageErrors.length === 0, "no JS errors (scope)", pageErrors.join("; "));
    await p.close();
  }
};

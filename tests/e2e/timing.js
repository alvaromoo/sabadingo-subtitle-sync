// Sync points and frame rate conversion.
const { openPage, startOf, setSyncPoint } = require("./helpers.js");

module.exports = async (browser, ok) => {
  // Drift with two sync points: line 10 lands where it should.
  {
    const { p, pageErrors } = await openPage(browser);
    await setSyncPoint(p, 0, 0, "00:01:02,400");
    await setSyncPoint(p, 18, 1, "00:11:46,200");
    ok(
      (await startOf(p, 0)) === "00:01:02,400",
      "two sync points: line 1 on its point",
    );
    ok(
      (await startOf(p, 18)) === "00:11:46,200",
      "two sync points: line 19 on its point",
    );
    const l10 = await startOf(p, 9);
    ok(l10 === "00:04:00,500", "two sync points: line 10 interpolated", l10);
    ok(pageErrors.length === 0, "no JS errors (sync points)", pageErrors.join("; "));
    await p.close();
  }

  // Frame rate change around a sync point: the point doesn't move.
  {
    const { p, pageErrors } = await openPage(browser);
    await setSyncPoint(p, 9, 0, "00:04:00,500");
    const before = await startOf(p, 18);
    // The sample has no video: it works in Manual, with the FPS in view and no Auto.
    ok(
      (await p.getAttribute('[data-wm="man"]', "aria-checked")) === "true",
      "no video: Manual mode",
    );
    ok(
      await p.locator('[data-wm="auto"]').isDisabled(),
      "no video: Auto can't be selected",
    );
    ok(
      (await p.locator("text=Sync without video").count()) === 0 &&
        (await p.locator("text=Video missing").count()) === 0,
      "no video: there is no warning that it's missing",
    );
    const swY = () =>
      p.$eval("#sw", (e) => e.getBoundingClientRect().top + scrollY);
    const swBefore = await swY();
    await p.click('[data-wm="edit"]');
    await p.waitForTimeout(400);
    ok(
      Math.abs((await swY()) - swBefore) < 1,
      "the switch doesn't move on entering Edit",
      `${swBefore} → ${await swY()}`,
    );
    ok(
      await p.locator("#t-edit").isVisible(),
      "the switch enters Edit",
    );
    await p.click('[data-wm="man"]');
    ok(
      (await p.locator("#edHead").isHidden()) &&
        (await p.locator("#t-fps").isVisible()),
      "and goes back to Manual with the FPS",
    );
    await p.click('[data-sf="25"]');
    ok(
      await p
        .locator('[data-sf="25"]')
        .evaluate((b) => b.classList.contains("on")),
      "fps: picking a rate applies it at once",
    );
    ok(
      await p.locator("#dlMan").isVisible(),
      "Manual offers “Download” once the timing changes",
    );
    ok((await startOf(p, 9)) === "00:04:00,500", "fps: the sync point stays");
    const after = await startOf(p, 18);
    ok(
      after !== before,
      "fps: the scale moves the other lines",
      `${before} → ${after}`,
    );
    ok(pageErrors.length === 0, "no JS errors (fps)", pageErrors.join("; "));
    await p.close();
  }
};

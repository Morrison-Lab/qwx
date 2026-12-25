// Assert what collapse-all.js does on the rendered example page.
// Run after `quarto render`: node tests/check-collapse-all.js [path-to-html]
// Needs Playwright (require('playwright')) with a Chromium browser.
const path = require("path");
const { chromium } = require("playwright");

const file = path.resolve(process.argv[2] || "_site/index.html");

function fail(message) {
  console.error("FAIL: " + message);
  process.exit(1);
}

const state = (page) => page.evaluate(() => {
  const callouts = [...document.querySelectorAll("main .callout-collapse")];
  const details = [...document.querySelectorAll("main details")];
  return {
    boxes: callouts.length + details.length,
    open: callouts.filter((el) => el.classList.contains("show")).length +
      details.filter((el) => el.open).length
  };
});

(async () => {
  const browser = await chromium.launch();
  // A desktop screen and a phone screen.
  for (const viewport of [{ width: 1280, height: 800 }, { width: 390, height: 844 }]) {
    const page = await browser.newPage({ viewport });
    await page.goto("file://" + file);
    const where = " at width " + viewport.width;
    const button = page.locator(".qwx-collapse-all");
    if (!(await button.isVisible())) fail("no collapse-all button" + where);
    const box = await button.boundingBox();
    if (box.x + box.width > viewport.width) fail("the button is off the screen" + where);

    const before = await state(page);
    if (before.open === 0 || before.open === before.boxes) fail("the example needs both open and folded boxes");

    if ((await button.getAttribute("aria-label")) !== "Collapse all") fail("the button does not offer to collapse" + where);
    await button.click();
    if ((await state(page)).open !== 0) fail("a box stayed open" + where);
    if ((await button.getAttribute("aria-label")) !== "Expand all") fail("the label did not change to Expand all" + where);

    // A second click at once, with no wait, opens every box.
    await button.click();
    const after = await state(page);
    if (after.open !== after.boxes) fail("a box stayed folded" + where);

    // Opening one box by hand, with every box folded, changes the label too.
    await button.click();
    await page.locator(".callout-header").first().click();
    await page.waitForFunction(() =>
      document.querySelector(".qwx-collapse-all").getAttribute("aria-label") === "Collapse all",
      null, { timeout: 2000 }
    ).catch(() => fail("opening one box by hand did not change the label" + where));

    // A reader far down a long box still sees its header after folding all.
    await page.evaluate(() => {
      const body = document.querySelector("main .callout-body");
      for (let i = 0; i < 80; i++) body.insertAdjacentHTML("beforeend", "<p>Filler line " + i + "</p>");
    });
    const header = page.locator("main .callout-header").first();
    await page.evaluate(() => {
      const last = document.querySelector("main .callout-body p:last-child");
      window.scrollTo({ top: last.getBoundingClientRect().top + window.scrollY - 300, behavior: "instant" });
    });
    await button.click();
    const top = (await header.boundingBox()).y;
    if (top < 0 || top > viewport.height / 2) fail("folding from inside a box lost the reader's place: " + top + where);

    // A line in a list item, below boxes in the same item, and a line in a
    // callout that does not fold, both stay where the reader has them.
    for (const [kind, wrap] of [
      ["a list item", "<ul><li>BOXES LINES</li></ul>"],
      ["a plain callout", "BOXES<div class='callout'><div class='callout-body'>LINES</div></div>"]
    ]) {
      await page.reload();
      await page.evaluate((html) => {
        const boxes = "<details open><summary>Box</summary>" + "<p>Hidden</p>".repeat(20) + "</details>";
        const lines = "<p class='held'>Held line</p>" + "<p>More</p>".repeat(40);
        document.querySelector("main").insertAdjacentHTML(
          "beforeend", html.replace("BOXES", boxes).replace("LINES", lines)
        );
        const held = document.querySelector(".held");
        window.scrollTo({ top: held.getBoundingClientRect().top + window.scrollY - 100, behavior: "instant" });
      }, wrap);
      await page.waitForTimeout(500);
      const line = page.locator(".held");
      const was = (await line.boundingBox()).y;
      await button.click();
      const now = (await line.boundingBox()).y;
      if (Math.abs(now - was) > 40) fail("folding moved a line in " + kind + " from " + was + " to " + now + where);
    }

    // Paragraphs hidden in a closed <details> above the reader are not what
    // the reader is looking at, though the browser still measures them.
    await page.reload();
    await page.evaluate(() => {
      const hidden = "<details><summary>Closed</summary>" + "<p>Hidden</p>".repeat(20) + "</details>";
      const lines = "<p class='held'>Held line</p>" + "<p>More</p>".repeat(40);
      document.querySelector("main").insertAdjacentHTML("beforeend", hidden + lines);
      const held = document.querySelector(".held");
      window.scrollTo({ top: held.getBoundingClientRect().top + window.scrollY - 60, behavior: "instant" });
    });
    await page.waitForTimeout(500);
    const still = page.locator(".held");
    // Fold everything, then open everything.
    for (const press of ["first", "second"]) {
      const was = (await still.boundingBox()).y;
      await button.click();
      const now = (await still.boundingBox()).y;
      if (Math.abs(now - was) > 40) fail("the " + press + " press moved a line below a closed details from " + was + " to " + now + where);
    }
    await page.close();
  }
  await browser.close();
  console.log("collapse-all ok");
})();

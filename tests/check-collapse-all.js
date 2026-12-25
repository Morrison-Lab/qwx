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

    // A reader far down a long box still sees its header after folding all, and
    // a box inside a list item does not pull the page away.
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
    await page.close();
  }
  await browser.close();
  console.log("collapse-all ok");
})();

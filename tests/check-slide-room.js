// Assert what slide-room.js does on the rendered tests/slide-room.qmd.
// Run after rendering it: node tests/check-slide-room.js [path-to-html]
// Needs Playwright (require('playwright')) with a Chromium browser.
const path = require("path");
const { chromium } = require("playwright");

const file = path.resolve(process.argv[2] || "_site/tests/slide-room.html");

function fail(message) {
  console.error("FAIL: " + message);
  process.exit(1);
}

// Scroll the current slide to its end and report where things are.
const measure = (page) => page.evaluate(() => {
  const slide = Reveal.getCurrentSlide();
  slide.scrollTop = slide.scrollHeight;
  const last = slide.lastElementChild.getBoundingClientRect();
  return {
    padding: parseFloat(slide.style.paddingBottom) || 0,
    scrolls: slide.scrollHeight > slide.clientHeight + 1,
    below: window.innerHeight - last.bottom
  };
});

const show = async (page, index) => {
  await page.evaluate((i) => Reveal.slide(i), index);
  await page.waitForTimeout(300);
};

(async () => {
  const browser = await chromium.launch();
  // A desktop screen and a small window.
  for (const viewport of [{ width: 1280, height: 720 }, { width: 640, height: 400 }]) {
    const page = await browser.newPage({ viewport });
    await page.goto("file://" + file);
    await page.waitForFunction(() => window.Reveal && window.Reveal.isReady());
    const where = " at width " + viewport.width;

    await show(page, 1);
    const fits = await measure(page);
    if (fits.padding !== 0 || fits.scrolls) fail("a slide that fits got room or scrolls" + where);

    await show(page, 2);
    const long = await measure(page);
    if (!long.scrolls) fail("the long slide does not scroll" + where);
    if (long.below < 40) fail("only " + long.below + "px below the last line of a long slide" + where);

    await show(page, 3);
    if ((await measure(page)).padding !== 0) fail("a folded slide got room" + where);
    await page.locator("section.present summary").click();
    await page.waitForTimeout(300);
    if ((await measure(page)).padding === 0) fail("opening a box that makes a slide scroll gave no room" + where);
    await page.locator("section.present summary").evaluate((el) => el.click());
    await page.waitForTimeout(300);
    const closed = await measure(page);
    if (closed.padding !== 0 || closed.scrolls) fail("closing the box left the room behind" + where);
    await page.close();
  }
  await browser.close();
  console.log("slide-room ok");
})();

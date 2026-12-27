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
    room: parseFloat(getComputedStyle(slide, "::after").height) || 0,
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
    const errors = [];
    await page.addInitScript(() => window.addEventListener("error", (e) => console.error(e.message)));
    page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
    await page.goto("file://" + file);
    await page.waitForFunction(() => window.Reveal && window.Reveal.isReady());
    const where = " at width " + viewport.width;

    await show(page, 1);
    const fits = await measure(page);
    if (fits.room !== 0 || fits.scrolls) fail("a slide that fits got room or scrolls" + where);

    await show(page, 2);
    const long = await measure(page);
    if (!long.scrolls) fail("the long slide does not scroll" + where);
    if (long.below < 40) fail("only " + long.below + "px below the last line of a long slide" + where);

    await show(page, 3);
    if ((await measure(page)).room !== 0) fail("a folded slide got room" + where);
    await page.locator("section.present summary").click();
    await page.waitForTimeout(300);
    if ((await measure(page)).room === 0) fail("opening a box that makes a slide scroll gave no room" + where);
    await page.locator("section.present summary").evaluate((el) => el.click());
    await page.waitForTimeout(300);
    const closed = await measure(page);
    if (closed.room !== 0 || closed.scrolls) fail("closing the box left the room behind" + where);

    // A block sized as a percentage of the slide keeps its size, and the room stays put.
    await show(page, 4);
    const changes = await page.evaluate(() => new Promise((resolve) => {
      const slide = Reveal.getCurrentSlide();
      let count = 0;
      new MutationObserver((list) => { count += list.length; })
        .observe(slide, { attributes: true });
      setTimeout(() => resolve(count), 500);
    }));
    if (changes > 0) fail("the room changed " + changes + " times on a percentage-sized slide" + where);
    const percent = await page.evaluate(() => {
      const slide = Reveal.getCurrentSlide();
      return slide.querySelector("div").offsetHeight - slide.clientHeight;
    });
    if (percent !== 0) fail("the room resized a percentage-sized block by " + percent + "px" + where);
    if ((await measure(page)).room === 0) fail("the percentage-sized slide got no room" + where);
    if (errors.length) fail("page errors" + where + ": " + errors[0]);
    await page.close();
  }
  await browser.close();
  console.log("slide-room ok");
})();

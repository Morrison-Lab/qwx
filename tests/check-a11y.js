// Assert what a11y.js and a11y.css did to the rendered example page.
// Run after `quarto render`: node tests/check-a11y.js [path-to-html]
// Needs Playwright (require('playwright')) with a Chromium browser.
const path = require("path");
const { chromium } = require("playwright");

const file = path.resolve(process.argv[2] || "_site/index.html");

function fail(message) {
  console.error("FAIL: " + message);
  process.exit(1);
}

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.goto("file://" + file);

  const headers = page.locator('.callout-header');
  if ((await headers.count()) < 2) fail("expected two callout headers");

  // A header with no link in it is the button, named by its title.
  const plain = headers.nth(0);
  if ((await plain.getAttribute("role")) !== "button") fail("plain header has no button role");
  if ((await plain.getAttribute("tabindex")) !== "0") fail("plain header is not focusable");
  if ((await plain.getAttribute("aria-label")) !== null) fail("plain header keeps an aria-label that hides its title");
  await plain.focus();
  await page.keyboard.press("Enter");
  await page.waitForTimeout(500);
  if ((await plain.getAttribute("aria-expanded")) !== "true") fail("Enter did not open the plain callout");

  // A header holding a link hands the button role to its toggle icon, and still
  // looks like any other folded header (Morrison-Lab/qwx#19). Compare with a
  // folded header that Quarto's own rules style.
  const linked = headers.nth(1);
  const look = (header) => header.evaluate((h) => {
    const bar = getComputedStyle(h);
    const arrow = getComputedStyle(h.querySelector(".callout-toggle"), "::before");
    return [arrow.transform, bar.cursor, bar.paddingTop, bar.marginBottom, bar.alignItems, bar.borderBottomRightRadius].join("; ");
  });
  const expectedOpen = await look(plain);
  await plain.click();
  await page.waitForTimeout(500);
  const expected = await look(plain);
  if (expected.startsWith("none")) fail("the plain folded callout's arrow is not turned, so this case tests nothing");
  const actual = await look(linked);
  if (actual !== expected) fail("a folded callout with a link in its title looks different: " + actual + " instead of " + expected);
  if ((await linked.getAttribute("role")) !== null) fail("a header holding a link became a button");
  if ((await linked.getAttribute("aria-expanded")) !== null) fail("aria-expanded stayed on a header with no role");
  const toggle = linked.locator(".callout-btn-toggle");
  if ((await toggle.getAttribute("role")) !== "button") fail("toggle icon has no button role");
  const label = (await toggle.getAttribute("aria-label")) || "";
  if (!label.startsWith("Toggle A callout whose title holds")) fail("toggle icon is not named after the title: " + label);
  await toggle.focus();
  await page.keyboard.press(" ");
  await page.waitForTimeout(500);
  if ((await toggle.getAttribute("aria-expanded")) !== "true") fail("Space did not open the linked callout");
  const actualOpen = await look(linked);
  if (actualOpen !== expectedOpen) fail("an open callout with a link in its title looks different: " + actualOpen + " instead of " + expectedOpen);

  // A click on the title text, outside the link, still toggles the callout,
  // even though an ancestor such as Quarto's <main tabindex="-1"> matches the
  // control selector (Morrison-Lab/csci201#231).
  // The example page's <main> has no tabindex, while the published sites' does,
  // so give it one here, as the sites have it.
  await page.evaluate(() => document.querySelector("main").setAttribute("tabindex", "-1"));
  const tabbedAncestor = await linked.evaluate((h) => !!h.parentElement.closest("[tabindex]"));
  if (!tabbedAncestor) fail("the linked callout has no ancestor with a tabindex, so this case tests nothing");
  await linked.locator(".callout-title-container").click({ position: { x: 2, y: 5 } });
  await page.waitForTimeout(500);
  if ((await toggle.getAttribute("aria-expanded")) !== "false") fail("a click on the title did not close the linked callout");
  // A click on the link itself leaves the callout alone. The link's navigation is
  // cancelled so the page stays, but the click still bubbles to the header.
  const link = linked.locator(".callout-title-container a").first();
  await link.evaluate((a) => a.addEventListener("click", (e) => e.preventDefault()));
  await link.click();
  await page.waitForTimeout(500);
  if ((await toggle.getAttribute("aria-expanded")) !== "false") fail("a click on the title's link toggled the callout");

  // A callout that starts open looks like the others once folded.
  const open = headers.nth(2);
  await open.locator(".callout-btn-toggle").click();
  await page.waitForTimeout(500);
  const foldedLater = await look(open);
  if (foldedLater !== expected) fail("a callout that started open looks different once folded: " + foldedLater + " instead of " + expected);

  // A link in running text is underlined.
  const decoration = await page
    .locator("main.content p a", { hasText: "the other page" })
    .last()
    .evaluate((a) => getComputedStyle(a).textDecorationLine);
  if (!decoration.includes("underline")) fail("link in running text is not underlined");

  // A div-anchors mark is not a link inside a sentence, so the rule leaves it alone.
  const mark = await page
    .locator("main.content p a.div-anchor")
    .evaluate((a) => getComputedStyle(a).textDecorationLine);
  if (mark.includes("underline")) fail("a div-anchors mark is underlined");

  // An unselected tab has the page's text colour, not the link blue, which is
  // too faint on the parchment page (Morrison-Lab/qwx#69).
  const tab = await page.locator(".panel-tabset .nav-link:not(.active)").first().evaluate((t) => ({
    colour: getComputedStyle(t).color,
    page: getComputedStyle(document.body).color,
  }));
  if (tab.colour !== tab.page) fail("an unselected tab is " + tab.colour + ", not the page's text colour " + tab.page);

  // Side-by-side columns stack on a phone, each as wide as the row
  // (Morrison-Lab/qwx#66), and stay side by side on a wider screen.
  const widths = () => page.locator("div.columns").first().evaluate((row) => {
    const box = row.getBoundingClientRect();
    return [...row.children].map((c) => Math.round(c.getBoundingClientRect().width / box.width * 100));
  });
  const wide = await widths();
  if (wide.length !== 2 || wide[0] >= 100) fail("columns are not side by side on a wide screen: " + wide);
  await page.setViewportSize({ width: 412, height: 900 });
  await page.waitForTimeout(300);
  const narrow = await widths();
  if (narrow.some((w) => w < 99)) fail("columns do not stack on a phone: widths " + narrow + "% of the row");
  // A reveal.js slide keeps its columns side by side, since its size is fixed.
  await page.evaluate(() => document.body.classList.add("reveal-viewport"));
  const slide = await widths();
  if (slide[0] >= 100) fail("columns stack in a reveal.js slide: widths " + slide + "% of the row");
  await page.evaluate(() => document.body.classList.remove("reveal-viewport"));
  await page.setViewportSize({ width: 1280, height: 720 });
  // Long code in a list item wraps, so it stays on a phone-sized screen.
  await page.setViewportSize({ width: 320, height: 640 });
  const right = await page.locator("#code-in-list code").evaluate((c) => c.getBoundingClientRect().right);
  if (right > 320) fail("code in a list item runs past the edge of a 320px screen, to " + right + "px");

  await browser.close();
  console.log("a11y ok");
})().catch((e) => fail(String(e)));

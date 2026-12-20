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

  // A header holding a link hands the button role to its toggle icon.
  const linked = headers.nth(1);
  if ((await linked.getAttribute("role")) !== null) fail("a header holding a link became a button");
  if ((await linked.getAttribute("aria-expanded")) !== null) fail("aria-expanded stayed on a header with no role");
  const toggle = linked.locator(".callout-btn-toggle");
  if ((await toggle.getAttribute("role")) !== "button") fail("toggle icon has no button role");
  const label = (await toggle.getAttribute("aria-label")) || "";
  if (!label.includes("A callout whose title holds")) fail("toggle icon is not named after the title: " + label);
  await toggle.focus();
  await page.keyboard.press(" ");
  await page.waitForTimeout(500);
  if ((await toggle.getAttribute("aria-expanded")) !== "true") fail("Space did not open the linked callout");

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

  // A link in running text is underlined.
  const decoration = await page
    .locator("main.content p a", { hasText: "the other page" })
    .last()
    .evaluate((a) => getComputedStyle(a).textDecorationLine);
  if (!decoration.includes("underline")) fail("link in running text is not underlined");

  await browser.close();
  console.log("a11y ok");
})().catch((e) => fail(String(e)));

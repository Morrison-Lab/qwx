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

  // A link in running text is underlined.
  const decoration = await page
    .locator("main.content p a", { hasText: "the other page" })
    .last()
    .evaluate((a) => getComputedStyle(a).textDecorationLine);
  if (!decoration.includes("underline")) fail("link in running text is not underlined");

  await browser.close();
  console.log("a11y ok");
})().catch((e) => fail(String(e)));

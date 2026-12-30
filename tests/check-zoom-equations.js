// Assert what zoom-equations.js does on the rendered example page.
// Run after `quarto render`: node tests/check-zoom-equations.js [path-to-html]
// Needs Playwright (require('playwright')) with a Chromium browser.
// The page loads MathJax from its CDN. To test offline, set MATHJAX_DIR to an
// installed `mathjax` package and MATHJAX_FONT_DIR to its font package.
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");

const file = path.resolve(process.argv[2] || "_site/index.html");

function fail(message) {
  console.error("FAIL: " + message);
  process.exit(1);
}

async function serveLocalMathJax(page) {
  const roots = {
    "/npm/mathjax@4/": process.env.MATHJAX_DIR,
    "/npm/@mathjax/mathjax-newcm-font@4/": process.env.MATHJAX_FONT_DIR
  };
  await page.route("https://cdn.jsdelivr.net/**", (route) => {
    const url = new URL(route.request().url()).pathname;
    for (const [prefix, dir] of Object.entries(roots)) {
      if (dir && url.startsWith(prefix)) {
        const local = path.join(dir, url.slice(prefix.length));
        if (fs.existsSync(local)) return route.fulfill({ path: local });
      }
    }
    return route.continue();
  });
}

(async () => {
  const browser = await chromium.launch();
  // A desktop screen and a phone screen.
  for (const viewport of [{ width: 1280, height: 800 }, { width: 390, height: 844 }]) {
    const page = await browser.newPage({ viewport });
    await serveLocalMathJax(page);
    await page.goto("file://" + file);
    const where = " at width " + viewport.width;

    const buttons = page.locator(".qwx-zoom-open");
    await buttons.first().waitFor({ state: "attached", timeout: 30000 })
      .catch(() => fail("no zoom button; did MathJax load?" + where));
    const equations = page.locator('main mjx-container[display="true"]');
    if ((await buttons.count()) !== (await equations.count())) fail("not one button per display equation" + where);

    // Each button names its own equation, by the number the page shows.
    const names = await buttons.evaluateAll((all) => all.map((el) => el.getAttribute("aria-label")));
    if (new Set(names).size !== names.length) fail("two zoom buttons share a name: " + names.join(", ") + where);
    const named = await page.locator("#eq-example-doubling .qwx-zoom-open").getAttribute("aria-label");
    if (named !== "Zoom equation 1") fail("the button of equation 1 is named " + named + where);
    // example.qmd has one display with no number and one whose tag holds braces.
    for (const name of ["Zoom unnumbered equation 1", "Zoom equation A1"]) {
      if (!names.includes(name)) fail("no button is named " + name + where);
    }

    const dialog = page.locator("dialog.qwx-zoom");
    const equation = equations.first();
    const before = await equation.locator("mjx-math").first().boundingBox();

    // A click on the equation itself opens it.
    await equation.locator("mjx-mi, mjx-mn").first().click();
    if (!(await dialog.isVisible())) fail("a click on the equation did not open it" + where);
    const zoom = await page.locator(".qwx-zoom-stage").evaluate((el) => Number(el.style.zoom));
    if (zoom < 1) fail("the equation opened smaller than on the page" + where);
    if (viewport.width > 1000) {
      const after = await page.locator(".qwx-zoom-stage mjx-math").first().boundingBox();
      if (!(after.height > before.height * 1.5)) fail("the equation is not larger on a wide screen" + where);
    }
    const frame = await dialog.boundingBox();
    if (frame.x < 0 || frame.x + frame.width > viewport.width) fail("the view runs off the screen" + where);
    if (await page.locator(".qwx-zoom-stage [id]").count()) fail("the copy repeats an id" + where);

    await page.getByRole("button", { name: "Larger" }).click();
    const larger = await page.locator(".qwx-zoom-stage").evaluate((el) => Number(el.style.zoom));
    if (!(larger > zoom)) fail("Larger did not enlarge" + where);

    await page.keyboard.press("Escape");
    if (await dialog.isVisible()) fail("Escape did not close the view" + where);

    // The keyboard's way in.
    await buttons.first().focus();
    await page.keyboard.press("Enter");
    if (!(await dialog.isVisible())) fail("the button did not open the view" + where);
    await page.getByRole("button", { name: "Close" }).click();
    if (await dialog.isVisible()) fail("the close button did not close the view" + where);

    // A double-click leaves the view open.
    await page.evaluate(() => document.activeElement.blur());
    await equation.locator("mjx-mi, mjx-mn").first().dblclick();
    if (!(await dialog.isVisible())) fail("a double-click did not leave the view open" + where);
    // The second click can also land on the Close button.
    await page.getByRole("button", { name: "Close" }).dispatchEvent("click", { detail: 2 });
    if (!(await dialog.isVisible())) fail("the second click of a double-click closed the view" + where);
    await page.keyboard.press("Escape");

    // A copy of the button, as a hover preview makes, works too.
    await page.evaluate(() => {
      const preview = document.createElement("div");
      preview.id = "preview-copy";
      preview.innerHTML = document.querySelector(".qwx-zoom-host").innerHTML;
      document.body.prepend(preview);
    });
    await page.locator("#preview-copy .qwx-zoom-open").focus();
    await page.keyboard.press("Enter");
    if (!(await dialog.isVisible())) fail("a copy of the button did not open the view" + where);
    await page.keyboard.press("Escape");
    await page.evaluate(() => document.querySelector("#preview-copy").remove());

    // After MathJax typesets again, the button opens the new equation, and the
    // SVG renderer's equation is not stripped from the view.
    for (const renderer of ["CHTML", "SVG"]) {
      await page.evaluate((name) => {
        localStorage.setItem("MathJax-Menu-Settings", JSON.stringify({ renderer: name }));
      }, renderer);
      await page.reload();
      await buttons.first().waitFor({ state: "attached", timeout: 30000 });
      await page.evaluate(() => window.MathJax.startup.document.rerender());
      await buttons.first().focus();
      await page.keyboard.press("Enter");
      const drawn = await page.locator(".qwx-zoom-stage").boundingBox();
      if (!drawn || drawn.height < 20) fail("the " + renderer + " view is blank after typesetting again" + where);
      await page.keyboard.press("Escape");
      // A click on a symbol leaves none of MathJax's marks in the view.
      // Closing returns focus to the button, which then shows over the corner.
      await page.evaluate(() => document.activeElement.blur());
      const symbol = renderer === "SVG" ? 'svg [data-mml-node="mi"], svg [data-mml-node="mn"]' : "mjx-mi, mjx-mn";
      await equations.first().locator(symbol).first().click({ force: true });
      if (!(await dialog.isVisible())) fail("a click did not open the " + renderer + " view" + where);
      if (await page.locator(".qwx-zoom-stage [data-sre-highlighter-added], .qwx-zoom-stage .mjx-selected").count()) {
        fail("the " + renderer + " view copied MathJax's mark" + where);
      }
      await page.keyboard.press("Escape");
    }
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await buttons.first().waitFor({ state: "attached", timeout: 30000 });

    // A link inside an equation still goes where it points.
    const link = page.locator('main mjx-container[display="true"] a').first();
    if ((await link.count()) === 0) fail("the example has no link inside an equation");
    await link.click();
    if (await dialog.isVisible()) fail("a link inside an equation opened the view" + where);

    // The same link, followed from inside the view, closes it and goes there.
    const inPage = page.locator('main mjx-container[display="true"] a[data-mjx-href^="#"]').first();
    const href = await inPage.getAttribute("data-mjx-href");
    for (const how of ["click", "Enter"]) {
      await page.evaluate(() => history.replaceState(null, "", location.pathname));
      await buttons.first().focus();
      await page.keyboard.press("Enter");
      const copy = page.locator('.qwx-zoom-stage a[data-mjx-href="' + href + '"]').first();
      if (how === "click") await copy.click();
      else {
        await copy.focus();
        await page.keyboard.press("Enter");
      }
      if (await dialog.isVisible()) fail("following a link by " + how + " left the view open" + where);
      await page.waitForFunction((hash) => location.hash === hash, href, { timeout: 2000 })
        .catch(() => fail("a link in the view did not go to " + href + " by " + how + where));
    }

    // A malformed address does not stop the view from opening, and the link
    // that holds it gets no address in the copy.
    await inPage.evaluate((el) => el.setAttribute("data-mjx-href", "http://["));
    await inPage.evaluate((el) => el.closest(".qwx-zoom-host").querySelector(".qwx-zoom-open").focus());
    await page.keyboard.press("Enter");
    if (!(await dialog.isVisible())) fail("a malformed link kept the view from opening" + where);
    const malformed = page.locator('.qwx-zoom-stage a[data-mjx-href="http://["]');
    if ((await malformed.count()) !== 1) fail("the view does not hold the malformed link" + where);
    if (await malformed.getAttribute("href")) fail("the malformed link got an address" + where);
    await page.close();
  }
  await browser.close();
  console.log("zoom-equations ok");
})();

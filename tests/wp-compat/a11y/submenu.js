// usage: node submenu.js <baseUrl> <label> <outDir> [rtl]   does the (nested) submenu open inside the viewport? + screenshot
const { chromium } = require('/opt/node-tools/node_modules/playwright');
const [B, label, out, rtl] = process.argv.slice(2);
(async () => {
  const browser = await chromium.launch();
  for (const w of [1280, 1024, 768, 390]) {
    const page = await (await browser.newContext({ viewport: { width: w, height: 800 } })).newPage();
    await page.goto(B + '/');
    const m = async (name) => { const l = page.locator('header .wp-block-navigation__submenu-container').nth(name);
      return l.isVisible().then(async v => v ? await l.boundingBox() : null); };
    const dir = await page.evaluate(() => document.documentElement.dir || 'ltr');
    await page.hover('header a:has-text("About")'); await page.waitForTimeout(300);
    const b1 = await m(0);
    await page.hover('header a:has-text("Company")'); await page.waitForTimeout(300);
    const b2 = await page.locator('header .wp-block-navigation__submenu-container').nth(1).boundingBox();
    const sw = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
    const fit = (b) => b ? (b.x >= 0 && b.x + b.width <= w ? 'inside' : `OVERFLOW x=${Math.round(b.x)} right=${Math.round(b.x + b.width)}`) : 'n/a';
    console.log(label, dir, w, 'L1:', fit(b1), 'L2:', fit(b2), 'scrollWidth/innerWidth', sw.join('/'));
    await page.screenshot({ path: `${out}/submenu-${label}-${w}.png` });
  }
  await browser.close();
})();

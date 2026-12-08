// usage: node rtl.js <baseUrl> <label> <outDir>  (needs force-rtl-mu.php installed as mu-plugin)
const { chromium } = require('/opt/node-tools/node_modules/playwright');
const fs = require('fs');
const [B, label, out] = process.argv.slice(2); const host = new URL(B).hostname;
(async () => {
  const browser = await chromium.launch();
  const axeSrc = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
  for (const u of ['/', '/blog/', '/kitchen-sink/', '/fixture-comments/', '/?s=fixture', '/nonexistent-url/']) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    await ctx.addCookies([{ name: 'abra_rtl', value: '1', domain: host, path: '/' }]);
    const page = await ctx.newPage(); const errs = []; page.on('pageerror', e => errs.push(String(e)));
    await page.goto(B + u);
    await page.evaluate(axeSrc);
    const info = await page.evaluate(async () => ({ dir: document.documentElement.dir, lang: document.documentElement.lang, bodyRtl: document.body.classList.contains('rtl'),
      hOverflow: document.documentElement.scrollWidth > innerWidth, rtlCss: [...document.styleSheets].filter(s => /rtl/.test(s.href || '')).length,
      axe: (await axe.run(document, { resultTypes: ['violations'] })).violations.map(v => v.id) }));
    let sub = '';
    if (u === '/' || u === '/kitchen-sink/') {
      for (const w of [1280, 390]) {
        await page.setViewportSize({ width: w, height: 800 });
        await page.hover('header a:has-text("About")'); await page.waitForTimeout(250);
        const b1 = await page.locator('header .wp-block-navigation__submenu-container').first().boundingBox();
        await page.hover('header a:has-text("Company")'); await page.waitForTimeout(250);
        const b2 = await page.locator('header .wp-block-navigation__submenu-container').nth(1).boundingBox();
        const f = b => b && b.x >= 0 && b.x + b.width <= w ? 'inside' : 'OVERFLOW ' + JSON.stringify(b && { x: Math.round(b.x), r: Math.round(b.x + b.width) });
        sub += ` | submenu@${w}: L1 ${f(b1)} L2 ${f(b2)} scrollW=${await page.evaluate(() => document.documentElement.scrollWidth)}`;
        if (u === '/') await page.screenshot({ path: `${out}/rtl-${label}-${w}.png` });
      }
    }
    console.log(label, u, JSON.stringify(info), sub, errs);
    await ctx.close();
  }
  await browser.close();
})();

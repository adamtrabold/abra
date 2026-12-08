// usage: node emulate.js <baseUrl> <label> <outDir>  reduced-motion / forced-colors / print / dark-scheme / 200% zoom sanity
const { chromium } = require('/opt/node-tools/node_modules/playwright');
const fs = require('fs'); const [B, label, out] = process.argv.slice(2);
(async () => {
  const browser = await chromium.launch();
  const modes = { 'reduced-motion': { reducedMotion: 'reduce' }, 'forced-colors': { forcedColors: 'active' }, 'dark-scheme': { colorScheme: 'dark' }, 'print': {}, 'zoom-400pct(320css px)': { viewport: { width: 320, height: 256 } } };
  for (const [name, opt] of Object.entries(modes)) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, ...opt });
    const page = await ctx.newPage(); const errs = []; page.on('pageerror', e => errs.push(String(e))); page.on('console', m => m.type() === 'error' && errs.push(m.text()));
    const row = {};
    for (const u of ['/', '/blog/', '/kitchen-sink/', '/fixture-comments/']) {
      await page.goto(B + u); let extra = '';
      if (name === 'print') { await page.emulateMedia({ media: 'print' }); const pdf = await page.pdf({ format: 'A4' }); extra = ` pdfBytes=${pdf.length}` + ` navVisible=${await page.locator('header nav').first().isVisible()}`; }
      if (name === 'forced-colors') { await page.keyboard.press('Tab'); await page.keyboard.press('Tab'); extra = ' focusOutline=' + await page.evaluate(() => { const c = getComputedStyle(document.activeElement); return c.outlineStyle + '/' + c.outlineColor; }) + ' fcMatch=' + await page.evaluate(() => matchMedia('(forced-colors: active)').matches); }
      if (name === 'reduced-motion') extra = ' rmMatch=' + await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches) + ' animations=' + await page.evaluate(() => document.getAnimations().length);
      if (name.startsWith('zoom')) extra = ' hOverflow=' + await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
      row[u] = `h1/text ok=${(await page.locator('main').innerText()).length > 20}${extra}`;
    }
    console.log(label, name, JSON.stringify(row), 'errors:', errs.filter(e => !/404/.test(e)));
    await ctx.close();
  }
  await browser.close();
})();

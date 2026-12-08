// usage: node keyboard.js <baseUrl> <label> <outDir>   keyboard-only nav test + focus-visibility audit
const { chromium } = require('/opt/node-tools/node_modules/playwright');
const fs = require('fs');
const [B, label, out] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const probe = () => {
  const e = document.activeElement; if (!e || e === document.body) return null;
  const cs = getComputedStyle(e), r = e.getBoundingClientRect();
  const vis = (el) => { const s = getComputedStyle(el); return s.visibility !== 'hidden' && s.display !== 'none' && el.getBoundingClientRect().width > 0; };
  return { tag: e.tagName + (e.className && typeof e.className === 'string' ? '.' + e.className.split(' ')[0] : ''), text: (e.textContent || e.getAttribute('aria-label') || '').trim().slice(0, 25),
    focusVisible: e.matches(':focus-visible'), outline: cs.outlineStyle + ' ' + cs.outlineWidth + ' ' + cs.outlineColor, boxShadow: cs.boxShadow !== 'none',
    visible: vis(e), inViewport: r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight,
    expanded: e.getAttribute('aria-expanded') };
};
(async () => {
  const browser = await chromium.launch(); const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
  const errs = []; page.on('pageerror', e => errs.push(String(e)));
  await page.goto(B + '/'); const log = [];
  const stop = async (what) => { const p = await page.evaluate(probe); log.push({ what, ...p }); return p; };
  // Tab through first 16 stops
  for (let i = 0; i < 16; i++) { await page.keyboard.press('Tab'); await stop('Tab' + (i + 1)); }
  // hidden-but-focused check
  const hiddenFocus = log.filter(l => l.visible === false || l.inViewport === false);
  // submenu open/close via keyboard
  await page.goto(B + '/'); const toggle = page.locator('header button[aria-label="About submenu"]');
  await toggle.focus(); await stop('focus About toggle');
  await page.keyboard.press('Enter'); await page.waitForTimeout(250);
  const opened = await toggle.getAttribute('aria-expanded'); log.push({ what: 'Enter on toggle', expanded: opened });
  await page.keyboard.press('Tab'); await stop('Tab into submenu (1st item)');
  await page.keyboard.press('Tab'); await stop('Tab 2nd item');
  const sub = page.locator('header .wp-block-navigation__submenu-container').first();
  log.push({ what: 'submenu visible', v: await sub.isVisible(), box: await sub.boundingBox() });
  await page.keyboard.press('Escape'); await page.waitForTimeout(250);
  log.push({ what: 'after Escape', expanded: await toggle.getAttribute('aria-expanded'), activeIsToggle: await page.evaluate(() => document.activeElement.getAttribute('aria-label')) });
  // Space also toggles
  await page.keyboard.press('Space'); await page.waitForTimeout(250);
  log.push({ what: 'Space on toggle', expanded: await toggle.getAttribute('aria-expanded') });
  await page.keyboard.press('Escape');
  // Tab out leaves menu -> closes?
  await toggle.focus(); await page.keyboard.press('Enter'); await page.waitForTimeout(200);
  for (let i = 0; i < 12; i++) await page.keyboard.press('Tab');
  log.push({ what: 'after tabbing out', expanded: await toggle.getAttribute('aria-expanded') });
  // arrow keys (core nav does not implement roving arrows; report)
  await toggle.focus(); await page.keyboard.press('ArrowDown'); await page.waitForTimeout(150);
  log.push({ what: 'ArrowDown on toggle', expanded: await toggle.getAttribute('aria-expanded'), active: await page.evaluate(() => document.activeElement.textContent.trim().slice(0, 20)) });
  // skip link
  await page.goto(B + '/about/'); await page.keyboard.press('Tab'); const sk = await page.evaluate(() => ({ t: document.activeElement.textContent, href: document.activeElement.getAttribute('href'), rect: document.activeElement.getBoundingClientRect().toJSON(), tgt: !!document.getElementById('wp--skip-link--target'), tgtTag: document.getElementById('wp--skip-link--target')?.tagName }));
  log.push({ what: 'skip link first tab', ...sk });
  await page.keyboard.press('Enter'); log.push({ what: 'after skip', hash: await page.evaluate(() => location.hash), active: await page.evaluate(() => document.activeElement.tagName + '#' + document.activeElement.id) });
  // Which CSS rules (theme + core) suppress outline? scan stylesheets
  const sup = await page.evaluate(() => { const o = []; for (const s of document.styleSheets) { let rules; try { rules = s.cssRules; } catch { continue; } const walk = (rs) => { for (const r of rs) { if (r.cssRules && !r.selectorText) walk(r.cssRules); else if (r.style && /outline(-style)?$/.test('') ) {} if (r.style && r.selectorText && (r.style.outline === 'none' || r.style.outline === '0' || r.style.outlineStyle === 'none' || /outline:\s*(none|0)/.test(r.cssText))) o.push((s.href || 'inline').replace(/\?.*/, '').split('/').slice(-3).join('/') + ' :: ' + r.selectorText.slice(0, 120)); } }; walk(rules); } return o; });
  fs.writeFileSync(`${out}/keyboard-${label}.json`, JSON.stringify({ log, hiddenFocus, outlineSuppressingRules: sup, errs }, null, 1));
  for (const l of log) console.log(label, JSON.stringify(l));
  console.log(label, 'outline-suppressing rules:', JSON.stringify(sup, null, 1)); console.log('errs', errs);
  await browser.close();
})();

// usage: node runtime.js <baseUrl> <label> <outDir>
// console/network health per URL, stylesheet+script inventory, CLS, and median-of-5 timing for / and /blog/
const { chromium } = require('/opt/node-tools/node_modules/playwright');
const fs = require('fs'); const urls = require('./urls');
const [B, label, out] = process.argv.slice(2);
const med = a => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
(async () => {
  const browser = await chromium.launch(); const res = { health: {}, perf: {} };
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  for (const u of [...urls, '/abra-design-system/']) {
    const page = await ctx.newPage(); const cons = [], bad = [], reqs = [];
    page.on('console', m => { if (['error', 'warning'].includes(m.type())) cons.push(m.type() + ': ' + m.text().slice(0, 160)); });
    page.on('pageerror', e => cons.push('pageerror: ' + e));
    page.on('requestfailed', r => bad.push('FAILED ' + r.url() + ' ' + r.failure()?.errorText));
    page.on('response', async r => { reqs.push({ url: r.url(), status: r.status(), type: r.request().resourceType(), len: +(r.headers()['content-length'] || 0) }); if (r.status() >= 400 && !(r.url() === B + u && u.includes('nonexistent'))) bad.push(r.status() + ' ' + r.url()); });
    await page.addInitScript(() => { window.__cls = 0; new PerformanceObserver(l => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value; }).observe({ type: 'layout-shift', buffered: true }); });
    const r = await page.goto(B + u, { waitUntil: 'networkidle' }); await page.waitForTimeout(300);
    const info = await page.evaluate(() => ({
      cls: window.__cls,
      css: [...document.querySelectorAll('link[rel=stylesheet]')].map(l => l.id || l.href.replace(/\?.*/, '')),
      inlineStyles: [...document.querySelectorAll('style')].map(s => s.id || '(anon)').length,
      inlineStyleBytes: [...document.querySelectorAll('style')].reduce((a, s) => a + s.textContent.length, 0),
      scripts: [...document.querySelectorAll('script[src]')].map(s => s.src.replace(/\?.*/, '').split('/wp-')[1] || s.src),
      mixed: [...document.querySelectorAll('[src],[href]')].filter(e => /^http:\/\//.test(e.src || e.href) && !/localhost/.test(e.src || e.href)).length,
    }));
    res.health[u] = { status: r.status(), console: cons, bad, ...info, nReq: reqs.length, bytes: reqs.reduce((a, x) => a + x.len, 0), css_n: info.css.length, js_n: info.scripts.length };
    await page.close();
  }
  // timing
  for (const u of ['/', '/blog/']) {
    const runs = [];
    for (let i = 0; i < 6; i++) { // first run is warm-up, dropped
      const page = await (await browser.newContext()).newPage();
      await page.goto(B + u, { waitUntil: 'load' });
      const t = await page.evaluate(async () => { await new Promise(r => { if (performance.getEntriesByName('first-contentful-paint').length) return r(); new PerformanceObserver((l, o) => { o.disconnect(); r(); }).observe({ type: 'paint', buffered: true }); setTimeout(r, 2000); }); const n = performance.getEntriesByType('navigation')[0]; const fcp = performance.getEntriesByName('first-contentful-paint')[0]; return { ttfb: n.responseStart, dcl: n.domContentLoadedEventEnd, load: n.loadEventEnd, fcp: fcp ? fcp.startTime : null }; });
      runs.push(t); await page.context().close();
    }
    runs.shift(); const o = {};
    for (const k of ['ttfb', 'dcl', 'load', 'fcp']) { const v = runs.map(r => r[k]); o[k] = { median: +med(v).toFixed(1), min: +Math.min(...v).toFixed(1), max: +Math.max(...v).toFixed(1) }; }
    res.perf[u] = o;
  }
  fs.writeFileSync(`${out}/runtime-${label}.json`, JSON.stringify(res, null, 1));
  for (const [u, h] of Object.entries(res.health)) console.log(label, u, h.status, 'css', h.css_n, 'js', h.js_n, 'req', h.nReq, 'cls', h.cls.toFixed(4), 'console', h.console.length, 'bad', h.bad.length, 'mixed', h.mixed);
  console.log(label, 'perf', JSON.stringify(res.perf));
  await browser.close();
})();

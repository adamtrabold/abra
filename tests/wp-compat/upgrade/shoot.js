// node shoot.js <baseUrl> <outDir> [paths...]  -- full-page screenshots + collects console errors / PHP notices in HTML
const { chromium } = require('../playwright.cjs');
const fs = require('fs');
(async () => {
  const [base, out, ...paths] = process.argv.slice(2);
  fs.mkdirSync(out, { recursive: true });
  const list = paths.length ? paths : ['/', '/blog/', '/about/', '/kitchen-sink/', '/fixture-post-01/', '/nonexistent-url/'];
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1200, height: 900 } });
  const errs = [];
  p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  const rows = [];
  for (const u of list) {
    const r = await p.goto(base + u, { waitUntil: 'networkidle' });
    const html = await p.content();
    const notice = /(Notice|Warning|Deprecated|Fatal error|Parse error)<\/b>:|Warning: |Deprecated: |Fatal error: /.test(html);
    const name = (u.replace(/[^a-z0-9]+/gi, '_') || 'home');
    await p.screenshot({ path: `${out}/${name}.png`, fullPage: true });
    fs.writeFileSync(`${out}/${name}.html`, html);
    rows.push(`${r.status()} notice=${notice} ${u}`);
  }
  console.log(rows.join('\n')); if (errs.length) console.log('console errors:', errs.join(' | '));
  await b.close();
})();

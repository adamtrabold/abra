// usage: node axe-structure.js <baseUrl> <label> <outDir>
// axe-core (desktop+mobile, nav submenu open, logged-in design-system) + structure checks + runtime health.
const { chromium } = require('/opt/node-tools/node_modules/playwright');
const fs = require('fs'), path = require('path');
const urls = require('./urls');
const [B, label, out] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const axeSrc = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const sizes = { desktop: { width: 1280, height: 800 }, mobile: { width: 390, height: 844 } };
const res = { label, axe: {}, structure: {}, runtime: {} };

async function runAxe(page) {
  await page.evaluate(axeSrc);
  return page.evaluate(async () => {
    const r = await axe.run(document, { resultTypes: ['violations'] });
    return r.violations.map(v => ({ id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.length,
      samples: v.nodes.slice(0, 3).map(n => n.target.join(' ') + ' :: ' + n.html.slice(0, 140)) }));
  });
}
const structure = () => ({
  lang: document.documentElement.lang, dir: document.documentElement.dir,
  viewport: document.querySelector('meta[name=viewport]')?.content || null,
  title: document.title,
  main: document.querySelectorAll('main').length,
  header: document.querySelectorAll('body header').length, footer: document.querySelectorAll('body footer').length,
  bannerLandmarks: document.querySelectorAll('header:not(article header):not(section header),[role=banner]').length,
  skipLink: !!document.querySelector('a[href^="#"].skip-link, a[href="#main"], a[href="#content"], .wp-block-navigation a.screen-reader-text[href^="#"]'),
  headings: [...document.querySelectorAll('h1,h2,h3,h4,h5,h6')].map(h => h.tagName[1] + ':' + h.textContent.trim().slice(0, 40)),
  h1: document.querySelectorAll('h1').length,
  dupIds: (() => { const m = {}; document.querySelectorAll('[id]').forEach(e => m[e.id] = (m[e.id] || 0) + 1); return Object.entries(m).filter(([, c]) => c > 1).map(([k]) => k); })(),
  imgNoAlt: [...document.querySelectorAll('img:not([alt])')].length,
  navs: [...document.querySelectorAll('nav')].map(n => n.getAttribute('aria-label') || '(none)'),
});

(async () => {
  const browser = await chromium.launch();
  for (const [sz, vp] of Object.entries(sizes)) {
    const ctx = await browser.newContext({ viewport: vp });
    const page = await ctx.newPage();
    for (const u of urls) {
      const key = `${sz} ${u}`;
      const r = await page.goto(B + u, { waitUntil: 'load' });
      res.axe[key] = { status: r.status(), violations: await runAxe(page) };
      if (sz === 'desktop') res.structure[u] = await page.evaluate(structure);
    }
    if (sz === 'desktop') { // submenu open state
      await page.goto(B + '/');
      await page.hover('header .wp-block-navigation a:has-text("About")');
      await page.waitForTimeout(300);
      await page.hover('header .wp-block-navigation a:has-text("Company")');
      await page.waitForTimeout(300);
      res.axe['desktop / (submenus open)'] = { violations: await runAxe(page) };
    }
    if (sz === 'mobile') {
      await page.goto(B + '/');
      await page.hover('header .wp-block-navigation a:has-text("About")').catch(() => {});
      res.axe['mobile / (submenu hover)'] = { violations: await runAxe(page) };
    }
    // logged-in design-system
    await page.goto(B + '/wp-login.php');
    await page.fill('#user_login', 'admin'); await page.fill('#user_pass', 'admin');
    await Promise.all([page.waitForNavigation(), page.click('#wp-submit')]);
    const r = await page.goto(B + '/abra-design-system/');
    res.axe[`${sz} /abra-design-system/ (admin)`] = { status: r.status(), violations: await runAxe(page) };
    if (sz === 'desktop') res.structure['/abra-design-system/'] = await page.evaluate(structure);
    // home with admin bar
    await page.goto(B + '/');
    res.axe[`${sz} / (admin bar)`] = { violations: await runAxe(page) };
    await ctx.close();
  }
  await browser.close();
  fs.writeFileSync(path.join(out, `axe-structure-${label}.json`), JSON.stringify(res, null, 1));
  // summary
  const agg = {};
  for (const [k, v] of Object.entries(res.axe)) for (const x of v.violations) {
    (agg[x.id] ||= { impact: x.impact, help: x.help, pages: [] }).pages.push(`${k} (${x.nodes})`);
  }
  for (const [id, a] of Object.entries(agg)) console.log(`${label} ${id} [${a.impact}] ${a.help}\n   ${a.pages.length} pages: ${a.pages.slice(0, 6).join('; ')}`);
  console.log('structure h1 counts:', Object.entries(res.structure).map(([u, s]) => `${u}=${s.h1}`).join(' '));
})();

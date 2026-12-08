// Drives the real setup page / dashboard notice in a browser and prints the result notice.
// node setup_flow.js <base> setup '<json>'   json: {child:"Name"|null, pages:bool, ds:bool, permalinks:bool|null, replace:bool|null}
//                                             (null/undefined = leave the box as rendered)
// node setup_flow.js <base> create-child "<name>"
// node setup_flow.js <base> form            -> prints which setup-form controls are rendered and their checked state
// Output: lines "URL <url>", "NOTICE <title>", "ITEM <true|false|NULL> <text>", "PHP <message>" (if any).
// Env: WP_USER / WP_PASS (default admin/admin).
const { chromium } = require('../playwright.cjs');
(async () => {
  const [base, cmd, arg] = process.argv.slice(2);
  const b = await chromium.launch(); const p = await (await b.newContext()).newPage();
  await p.goto(base + '/wp-login.php'); await p.fill('#user_login', process.env.WP_USER || 'admin'); await p.fill('#user_pass', process.env.WP_PASS || 'admin');
  await Promise.all([p.waitForURL(u => !/wp-login/.test(u.href)), p.press('#user_pass', 'Enter')]);
  const php = html => (html.match(/<b>(Notice|Warning|Deprecated|Fatal error|Parse error)<\/b>: [^<]{0,200}/g) || []).slice(0, 5);
  const set = async (sel, v) => { if (v === null || v === undefined) return; const el = await p.$(sel); if (!el) { console.log('MISSING', sel); return; } v ? await el.check() : await el.uncheck(); };
  const report = async () => {
    console.log('URL', p.url().replace(base, ''));
    const n = await p.$('#abra-result-notice');
    if (n) {
      console.log('NOTICE', (await n.$eval('strong', e => e.textContent.trim())));
      for (const li of await n.$$('li')) console.log('ITEM', await li.getAttribute('data-abra-ok'), (await li.textContent()).replace(/\s+/g, ' ').trim());
    } else console.log('NOTICE none');
    for (const m of php(await p.content())) console.log('PHP', m);
  };
  if (cmd === 'setup') {
    const o = JSON.parse(arg || '{}');
    await p.goto(base + '/wp-admin/themes.php?page=abra-setup');
    if (o.child) { await set('input[name=create_child]', true); await p.fill('input[name=child_theme_name]', o.child); } else await set('input[name=create_child]', false);
    await set('input[name=create_pages]', o.pages); await set('input[name=create_design_system]', o.ds);
    await set('input[name=set_permalinks]', o.permalinks); await set('input[name=replace_front]', o.replace);
    await Promise.all([p.waitForNavigation(), p.click('button.button-large')]);
    await report();
  } else if (cmd === 'create-child') {
    await p.goto(base + '/wp-admin/index.php');
    if (!(await p.$('input[name=abra_child_name]'))) { console.log('NO-FORM'); } else {
      await p.fill('input[name=abra_child_name]', arg);
      await Promise.all([p.waitForNavigation(), p.click('#abra-child-notice button[type=submit]')]);
      await report();
    }
  } else if (cmd === 'form') {
    await p.goto(base + '/wp-admin/themes.php?page=abra-setup');
    for (const n of ['create_child', 'child_theme_name', 'create_pages', 'replace_front', 'set_permalinks', 'create_design_system']) {
      const el = await p.$(`input[name=${n}]`);
      console.log('FIELD', n, el ? (n === 'child_theme_name' ? 'present' : (await el.isChecked() ? 'checked' : 'unchecked')) : 'absent');
    }
    console.log('ACF-INSTALL-LINK', !!(await p.$('a[href*="action=install-plugin"]')));
    console.log('TEXT', (await p.textContent('.wrap')).replace(/\s+/g, ' ').trim().slice(0, 1500));
  }
  await b.close();
})();

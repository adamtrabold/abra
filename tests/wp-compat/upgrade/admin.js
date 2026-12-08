// Admin flow helper (real HTTP, logged in as admin/admin).
// node admin.js <base> create-child "<name>"      -> submits the dashboard notice form (abra_create_child)
// node admin.js <base> setup [child-name]         -> submits themes.php?page=abra-setup form (abra_setup); child-name optional
// node admin.js <base> get <path>                 -> GET admin path, prints status + notice detection
const { chromium } = require('../playwright.cjs');
(async () => {
  const [base, cmd, arg, arg2] = process.argv.slice(2);
  const b = await chromium.launch(); const ctx = await b.newContext(); const p = await ctx.newPage();
  const errs = []; p.on('console', m => m.type()==='error' && errs.push(m.text())); p.on('pageerror', e => errs.push('pageerror '+e.message));
  await p.goto(base + '/wp-login.php'); await p.fill('#user_login',process.env.WP_USER||'admin'); await p.fill('#user_pass',process.env.WP_PASS||'admin');
  await Promise.all([p.waitForURL(u => !/wp-login/.test(u.href)), p.press('#user_pass','Enter')]);
  const notice = html => (html.match(/(Notice|Warning|Deprecated|Fatal error|Parse error)<\/b>: [^<]{0,200}|(Warning|Deprecated|Fatal error|Notice): [^<\n]{0,200}/g)||[]).slice(0,5);
  if (cmd === 'create-child') {
    await p.goto(base + '/wp-admin/index.php');
    await p.fill('input[name=abra_child_name]', arg);
    await Promise.all([p.waitForNavigation(), p.click('#abra-child-notice button[type=submit]')]);
    console.log('after create-child url:', p.url());
  } else if (cmd === 'setup') {
    const r = await p.goto(base + '/wp-admin/themes.php?page=abra-setup');
    console.log('setup page', r.status(), notice(await p.content()));
    if (arg) { await p.fill('input[name=child_theme_name]', arg); } else if (await p.$('input[name=create_child]')) { await p.uncheck('input[name=create_child]'); }
    const resp = await Promise.all([p.waitForNavigation(), p.click('button.button-large')]);
    console.log('after setup url:', p.url(), 'status', resp[0] && resp[0].status());
    const html = await p.content(); if (notice(html).length) console.log('NOTICES', notice(html)); if (/Unauthorized|critical error/.test(html)) console.log('ERROR PAGE', html.replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').slice(0,300));
  } else if (cmd === 'activate') {
    // real admin flow: themes.php?action=activate&stylesheet=<arg>&_wpnonce=... then follow redirect
    await p.goto(base + '/wp-admin/themes.php');
    const href = await p.evaluate(s => { const a=[...document.querySelectorAll('a')].find(a=>a.href.includes('action=activate')&&a.href.includes('stylesheet='+s+'&')); return a&&a.href; }, arg);
    if (!href) { console.log('no activate link for', arg); } else { const r = await p.goto(href); console.log('activated ->', p.url(), r.status(), notice(await p.content())); }
  } else if (cmd === 'get') {
    const r = await p.goto(base + arg); const html = await p.content();
    console.log(r.status(), arg, 'notices:', JSON.stringify(notice(html)));
  }
  if (errs.length) console.log('console:', errs.join(' | ').slice(0,500));
  await b.close();
})();

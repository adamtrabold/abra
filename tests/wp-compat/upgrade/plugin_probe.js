// node plugin_probe.js <base> : front-end + admin smoke for the currently active plugin set.
// Prints one line per URL: status, PHP notices found in body, console/page errors. Exit 1 on any non-expected status/notice.
const { chromium } = require('../playwright.cjs');
const NOTICE = /<b>(Notice|Warning|Deprecated|Fatal error|Parse error)<\/b>:\s[^<\n]{0,200}|(Fatal error|Parse error): [^<\n]{0,160} on line \d+/;
(async () => {
  const base = process.argv[2]; const b = await chromium.launch(); const ctx = await b.newContext(); const p = await ctx.newPage();
  let errs = []; p.on('console', m => m.type()==='error' && errs.push(m.text().slice(0,200))); p.on('pageerror', e => errs.push('pageerror: '+e.message.slice(0,200)));
  let bad = 0;
  const visit = async (u, expect=200, opts={}) => {
    errs = []; const r = await p.goto(base+u, {waitUntil:'load'}); await p.waitForTimeout(opts.wait||300);
    const html = await p.content(); const n = html.match(NOTICE);
    // filter noise: external network failures in the sandbox
    const e = errs.filter(x => !/Permissions policy violation: unload|ERR_TUNNEL|ERR_CONNECTION|ERR_NAME|Failed to load resource: net::|404 \(Not Found\)/.test(x));
    const ok = r.status()===expect && !n && (opts.allowConsole || !e.length); if(!ok) bad++;
    console.log(`${ok?'ok  ':'FAIL'} ${r.status()} ${u}${n?'  NOTICE: '+n[0].slice(0,140):''}${e.length?'  CONSOLE: '+e.join(' | ').slice(0,300):''}`);
  };
  for (const u of ['/', '/blog/', '/about/', '/fixture-post-01/', '/kitchen-sink/', '/?s=fixture']) await visit(u);
  await visit('/nonexistent-url/', 404);
  await p.goto(base+'/wp-login.php'); await p.fill('#user_login','admin'); await p.fill('#user_pass','admin');
  await Promise.all([p.waitForURL(u=>!/wp-login/.test(u.href)), p.press('#user_pass','Enter')]);
  for (const u of ['/wp-admin/index.php','/wp-admin/themes.php','/wp-admin/plugins.php','/wp-admin/edit.php?post_type=page','/wp-admin/options-general.php','/wp-admin/site-editor.php'])
    await visit(u, 200, {wait: u.includes('site-editor')?4000:300, allowConsole: true});
  // block editor on a page, with Welcome guide dismissed
  errs = []; await p.goto(base+'/wp-admin/post-new.php?post_type=page'); await p.waitForTimeout(6000);
  const edErr = errs.filter(x => !/Permissions policy violation: unload|ERR_TUNNEL|ERR_CONNECTION|ERR_NAME|Failed to load resource: net::|404 \(Not Found\)/.test(x));
  const hasEditor = await p.evaluate(() => !!(window.wp && wp.data && wp.data.select('core/editor')));
  console.log(`${hasEditor && !edErr.length?'ok  ':'FAIL'} block-editor(new page) loaded=${hasEditor}${edErr.length?' CONSOLE: '+edErr.join(' | ').slice(0,300):''}`); if(!hasEditor||edErr.length) bad++;
  await b.close(); process.exit(bad?1:0);
})();

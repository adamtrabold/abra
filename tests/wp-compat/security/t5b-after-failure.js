// T5b: what does the site look like AFTER a failed generation (immutable themes dir)? Before the F1 fix the active theme
// was switched to a missing folder: blank front end, then core silently reverted to another theme on the next admin load.
const L = require('./lib');
(async () => {
  L.sh(`chattr -i ${L.THEMES}`); L.reset();
  const admin = await L.login('admin', 'admin');
  const n = (await L.scrape(admin, '/wp-admin/index.php', 'abra_nonce')).nonce;
  L.sh(`chattr +i ${L.THEMES}`);
  try {
    const r = await admin.post('/wp-admin/admin-post.php', { form: { action: 'abra_create_child', abra_nonce: n, abra_child_name: 'RO Proj' } });
    const body = await r.text();
    L.check('POST create_child (themes dir immutable): clean 302, no PHP warnings', r.status() === 302 && !/Warning|Fatal/.test(body), r.status());
    L.check('stylesheet option unchanged right after', L.wp('option', 'get', 'stylesheet') === 'abra' && !L.fs.existsSync(`${L.THEMES}/ro-proj`));
    const an = await L.anon();
    for (const u of ['/', '/about/']) { const x = await an.get(u); const t = await x.text(); L.check(`GET ${u} renders with Abra`, x.status() === 200 && t.length > 1000 && /themes\/abra\//.test(t), `${x.status()} bytes ${t.length}`); }
    const a = await admin.get('/wp-admin/themes.php'); const at = await a.text();
    L.check('admin themes.php: no "active theme is broken" revert', a.status() === 200 && !/theme is broken/i.test(at) && L.wp('option', 'get', 'stylesheet') === 'abra', L.wp('option', 'get', 'stylesheet'));
    const notice = (at.match(/id="abra-result-notice">([\s\S]*?)<\/div>/) || [, ''])[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    L.check('admin sees why the child theme was not created', /The child theme was not created/.test(notice) && /Could not create the folder/.test(notice), notice);
  } finally { L.sh(`chattr -i ${L.THEMES}`); L.reset(); }
  L.done();
})();

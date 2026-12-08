// T1: access control + nonce + CSRF for the three handlers and the setup page.
const L = require('./lib');
(async () => {
  const out = [];
  const log = (k, v) => { out.push([k, v]); console.log('     ' + k.padEnd(62), v); };
  L.reset();
  const admin = await L.login('admin', 'admin');
  const adminNonce = (await L.scrape(admin, '/wp-admin/themes.php?page=abra-setup', 'abra_setup_nonce')).nonce;
  const adminDash = await L.scrape(admin, '/wp-admin/index.php', 'abra_nonce');
  const adminChildNonce = adminDash.nonce;
  const adminDismiss = (adminDash.text.match(/abra_dismiss_child&(?:amp;|#038;)_wpnonce=(\w+)/) || [])[1];
  L.check('admin: setup nonce and create-child form present', !!adminNonce && !!adminChildNonce);
  for (const role of ['subscriber', 'author', 'editor']) {
    const c = await L.login(role, role);
    const before = L.themeDirs().join(',');
    const p = await c.get('/wp-admin/themes.php?page=abra-setup'); log(`${role}: GET setup page`, p.status());
    L.check(`${role}: setup page refused`, p.status() === 403, p.status());
    const d = await L.scrape(c, '/wp-admin/index.php', 'abra_nonce');
    L.check(`${role}: dashboard does not render the create-child form`, !d.nonce && !/abra-child-notice/.test(d.text));
    L.check(`${role}: dashboard does not render the dismiss link`, !/abra_dismiss_child/.test(d.text));
    let r = await c.post('/wp-admin/admin-post.php', { form: { action: 'abra_setup', abra_setup_nonce: adminNonce, create_child: 1, child_theme_name: 'Hax ' + role } });
    L.check(`${role}: POST abra_setup with admin's nonce refused (403)`, r.status() === 403, r.status());
    r = await c.post('/wp-admin/admin-post.php', { form: { action: 'abra_create_child', abra_nonce: adminChildNonce, abra_child_name: 'Own ' + role } });
    L.check(`${role}: POST abra_create_child refused (403)`, r.status() === 403, r.status());
    r = await c.get(`/wp-admin/admin-post.php?action=abra_dismiss_child&_wpnonce=${adminDismiss}`);
    L.check(`${role}: dismiss refused, option untouched (F6)`, r.status() === 403 && !/^1/.test(L.wp('option', 'get', 'abra_child_dismissed')), r.status());
    L.check(`${role}: no theme folder written`, before === L.themeDirs().join(','));
  }
  const an = await L.anon();
  let r = await an.post('/wp-admin/admin-post.php', { form: { action: 'abra_setup', abra_setup_nonce: 'x', create_pages: 1 } }); log('anon: POST abra_setup', r.status() + ' ' + (r.headers().location || ''));
  L.check('anon: POST abra_setup does nothing (400, no handler for nopriv)', r.status() === 400);
  r = await an.post('/wp-admin/admin-post.php', { form: { action: 'abra_create_child', abra_nonce: 'x', abra_child_name: 'a' } });
  L.check('anon: POST abra_create_child 400', r.status() === 400);
  r = await an.post('/wp-admin/admin-post.php?action=abra_dismiss_child');
  L.check('anon: abra_dismiss_child 400', r.status() === 400);
  r = await admin.post('/wp-admin/admin-ajax.php', { form: { action: 'wp_dismiss_notice', option_name: 'x', dismissible_length: '1', nonce: 'x' } });
  L.check('dismiss-notice.js removed; no wp_dismiss_notice AJAX action', r.status() === 400 && !L.fs.existsSync(`${L.THEMES}/abra/lib/js/dismiss-notice.js`), r.status());
  // admin: missing / bad nonce, GET
  const before = L.themeDirs().join(',');
  r = await admin.post('/wp-admin/admin-post.php', { form: { action: 'abra_setup', create_child: 1, child_theme_name: 'NoNonce' } }); L.check('admin: abra_setup NO nonce 403', r.status() === 403, r.status());
  r = await admin.post('/wp-admin/admin-post.php', { form: { action: 'abra_setup', abra_setup_nonce: 'deadbeef00', create_child: 1, child_theme_name: 'BadNonce' } }); L.check('admin: abra_setup BAD nonce 403', r.status() === 403, r.status());
  r = await admin.post('/wp-admin/admin-post.php', { form: { action: 'abra_create_child', abra_child_name: 'NoNonce2' } }); L.check('admin: abra_create_child NO nonce 403', r.status() === 403, r.status());
  r = await admin.post('/wp-admin/admin-post.php', { form: { action: 'abra_create_child', abra_nonce: adminNonce, abra_child_name: 'WrongActionNonce' } }); L.check('admin: create_child with setup-action nonce 403', r.status() === 403, r.status());
  r = await admin.get('/wp-admin/admin-post.php?action=abra_dismiss_child&_wpnonce=deadbeef00'); L.check('admin: dismiss with bad nonce 403', r.status() === 403, r.status());
  L.check('themes dir unchanged by rejected requests', before === L.themeDirs().join(','));
  r = await admin.get(`/wp-admin/admin-post.php?action=abra_setup&abra_setup_nonce=${adminNonce}&create_pages=1&create_child=1&child_theme_name=GetCsrf`);
  L.check('admin: GET (not POST) abra_setup with valid nonce refused (405), nothing marked complete (F13)', r.status() === 405 && !/^1/.test(L.wp('option', 'get', 'abra_setup_complete')), r.status());
  r = await admin.post('/wp-admin/admin-post.php', { headers: { Origin: 'http://evil.example', Referer: 'http://evil.example/' }, form: { action: 'abra_setup', create_pages: 1 } });
  L.check('admin: cross-origin POST without nonce 403', r.status() === 403, r.status());
  r = await admin.get(`/wp-admin/admin-post.php?action=abra_dismiss_child&_wpnonce=${adminDismiss}`);
  L.check('admin: dismiss with own nonce works (302, option set)', r.status() === 302 && /^1/.test(L.wp('option', 'get', 'abra_child_dismissed')), r.status());
  L.wp('option', 'delete', 'abra_child_dismissed');
  require('fs').writeFileSync(__dirname + '/results-t1.json', JSON.stringify(out, null, 1));
  L.done();
})();

// T1: access control + nonce + CSRF for both handlers and the setup page.
const L = require('./lib');
(async () => {
  const out = [];
  const log = (k, v) => { out.push([k, v]); console.log(k.padEnd(62), v); };
  L.reset();
  const admin = await L.login('admin', 'admin');
  const adminNonce = (await L.scrape(admin, '/wp-admin/themes.php?page=abra-setup', 'abra_setup_nonce')).nonce;
  const adminChildNonce = (await L.scrape(admin, '/wp-admin/index.php', 'abra_nonce')).nonce;
  log('admin setup nonce scraped', !!adminNonce); log('admin create_child nonce scraped (dashboard notice)', !!adminChildNonce);
  for (const role of ['subscriber', 'author', 'editor']) {
    const c = await L.login(role, role);
    const p = await c.get('/wp-admin/themes.php?page=abra-setup'); log(`${role}: GET setup page`, p.status());
    const d = await L.scrape(c, '/wp-admin/index.php', 'abra_nonce');
    log(`${role}: dashboard shows create-child form (nonce leaked to role)`, !!d.nonce);
    const n2 = (await L.scrape(c, '/wp-admin/index.php', '_wpnonce')).nonce;
    const dismiss = d.text.match(/admin-post\.php\?action=abra_dismiss_child&#038;_wpnonce=(\w+)/) || d.text.match(/abra_dismiss_child&(?:amp;|#038;)_wpnonce=(\w+)/);
    log(`${role}: dashboard shows dismiss link nonce`, !!dismiss);
    // replay admin nonce as low-priv
    let r = await c.post('/wp-admin/admin-post.php', { form: { action: 'abra_setup', abra_setup_nonce: adminNonce, create_child: 1, child_theme_name: 'Hax ' + role } });
    log(`${role}: POST abra_setup w/ admin nonce`, r.status());
    r = await c.post('/wp-admin/admin-post.php', { form: { action: 'abra_create_child', abra_nonce: d.nonce || 'x', abra_child_name: 'Own ' + role } });
    log(`${role}: POST abra_create_child w/ OWN valid nonce`, r.status() + ' ' + (await r.text()).replace(/\s+/g, ' ').match(/<p>(.*?)<\/p>/)?.[1]);
    if (dismiss) {
      r = await c.get(`/wp-admin/admin-post.php?action=abra_dismiss_child&_wpnonce=${dismiss[1]}`);
      log(`${role}: dismiss (global option) w/ own nonce`, r.status() + ' abra_child_dismissed=' + L.wp('option', 'get', 'abra_child_dismissed').replace(/\n/g,' '));
      L.wp('option', 'delete', 'abra_child_dismissed');
    }
  }
  const an = await L.anon();
  let r = await an.post('/wp-admin/admin-post.php', { form: { action: 'abra_setup', abra_setup_nonce: 'x', create_pages: 1 } }); log('anon: POST abra_setup', r.status() + ' ' + (r.headers().location || ''));
  r = await an.post('/wp-admin/admin-post.php', { form: { action: 'abra_create_child', abra_nonce: 'x', abra_child_name: 'a' } }); log('anon: POST abra_create_child', r.status() + ' ' + (r.headers().location || ''));
  r = await an.post('/wp-admin/admin-post.php?action=abra_dismiss_child'); log('anon: admin_post abra_dismiss_child', r.status());
  r = await an.post('/wp-admin/admin-ajax.php', { form: { action: 'wp_dismiss_notice', option_name: 'x', dismissible_length: '1', nonce: 'x' } }); log('anon: ajax wp_dismiss_notice', r.status() + ' ' + (await r.text()).slice(0, 40));
  r = await admin.post('/wp-admin/admin-ajax.php', { form: { action: 'wp_dismiss_notice', option_name: 'x', dismissible_length: '1', nonce: 'x' } }); log('admin: ajax wp_dismiss_notice', r.status() + ' ' + (await r.text()).slice(0, 40));
  // admin: missing / bad nonce, GET
  const before = L.themeDirs().join(',');
  r = await admin.post('/wp-admin/admin-post.php', { form: { action: 'abra_setup', create_child: 1, child_theme_name: 'NoNonce' } }); log('admin: abra_setup NO nonce', r.status() + ' ' + (await r.text()).replace(/\s+/g, ' ').match(/<p>(.*?)<\/p>/)?.[1]);
  r = await admin.post('/wp-admin/admin-post.php', { form: { action: 'abra_setup', abra_setup_nonce: 'deadbeef00', create_child: 1, child_theme_name: 'BadNonce' } }); log('admin: abra_setup BAD nonce', r.status());
  r = await admin.post('/wp-admin/admin-post.php', { form: { action: 'abra_create_child', abra_child_name: 'NoNonce2' } }); log('admin: abra_create_child NO nonce', r.status());
  r = await admin.post('/wp-admin/admin-post.php', { form: { action: 'abra_create_child', abra_nonce: adminNonce, abra_child_name: 'WrongActionNonce' } }); log('admin: create_child with setup-action nonce', r.status());
  log('themes dir unchanged by rejected requests', before === L.themeDirs().join(','));
  r = await admin.get(`/wp-admin/admin-post.php?action=abra_setup&abra_setup_nonce=${adminNonce}&create_pages=1&create_child=1&child_theme_name=GetCsrf`); log('admin: GET (not POST) abra_setup w/ valid nonce -> accepted?', r.status() + ' ' + (r.headers().location || '') + ' theme dirs: ' + L.themeDirs().join(','));
  // cross-origin: attacker page cannot read the nonce; a forged POST with Origin/Referer from other site but no nonce
  r = await admin.post('/wp-admin/admin-post.php', { headers: { Origin: 'http://evil.example', Referer: 'http://evil.example/' }, form: { action: 'abra_setup', create_pages: 1 } }); log('admin: cross-origin POST no nonce', r.status());
  r = await admin.post('/wp-admin/admin-post.php', { headers: { Origin: 'http://evil.example', Referer: 'http://evil.example/' }, form: { action: 'abra_setup', abra_setup_nonce: adminNonce, create_pages: 1 } }); log('admin: cross-origin POST WITH valid nonce (nonce-only protection; referer not checked for value)', r.status() + ' ' + (r.headers().location || ''));
  log('wp users', L.wp('user', 'list', '--fields=ID,user_login,roles', '--format=csv').replace(/\n/g, ' | '));
  require('fs').writeFileSync(__dirname + '/results-t1.json', JSON.stringify(out, null, 1));
  process.exit(0);
})();

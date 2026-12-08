// T6: multisite (original manual probe; the assertions now live in tests/wp-compat/upgrade/multisite.sh). A site administrator (manage_options + switch_themes, but NOT install_themes/edit_themes) writes a theme
// directory into the network-wide wp-content/themes via both handlers. Needs a multisite fixture (see SECURITY-FINDINGS.md).
// Env: B=http://localhost:8162 W=<w2 workdir>
const L = require('./lib');
(async () => {
  const sa = await L.login('siteadmin', 'siteadmin');
  console.log('siteadmin GET dashboard:', (await sa.get('/wp-admin/index.php')).status());
  const d = await L.scrape(sa, '/wp-admin/index.php', 'abra_nonce'); console.log('dashboard notice nonce present:', !!d.nonce, 'status', d.status);
  const before = L.themeDirs();
  let r = await sa.post('/wp-admin/admin-post.php', { form: { action: 'abra_create_child', abra_nonce: d.nonce, abra_child_name: 'Squatted By Site Admin' } });
  console.log('abra_create_child as site admin:', r.status(), r.headers().location);
  const s = await L.scrape(sa, '/wp-admin/themes.php?page=abra-setup', 'abra_setup_nonce'); console.log('setup page for site admin:', s.status, !!s.nonce);
  console.log('new dirs in shared wp-content/themes:', L.themeDirs().filter(x => !before.includes(x)));
  console.log('install_themes for siteadmin:', L.wpEval('wp_set_current_user(get_user_by("login","siteadmin")->ID); echo var_export(current_user_can("install_themes"),true);') );
  console.log('POST /wp-admin/theme-install.php equivalent as site admin:', (await sa.get('/wp-admin/theme-install.php')).status());
  process.exit(0);
})();

// T5: failure paths. A: themes dir immutable (chattr +i; simulates read-only FS even as root). B: same via create_child handler.
// C: a regular FILE occupies the slug. D: DISALLOW_FILE_MODS=true. E: write fails half-way (theme folder made immutable
// after mkdir) => partial folder removed. Asserts F1/F2/F3: no switch to a missing theme,
// honest notice, setup left incomplete, nothing half-written.
const L = require('./lib');
const cfg = `${L.WP}/wp-config.php`;
function clean() {
  L.sh(`chattr -i ${L.THEMES} 2>/dev/null; for d in ${L.THEMES}/*; do chattr -i "$d" 2>/dev/null; done; rm -rf ${L.THEMES}/blocker`); L.reset();
  L.wpEval(`foreach(['home','blog','abra-design-system'] as $s){ foreach(get_posts(['name'=>$s,'post_type'=>'page','post_status'=>['publish','private','draft','trash'],'numberposts'=>-1]) as $p) wp_delete_post($p->ID,true);} update_option('show_on_front','posts'); update_option('page_on_front',0);`);
  L.wp('rewrite', 'structure', '');
}
const state = () => JSON.parse(L.wpEval(`echo json_encode(['stylesheet'=>get_option('stylesheet'),'setup_complete'=>get_option('abra_setup_complete'),'pages'=>array_map(fn($p)=>$p->post_name.':'.$p->post_status, get_posts(['post_type'=>'page','post_status'=>['publish','private'],'numberposts'=>-1,'post_name__in'=>['home','blog','abra-design-system']])),'permalinks'=>get_option('permalink_structure'),'front'=>get_option('show_on_front')]);`));
async function post(c, form, label) {
  const before = L.themeDirs().join(',');
  const r = await c.post('/wp-admin/admin-post.php', { form });
  const t = await r.text();
  const warn = (t.match(/(Warning|Fatal error|Notice|Deprecated)[^<]{0,160}/g) || []).slice(0, 3);
  const loc = (r.headers().location || '').replace(L.B, '');
  const notice = await L.resultNotice(c, r.headers().location);
  const st = state();
  console.log(`     ${label}: http=${r.status()} loc=${loc} warnings=${JSON.stringify(warn)}`);
  console.log('        state:', JSON.stringify(st), '| notice:', notice.title, '|', notice.items.map(i => i.ok + ':' + i.text).join(' / '));
  const front = await (await L.anon()).get('/'); const fb = await front.text();
  L.check(`${label}: no PHP warnings, redirect (302)`, r.status() === 302 && warn.length === 0, r.status() + ' ' + warn.join(' '));
  L.check(`${label}: active theme unchanged (abra) and no theme folder left behind`, st.stylesheet === 'abra' && before === L.themeDirs().join(','), st.stylesheet + ' ' + L.themeDirs().join(','));
  L.check(`${label}: front end still renders`, front.status() === 200 && fb.length > 1000 && /wp-theme-abra|themes\/abra\//.test(fb), front.status() + ' ' + fb.length);
  return { r, loc, notice, st, t };
}
(async () => {
  const admin = await L.login('admin', 'admin');
  const sNonce = async () => (await L.scrape(admin, '/wp-admin/themes.php?page=abra-setup', 'abra_setup_nonce')).nonce;
  const cNonce = async () => (await L.scrape(admin, '/wp-admin/index.php', 'abra_nonce')).nonce;
  const all = { create_child: '1', create_pages: '1', set_permalinks: '1', create_design_system: '1', child_theme_name: 'RO Proj' };

  clean(); let n = await sNonce(); L.sh(`chattr +i ${L.THEMES}`);
  let x = await post(admin, { action: 'abra_setup', abra_setup_nonce: n, ...all }, 'A setup, themes dir immutable');
  L.check('A: setup reports child failure, other steps done, setup left incomplete (F2)', /abra_setup=incomplete/.test(x.loc) && x.notice.items.some(i => i.ok === 'false' && /Child theme not created: Could not create the folder/.test(i.text)) && !x.st.setup_complete && x.st.pages.length === 3 && x.st.permalinks === '/%postname%/', JSON.stringify(x.notice));

  clean(); n = await cNonce(); L.sh(`chattr +i ${L.THEMES}`);
  x = await post(admin, { action: 'abra_create_child', abra_nonce: n, abra_child_name: 'RO Proj' }, 'B create_child, themes dir immutable');
  L.check('B: error notice instead of success', /The child theme was not created/.test(x.notice.title) && x.notice.items.some(i => /Could not create the folder/.test(i.text)), JSON.stringify(x.notice));

  clean(); L.fs.writeFileSync(`${L.THEMES}/blocker`, 'i am a file');
  x = await post(admin, { action: 'abra_setup', abra_setup_nonce: await sNonce(), ...all, child_theme_name: 'Blocker' }, 'C regular file named like the slug');
  L.check('C: collision with a file reported, file untouched', x.notice.items.some(i => i.ok === 'false' && /already exists/.test(i.text)) && L.fs.readFileSync(`${L.THEMES}/blocker`, 'utf8') === 'i am a file', JSON.stringify(x.notice));

  // E: mkdir succeeds, a later step fails -> folder removed, nothing switched. A parent template that is a
  // dangling symlink can't be read (chmod 000 doesn't stop root), so the copy fails half-way.
  clean();
  const tpl = `${L.THEMES}/abra/templates/404.html`;
  L.sh(`mv '${tpl}' '${tpl}.bak'; ln -s /nonexistent/abra-test '${tpl}'`);
  try {
    x = await post(admin, { action: 'abra_create_child', abra_nonce: await cNonce(), abra_child_name: 'Half Proj' }, 'E write fails after mkdir (templates/404.html unreadable)');
    L.check('E: partial folder removed, error names the file', !L.fs.existsSync(`${L.THEMES}/half-proj`) && x.notice.items.some(i => /404\.html/.test(i.text)), JSON.stringify(x.notice));
  } finally { L.sh(`rm -f '${tpl}'; mv '${tpl}.bak' '${tpl}'`); }

  // F: Site Editor copy fails half-way (template part insert refused) -> copied posts deleted, folder removed, no switch.
  clean();
  L.wp('eval-file', `${__dirname}/../upgrade/customise.php`);
  const mu = `${L.WP}/wp-content/mu-plugins/abra-test-refuse-part.php`;
  L.fs.mkdirSync(`${L.WP}/wp-content/mu-plugins`, { recursive: true });
  L.fs.writeFileSync(mu, `<?php add_filter('wp_insert_post_empty_content', fn($e, $p) => (($p['post_type'] ?? '') === 'wp_template_part' && str_contains((string) wp_get_referer(), 'abra')) || (($p['post_type'] ?? '') === 'wp_template_part' && doing_action('admin_post_abra_create_child')) ? true : $e, 10, 2);`);
  const countPosts = () => L.wpEval(`echo count(get_posts(['post_type'=>['wp_template','wp_template_part','wp_global_styles'],'post_status'=>'any','numberposts'=>-1]));`);
  const before = countPosts();
  try {
    x = await post(admin, { action: 'abra_create_child', abra_nonce: await cNonce(), abra_child_name: 'Copy Fail' }, 'F Site Editor copy fails half-way');
    L.check('F: copied posts rolled back, folder removed, error shown', countPosts() === before && !L.fs.existsSync(`${L.THEMES}/copy-fail`) && x.notice.items.some(i => /Could not copy .Header. from the Site Editor/.test(i.text)), `${before}->${countPosts()} ${JSON.stringify(x.notice)}`);
  } finally { L.fs.unlinkSync(mu); }
  L.wpEval(`foreach(get_posts(['post_type'=>['wp_template','wp_template_part','wp_global_styles'],'post_status'=>'any','numberposts'=>-1]) as $p) wp_delete_post($p->ID,true);`);

  clean();
  const orig = L.fs.readFileSync(cfg, 'utf8');
  L.fs.writeFileSync(cfg, orig.replace("define('FS_METHOD', 'direct');", "define('FS_METHOD', 'direct'); define('DISALLOW_FILE_MODS', true);"));
  L.sh('sleep 3'); // php -S runs opcache with revalidate_freq=2: let it see the new wp-config.php
  try {
    const page = await (await admin.get('/wp-admin/themes.php?page=abra-setup')).text();
    L.check('D: setup page hides the child-theme fields and ACF install link, explains why (F3)', !/name="create_child"/.test(page) && !/update\.php\?action=install-plugin/.test(page) && /add or change theme files/.test(page) && /Installing plugins is turned off/.test(page));
    L.check('D: dashboard does not render the create-child form', !/abra-child-notice/.test(await (await admin.get('/wp-admin/index.php')).text()));
    x = await post(admin, { action: 'abra_setup', abra_setup_nonce: await sNonce(), ...all, child_theme_name: 'Locked Down' }, 'D DISALLOW_FILE_MODS, setup handler (forged create_child)');
    L.check('D: child step refused with explanation, rest of setup done', x.notice.items.some(i => i.ok === 'false' && /add or change theme files/.test(i.text)) && x.st.pages.length === 3, JSON.stringify(x.notice));
    const r = await admin.post('/wp-admin/admin-post.php', { form: { action: 'abra_create_child', abra_nonce: 'x', abra_child_name: 'Locked Down 2' } });
    L.check('D2: create_child handler refused (403), nothing written', r.status() === 403 && !L.fs.existsSync(`${L.THEMES}/locked-down-2`), r.status());
  } finally { L.fs.writeFileSync(cfg, orig); L.sh('sleep 3'); }
  clean(); L.done();
})();

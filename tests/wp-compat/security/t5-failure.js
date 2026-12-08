// T5: failure paths. A: themes dir immutable (chattr +i; simulates read-only FS even as root). B: same via create_child handler.
// C: a regular FILE occupies the slug. D: DISALLOW_FILE_MODS=true. Judge: does the handler claim success / leave half state?
const L = require('./lib');
const cfg = `${L.WP}/wp-config.php`;
function clean() {
  L.sh(`chattr -i ${L.THEMES} 2>/dev/null; rm -rf ${L.THEMES}/blocker`); L.reset();
  L.wpEval(`foreach(['home','blog','abra-design-system'] as $s){ foreach(get_posts(['name'=>$s,'post_type'=>'page','post_status'=>['publish','private','draft','trash'],'numberposts'=>-1]) as $p) wp_delete_post($p->ID,true);} update_option('show_on_front','posts'); update_option('page_on_front',0);`);
  L.wp('rewrite', 'structure', '');
}
const state = () => L.wpEval(`echo json_encode(['stylesheet'=>get_option('stylesheet'),'setup_complete'=>get_option('abra_setup_complete'),'pages'=>array_map(fn($p)=>$p->post_name.':'.$p->post_status, get_posts(['post_type'=>'page','post_status'=>['publish','private'],'numberposts'=>-1,'name__in'=>['home','blog','abra-design-system']])),'permalinks'=>get_option('permalink_structure'),'front'=>get_option('show_on_front')]);`);
async function post(c, form, label) {
  const r = await c.post('/wp-admin/admin-post.php', { form });
  const t = await r.text();
  const warn = (t.match(/(Warning|Fatal error|Notice|Deprecated)[^<]{0,160}/g) || []).slice(0, 3);
  console.log(`${label}: http=${r.status()} loc=${(r.headers().location || '').replace(L.B, '')} warnings=${JSON.stringify(warn)}`);
  console.log('   state:', state());
  console.log('   dirs:', L.themeDirs().join(','));
}
(async () => {
  const admin = await L.login('admin', 'admin');
  const sNonce = async () => (await L.scrape(admin, '/wp-admin/themes.php?page=abra-setup', 'abra_setup_nonce')).nonce;
  const cNonce = async () => (await L.scrape(admin, '/wp-admin/index.php', 'abra_nonce')).nonce;
  const all = { create_child: '1', create_pages: '1', create_design_system: '1', child_theme_name: 'RO Proj' };
  clean(); L.sh(`chattr +i ${L.THEMES}`);
  console.log('A: themes dir immutable, setup handler with all options'); await post(admin, { action: 'abra_setup', abra_setup_nonce: await sNonce(), ...all }, 'A');
  clean(); L.sh(`chattr +i ${L.THEMES}`);
  console.log('B: themes dir immutable, create_child handler'); await post(admin, { action: 'abra_create_child', abra_nonce: await cNonce(), abra_child_name: 'RO Proj' }, 'B');
  clean(); L.fs.writeFileSync(`${L.THEMES}/blocker`, 'i am a file');
  console.log('C: regular file named like the slug, setup handler'); await post(admin, { action: 'abra_setup', abra_setup_nonce: await sNonce(), ...all, child_theme_name: 'Blocker' }, 'C');
  console.log('   front page after C:', (await (await L.anon().then(a => a.get('/'))).text()).length > 0 ? 'rendered' : 'empty', '| active theme valid?', L.wpEval('echo wp_get_theme()->exists()?"yes":"NO"; echo " errors=", json_encode(wp_get_theme()->errors()?wp_get_theme()->errors()->get_error_messages():null);'));
  clean(); L.sh(`chattr -i ${L.THEMES}; rm -rf ${L.THEMES}/blocker`);
  const orig = L.fs.readFileSync(cfg, 'utf8');
  L.fs.writeFileSync(cfg, orig.replace("define('FS_METHOD', 'direct');", "define('FS_METHOD', 'direct'); define('DISALLOW_FILE_MODS', true);"));
  try { console.log('D: DISALLOW_FILE_MODS=true, setup handler'); await post(admin, { action: 'abra_setup', abra_setup_nonce: await sNonce(), ...all, child_theme_name: 'Locked Down' }, 'D'); 
    clean(); console.log('D2: DISALLOW_FILE_MODS=true, create_child handler'); await post(admin, { action: 'abra_create_child', abra_nonce: await cNonce(), abra_child_name: 'Locked Down 2' }, 'D2');
    console.log('   page shows ACF install link while file mods disabled:', /update\.php\?action=install-plugin/.test(await (await admin.get('/wp-admin/themes.php?page=abra-setup')).text()));
  } finally { L.fs.writeFileSync(cfg, orig); }
  clean(); process.exit(0);
})();

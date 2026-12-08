// T3: setup handler: all 16 combinations of the 4 checkboxes x run twice; each box does only its own action,
// a second run is idempotent, blog_public is never touched. Start state: plain permalinks, latest posts on front.
const L = require('./lib');
function opts() { const j = JSON.parse(L.wp('option', 'list', '--format=json', '--autoload=on') || '[]'); const m = {}; for (const o of j) if (!/^_transient|^_site_transient|^cron$|session_tokens|^recently_activated|^theme_mods_|^theme_switched|^abra_install_fingerprint|^current_theme$|^rewrite_rules$/.test(o.option_name)) m[o.option_name] = o.option_value; return m; }
function pages() { return L.wp('post', 'list', '--post_type=page', '--post_status=any', '--fields=ID,post_name,post_status', '--format=csv').split('\n').slice(1).sort().join(' | '); }
function clean() {
  L.reset();
  L.wpEval(`foreach(['home','blog','abra-design-system'] as $s){ foreach(get_posts(['post_name__in'=>[$s],'post_type'=>'page','post_status'=>['publish','private','draft','trash','pending','future'],'numberposts'=>-1]) as $p) wp_delete_post($p->ID,true);}`);
  L.wp('option', 'update', 'show_on_front', 'posts'); L.wp('option', 'update', 'page_on_front', '0'); L.wp('option', 'update', 'page_for_posts', '0');
  L.wp('rewrite', 'structure', ''); L.wp('option', 'update', 'blog_public', '0');
}
(async () => {
  const admin = await L.login('admin', 'admin');
  const keys = ['show_on_front', 'page_on_front', 'page_for_posts', 'permalink_structure', 'blog_public', 'stylesheet', 'template', 'abra_setup_complete'];
  const names = ['create_child', 'create_pages', 'set_permalinks', 'create_design_system'];
  for (let mask = 0; mask < 16; mask++) {
    const f = {}; names.forEach((n, i) => { f[n] = !!(mask & (1 << i)); });
    clean();
    const before = opts();
    const runs = [];
    for (let run = 1; run <= 2; run++) {
      const nonce = (await L.scrape(admin, '/wp-admin/themes.php?page=abra-setup', 'abra_setup_nonce')).nonce;
      const form = { action: 'abra_setup', abra_setup_nonce: nonce, child_theme_name: 'Combo Proj' };
      for (const k in f) if (f[k]) form[k] = '1';
      const r = await admin.post('/wp-admin/admin-post.php', { form });
      const o = opts();
      runs.push({ http: r.status(), loc: r.headers().location || '', o, pages: pages(), dirs: L.themeDirs().filter(d => d === 'combo-proj').join(','), other: Object.keys(o).filter(k => before[k] !== o[k] && !keys.includes(k)) });
    }
    const tag = `[child=${+f.create_child} pages=${+f.create_pages} perm=${+f.set_permalinks} ds=${+f.create_design_system}]`;
    const [a, b] = runs;
    console.log(`     ${tag} run1: ${keys.map(k => `${k}=${a.o[k] ?? '-'}`).join(' ')} pages=[${a.pages}] other=${a.other.join(',') || 'none'}`);
    L.check(`${tag} both runs redirect to "done"`, runs.every(x => x.http === 302 && /abra_setup=done/.test(x.loc)), runs.map(x => x.loc).join(' '));
    L.check(`${tag} child theme iff ticked`, (a.o.stylesheet === 'combo-proj') === f.create_child && (a.dirs === 'combo-proj') === f.create_child, a.o.stylesheet);
    L.check(`${tag} static front page iff pages ticked`, (a.o.show_on_front === 'page') === f.create_pages, a.o.show_on_front);
    L.check(`${tag} permalinks changed iff permalinks ticked`, (a.o.permalink_structure === '/%postname%/') === f.set_permalinks, a.o.permalink_structure);
    L.check(`${tag} design-system page iff ticked`, /abra-design-system,private/.test(a.pages) === f.create_design_system, a.pages);
    L.check(`${tag} blog_public untouched, no other options changed`, a.o.blog_public === '0' && a.other.length === 0, a.other.join(','));
    L.check(`${tag} second run idempotent (same pages, options, folders)`, a.pages === b.pages && keys.every(k => a.o[k] === b.o[k]) && a.dirs === b.dirs, b.pages);
  }
  clean(); L.done();
})();

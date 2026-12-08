// T3: setup handler: all 8 checkbox combinations x run twice; option/post diffs; consent checks.
const L = require('./lib');
function opts() { const j = JSON.parse(L.wp('option', 'list', '--format=json', '--autoload=on') || '[]'); const m = {}; for (const o of j) if (!/^_transient|^_site_transient|^cron$|session_tokens|^recently_activated/.test(o.option_name)) m[o.option_name] = o.option_value; return m; }
function pages() { return L.wp('post', 'list', '--post_type=page', '--post_status=any', '--fields=post_name,post_status', '--format=csv').split('\n').slice(1).sort().join(' | '); }
function clean() {
  L.reset();
  L.wpEval(`foreach(['home','blog','abra-design-system'] as $s){ foreach(get_posts(['name'=>$s,'post_type'=>'page','post_status'=>['publish','private','draft','trash','pending','future'],'numberposts'=>-1]) as $p) wp_delete_post($p->ID,true);}`);
  L.wp('option', 'update', 'show_on_front', 'posts'); L.wp('option', 'update', 'page_on_front', '0'); L.wp('option', 'update', 'page_for_posts', '0');
  L.wp('rewrite', 'structure', ''); L.wp('option', 'update', 'blog_public', '0');
}
(async () => {
  const admin = await L.login('admin', 'admin');
  const keys = ['show_on_front', 'page_on_front', 'page_for_posts', 'permalink_structure', 'blog_public', 'stylesheet', 'template', 'abra_setup_complete'];
  for (let mask = 0; mask < 8; mask++) {
    const f = { create_child: mask & 1, create_pages: mask & 2, create_design_system: mask & 4 };
    clean();
    const before = opts();
    const out = [];
    for (let run = 1; run <= 2; run++) {
      const nonce = (await L.scrape(admin, '/wp-admin/themes.php?page=abra-setup', 'abra_setup_nonce')).nonce;
      const form = { action: 'abra_setup', abra_setup_nonce: nonce, child_theme_name: 'Combo Proj' };
      for (const k in f) if (f[k]) form[k] = '1';
      const r = await admin.post('/wp-admin/admin-post.php', { form });
      const o = opts();
      out.push(`run${run}: http=${r.status()} ` + keys.map(k => `${k}=${o[k] ?? '-'}`).join(' ') + ` pages=[${pages()}] dirs=${L.themeDirs().filter(d => !['abra', 'index.php', 'ipsum'].some(x => d === x) && !d.startsWith('twenty')).join(',')}`);
      if (run === 1) { const diff = Object.keys(o).filter(k => before[k] !== o[k] && !keys.includes(k)).join(','); out.push('   other option changes: ' + (diff || 'none')); }
    }
    const dsMeta = L.wpEval(`$p=get_page_by_path('abra-design-system'); echo $p? get_post_meta($p->ID,'_wp_page_template',true).' status='.$p->post_status : 'none';`);
    console.log(`\n== child=${!!f.create_child} pages=${!!f.create_pages} ds=${!!f.create_design_system}  ds_template_meta=${dsMeta.split('\n')[0]}`); out.forEach(l => console.log(l));
  }
  clean(); process.exit(0);
})();

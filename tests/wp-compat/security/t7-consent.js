// T7: consent / overwrite behaviour of create_pages on a site that already has configuration; generated child renders; double-submit race.
const L = require('./lib');
(async () => {
  const admin = await L.login('admin', 'admin');
  const nonce = async () => (await L.scrape(admin, '/wp-admin/themes.php?page=abra-setup', 'abra_setup_nonce')).nonce;
  const del = `foreach(['home','blog','abra-design-system'] as $s){ foreach(get_posts(['name'=>$s,'post_type'=>'page','post_status'=>['publish','private','draft','trash'],'numberposts'=>-1]) as $p) wp_delete_post($p->ID,true);}`;
  // 1. existing custom config
  L.reset(); L.wpEval(del + `
    $mine = wp_insert_post(['post_title'=>'My Landing','post_name'=>'landing','post_type'=>'page','post_status'=>'publish']);
    $h = wp_insert_post(['post_title'=>'Home (draft, client copy)','post_name'=>'home','post_type'=>'page','post_status'=>'draft','post_content'=>'client draft']);
    update_option('show_on_front','page'); update_option('page_on_front',$mine); update_option('page_for_posts',0);
    global $wp_rewrite; $wp_rewrite->set_permalink_structure('/%year%/%monthnum%/%postname%/'); flush_rewrite_rules();
    update_option('blog_public','1'); echo "mine=$mine draft_home=$h";`);
  console.log('before:', L.wpEval(`echo json_encode(['front'=>get_option('page_on_front'),'perm'=>get_option('permalink_structure'),'blog_public'=>get_option('blog_public'),'home_status'=>get_page_by_path('home')?get_post_status(get_page_by_path('home')):null]);`));
  await admin.post('/wp-admin/admin-post.php', { form: { action: 'abra_setup', abra_setup_nonce: await nonce(), create_pages: '1' } });
  console.log('after create_pages only:', L.wpEval(`$h=get_posts(['name'=>'home','post_type'=>'page','post_status'=>'any','numberposts'=>1]); echo json_encode(['front_id'=>get_option('page_on_front'),'perm'=>get_option('permalink_structure'),'blog_public'=>get_option('blog_public'),'home_status'=>$h?$h[0]->post_status:null]);`));
  const anon = await L.anon(); const fr = await anon.get('/'); console.log('anon GET / after (front page = draft Home?):', fr.status(), (await fr.text()).length, 'bytes');
  // 1b. trashed pages revived as published
  L.reset(); L.wpEval(del + `$t=wp_insert_post(['post_title'=>'Old Blog','post_name'=>'blog','post_type'=>'page','post_status'=>'trash','post_content'=>'secret old content']);`);
  await admin.post('/wp-admin/admin-post.php', { form: { action: 'abra_setup', abra_setup_nonce: await nonce(), create_pages: '1' } });
  console.log('trashed "blog" page after create_pages:', L.wpEval(`$p=get_page_by_path('blog'); echo $p->post_status.' content='.$p->post_content;`));
  // 1c. public page already squatting the design-system slug (editor could create it): stays public
  L.reset(); L.wpEval(del + `wp_insert_post(['post_title'=>'DS squat','post_name'=>'abra-design-system','post_type'=>'page','post_status'=>'publish']);`);
  await admin.post('/wp-admin/admin-post.php', { form: { action: 'abra_setup', abra_setup_nonce: await nonce(), create_design_system: '1' } });
  console.log('pre-existing PUBLISHED abra-design-system after create_design_system:', L.wpEval(`$p=get_page_by_path('abra-design-system'); echo $p->post_status.' tpl='.get_post_meta($p->ID,'_wp_page_template',true);`), '| anon GET:', (await (await L.anon()).get('/abra-design-system/')).status());
  // 2. generated child renders on admin screens and front
  L.reset(); L.wpEval(del);
  await admin.post('/wp-admin/admin-post.php', { form: { action: 'abra_setup', abra_setup_nonce: await nonce(), create_child: '1', create_pages: '1', create_design_system: '1', child_theme_name: 'Render Test' } });
  for (const u of ['/', '/blog/', '/abra-design-system/', '/wp-admin/themes.php', '/wp-admin/site-editor.php', '/wp-admin/index.php', '/wp-admin/themes.php?page=abra-setup']) {
    const x = await admin.get(u); const t = await x.text(); console.log('child active GET', u.padEnd(40), x.status(), /Warning:|Fatal error|Parse error|Deprecated:|Notice:/.test(t) ? 'PHP-MESSAGES' : 'clean');
  }
  console.log('wp_get_theme: ', L.wpEval(`$t=wp_get_theme(); echo $t->get_stylesheet(),' parent=',$t->parent()->get_stylesheet(),' is_block_theme=',var_export($t->is_block_theme(),true),' errors=',json_encode($t->errors()?$t->errors()->get_error_messages():null);`));
  console.log('child setup page says:', (await (await admin.get('/wp-admin/themes.php?page=abra-setup')).text()).match(/child theme is already active/i) ? 'child already active' : 'form shown');
  // 3. race: two concurrent identical submissions
  L.reset(); L.wpEval(del);
  const n = await nonce();
  const rs = await Promise.all([1, 2, 3].map(() => admin.post('/wp-admin/admin-post.php', { form: { action: 'abra_setup', abra_setup_nonce: n, create_child: '1', create_pages: '1', create_design_system: '1', child_theme_name: 'Race' } })));
  console.log('3 concurrent submits:', rs.map(r => r.status()).join(','), '| dirs:', L.themeDirs().filter(d => /race/.test(d)), '| pages count home/blog/ds:', L.wpEval(`echo count(get_posts(['name__in'=>['home','blog','abra-design-system'],'post_type'=>'page','post_status'=>['publish','private'],'numberposts'=>-1]));`), '| theme json valid:', L.spawnSync('php', ['-r', `json_decode(file_get_contents("${L.THEMES}/race/theme.json"),false,512,JSON_THROW_ON_ERROR);echo "ok";`], { encoding: 'utf8' }).stdout);
  L.reset(); process.exit(0);
})();

// T7: consent / overwrite behaviour of the setup page on a site that already has configuration (F4/F5);
// generated child renders; double-submit race (F7).
const L = require('./lib');
(async () => {
  const admin = await L.login('admin', 'admin');
  const nonce = async () => (await L.scrape(admin, '/wp-admin/themes.php?page=abra-setup', 'abra_setup_nonce')).nonce;
  const del = `foreach(['home','blog','abra-design-system','landing'] as $s){ foreach(get_posts(['post_name__in'=>[$s,$s.'__trashed'],'post_type'=>'page','post_status'=>['publish','private','draft','trash','pending','future'],'numberposts'=>-1]) as $p) wp_delete_post($p->ID,true);}`;
  const setup = async form => { const r = await admin.post('/wp-admin/admin-post.php', { form: { action: 'abra_setup', abra_setup_nonce: await nonce(), ...form } }); return { r, notice: await L.resultNotice(admin, r.headers().location), loc: r.headers().location || '' }; };
  const j = code => JSON.parse(L.wpEval(code));

  // 1. existing custom config: own landing page as front, draft "home", custom permalinks, blog_public=1
  L.reset(); const ids = j(del + `
    $mine = wp_insert_post(['post_title'=>'My Landing','post_name'=>'landing','post_type'=>'page','post_status'=>'publish']);
    $h = wp_insert_post(['post_title'=>'Home (draft, client copy)','post_name'=>'home','post_type'=>'page','post_status'=>'draft','post_content'=>'client draft']);
    update_option('show_on_front','page'); update_option('page_on_front',$mine); update_option('page_for_posts',0);
    global $wp_rewrite; $wp_rewrite->set_permalink_structure('/%year%/%monthnum%/%postname%/'); flush_rewrite_rules();
    update_option('blog_public','1'); echo json_encode(['mine'=>$mine,'home'=>$h]);`);
  const page = await (await admin.get('/wp-admin/themes.php?page=abra-setup')).text();
  L.check('1: setup page offers "Replace the current front page" unchecked and names the current one', /name="replace_front" value="1" style/.test(page) && !/name="replace_front"[^>]*checked/.test(page) && /Front page is now .{1,8}My Landing/.test(page));
  L.check('1: permalink box rendered unchecked with the current structure shown', /name="set_permalinks" value="1"\s+style/.test(page) && /Currently \/%year%\/%monthnum%\/%postname%\//.test(page));
  let x = await setup({ create_pages: '1' });
  let st = j(`$h=get_post(${ids.home}); echo json_encode(['front'=>(int)get_option('page_on_front'),'show'=>get_option('show_on_front'),'perm'=>get_option('permalink_structure'),'blog_public'=>get_option('blog_public'),'home'=>$h->post_status.':'.$h->post_content,'complete'=>(bool)get_option('abra_setup_complete')]);`);
  console.log('     after create_pages only:', JSON.stringify(st), '|', x.notice.items.map(i => i.ok + ':' + i.text).join(' / '));
  L.check('1: own front page kept, permalinks kept, blog_public untouched', st.front === ids.mine && st.show === 'page' && st.perm === '/%year%/%monthnum%/%postname%/' && st.blog_public === '1', JSON.stringify(st));
  L.check('1: draft "home" not used, not changed; notice says so; setup incomplete', st.home === 'draft:client draft' && !st.complete && /abra_setup=incomplete/.test(x.loc) && x.notice.items.some(i => i.ok === 'false' && /already exists but is not published/.test(i.text)), JSON.stringify(x.notice.items));
  const fr = await (await L.anon()).get('/'); L.check('1: anon GET / still 200', fr.status() === 200, fr.status());
  // 1a. explicit opt-in: replace front page + change permalinks (Home published now)
  L.wpEval(`wp_update_post(['ID'=>${ids.home},'post_status'=>'publish']);`);
  x = await setup({ create_pages: '1', replace_front: '1', set_permalinks: '1' });
  st = j(`echo json_encode(['front'=>(int)get_option('page_on_front'),'perm'=>get_option('permalink_structure'),'blog_public'=>get_option('blog_public'),'complete'=>(bool)get_option('abra_setup_complete')]);`);
  L.check('1a: with both opt-ins ticked: Home is front page, permalinks /%postname%/, setup complete, blog_public untouched', st.front === ids.home && st.perm === '/%postname%/' && st.complete && st.blog_public === '1', JSON.stringify(st) + JSON.stringify(x.notice.items));

  // 1b. page created straight into the trash (no previous status) -> restored as draft, not published, not used
  L.reset(); L.wpEval(del + `update_option('show_on_front','posts'); $t=wp_insert_post(['post_title'=>'Old Blog','post_name'=>'blog','post_type'=>'page','post_status'=>'trash','post_content'=>'secret old content']);`);
  x = await setup({ create_pages: '1' });
  st = j(`$p=get_posts(['post_name__in'=>['blog','blog__trashed'],'post_type'=>'page','post_status'=>'any','numberposts'=>-1]); echo json_encode(['n'=>count($p),'status'=>$p?$p[0]->post_status:null,'content'=>$p?$p[0]->post_content:null,'pfp'=>(int)get_option('page_for_posts'),'id'=>$p?$p[0]->ID:0]);`);
  const anonBlog = await (await (await L.anon()).get('/blog/')).text();
  L.check('1b: trashed "blog" restored as draft (content kept), not published, not the posts page, not public', st.n === 1 && st.status === 'draft' && st.content === 'secret old content' && st.pfp !== st.id && !/secret old content/.test(anonBlog), JSON.stringify(st));
  // 1c. trashed published "home" (wp_trash_post) -> restored published (user content back) and used as front page
  L.reset(); L.wpEval(del + `wp_set_current_user(1); $id=wp_insert_post(['post_title'=>'Home','post_name'=>'home','post_type'=>'page','post_status'=>'publish','post_content'=>'USER HOME CONTENT']); wp_trash_post($id);`);
  x = await setup({ create_pages: '1' });
  st = j(`$p=get_page_by_path('home'); echo json_encode(['status'=>$p->post_status,'content'=>$p->post_content,'front'=>(int)get_option('page_on_front')==$p->ID,'n'=>count(get_posts(['post_type'=>'page','post_status'=>'any','title'=>'Home','numberposts'=>-1]))]);`);
  L.check('1c: trashed published "home" restored with content as the front page, no duplicate', st.status === 'publish' && st.content === 'USER HOME CONTENT' && st.front && st.n === 1 && x.notice.items.some(i => /Restored the page/.test(i.text)), JSON.stringify(st));
  // 1d. someone else's PUBLISHED page squatting /abra-design-system/ -> left exactly as is, reported
  L.reset(); L.wpEval(del + `wp_insert_post(['post_title'=>'DS squat','post_name'=>'abra-design-system','post_type'=>'page','post_status'=>'publish','post_content'=>'not abra']);`);
  x = await setup({ create_design_system: '1' });
  st = j(`$p=get_page_by_path('abra-design-system'); echo json_encode(['status'=>$p->post_status,'tpl'=>get_post_meta($p->ID,'_wp_page_template',true)]);`);
  L.check('1d: foreign published /abra-design-system/ page untouched (status, template) and reported', st.status === 'publish' && st.tpl === '' && x.notice.items.some(i => i.ok === 'false' && /was not created by Abra/.test(i.text)), JSON.stringify(st) + JSON.stringify(x.notice.items));
  // 1e. Abra's own design-system page that someone published -> made private again
  L.reset(); L.wpEval(del);
  await setup({ create_design_system: '1' });
  L.wpEval(`wp_update_post(['ID'=>get_page_by_path('abra-design-system')->ID,'post_status'=>'publish']);`);
  x = await setup({ create_design_system: '1' });
  st = j(`$p=get_page_by_path('abra-design-system'); echo json_encode(['status'=>$p->post_status,'tpl'=>get_post_meta($p->ID,'_wp_page_template',true),'marker'=>get_post_meta($p->ID,'_abra_design_system',true)]);`);
  L.check('1e: Abra\'s own Design System page (marker meta) made private again', st.status === 'private' && st.tpl === 'design-system' && st.marker === '1', JSON.stringify(st));
  L.check('1e: anon /abra-design-system/ 404', (await (await L.anon()).get('/abra-design-system/')).status() === 404);

  // 2. generated child renders on admin screens and front
  L.reset(); L.wpEval(del);
  await setup({ create_child: '1', create_pages: '1', create_design_system: '1', child_theme_name: 'Render Test' });
  for (const u of ['/', '/blog/', '/abra-design-system/', '/wp-admin/themes.php', '/wp-admin/site-editor.php', '/wp-admin/index.php', '/wp-admin/themes.php?page=abra-setup']) {
    const r = await admin.get(u); const t = await r.text(); L.check(`2: child active GET ${u}`, r.status() === 200 && !/Warning:|Fatal error|Parse error|Deprecated:|Notice:/.test(t), r.status());
  }
  const th = L.wpEval(`$t=wp_get_theme(); echo $t->get_stylesheet(),' parent=',$t->parent()->get_stylesheet(),' is_block_theme=',var_export($t->is_block_theme(),true),' errors=',json_encode($t->errors()?$t->errors()->get_error_messages():null);`);
  L.check('2: wp_get_theme is the child, parent abra, block theme, no errors', th === 'render-test parent=abra is_block_theme=true errors=null', th);
  L.check('2: setup page says child already active', /child theme is already active/i.test(await (await admin.get('/wp-admin/themes.php?page=abra-setup')).text()));

  // 3. race: three concurrent identical submissions -> exactly one folder, one switch, others report the collision
  L.reset(); L.wpEval(del);
  const n = await nonce();
  const rs = await Promise.all([1, 2, 3].map(() => admin.post('/wp-admin/admin-post.php', { form: { action: 'abra_setup', abra_setup_nonce: n, create_child: '1', child_theme_name: 'Race' } })));
  const locs = rs.map(r => (r.headers().location || '').replace(L.B, ''));
  // php -S serves one request at a time, so the 2nd/3rd submit see "child already active" (reported as done).
  L.check('3: 3 quick submits -> one "race" folder, it is active, all clean redirects', L.themeDirs().filter(d => /race/.test(d)).join() === 'race' && L.wp('option', 'get', 'stylesheet') === 'race' && rs.every(r => r.status() === 302), locs.join(' '));
  L.check('3: theme.json of the raced child is valid', L.spawnSync('php', ['-r', `json_decode(file_get_contents("${L.THEMES}/race/theme.json"),false,512,JSON_THROW_ON_ERROR);echo "ok";`], { encoding: 'utf8' }).stdout === 'ok');
  // 3b. true concurrency on the generator itself: 4 parallel PHP processes generate the same slug; the
  // non-recursive mkdir lets exactly one win, the others get an error and write nothing into its folder.
  L.reset();
  const php = `${L.W}/race.php`;
  L.fs.writeFileSync(php, `<?php // wp-cli loads the theme's admin code, so abra_generate_child() exists here.
    usleep(200000 - (int) (microtime(true) * 1e6) % 200000); $r = abra_generate_child('race-two', 'Race Two'); echo is_wp_error($r) ? 'ERR:' . $r->get_error_code() : 'OK';`);
  const outs = L.sh(`for i in 1 2 3 4; do php ${L.W}/wp-cli.phar --allow-root --path=${L.WP} eval-file ${php} & done; wait`).split(/(?=OK|ERR)/).map(s => s.trim()).filter(Boolean).sort();
  const files = L.sh(`cd ${L.THEMES}/race-two 2>/dev/null && find . -type f | wc -l`);
  L.check('3b: 4 parallel generators -> exactly one OK, others abra_child_exists/abra_child_mkdir, one complete folder', outs.filter(o => o === 'OK').length === 1 && outs.filter(o => /ERR:abra_child_(exists|mkdir)/.test(o)).length === 3 && Number(files) >= 15, outs.join(' ') + ' files=' + files);
  L.fs.unlinkSync(php);
  L.reset(); L.done();
})();

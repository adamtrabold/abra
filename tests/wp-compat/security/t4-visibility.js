// T4: design-system page exposure (anon/subscriber/editor) via page URL, ?p=, REST, sitemap, search, feeds, oEmbed; blog_public=1.
const L = require('./lib');
(async () => {
  L.reset();
  L.wpEval(`foreach(get_posts(['name'=>'abra-design-system','post_type'=>'page','post_status'=>['publish','private','draft','trash'],'numberposts'=>-1]) as $p) wp_delete_post($p->ID,true);`);
  L.wp('option', 'update', 'blog_public', '1'); L.wp('rewrite', 'structure', '/%postname%/'); L.wp('rewrite', 'flush');
  const admin = await L.login('admin', 'admin');
  const nonce = (await L.scrape(admin, '/wp-admin/themes.php?page=abra-setup', 'abra_setup_nonce')).nonce;
  await admin.post('/wp-admin/admin-post.php', { form: { action: 'abra_setup', abra_setup_nonce: nonce, create_design_system: '1' } });
  const id = L.wpEval(`$p=get_page_by_path('abra-design-system'); echo $p->ID;`);
  console.log('ds page id', id, 'status', L.wpEval(`echo get_post_status(${id});`), 'blog_public=', L.wp('option', 'get', 'blog_public'));
  // make the title/content searchable so search would hit if exposed
  const who = { anon: await L.anon(), subscriber: await L.login('subscriber', 'subscriber'), editor: await L.login('editor', 'editor'), admin };
  const urls = [['/abra-design-system/', 'page'], [`/?p=${id}`, '?p='], [`/?page_id=${id}`, '?page_id='], ['/?s=Design+System', 'search "Design System"'], ['/?s=abra-design-system', 'search slug'],
    [`/wp-json/wp/v2/pages/${id}`, 'REST page by id'], ['/wp-json/wp/v2/pages?slug=abra-design-system', 'REST list slug'], ['/wp-json/wp/v2/pages?status=private', 'REST status=private'], ['/wp-json/wp/v2/pages?search=Design', 'REST search'], ['/wp-json/wp/v2/search?search=Design', 'REST /search'],
    ['/wp-sitemap.xml', 'sitemap index'], ['/wp-sitemap-posts-page-1.xml', 'sitemap pages'], ['/feed/', 'main feed'], ['/?feed=rss2&post_type=page', 'page feed'], [`/?feed=rss2&p=${id}`, 'single-feed p='], ['/abra-design-system/feed/', 'page comments feed'],
    [`/wp-json/oembed/1.0/embed?url=${encodeURIComponent(L.B + '/abra-design-system/')}`, 'oEmbed'], ['/robots.txt', 'robots.txt'], ['/wp-json/wp/v2/types/page', 'REST types (info)']];
  const rows = [];
  for (const [u, label] of urls) {
    const row = [label.padEnd(26)];
    for (const [w, c] of Object.entries(who)) {
      const r = await c.get(u); let t = await r.text();
      const hit = /href=["'][^"']*abra-design-system|"slug":"abra-design-system|<title>Design System/i.test(t);
      row.push(`${w}:${r.status()}${hit ? '(HIT)' : ''}`);
    }
    rows.push(row.join(' ')); console.log(rows[rows.length - 1]);
  }
  // noindex / meta robots on page for admin view?
  const t = await (await who.admin.get('/abra-design-system/')).text();
  console.log('admin page robots meta:', (t.match(/<meta name='robots'[^>]*>/) || ['none'])[0]);
  const sm = await (await who.anon.get('/wp-sitemap-posts-page-1.xml')).text(); console.log('sitemap contains ds:', /abra-design-system/.test(sm), '| contains other pages:', /about/.test(sm));
  // restore status to publish by someone else? (n/a). Cleanup
  L.wp('option', 'update', 'blog_public', '0'); process.exit(0);
})();

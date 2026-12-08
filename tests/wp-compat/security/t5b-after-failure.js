// T5b: what does the site look like AFTER a failed generation (immutable themes dir) with display_errors off semantics?
const L = require('./lib');
(async () => {
  L.sh(`chattr -i ${L.THEMES}`); L.reset(); L.sh(`chattr +i ${L.THEMES}`);
  const admin = await L.login('admin', 'admin');
  const n = (await L.scrape(admin, '/wp-admin/index.php', 'abra_nonce')).nonce;
  const r = await admin.post('/wp-admin/admin-post.php', { form: { action: 'abra_create_child', abra_nonce: n, abra_child_name: 'RO Proj' } });
  console.log('POST create_child (themes dir immutable):', r.status(), '(200 = PHP warnings displayed first, headers already sent; with display_errors off this would be a 302 to themes.php = apparent success)');
  console.log('stylesheet option right after:', L.wp('option', 'get', 'stylesheet'), '| dir exists:', L.fs.existsSync(`${L.THEMES}/ro-proj`));
  const an = await L.anon();
  for (const u of ['/', '/about/']) { const x = await an.get(u); const t = await x.text(); console.log(`GET ${u}:`, x.status(), 'bytes', t.length, 'title:', (t.match(/<title>(.*?)<\/title>/) || [])[1], '| theme body class:', (t.match(/<body class="([^"]*)"/) || [])[1]?.slice(0, 60)); }
  console.log('stylesheet option after front requests:', L.wp('option', 'get', 'stylesheet'), '| template:', L.wp('option', 'get', 'template'));
  const a = await admin.get('/wp-admin/themes.php'); const at = await a.text(); console.log('admin themes.php:', a.status(), (at.match(/<div class="(error|notice)[^>]*>.*?<\/p>/s) || ['no notice'])[0].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 200));
  console.log('stylesheet option after admin request:', L.wp('option', 'get', 'stylesheet'));
  L.sh(`chattr -i ${L.THEMES}`); L.reset(); process.exit(0);
})();

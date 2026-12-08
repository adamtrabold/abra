// T2: fuzz the project name through BOTH handlers; assert containment, no PHP injection, valid JSON/PHP/style header.
const L = require('./lib');
const MODE = process.argv[2] || 'setup'; // setup | child
const cases = [
  ['normal', 'My Project'], ['dotdot-slash', '../../x'], ['dotdot', '..'], ['slash', 'a/b'], ['backslash', 'a\\b..\\..\\c'],
  ['nul-literal', 'x\u0000y'], ['nul-pct', 'x%00y'], ['long300', 'L'.repeat(300)], ['long5000', 'long '.repeat(1000)],
  ['rtl', 'مشروع عربي'], ['cjk', '中文项目'], ['emoji', '🚀 Launch'], ['quotes', `He said "hi" and 'bye'`],
  ['comment-end', 'a */ b'], ['php-close', 'a ?> b'], ['php-open', '<?php system("id"); ?>'], ['php-open-bare', 'x <?php echo 1; //'],
  ['heredoc-PHP', 'PHP'], ['heredoc-JSON', 'JSON'], ['heredoc-EOT', 'EOT'], ['sqli-ish', `'; system('id'); //`],
  ['interp', '{$_GET[a]} ${x} $y'], ['cmd', '$(id) `id`'], ['abra', 'abra'], ['Abra', 'Abra'], ['active-ish', 'twentytwentyfive'],
  ['existing-ipsum', 'ipsum'], ['empty', ''], ['spaces', '   '], ['dot', '.'], ['dots', '...'], ['pct-dotdot', '%2e%2e'], ['dash', '-'],
  ['punct', '!!!'], ['newline', 'Line1\nTemplate: evil\nLine3'], ['crlf', 'A\r\nVersion: 9'], ['theme-header-inject', 'X\nTemplate: twentytwentyfive'],
  ['html', '<script>alert(1)</script> Name'], ['md-break', '# h\n```\n`'], ['json-chars', '"}]},{"a":"'], ['u2028', 'a Template: evil'],
  ['win-reserved', 'CON'], ['trailing-dot', 'foo.'], ['index.php', 'index.php'], ['style-dir', 'a%2Fb'],
];
const sel = process.argv[3] ? process.argv[3].split(',') : null;
(async () => {
  const admin = await L.login('admin', 'admin');
  const results = [];
  for (const [id, name] of cases) {
    if (sel && !sel.includes(id)) continue;
    L.reset();
    // The dashboard's create-child notice stays hidden while the first-run setup notice is due (the setup page has
    // its own child step), so the child handler is reached the way a user reaches it: after setup.
    if (MODE === 'child') L.wp('option', 'update', 'abra_setup_complete', '1');
    fs_marker();
    const before = new Set(L.themeDirs());
    let nonce, r;
    if (MODE === 'setup') {
      nonce = (await L.scrape(admin, '/wp-admin/themes.php?page=abra-setup', 'abra_setup_nonce')).nonce;
      r = await admin.post('/wp-admin/admin-post.php', { form: { action: 'abra_setup', abra_setup_nonce: nonce, create_child: '1', child_theme_name: name } });
    } else {
      nonce = (await L.scrape(admin, '/wp-admin/index.php', 'abra_nonce')).nonce;
      r = await admin.post('/wp-admin/admin-post.php', { form: { action: 'abra_create_child', abra_nonce: nonce, abra_child_name: name } });
    }
    const body = await r.text();
    const msg = (body.replace(/\s+/g, ' ').match(/<p>(.*?)<\/p>/) || [])[1] || '';
    const created = L.themeDirs().filter(d => !before.has(d));
    // anything written outside wp-content/themes/<created>/ ?
    const stray = L.sh(`cd ${L.W} && find . -newer ${L.W}/.marker \\( -type f -o -type l \\) 2>/dev/null`).split('\n').filter(p => p && !/\/database\/|\.sqlite|server\.log|\.marker|wp-content\/(uploads|cache|upgrade)|wp-content\/themes\/abra\//.test(p) && !created.some(c => p.startsWith('./wordpress/wp-content/themes/' + c + '/'))).slice(0, 5);
    const active = L.wp('option', 'get', 'stylesheet');
    const row = { id, name: JSON.stringify(name).slice(0, 50), http: r.status(), loc: (r.headers().location || '').replace(L.B, ''), msg: msg.slice(0, 90), created: created.map(c => c.slice(0, 40)), active: active.slice(0, 40), stray };
    // validate each created dir
    row.checks = [];
    for (const d of created) {
      const dir = `${L.THEMES}/${d}`;
      if (!L.fs.statSync(dir).isDirectory()) { row.checks.push('not-dir'); continue; }
      const files = L.sh(`cd '${dir.replace(/'/g, "'\\''")}' && find . -type f | sort | tr '\\n' ' '`);
      row.nfiles = files.split(' ').length - 1;
      const tj = L.spawnSync('php', ['-r', `json_decode(file_get_contents("${dir}/theme.json"), false, 512, JSON_THROW_ON_ERROR); echo "ok";`], { encoding: 'utf8' });
      row.checks.push('theme.json:' + (tj.stdout || 'FAIL'));
      const lint = L.sh(`cd '${dir.replace(/'/g, "'\\''")}' && find . -name '*.php' -print0 | xargs -0 -r -n1 php -l 2>&1 | grep -v '^No syntax'`);
      row.checks.push('lint:' + (lint || 'ok'));
      const hdr = L.wpEval(`$t=wp_get_theme(${JSON.stringify(d)}); echo json_encode(['exists'=>$t->exists(),'name'=>$t->get('Name'),'parent'=>$t->parent()?$t->parent()->get_stylesheet():null,'tmpl'=>$t->get_template(),'ver'=>$t->get('Version'),'errors'=>$t->errors()?$t->errors()->get_error_messages():null]);`);
      row.checks.push('hdr:' + hdr.replace(/"name":"((?:[^"\\]|\\.)*)"/, (m, n) => '"name":"' + n.slice(0, 40) + '"'));
      const marker = L.sh(`grep -rl 'system(\\|uid=' '${dir.replace(/'/g, "'\\''")}' 2>/dev/null | head -3`);
      row.checks.push('execmarkers:' + (marker || 'none'));
    }
    // front page renders?
    const front = await (await L.anon()).get('/');
    const ftxt = await front.text();
    row.front = front.status() + (/Warning|Fatal error|Parse error|Notice:/.test(ftxt) ? ' PHP-ERRORS' : ' clean') + (/uid=\d+/.test(ftxt) ? ' EXEC!' : '');
    // Assertions (F1/F2/F7/F8): created => switched + success; not created => theme unchanged + error notice; never stray files.
    const notice = await L.resultNotice(admin, r.headers().location);
    row.notice = notice.title + ' | ' + notice.items.filter(i => i.ok === 'false').map(i => i.text).join(' ');
    const tag = `[${MODE}] ${id} ${row.name}`;
    L.check(`${tag}: nothing written outside the new theme folder`, row.stray.length === 0, row.stray.join(' '));
    L.check(`${tag}: at most one folder created`, created.length <= 1, created.join(','));
    if (created.length) {
      const dir = `${L.THEMES}/${created[0]}`;
      const css = L.fs.readFileSync(`${dir}/style.css`, 'utf8');
      const nameLine = (css.match(/^Theme Name: (.*)$/m) || [, null])[1];
      L.check(`${tag}: created child is active and reported as success`, active === created[0] && (MODE === 'setup' ? /abra_setup=done/.test(row.loc) && /Abra is set up/.test(notice.title) : /themes\.php$/.test(row.loc) && /created and activated/.test(notice.title)), `${active} ${row.loc} ${notice.title}`);
      L.check(`${tag}: theme.json/php lint/header valid, parent abra`, row.checks.includes('theme.json:ok') && row.checks.includes('lint:ok') && /"exists":true/.test(row.checks.join()) && /"parent":"abra"/.test(row.checks.join()) && /"errors":null/.test(row.checks.join()), row.checks.join(' '));
      L.check(`${tag}: Theme Name header is one clean line (no */ ?> <? control chars) + Update URI: false`, nameLine !== null && !/\*\/|\?>|<\?|[\u0000-\u001f\u007f\u2028\u2029]/.test(nameLine) && /^Update URI: false$/m.test(css) && /^Template:\s+abra$/m.test(css) && css.split('\n').length === 7, JSON.stringify(nameLine));
    } else {
      L.check(`${tag}: not created => theme unchanged and a clear error is shown`, active === 'abra' && notice.items.some(i => i.ok === 'false' && i.text.length > 20) && (MODE === 'setup' ? /abra_setup=incomplete/.test(row.loc) : /The child theme was not created/.test(notice.title)), `${active} ${row.loc} ${row.notice}`);
      L.check(`${tag}: setup not marked complete`, MODE !== 'setup' || !/^1/.test(L.wp('option', 'get', 'abra_setup_complete')));
    }
    L.check(`${tag}: front end renders (non-empty, no PHP messages)`, /^200 clean/.test(row.front), row.front);
    results.push(row);
    console.log('     ' + JSON.stringify(row));
  }
  L.fs.writeFileSync(`${__dirname}/results-t2-${MODE}.json`, JSON.stringify(results, null, 1));
  L.reset();
  L.done();
  function fs_marker() { L.fs.writeFileSync(`${L.W}/.marker`, ''); L.sh(`touch -d '1 second ago' ${L.W}/.marker; sleep 1`); }
})();

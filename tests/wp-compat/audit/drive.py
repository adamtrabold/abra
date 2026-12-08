#!/usr/bin/env -S python3 -I
"""HTTP driver for the deprecation audit. Logs in as admin/admin and exercises URLs; the mu-plugin
collector (abra-audit-collector.php) records diagnostics server-side.
usage: drive.py <base-url> <scenario: fixture|fresh>   (prints a per-request status table + any inline PHP messages)"""
import sys, re, json, urllib.request, urllib.parse, http.cookiejar
base = sys.argv[1].rstrip('/'); scenario = sys.argv[2]
jar = {}
class NoRedir(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a, **k): return None
op_nr = urllib.request.build_opener(NoRedir)
PHPMSG = re.compile(r'(Fatal error|Parse error|Warning|Deprecated|Notice|Strict Standards)</b>:|(Fatal error|Parse error|Warning|Deprecated|Notice):\s', re.I)
def req(path, data=None, headers=None, follow=True, _depth=0):
    url = path if path.startswith('http') else base + path
    hd = dict(headers or {})
    if jar: hd['Cookie'] = '; '.join('%s=%s' % kv for kv in jar.items())
    r = urllib.request.Request(url, data=urllib.parse.urlencode(data).encode() if isinstance(data, dict) else data, headers=hd)
    try:
        resp = op_nr.open(r, timeout=90); code = resp.status; body = resp.read().decode('utf-8', 'replace'); hdr = resp.headers
    except urllib.error.HTTPError as e:
        code = e.code; body = e.read().decode('utf-8', 'replace'); hdr = e.headers
    for sc in hdr.get_all('Set-Cookie') or []:
        k, _, v = sc.split(';')[0].partition('=')
        if v in ('', 'deleted'): jar.pop(k, None)
        else: jar[k] = v
    if follow and code in (301, 302, 303, 307) and hdr.get('Location') and _depth < 6:
        loc = hdr['Location']
        return req(loc, None, headers, True, _depth + 1) if loc.startswith(base) else (code, body, hdr)
    return code, body, hdr
def show(label, code, body, expect=None):
    msgs = []
    for line in body.splitlines():
        if PHPMSG.search(re.sub(r'<[^>]+>', '', line)) and ('on line' in line or 'in <b>' in line or ' in /' in line):
            msgs.append(re.sub(r'<[^>]+>', '', line).strip()[:200])
    flag = '' if expect is None or code == expect else '  <-- expected %s' % expect
    print('%-60s %s%s%s' % (label, code, flag, ('  INLINE-PHP:' + ' | '.join(msgs[:3])) if msgs else ''))
# login
def login():
    jar.clear(); jar['wordpress_test_cookie'] = 'WP%20Cookie%20check'
    req('/wp-login.php', {'log': 'admin', 'pwd': 'admin', 'wp-submit': 'Log In', 'redirect_to': base + '/wp-admin/', 'testcookie': '1'})
login()
c, b, h = req('/wp-admin/'); show('GET /wp-admin/ (dashboard)', c, b, 200)
if '<title>Log In' in b or 'id="loginform"' in b and 'wpadminbar' not in b: print('LOGIN FAILED'); sys.exit(1)
def rest_nonce(): return req('/wp-admin/admin-ajax.php?action=rest-nonce')[1].strip()
nonce = rest_nonce()
def rest(path, label=None):
    c, b, h = req('/?rest_route=' + path.replace('?', '&', 1) , headers={'X-WP-Nonce': nonce})
    n = ''
    try:
        j = json.loads(b[b.index('[') if b.lstrip().startswith('[') or b.index('[')<b.find('{') else b.index('{'):]) ; n = ' items=%d' % len(j) if isinstance(j, list) else ' keys=%d' % len(j)
    except Exception: n = ' (non-JSON/garbled: %r)' % b[:120]
    show((label or 'REST ' + path) + n, c, b, 200); return b
if scenario == 'fixture':
    for p, e in [('/',200),('/blog/',200),('/blog/page/2/',200),('/blog/page/3/',200),('/kitchen-sink/',200),('/fixture-post-01/',200),('/fixture-comments/',200),('/about/',200),('/team/',200),('/careers/',200),('/services/',200),('/contact/',200),('/category/news/',200),('/tag/alpha/',200),('/author/admin/',200),('/2026/01/',200),('/?s=fixture',200),('/?s=zzzznomatch',200),('/abra-design-system/',200),('/nonexistent-url/',404),('/?p=99999',404)]:
        c, b, h = req(p); show('GET ' + p + ' (logged in)', c, b, e)
    # logged-out pass
    jar.clear()
    for p, e in [('/',200),('/kitchen-sink/',200),('/abra-design-system/',404),('/nonexistent-url/',404),('/feed/',200)]:
        c, b, h = req(p); show('GET ' + p + ' (logged out)', c, b, e)
    login()
    nonce = rest_nonce()
try: home_id = json.loads(req('/?rest_route=/wp/v2/pages&slug=home&context=edit', headers={'X-WP-Nonce': nonce})[1])[0]['id']
except Exception: home_id = 1
for p in ['/wp-admin/index.php', '/wp-admin/themes.php', '/wp-admin/themes.php?page=abra-setup', '/wp-admin/site-editor.php', '/wp-admin/site-editor.php?p=%2Ftemplate', '/wp-admin/site-editor.php?p=%2Fpattern', '/wp-admin/site-editor.php?p=%2Fwp_template%2F%2Fabra%2F%2Findex&canvas=edit', '/wp-admin/post.php?post=%s&action=edit' % home_id, '/wp-admin/post-new.php?post_type=page', '/wp-admin/edit.php?post_type=page', '/wp-admin/options-general.php', '/wp-admin/themes.php?theme=abra']:
    c, b, h = req(p); show('GET ' + p, c, b, 200)
for r in ['/wp/v2/templates', '/wp/v2/template-parts', '/wp/v2/global-styles/themes/abra', '/wp/v2/block-patterns/patterns', '/wp/v2/block-patterns/categories', '/wp/v2/global-styles/themes/abra/variations', '/wp/v2/block-types', '/wp/v2/settings', '/wp/v2/themes?status=active', '/wp/v2/template-parts/abra//header', '/wp/v2/templates/abra//index', '/wp/v2/templates/lookup?slug=page', '/wp/v2/navigation', '/wp/v2/global-styles/themes/abra/variations', '/wp/v2/pages?per_page=5']:
    rest(r)
c, b, h = req('/?rest_route=/wp/v2/global-styles/themes/abra', headers={'X-WP-Nonce': nonce})
try:
    j = json.loads(b); print('global-styles settings keys:', sorted(j.get('settings', {}).keys()))
except Exception as e: print('gs parse', e)
# front end after editor fetches
for p in ['/', '/?s=x', '/nonexistent-url/']:
    c, b, h = req(p); show('GET ' + p + ' (final)', c, b)
if scenario == 'fresh':
    c, b, h = req('/wp-admin/index.php'); show('GET dashboard (parent active: child + setup notices)', c, b, 200)
    print('  child-notice shown:', 'abra-child-notice' in b, '| setup-notice shown:', 'Set up your project' in b)
    m = re.search(r'href="([^"]*abra_dismiss_child[^"]*)"', b)
    if m:
        c, b5, h = req(m.group(1).replace('&#038;', '&').replace('&amp;', '&'), follow=False); print('  dismiss child notice ->', c, h.get('Location'))
    # setup page: take nonce from form; submit all options
    c, b, h = req('/wp-admin/themes.php?page=abra-setup'); show('GET setup page', c, b, 200)
    m = re.search(r'name="abra_setup_nonce"\s+value="([^"]+)"', b); 
    if not m: print('NO NONCE FOUND'); sys.exit(1)
    tr = {}
    c, b2, h = req('/wp-admin/admin-post.php', {'abra_setup_nonce': m.group(1), '_wp_http_referer': '/wp-admin/themes.php?page=abra-setup', 'action': 'abra_setup', 'create_child': '1', 'child_theme_name': 'Audit Child', 'create_pages': '1', 'create_design_system': '1'}, follow=False)
    print('POST admin-post abra_setup ->', c, h.get('Location')); show('  body', c, b2)
    c, b3, h = req(h.get('Location') or '/wp-admin/'); show('GET redirect target', c, b3, 200); print('  success notice shown:', 'Abra is set up' in b3)
    # negative paths
    c, b4, h = req('/wp-admin/admin-post.php', {'abra_setup_nonce': 'bad', 'action': 'abra_setup'}, follow=False); print('POST bad nonce ->', c)
    nonce = rest_nonce()
    for p, e in [('/',200),('/blog/',200),('/abra-design-system/',200),('/?s=x',200),('/nonexistent-url/',404),('/wp-admin/index.php',200),('/wp-admin/themes.php',200),('/wp-admin/site-editor.php',200),('/wp-admin/themes.php?page=abra-setup',200),('/wp-admin/site-editor.php?p=%2Ftemplate',200)]:
        c, b, h = req(p); show('CHILD GET ' + p, c, b, e)
    for r in ['/wp/v2/templates', '/wp/v2/template-parts', '/wp/v2/global-styles/themes/audit-child', '/wp/v2/block-patterns/patterns', '/wp/v2/templates/audit-child//index', '/wp/v2/templates/audit-child//page', '/wp/v2/template-parts/audit-child//header']:
        rest(r)
    # second run of setup (idempotence)
    c, b, h = req('/wp-admin/themes.php?page=abra-setup'); m = re.search(r'name="abra_setup_nonce"\s+value="([^"]+)"', b)
    if m:
        c, _, h = req('/wp-admin/admin-post.php', {'abra_setup_nonce': m.group(1), 'action': 'abra_setup', 'create_pages': '1', 'create_design_system': '1'}, follow=False); print('POST setup again (idempotence) ->', c, h.get('Location'))

if scenario == 'fixture':
    # child theme via the dashboard-notice form (second generator entry point)
    jar_backup = dict(jar)
    c, b, h = req('/wp-admin/index.php')
    m = re.search(r'name="abra_nonce"\s+value="([^"]+)"', b)
    print('dashboard child-notice present:', bool(m))
    if m:
        c, _, h = req('/wp-admin/admin-post.php', {'abra_nonce': m.group(1), 'action': 'abra_create_child', 'abra_child_name': 'Notice Child'}, follow=False); print('POST abra_create_child ->', c, h.get('Location'))
        nonce = rest_nonce()
        for p, e in [('/',200),('/kitchen-sink/',200),('/blog/',200),('/abra-design-system/',200),('/wp-admin/index.php',200),('/wp-admin/themes.php',200),('/wp-admin/site-editor.php',200),('/wp-admin/site-editor.php?p=%2Ftemplate',200)]:
            c, b, h = req(p); show('NOTICE-CHILD GET ' + p, c, b, e)
        for r in ['/wp/v2/templates', '/wp/v2/template-parts', '/wp/v2/global-styles/themes/notice-child', '/wp/v2/block-patterns/patterns', '/wp/v2/templates/notice-child//index', '/wp/v2/templates/notice-child//single', '/wp/v2/template-parts/notice-child//footer']:
            rest(r)

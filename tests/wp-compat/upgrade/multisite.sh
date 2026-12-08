#!/usr/bin/env bash
# Subdirectory multisite on SQLite via `wp core multisite-convert` (works with sqlite-database-integration 3.2.0, but
# wp-config constants must be added by hand and php -S needs ms-router.php to emulate the .htaccess rules).
#   tests/wp-compat/upgrade/multisite.sh <port> <workdir> [wp-version=7.2]
set -euo pipefail
PORT=$1; WD=$2; VER=${3:-7.2}; HERE="$(cd "$(dirname "$0")" && pwd)"; W=(php "$WD/wp-cli.phar" --allow-root --path="$WD/wordpress")
export NODE_PATH=${NODE_PATH:-/usr/local/lib/node_modules_global}
"$HERE/../site.sh" stop "$WD" >/dev/null 2>&1 || true   # a stale server.pid makes start print "stopped" first, which head -1 would cut off
"$HERE/../site.sh" start "$VER" "$PORT" "$WD" | head -1
"${W[@]}" core multisite-convert >/dev/null 2>&1 || true
python3 - "$WD/wordpress/wp-config.php" "$PORT" <<'PY'
import sys
p, port = sys.argv[1:3]; s = open(p).read()
add = f"""define('WP_ALLOW_MULTISITE', true); define('MULTISITE', true); define('SUBDOMAIN_INSTALL', false);
$base = '/'; define('DOMAIN_CURRENT_SITE', 'localhost:{port}'); define('PATH_CURRENT_SITE', '/');
define('SITE_ID_CURRENT_SITE', 1); define('BLOG_ID_CURRENT_SITE', 1);
"""
open(p, 'w').write(s.replace("if (!defined('ABSPATH'))", add + "if (!defined('ABSPATH'))"))
PY
kill "$(cat "$WD/server.pid")"; (cd "$WD"; nohup php -S "localhost:$PORT" -t "$WD/wordpress" "$HERE/ms-router.php" >server.log 2>&1 & echo $! >server.pid); sleep 1
for s in sub1 sub2 sub3; do "${W[@]}" site create --slug=$s --title="Sub $s" --email=admin@example.com >/dev/null; done
"${W[@]}" theme enable abra --network
B=http://localhost:$PORT
node "$HERE/admin.js" "$B/sub1" activate abra | grep -v TUNNEL
for s in "" /sub1 /sub2; do "${W[@]}" --url=localhost:$PORT$s eval 'echo get_current_blog_id()," ",get_stylesheet()," transient=",var_export(get_transient("abra_setup_needed"),true),"\n";'; done
res() { printf '%-4s [WP %s multisite] %s\n' "$1" "$VER" "$2"; }
ok() { if eval "$2"; then res PASS "$1"; else res FAIL "$1 ${3:-}"; fi; }
o=$(node "$HERE/setup_flow.js" "$B/sub1" setup '{"child":"MS Child","pages":true,"ds":true}' | grep -v TUNNEL); echo "$o" | sed 's/^/     /'
ok "super admin: setup on sub1 creates + activates the child" '[ "$("${W[@]}" --url=localhost:$PORT/sub1 eval "echo get_stylesheet();")" = "ms-child" ] && grep -q "^NOTICE Abra is set up" <<<"$o"'
ok "child is allowed on sub1 only (site-enabled, not network-enabled)" '[ "$("${W[@]}" --url=localhost:$PORT/sub1 eval "echo json_encode([array_key_exists(\"ms-child\", WP_Theme::get_allowed_on_site()), array_key_exists(\"ms-child\", WP_Theme::get_allowed_on_network())]);")" = "[true,false]" ]'
front=$(curl -s -w '\nHTTP %{http_code} %{redirect_url}' "$B/sub1/")
ok "sub1 front end renders with the child" 'grep -q "themes/ms-child/" <<<"$front"' "$(tail -1 <<<"$front") $(grep -o "themes/[a-z-]*/" <<<"$front" | sort -u | tr "\n" " ")"
"${W[@]}" theme list --url=localhost:$PORT/sub2 --fields=name,status
echo "-- non-super-admin subsite admin must NOT be able to write a theme dir to the shared themes folder (F3):"
"${W[@]}" --url=localhost:$PORT/sub2 user create sub2admin sub2admin@example.com --role=administrator --user_pass=pw2 >/dev/null
WP_USER=sub2admin WP_PASS=pw2 node "$HERE/admin.js" "$B/sub2" activate abra | grep -v TUNNEL
before=$(ls "$WD/wordpress/wp-content/themes" | tr '\n' ,)
o=$(WP_USER=sub2admin WP_PASS=pw2 node "$HERE/setup_flow.js" "$B/sub2" create-child "Escalation Check" | grep -v TUNNEL)
ok "sub2 site admin: dashboard shows no create-child form" '[ "$o" = "NO-FORM" ]' "$o"
o=$(WP_USER=sub2admin WP_PASS=pw2 node "$HERE/setup_flow.js" "$B/sub2" form | grep -v TUNNEL)
ok "sub2 site admin: setup page hides child fields + ACF install link, explains network admin" 'grep -q "FIELD create_child absent" <<<"$o" && grep -q "ACF-INSTALL-LINK false" <<<"$o" && grep -q "only a network admin can add themes" <<<"$o"'
o=$(WP_USER=sub2admin WP_PASS=pw2 node "$HERE/setup_flow.js" "$B/sub2" setup '{"pages":true,"ds":true}' | grep -v TUNNEL)
ok "sub2 site admin: rest of setup works (manage_options)" 'grep -q "^NOTICE Abra is set up" <<<"$o"' "$o"
# forged POSTs with the site admin's own session: the handlers refuse before touching the filesystem
forged=$(node -e '
const { request } = require("playwright"); (async () => { const [base]=process.argv.slice(1);
 const c = await request.newContext({ baseURL: base + "/", maxRedirects: 0 }); // relative paths below: stay on the sub-site
 await c.post("wp-login.php", { form: { log: "sub2admin", pwd: "pw2", "wp-submit": "Log In", testcookie: 1 }, headers: { Cookie: "wordpress_test_cookie=WP%20Cookie%20check" } });
 const page = await (await c.get("wp-admin/themes.php?page=abra-setup")).text(); const n = (page.match(/name="abra_setup_nonce" value="([^"]+)"/)||[])[1];
 let r = await c.post("wp-admin/admin-post.php", { form: { action: "abra_create_child", abra_nonce: "x", abra_child_name: "Squatted By Site Admin" } });
 const a = r.status();
 r = await c.post("wp-admin/admin-post.php", { form: { action: "abra_setup", abra_setup_nonce: n, create_child: "1", child_theme_name: "Squatted Via Setup" } });
 const t = await (await c.get(r.headers().location)).text();
 console.log(a, /only a network admin can add themes/.test(t)); })();' "$B/sub2" 2>&1 | grep -v TUNNEL)
ok "sub2 site admin: forged create_child POST 403, forged setup create_child refused with explanation" '[ "$forged" = "403 true" ]' "$forged"
ok "no theme folder written by the site admin" '[ "$(ls "$WD/wordpress/wp-content/themes" | tr "\n" ,)" = "$before" ]' "$(ls "$WD/wordpress/wp-content/themes" | tr '\n' ,)"

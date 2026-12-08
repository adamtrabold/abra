#!/usr/bin/env bash
# Subdirectory multisite on SQLite via `wp core multisite-convert` (works with sqlite-database-integration 3.2.0, but
# wp-config constants must be added by hand and php -S needs ms-router.php to emulate the .htaccess rules).
#   tests/wp-compat/upgrade/multisite.sh <port> <workdir> [wp-version=7.2]
set -euo pipefail
PORT=$1; WD=$2; VER=${3:-7.2}; HERE="$(cd "$(dirname "$0")" && pwd)"; W=(php "$WD/wp-cli.phar" --allow-root --path="$WD/wordpress")
export NODE_PATH=${NODE_PATH:-/usr/local/lib/node_modules_global}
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
node "$HERE/admin.js" "$B/sub1" setup "MS Child" | grep -v TUNNEL
"${W[@]}" theme list --url=localhost:$PORT/sub2 --fields=name,status
echo "-- non-super-admin subsite admin can write a theme dir to the shared themes folder:"
"${W[@]}" --url=localhost:$PORT/sub2 user create sub2admin sub2admin@example.com --role=administrator --user_pass=pw2 >/dev/null
WP_USER=sub2admin WP_PASS=pw2 node "$HERE/admin.js" "$B/sub2" activate abra | grep -v TUNNEL
WP_USER=sub2admin WP_PASS=pw2 node "$HERE/admin.js" "$B/sub2" create-child "Escalation Check" | grep -v TUNNEL
ls "$WD/wordpress/wp-content/themes"

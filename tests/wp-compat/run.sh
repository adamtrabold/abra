#!/usr/bin/env bash
# Install a given WordPress version on SQLite, activate Abra, and run the checks.
#
#   tests/wp-compat/run.sh 7.2        # a release
#   tests/wp-compat/run.sh nightly    # WordPress trunk
#
# Needs: php (with pdo_sqlite), curl, unzip. No MySQL required.
# Downloads from wordpress.org / github (raw wp-cli.phar). Work dir: $WORKDIR or a temp dir.
set -euo pipefail

WP_VERSION="${1:-latest}"
THEME_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
WORKDIR="${WORKDIR:-$(mktemp -d)}"
PORT="${PORT:-8099}"
WP="$WORKDIR/wordpress"
WPCLI=(php "$WORKDIR/wp-cli.phar" --allow-root --path="$WP")

echo "== Installing WordPress $WP_VERSION in $WORKDIR"
mkdir -p "$WORKDIR"
curl -fsSL -o "$WORKDIR/wp-cli.phar" https://raw.githubusercontent.com/wp-cli/builds/gh-pages/phar/wp-cli.phar
curl -fsSL -o "$WORKDIR/sqlite.zip" https://downloads.wordpress.org/plugin/sqlite-database-integration.zip

case "$WP_VERSION" in
	latest)  URL="https://wordpress.org/latest.zip" ;;
	nightly) URL="https://wordpress.org/nightly-builds/wordpress-latest.zip" ;;
	*)       URL="https://downloads.wordpress.org/release/wordpress-${WP_VERSION}.zip" ;;
esac
curl -fsSL -o "$WORKDIR/wp.zip" "$URL"
unzip -q "$WORKDIR/wp.zip" -d "$WORKDIR"
unzip -q "$WORKDIR/sqlite.zip" -d "$WP/wp-content/plugins/"

cp "$WP/wp-content/plugins/sqlite-database-integration/db.copy" "$WP/wp-content/db.php"
sed -i "s#{SQLITE_IMPLEMENTATION_FOLDER_PATH}#$WP/wp-content/plugins/sqlite-database-integration#; s#{SQLITE_PLUGIN}#sqlite-database-integration/load.php#" "$WP/wp-content/db.php"

cat > "$WP/wp-config.php" <<'PHP'
<?php
define('DB_NAME', 'wp'); define('DB_USER', ''); define('DB_PASSWORD', ''); define('DB_HOST', '');
define('DB_CHARSET', 'utf8'); define('DB_COLLATE', '');
$table_prefix = 'wp_';
define('WP_DEBUG', true); define('WP_DEBUG_DISPLAY', true); define('WP_DEBUG_LOG', false);
define('FS_METHOD', 'direct');
if (!defined('ABSPATH')) define('ABSPATH', __DIR__ . '/');
require_once ABSPATH . 'wp-settings.php';
PHP

# Copy (not symlink) so the child-theme generator's sibling-folder logic behaves as on a real site.
mkdir -p "$WP/wp-content/themes/abra"
tar -C "$THEME_DIR" --exclude=.git --exclude=node_modules --exclude=tests -cf - . | tar -C "$WP/wp-content/themes/abra" -xf -

"${WPCLI[@]}" core install --url="http://localhost:$PORT" --title=Test \
	--admin_user=admin --admin_password=admin --admin_email=admin@example.com --skip-email >/dev/null
"${WPCLI[@]}" theme activate abra

echo "== Theme checks (wp eval-file)"
"${WPCLI[@]}" eval-file "$THEME_DIR/tests/wp-compat/check.php"

echo "== Front-end render check"
"${WPCLI[@]}" post create --post_title="Compat post" --post_content="<!-- wp:paragraph --><p>Hello</p><!-- /wp:paragraph -->" --post_status=publish >/dev/null
php -S "localhost:$PORT" -t "$WP" >"$WORKDIR/server.log" 2>&1 &
SERVER_PID=$!
trap 'kill $SERVER_PID 2>/dev/null || true' EXIT
for _ in $(seq 1 30); do curl -s -o /dev/null "http://localhost:$PORT/" && break; sleep 1; done

FAIL=0
for path in "/" "/?p=1" "/?s=hello" "/?p=99999" "/?cat=1"; do
	BODY="$WORKDIR/body.html"
	CODE=$(curl -s -o "$BODY" -w '%{http_code}' "http://localhost:$PORT$path")
	if grep -Eiq '(Fatal error|Parse error|Warning|Deprecated|Notice):' "$BODY"; then
		echo "  FAIL  $path — PHP message in output ($CODE)"; grep -Ei -m3 '(Fatal error|Parse error|Warning|Deprecated|Notice):' "$BODY" | sed 's/<[^>]*>//g' | sed 's/^/        /'; FAIL=1
	elif [[ "$path" == "/?p=99999" && "$CODE" != "404" ]] || [[ "$path" != "/?p=99999" && "$CODE" != "200" ]]; then
		echo "  FAIL  $path — unexpected HTTP $CODE"; FAIL=1
	else
		echo "  PASS  $path ($CODE)"
	fi
done
[[ $FAIL -eq 0 ]] || exit 1
echo "== WordPress $WP_VERSION: all good"

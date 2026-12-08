# Shared install logic. Source this file; do not execute it. Only site.sh calls wpc_install; every suite
# goes through `site.sh start [--no-seed]` (see README.md).
#
# wpc_install <wp-version> <workdir> <port>
#   Sets (globals): WP (wordpress dir), WPCLI (array). Installs WP on SQLite,
#   copies the theme in, runs `core install` (admin/admin) and activates abra.
# Optional env:
#   WPC_EXTRA_CONFIG  extra PHP lines appended to wp-config.php before wp-settings.
#   WPC_CACHE         download cache (default ~/.cache/abra-wp-compat; "off" disables). Release zips are kept;
#                     wp-cli.phar, the SQLite plugin and latest/nightly zips are re-fetched once a day.
#
# Also exports WPC_DIR and WPC_PLAYWRIGHT (path of playwright.cjs, the one Playwright resolver every suite uses;
# inline `node -e` snippets do `require(process.env.WPC_PLAYWRIGHT)`).

WPC_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
THEME_DIR="$(cd "$WPC_DIR/../.." && pwd)"
export WPC_DIR WPC_PLAYWRIGHT="$WPC_DIR/playwright.cjs"

# wpc_fetch <url> <dest> [daily]: curl through the cache. "daily" = the file at <url> changes over time.
wpc_fetch() {
	local url="$1" dest="$2" cache="${WPC_CACHE:-${XDG_CACHE_HOME:-$HOME/.cache}/abra-wp-compat}" key
	if [[ "$cache" == off ]]; then curl -fsSL -o "$dest" "$url"; return; fi
	key="$(basename "$url")"; [[ "${3:-}" == daily ]] && key="$(date -u +%Y%m%d)-$(printf '%s' "$url" | cksum | cut -d' ' -f1)-$key"
	mkdir -p "$cache"; find "$cache" -maxdepth 1 -name '20[0-9]*-*' -mtime +1 -delete 2>/dev/null || true   # old daily files
	if [[ ! -s "$cache/$key" ]]; then curl -fsSL -o "$cache/$key.part" "$url" && mv "$cache/$key.part" "$cache/$key"; fi
	cp "$cache/$key" "$dest"
}

wpc_install() {
	local version="$1" workdir="$2" port="$3" url
	WP="$workdir/wordpress"
	WPCLI=(php "$workdir/wp-cli.phar" --allow-root --path="$WP")

	echo "== Installing WordPress $version in $workdir"
	mkdir -p "$workdir"
	wpc_fetch https://raw.githubusercontent.com/wp-cli/builds/gh-pages/phar/wp-cli.phar "$workdir/wp-cli.phar" daily
	wpc_fetch https://downloads.wordpress.org/plugin/sqlite-database-integration.zip "$workdir/sqlite.zip" daily

	case "$version" in
		latest)  url="https://wordpress.org/latest.zip" ;;
		nightly) url="https://wordpress.org/nightly-builds/wordpress-latest.zip" ;;
		*)       url="https://downloads.wordpress.org/release/wordpress-${version}.zip" ;;
	esac
	case "$version" in latest|nightly) wpc_fetch "$url" "$workdir/wp.zip" daily ;; *) wpc_fetch "$url" "$workdir/wp.zip" ;; esac
	unzip -q "$workdir/wp.zip" -d "$workdir"
	unzip -q "$workdir/sqlite.zip" -d "$WP/wp-content/plugins/"

	cp "$WP/wp-content/plugins/sqlite-database-integration/db.copy" "$WP/wp-content/db.php"
	sed -i "s#{SQLITE_IMPLEMENTATION_FOLDER_PATH}#$WP/wp-content/plugins/sqlite-database-integration#; s#{SQLITE_PLUGIN}#sqlite-database-integration/load.php#" "$WP/wp-content/db.php"

	{
		cat <<'PHP'
<?php
define('DB_NAME', 'wp'); define('DB_USER', ''); define('DB_PASSWORD', ''); define('DB_HOST', '');
define('DB_CHARSET', 'utf8'); define('DB_COLLATE', '');
$table_prefix = 'wp_';
define('WP_DEBUG', true); define('WP_DEBUG_DISPLAY', true); define('WP_DEBUG_LOG', false);
define('FS_METHOD', 'direct');
PHP
		printf '%s\n' "${WPC_EXTRA_CONFIG:-}"
		cat <<'PHP'
if (!defined('ABSPATH')) define('ABSPATH', __DIR__ . '/');
require_once ABSPATH . 'wp-settings.php';
PHP
	} > "$WP/wp-config.php"

	# Copy (not symlink) so the child-theme generator's sibling-folder logic behaves as on a real site. Leaves out
	# what .gitattributes export-ignores, so the site gets what the theme zip ships.
	mkdir -p "$WP/wp-content/themes/abra"
	tar -C "$THEME_DIR" --exclude=.git --exclude=.github --exclude=node_modules --exclude=tests --exclude=_dev -cf - . | tar -C "$WP/wp-content/themes/abra" -xf -

	"${WPCLI[@]}" core install --url="http://localhost:$port" --title=Test \
		--admin_user=admin --admin_password=admin --admin_email=admin@example.com --skip-email >/dev/null
	"${WPCLI[@]}" theme activate abra
}

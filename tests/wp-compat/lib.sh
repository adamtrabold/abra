# Shared install logic for run.sh and site.sh. Source this file; do not execute it.
#
# wpc_install <wp-version> <workdir> <port>
#   Sets (globals): WP (wordpress dir), WPCLI (array). Installs WP on SQLite,
#   copies the theme in, runs `core install` (admin/admin) and activates abra.
# Optional env: WPC_EXTRA_CONFIG  extra PHP lines appended to wp-config.php before wp-settings.

WPC_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
THEME_DIR="$(cd "$WPC_DIR/../.." && pwd)"

wpc_install() {
	local version="$1" workdir="$2" port="$3" url
	WP="$workdir/wordpress"
	WPCLI=(php "$workdir/wp-cli.phar" --allow-root --path="$WP")

	echo "== Installing WordPress $version in $workdir"
	mkdir -p "$workdir"
	curl -fsSL -o "$workdir/wp-cli.phar" https://raw.githubusercontent.com/wp-cli/builds/gh-pages/phar/wp-cli.phar
	curl -fsSL -o "$workdir/sqlite.zip" https://downloads.wordpress.org/plugin/sqlite-database-integration.zip

	case "$version" in
		latest)  url="https://wordpress.org/latest.zip" ;;
		nightly) url="https://wordpress.org/nightly-builds/wordpress-latest.zip" ;;
		*)       url="https://downloads.wordpress.org/release/wordpress-${version}.zip" ;;
	esac
	curl -fsSL -o "$workdir/wp.zip" "$url"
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

	# Copy (not symlink) so the child-theme generator's sibling-folder logic behaves as on a real site.
	mkdir -p "$WP/wp-content/themes/abra"
	tar -C "$THEME_DIR" --exclude=.git --exclude=node_modules --exclude=tests -cf - . | tar -C "$WP/wp-content/themes/abra" -xf -

	"${WPCLI[@]}" core install --url="http://localhost:$port" --title=Test \
		--admin_user=admin --admin_password=admin --admin_email=admin@example.com --skip-email >/dev/null
	"${WPCLI[@]}" theme activate abra
}

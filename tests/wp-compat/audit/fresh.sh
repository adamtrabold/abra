#!/usr/bin/env bash
# Fresh (unseeded) install of <wp-version> + collector mu-plugin, then php -S. usage: fresh.sh <ver> <port> <workdir>
set -euo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ver="$1"; port="$2"; wd="$3"
"$HERE/../site.sh" start --no-seed "$ver" "$port" "$wd" >/dev/null
WPCLI=(php "$wd/wp-cli.phar" --allow-root --path="$wd/wordpress")
mkdir -p "$wd/wordpress/wp-content/mu-plugins"; cp "$HERE/abra-audit-collector.php" "$wd/wordpress/wp-content/mu-plugins/"
# re-fire the activation hook the way a real activation would (sets the setup-needed transient), under the collector
"${WPCLI[@]}" theme activate twentytwentyfive >/dev/null 2>&1 || "${WPCLI[@]}" theme activate twentytwentyfour >/dev/null 2>&1 || true
"${WPCLI[@]}" theme activate abra >>"$wd/install.log" 2>&1
echo "fresh WP $ver on $port"

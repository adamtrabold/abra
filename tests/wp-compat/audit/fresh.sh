#!/usr/bin/env bash
# Fresh (unseeded) install of <wp-version> + collector mu-plugin, then php -S. usage: fresh.sh <ver> <port> <workdir>
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/../lib.sh"
ver="$1"; port="$2"; wd="$3"; rm -rf "$wd"; mkdir -p "$wd"
export WPC_EXTRA_CONFIG="define('DISABLE_WP_CRON', true); define('AUTOMATIC_UPDATER_DISABLED', true); define('WP_AUTO_UPDATE_CORE', false);"
wpc_install "$ver" "$wd" "$port" >"$wd/install.log" 2>&1 || { cat "$wd/install.log"; exit 1; }
"${WPCLI[@]}" option update home "http://localhost:$port" >/dev/null; "${WPCLI[@]}" option update siteurl "http://localhost:$port" >/dev/null
mkdir -p "$WP/wp-content/mu-plugins"; cp "$WPC_DIR/audit/abra-audit-collector.php" "$WP/wp-content/mu-plugins/"
# re-fire the activation hook the way a real activation would (sets the setup-needed transient), under the collector
"${WPCLI[@]}" theme activate twentytwentyfive >/dev/null 2>&1 || "${WPCLI[@]}" theme activate twentytwentyfour >/dev/null 2>&1 || true
"${WPCLI[@]}" theme activate abra >>"$wd/install.log" 2>&1
nohup php -S "localhost:$port" -t "$WP" >"$wd/server.log" 2>&1 & echo $! >"$wd/server.pid"
for _ in $(seq 1 30); do curl -s -o /dev/null "http://localhost:$port/" && break; sleep 1; done
echo "fresh WP $ver on $port"

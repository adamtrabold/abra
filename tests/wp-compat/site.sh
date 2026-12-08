#!/usr/bin/env bash
# Start/stop a seeded, deterministic Abra test site (WordPress on SQLite, php -S).
#
#   tests/wp-compat/site.sh start <wp-version> <port> <workdir>
#   tests/wp-compat/site.sh stop <workdir>
#
# <wp-version>: a release (7.2), "latest" or "nightly". <workdir> is wiped by `start`.
# See FIXTURE.md for URLs and credentials.
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

usage() { echo "usage: $0 start <wp-version> <port> <workdir> | stop <workdir>" >&2; exit 2; }

start() {
	local version="${1:-}" port="${2:-}" workdir="${3:-}"
	[[ -n "$version" && -n "$port" && -n "$workdir" ]] || usage
	[[ "$workdir" = /* ]] || workdir="$PWD/$workdir"
	[[ -f "$workdir/server.pid" ]] && stop "$workdir"
	rm -rf "$workdir"; mkdir -p "$workdir"

	# No cron / auto-update network calls that could add noise or flakiness.
	export WPC_EXTRA_CONFIG="define('DISABLE_WP_CRON', true); define('AUTOMATIC_UPDATER_DISABLED', true); define('WP_AUTO_UPDATE_CORE', false);"
	wpc_install "$version" "$workdir" "$port" >"$workdir/install.log" 2>&1 || { cat "$workdir/install.log" >&2; exit 1; }

	# `core install` leaves home/siteurl at http://localhost:<port>/wordpress (docroot is the WP dir itself).
	"${WPCLI[@]}" option update home "http://localhost:$port" >/dev/null
	"${WPCLI[@]}" option update siteurl "http://localhost:$port" >/dev/null

	"${WPCLI[@]}" eval-file "$WPC_DIR/seed.php" >"$workdir/seed.log" 2>&1 || { cat "$workdir/seed.log" >&2; exit 1; }

	# The flush inside seed.php runs before core registers the category/tag permastructs for the
	# just-enabled pretty permalinks (-> /category/x/ 404s); flushing in a fresh process fixes it.
	"${WPCLI[@]}" rewrite flush >/dev/null 2>&1

	nohup php -S "localhost:$port" -t "$WP" >"$workdir/server.log" 2>&1 &
	echo $! >"$workdir/server.pid"
	for _ in $(seq 1 30); do
		curl -s -o /dev/null "http://localhost:$port/" && break
		kill -0 "$(cat "$workdir/server.pid")" 2>/dev/null || { echo "server died:" >&2; cat "$workdir/server.log" >&2; exit 1; }
		sleep 1
	done
	curl -s -o /dev/null "http://localhost:$port/" || { echo "site did not answer on port $port" >&2; exit 1; }

	echo "WordPress $version ready (pid $(cat "$workdir/server.pid"))"
	echo "Base URL:  http://localhost:$port/"
	echo "Admin:     http://localhost:$port/wp-login.php  (user: admin / password: admin)"
	echo "Site Editor: http://localhost:$port/wp-admin/site-editor.php"
}

stop() {
	local workdir="${1:-}"
	[[ -n "$workdir" ]] || usage
	local pidfile="$workdir/server.pid"
	[[ -f "$pidfile" ]] || { echo "no server.pid in $workdir"; return 0; }
	kill "$(cat "$pidfile")" 2>/dev/null || true
	rm -f "$pidfile"
	echo "stopped"
}

case "${1:-}" in
	start) shift; start "$@" ;;
	stop)  shift; stop "$@" ;;
	*)     usage ;;
esac

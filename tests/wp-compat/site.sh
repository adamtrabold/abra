#!/usr/bin/env bash
# Start/stop a deterministic Abra test site (WordPress on SQLite, php -S). Every suite builds its sites with this.
#
#   tests/wp-compat/site.sh start [--no-seed] <wp-version> <port> <workdir>
#   tests/wp-compat/site.sh serve <port> <workdir>     # (re)start php -S on an existing install
#   tests/wp-compat/site.sh stop <workdir>
#
# <wp-version>: a release (7.2), "latest" or "nightly". <workdir> is wiped by `start`.
# --no-seed: plain install with Abra active (WordPress's own Hello World etc., no fixture content, no pretty
#            permalinks, setup prompt still pending). Without it, seed.php builds the fixture in FIXTURE.md.
# Env: PHP_CLI_SERVER_WORKERS (e.g. 4) is passed to php -S; the editors fire many concurrent requests.
#      WPC_CACHE: see lib.sh.
# See FIXTURE.md for URLs and credentials, README.md for which suite uses which port.
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

usage() { echo "usage: $0 start [--no-seed] <wp-version> <port> <workdir> | serve <port> <workdir> | stop <workdir>" >&2; exit 2; }
abs() { [[ "$1" = /* ]] && echo "$1" || echo "$PWD/$1"; }

serve() {
	local port="${1:-}" workdir="${2:-}"
	[[ -n "$port" && -n "$workdir" ]] || usage
	workdir="$(abs "$workdir")"
	[[ -f "$workdir/server.pid" ]] && stop "$workdir" >/dev/null
	nohup php -S "localhost:$port" -t "$workdir/wordpress" >"$workdir/server.log" 2>&1 &
	echo $! >"$workdir/server.pid"
	for _ in $(seq 1 30); do
		curl -s -o /dev/null "http://localhost:$port/" && return 0
		kill -0 "$(cat "$workdir/server.pid")" 2>/dev/null || { echo "server died:" >&2; cat "$workdir/server.log" >&2; exit 1; }
		sleep 1
	done
	echo "site did not answer on port $port" >&2; exit 1
}

start() {
	local seed=1
	[[ "${1:-}" == --no-seed ]] && { seed=0; shift; }
	local version="${1:-}" port="${2:-}" workdir="${3:-}"
	[[ -n "$version" && -n "$port" && -n "$workdir" ]] || usage
	workdir="$(abs "$workdir")"
	[[ -f "$workdir/server.pid" ]] && stop "$workdir" >/dev/null
	rm -rf "$workdir"; mkdir -p "$workdir"

	# No cron / auto-update network calls that could add noise or flakiness.
	export WPC_EXTRA_CONFIG="define('DISABLE_WP_CRON', true); define('AUTOMATIC_UPDATER_DISABLED', true); define('WP_AUTO_UPDATE_CORE', false);"
	wpc_install "$version" "$workdir" "$port" >"$workdir/install.log" 2>&1 || { cat "$workdir/install.log" >&2; exit 1; }

	# `core install` leaves home/siteurl at http://localhost:<port>/wordpress (docroot is the WP dir itself).
	"${WPCLI[@]}" option update home "http://localhost:$port" >/dev/null
	"${WPCLI[@]}" option update siteurl "http://localhost:$port" >/dev/null

	if [[ $seed -eq 1 ]]; then
		"${WPCLI[@]}" eval-file "$WPC_DIR/seed.php" >"$workdir/seed.log" 2>&1 || { cat "$workdir/seed.log" >&2; exit 1; }
		# The flush inside seed.php runs before core registers the category/tag permastructs for the
		# just-enabled pretty permalinks (-> /category/x/ 404s); flushing in a fresh process fixes it.
		"${WPCLI[@]}" rewrite flush >/dev/null 2>&1
	fi

	serve "$port" "$workdir"

	echo "WordPress $version ready$([[ $seed -eq 0 ]] && echo ' (unseeded)') (pid $(cat "$workdir/server.pid"))"
	echo "Base URL:  http://localhost:$port/"
	echo "Admin:     http://localhost:$port/wp-login.php  (user: admin / password: admin)"
	echo "Site Editor: http://localhost:$port/wp-admin/site-editor.php"
}

stop() {
	local workdir="${1:-}"
	[[ -n "$workdir" ]] || usage
	local pidfile="$workdir/server.pid"
	[[ -f "$pidfile" ]] || { echo "no server.pid in $workdir"; return 0; }
	local pid; pid="$(cat "$pidfile")"
	kill "$pid" 2>/dev/null || true
	for _ in $(seq 1 50); do kill -0 "$pid" 2>/dev/null || break; sleep 0.1; done   # free the port before a restart
	rm -f "$pidfile"
	echo "stopped"
}

case "${1:-}" in
	start) shift; start "$@" ;;
	serve) shift; serve "$@" ;;
	stop)  shift; stop "$@" ;;
	*)     usage ;;
esac

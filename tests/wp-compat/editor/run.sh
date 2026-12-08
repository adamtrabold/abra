#!/usr/bin/env bash
# Run the editor spec against WP 7.2 and 7.1 (+ a no-opt-out scratch theme on 7.2 as a control).
#   tests/wp-compat/editor/run.sh <workdir> [port-base=8121]
# Needs: Chromium + Playwright resolvable by node (NODE_PATH), network to wordpress.org.
# Ports used: base..base+5. Results: <workdir>/out/results-*.json, screenshots in <workdir>/out/shots/.
set -uo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"; COMPAT="$HERE/.."; REPO="$(cd "$COMPAT/../.." && pwd)"
W="${1:?workdir}"; P="${2:-8121}"; mkdir -p "$W/out"; W="$(cd "$W" && pwd)"
export NODE_PATH="${NODE_PATH:-$(npm root -g)}"
workers() { # restart php -S with parallel workers (the editor fires many concurrent requests)
	local dir="$1" port="$2"; kill "$(cat "$dir/server.pid")" 2>/dev/null; sleep 0.5
	PHP_CLI_SERVER_WORKERS=4 nohup php -S "localhost:$port" -t "$dir/wordpress" >"$dir/server.log" 2>&1 & echo $! >"$dir/server.pid"; sleep 1.5
}
fresh() { # unseeded install, theme activated (setup nag pending)
	local ver="$1" dir="$2" port="$3"; rm -rf "$dir"; mkdir -p "$dir"
	( source "$COMPAT/lib.sh"; export WPC_EXTRA_CONFIG="define('DISABLE_WP_CRON', true); define('AUTOMATIC_UPDATER_DISABLED', true);"
	  wpc_install "$ver" "$dir" "$port" >"$dir/install.log" 2>&1
	  "${WPCLI[@]}" option update home "http://localhost:$port" >/dev/null; "${WPCLI[@]}" option update siteurl "http://localhost:$port" >/dev/null )
	PHP_CLI_SERVER_WORKERS=4 nohup php -S "localhost:$port" -t "$dir/wordpress" >"$dir/server.log" 2>&1 & echo $! >"$dir/server.pid"; sleep 1.5
}
# scratch theme copy without the two text-shadow keys (repo theme is never edited)
SCR="$W/scratch-theme"; rm -rf "$SCR"; mkdir -p "$SCR"; tar -C "$REPO" --exclude=.git -cf - . | tar -C "$SCR" -xf -
sed -i '/"textShadow": false,/d; /"defaultTextShadowPresets": false,/d' "$SCR/theme.json"

if [[ -n "${REUSE:-}" ]]; then  # REUSE=1: keep the sites from a previous run, just restart the servers
	for d in s72:$P s71:$((P+1)) s72-noopt:$((P+2)); do workers "$W/${d%:*}" "${d#*:}"; done
else
"$COMPAT/site.sh" start 7.2 "$P" "$W/s72" | tail -1;            workers "$W/s72" "$P"
"$COMPAT/site.sh" start 7.1 $((P+1)) "$W/s71" | tail -1;        workers "$W/s71" $((P+1))
"$SCR/tests/wp-compat/site.sh" start 7.2 $((P+2)) "$W/s72-noopt" | tail -1; workers "$W/s72-noopt" $((P+2))
fi
# the fresh installs are consumed by the setup test, so they are always rebuilt
fresh 7.2 "$W/f72" $((P+3)); fresh 7.1 "$W/f71" $((P+4))

rc=0
node "$HERE/editor.spec.mjs" --base "http://localhost:$P"       --fresh "http://localhost:$((P+3))" --label 7.2       --out "$W/out/results-7.2.json"       --shots "$W/out/shots" || rc=1
node "$HERE/editor.spec.mjs" --base "http://localhost:$((P+1))" --fresh "http://localhost:$((P+4))" --label 7.1       --out "$W/out/results-7.1.json"       --shots "$W/out/shots" || rc=1
node "$HERE/editor.spec.mjs" --base "http://localhost:$((P+2))" --mode noopt                          --label 7.2-noopt --out "$W/out/results-7.2-noopt.json" --shots "$W/out/shots" || true
for d in s72 s71 s72-noopt f72 f71; do kill "$(cat "$W/$d/server.pid")" 2>/dev/null; done
exit $rc

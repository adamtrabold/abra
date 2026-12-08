#!/usr/bin/env bash
# Run the editor spec against WP 7.2 and 7.1 (+ a no-opt-out scratch theme on 7.2 as a control).
#   tests/wp-compat/editor/run.sh <workdir> [port-base=8121]
# Needs: Playwright (see ../README.md: `npm ci` in tests/wp-compat, or a preinstalled copy), network to wordpress.org.
# Ports used: base..base+4 (8121-8125). Results: <workdir>/out/results-*.json, screenshots in <workdir>/out/shots/.
set -uo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"; COMPAT="$HERE/.."; REPO="$(cd "$COMPAT/../.." && pwd)"
W="${1:?workdir}"; P="${2:-8121}"; mkdir -p "$W/out"; W="$(cd "$W" && pwd)"
SITE="$COMPAT/site.sh"
# The editor fires many concurrent requests: php -S gets parallel workers.
export PHP_CLI_SERVER_WORKERS=4
# scratch theme copy without the two text-shadow keys (repo theme is never edited)
SCR="$W/scratch-theme"; rm -rf "$SCR"; mkdir -p "$SCR"; tar -C "$REPO" --exclude=.git --exclude=node_modules -cf - . | tar -C "$SCR" -xf -
sed -i '/"textShadow": false,/d; /"defaultTextShadowPresets": false,/d' "$SCR/theme.json"

if [[ -n "${REUSE:-}" ]]; then  # REUSE=1: keep the sites from a previous run, just restart the servers
	for d in s72:$P s71:$((P+1)) s72-noopt:$((P+2)); do "$SITE" serve "${d#*:}" "$W/${d%:*}"; done
else
"$SITE" start 7.2 "$P" "$W/s72" | sed -n 1p
"$SITE" start 7.1 $((P+1)) "$W/s71" | sed -n 1p
"$SCR/tests/wp-compat/site.sh" start 7.2 $((P+2)) "$W/s72-noopt" | sed -n 1p
fi
# the fresh (unseeded, setup prompt pending) installs are consumed by the setup test, so they are always rebuilt
"$SITE" start --no-seed 7.2 $((P+3)) "$W/f72" | sed -n 1p
"$SITE" start --no-seed 7.1 $((P+4)) "$W/f71" | sed -n 1p

rc=0
node "$HERE/editor.spec.mjs" --base "http://localhost:$P"       --fresh "http://localhost:$((P+3))" --label 7.2       --out "$W/out/results-7.2.json"       --shots "$W/out/shots" || rc=1
node "$HERE/editor.spec.mjs" --base "http://localhost:$((P+1))" --fresh "http://localhost:$((P+4))" --label 7.1       --out "$W/out/results-7.1.json"       --shots "$W/out/shots" || rc=1
node "$HERE/editor.spec.mjs" --base "http://localhost:$((P+2))" --mode noopt                          --label 7.2-noopt --out "$W/out/results-7.2-noopt.json" --shots "$W/out/shots" || true
for d in s72 s71 s72-noopt f72 f71; do "$SITE" stop "$W/$d" >/dev/null; done
exit $rc

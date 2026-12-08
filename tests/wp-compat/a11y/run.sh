#!/usr/bin/env bash
# Run the whole a11y/runtime suite against one WP version.  usage: run.sh <wp-version> <port> <workdir> [outdir]
# Needs: node, Playwright (Chromium only) and axe-core: `npm ci` in tests/wp-compat (see ../README.md).
set -euo pipefail
cd "$(dirname "$0")"; v=$1; port=$2; wd=$3; out=${4:-$wd/out}; label=${v//./}
../site.sh start "$v" "$port" "$wd" >/dev/null
mkdir -p "$wd/wordpress/wp-content/mu-plugins"; cp force-rtl-mu.php "$wd/wordpress/wp-content/mu-plugins/"
B=http://localhost:$port
for s in axe-structure keyboard submenu runtime rtl emulate; do echo "== $s"; node $s.js "$B" "$label" "$out"; done
../site.sh stop "$wd"

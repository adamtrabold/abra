#!/usr/bin/env bash
# Runs the single-site security tests against a fresh WP 7.2 fixture; prints PASS/FAIL lines (raw rows are indented).
# Multisite: tests/wp-compat/upgrade/multisite.sh asserts the F3 multisite cases (t6 is the original manual probe).
# usage: run-all.sh <workdir> [port] [wp-version=7.2]
set -euo pipefail
D="$(cd "$(dirname "$0")" && pwd)"; W="${1:?workdir}"; P="${2:-8161}"
"$D/../site.sh" start "${3:-7.2}" "$P" "$W"
php "$W/wp-cli.phar" --allow-root --path="$W/wordpress" user create subscriber s@example.com --role=subscriber --user_pass=subscriber >/dev/null
php "$W/wp-cli.phar" --allow-root --path="$W/wordpress" user create editor e@example.com --role=editor --user_pass=editor >/dev/null
php "$W/wp-cli.phar" --allow-root --path="$W/wordpress" user create author a@example.com --role=author --user_pass=author >/dev/null
export B="http://localhost:$P" W
cd "$D"
export NODE_PATH=${NODE_PATH:-/usr/local/lib/node_modules_global}
FAILED=(); LOGS="$W.logs"; mkdir -p "$LOGS"   # full output per test (outside the workdir: t2 checks it for stray files)
for t in t1-access t3-combos t4-visibility t5-failure t5b-after-failure t7-consent "t2-names setup" "t2-names child"; do
	read -r script mode <<<"$t"; echo "##### $t"
	node "$script.js" $mode >"$LOGS/$script$mode.txt" 2>&1 || FAILED+=("$t")
	grep -v '^     ' "$LOGS/$script$mode.txt" || true
done
"$D/../site.sh" stop "$W"
[ ${#FAILED[@]} -eq 0 ] && echo "##### ALL PASSED" || { echo "##### FAILED: ${FAILED[*]}"; exit 1; }

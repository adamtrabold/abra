#!/usr/bin/env bash
# Runs the single-site security tests against a fresh WP 7.2 fixture. Multisite (t6) needs a manual multisite fixture, see SECURITY-FINDINGS.md.
# usage: run-all.sh <workdir> [port]
set -euo pipefail
D="$(cd "$(dirname "$0")" && pwd)"; W="${1:?workdir}"; P="${2:-8161}"
"$D/../site.sh" start 7.2 "$P" "$W"
php "$W/wp-cli.phar" --allow-root --path="$W/wordpress" user create subscriber s@example.com --role=subscriber --user_pass=subscriber >/dev/null
php "$W/wp-cli.phar" --allow-root --path="$W/wordpress" user create editor e@example.com --role=editor --user_pass=editor >/dev/null
php "$W/wp-cli.phar" --allow-root --path="$W/wordpress" user create author a@example.com --role=author --user_pass=author >/dev/null
export B="http://localhost:$P" W
cd "$D"
for t in t1-access t3-combos t4-visibility t5-failure t5b-after-failure t7-consent; do echo "##### $t"; node $t.js; done
echo "##### t2 setup"; node t2-names.js setup | node summarize.js
echo "##### t2 child"; node t2-names.js child | node summarize.js
"$D/../site.sh" stop "$W"

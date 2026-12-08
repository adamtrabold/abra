#!/usr/bin/env bash
# Install a given WordPress version on SQLite, activate Abra, and run the checks.
#
#   tests/wp-compat/run.sh 7.2        # a release
#   tests/wp-compat/run.sh nightly    # WordPress trunk
#
# Needs: php (with pdo_sqlite), curl, unzip. No MySQL required.
# Downloads from wordpress.org / github (raw wp-cli.phar). Work dir: $WORKDIR or a temp dir.
set -euo pipefail

WP_VERSION="${1:-latest}"
source "$(dirname "${BASH_SOURCE[0]}")/lib.sh"
WORKDIR="${WORKDIR:-$(mktemp -d)}"
PORT="${PORT:-8099}"

wpc_install "$WP_VERSION" "$WORKDIR" "$PORT"

echo "== Theme checks (wp eval-file)"
"${WPCLI[@]}" eval-file "$THEME_DIR/tests/wp-compat/check.php"

echo "== Front-end render check"
"${WPCLI[@]}" post create --post_title="Compat post" --post_content="<!-- wp:paragraph --><p>Hello</p><!-- /wp:paragraph -->" --post_status=publish >/dev/null
php -S "localhost:$PORT" -t "$WP" >"$WORKDIR/server.log" 2>&1 &
SERVER_PID=$!
trap 'kill $SERVER_PID 2>/dev/null || true' EXIT
for _ in $(seq 1 30); do curl -s -o /dev/null "http://localhost:$PORT/" && break; sleep 1; done

FAIL=0
for path in "/" "/?p=1" "/?s=hello" "/?p=99999" "/?cat=1"; do
	BODY="$WORKDIR/body.html"
	CODE=$(curl -s -o "$BODY" -w '%{http_code}' "http://localhost:$PORT$path")
	if grep -Eiq '(Fatal error|Parse error|Warning|Deprecated|Notice):' "$BODY"; then
		echo "  FAIL  $path — PHP message in output ($CODE)"; grep -Ei -m3 '(Fatal error|Parse error|Warning|Deprecated|Notice):' "$BODY" | sed 's/<[^>]*>//g' | sed 's/^/        /'; FAIL=1
	elif [[ "$path" == "/?p=99999" && "$CODE" != "404" ]] || [[ "$path" != "/?p=99999" && "$CODE" != "200" ]]; then
		echo "  FAIL  $path — unexpected HTTP $CODE"; FAIL=1
	else
		echo "  PASS  $path ($CODE)"
	fi
done
[[ $FAIL -eq 0 ]] || exit 1
echo "== WordPress $WP_VERSION: all good"

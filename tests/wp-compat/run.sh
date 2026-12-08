#!/usr/bin/env bash
# Install a given WordPress version on SQLite, activate Abra, and run the checks (check.php + a front-end smoke test).
#
#   tests/wp-compat/run.sh 7.2        # a release
#   tests/wp-compat/run.sh nightly    # WordPress trunk
#
# Needs: php (with pdo_sqlite), curl, unzip. No MySQL required.
# Downloads from wordpress.org / github (raw wp-cli.phar). Work dir: $WORKDIR (wiped) or a temp dir. Port: $PORT (8099).
set -euo pipefail

WP_VERSION="${1:-latest}"
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
WORKDIR="${WORKDIR:-$(mktemp -d)}"
PORT="${PORT:-8099}"
WPCLI=(php "$WORKDIR/wp-cli.phar" --allow-root --path="$WORKDIR/wordpress")

# Unseeded: the checks run against a plain install (Hello World is post 1).
"$HERE/site.sh" start --no-seed "$WP_VERSION" "$PORT" "$WORKDIR" | sed -n 1p
trap '"$HERE/site.sh" stop "$WORKDIR" >/dev/null' EXIT

echo "== Theme checks (wp eval-file)"
"${WPCLI[@]}" eval-file "$HERE/check.php"

echo "== Front-end render check"
"${WPCLI[@]}" post create --post_title="Compat post" --post_content="<!-- wp:paragraph --><p>Hello</p><!-- /wp:paragraph -->" --post_status=publish >/dev/null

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

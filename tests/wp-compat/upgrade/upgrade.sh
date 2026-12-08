#!/usr/bin/env bash
# In-place upgrade test: build a site on <from> (default 7.1.5), apply Site Editor/Global Styles/child-theme
# customisations, screenshot, `wp core update --version=<to>` in place, re-verify + pixel-compare.
#   tests/wp-compat/upgrade/upgrade.sh <port> <workdir> [from=7.1.5] [to=7.2]
set -euo pipefail
PORT=$1; WD=$2; FROM=${3:-7.1.5}; TO=${4:-7.2}
HERE="$(cd "$(dirname "$0")" && pwd)"; SITE="$HERE/../site.sh"; B=http://localhost:$PORT
export WPC_PLAYWRIGHT="$HERE/../playwright.cjs"   # node -e snippets: require(process.env.WPC_PLAYWRIGHT)
W=(php "$WD/wp-cli.phar" --allow-root --path="$WD/wordpress")
"$SITE" start "$FROM" "$PORT" "$WD" | sed -n 1p
"${W[@]}" option update abra_setup_complete 1 >/dev/null                   # the dashboard child notice is hidden while setup is due
node "$HERE/admin.js" "$B" create-child "Upgrade Proj"                      # real admin_post flow; child becomes active
"${W[@]}" eval-file "$HERE/customise.php"                                    # user template, header part, global styles via REST
"${W[@]}" post create --post_type=page --post_title="Designer Page" --post_name=designer-page --post_status=publish \
  --post_content='<!-- wp:paragraph --><p>Designer wrote this.</p><!-- /wp:paragraph -->' >/dev/null
"${W[@]}" rewrite flush >/dev/null 2>&1
PAGES="/ /blog/ /designer-page/ /about/ /kitchen-sink/ /fixture-post-01/ /nonexistent-url/"
node "$HERE/shoot.js" "$B" "$WD/shots/before" $PAGES
"${W[@]}" eval-file "$HERE/snapshot.php" > "$WD/snap-before.json"
"${W[@]}" core update --version="$TO" --force | tail -2
"${W[@]}" core update-db | tail -1
"${W[@]}" eval-file "$HERE/snapshot.php" > "$WD/snap-after.json"
node "$HERE/shoot.js" "$B" "$WD/shots/after" $PAGES
echo "--- snapshot diff (expected: only db_version/wp)"; diff "$WD/snap-before.json" "$WD/snap-after.json" || true
echo "--- pixel diff before/after"; python3 -W ignore "$HERE/imgdiff.py" "$WD/shots/before" "$WD/shots/after"
echo "--- admin pages"; for p in /wp-admin/index.php /wp-admin/site-editor.php /wp-admin/themes.php?page=abra-setup; do node "$HERE/admin.js" "$B" get "$p"; done
grep -c 'PHP \(Notice\|Warning\|Deprecated\|Fatal\)' "$WD/server.log" || true

#!/usr/bin/env bash
# Plugin-interplay: install common plugins from downloads.wordpress.org (wp-cli's plugin API is not reachable
# from the sandbox, so zips are fetched with curl) and run plugin_probe.js with each active one at a time.
#   tests/wp-compat/upgrade/plugins.sh <port> <workdir>      (fixture started with site.sh; NEVER `plugin deactivate --all`:
#                                                            that deactivates the SQLite integration plugin and bricks the site)
set -uo pipefail
PORT=$1; WD=$2; HERE="$(cd "$(dirname "$0")" && pwd)"; W=(php "$WD/wp-cli.phar" --allow-root --path="$WD/wordpress")
export WPC_PLAYWRIGHT="$HERE/../playwright.cjs"   # node -e snippets: require(process.env.WPC_PLAYWRIGHT)
for p in advanced-custom-fields wordpress-seo contact-form-7 classic-editor woocommerce; do
	curl -fsSL -o "$WD/$p.zip" "https://downloads.wordpress.org/plugin/$p.zip" && unzip -q -o "$WD/$p.zip" -d "$WD/wordpress/wp-content/plugins/" || echo "skip $p (download failed)"
done
for p in advanced-custom-fields wordpress-seo contact-form-7 classic-editor woocommerce; do
	echo "===== $p"; "${W[@]}" plugin activate "$p" 2>&1 | tail -3 | cut -c1-200
	node "$HERE/plugin_probe.js" "http://localhost:$PORT" 2>&1 | grep -v '^ok'; echo "probe exit=${PIPESTATUS[0]}"
	"${W[@]}" plugin deactivate "$p" 2>&1 | tail -1
done

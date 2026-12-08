#!/usr/bin/env bash
# Validate Abra's theme.json, and the JSON files a generated child theme gets (theme.json,
# theme-json-reference.json), against the theme.json schema of a WordPress release.
#
#   tests/wp-compat/schema.sh [wp-version=7.2] [port=8098] [workdir=temp dir]
#
# The schema comes from the Gutenberg branch for that release: raw.githubusercontent.com/WordPress/gutenberg/
# wp/<major.minor>/schemas/json/theme.json (SCHEMA_URL overrides it). The child is generated in an unseeded
# install with wp-cli, calling abra_generate_child() as the setup page does.
# Needs: php (pdo_sqlite), curl, unzip, python3 with jsonschema (pip install jsonschema). Exit 1 on any schema error.
set -euo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
VER="${1:-7.2}"; PORT="${2:-8098}"; WD="${3:-$(mktemp -d)}"; [[ "$WD" = /* ]] || WD="$PWD/$WD"
[[ "$VER" =~ ^([0-9]+\.[0-9]+) ]] && BRANCH="wp/${BASH_REMATCH[1]}" || BRANCH=trunk
SCHEMA_URL="${SCHEMA_URL:-https://raw.githubusercontent.com/WordPress/gutenberg/$BRANCH/schemas/json/theme.json}"
WPCLI=(php "$WD/wp-cli.phar" --allow-root --path="$WD/wordpress")
CHILD=abra-schema-child

"$HERE/site.sh" start --no-seed "$VER" "$PORT" "$WD" | sed -n 1p
trap '"$HERE/site.sh" stop "$WD" >/dev/null' EXIT

curl -fsSL -o "$WD/schema.json" "$SCHEMA_URL"
echo "Schema: $SCHEMA_URL"

"${WPCLI[@]}" eval '
if (!function_exists("abra_generate_child")) { fwrite(STDERR, "abra_generate_child() is not defined\n"); exit(1); }
$r = abra_generate_child("'"$CHILD"'", "Abra Schema Child");
if (is_wp_error($r)) { fwrite(STDERR, "abra_generate_child(): " . $r->get_error_message() . "\n"); exit(1); }
echo "Generated child theme '"$CHILD"'\n";'

THEMES="$WD/wordpress/wp-content/themes"
mapfile -t FILES < <(echo "$THEMES/abra/theme.json"; find "$THEMES/abra/styles" "$THEMES/$CHILD" -maxdepth 1 -name '*.json' 2>/dev/null | sort)
python3 -I "$HERE/audit/validate_theme_json.py" --check "$WD/schema.json" "${FILES[@]}"

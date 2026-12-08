#!/usr/bin/env bash
# Theme-lifecycle scenarios against a running fixture site.
#   tests/wp-compat/upgrade/lifecycle.sh <port> <workdir>      (site started by tests/wp-compat/site.sh start <ver> <port> <workdir>)
# Prints "PASS|BUG <scenario>: detail". Mutates the site (run on a throwaway fixture). Needs NODE_PATH to contain playwright.
set -uo pipefail
PORT=$1; WD=$2; B=http://localhost:$PORT; HERE="$(cd "$(dirname "$0")" && pwd)"
W=(php "$WD/wp-cli.phar" --allow-root --path="$WD/wordpress")
ver=$("${W[@]}" core version)
res() { printf '%-4s [WP %s] %s\n' "$1" "$ver" "$2"; }
ev() { "${W[@]}" eval "$1" 2>&1 | tail -1; }
adm() { node "$HERE/admin.js" "$B" "$@" 2>&1 | grep -v TUNNEL; }
reset() { ev 'foreach(get_posts(["post_type"=>"page","post_status"=>"any","numberposts"=>-1]) as $p) if(preg_match("/^(home|blog|abra)/",$p->post_name)) wp_delete_post($p->ID,true); delete_option("abra_setup_complete"); delete_transient("abra_setup_needed"); update_option("show_on_front","posts"); update_option("page_on_front",0); update_option("page_for_posts",0);' >/dev/null; }
count() { ev 'echo count(get_posts(["post_type"=>"page","post_status"=>"any","numberposts"=>-1,"name"=>"'"$1"'"]));'; }

# A. after_switch_theme transient
"${W[@]}" option delete abra_setup_complete >/dev/null 2>&1; "${W[@]}" theme activate twentytwentyfive >/dev/null; adm activate twentytwentyfive >/dev/null
ev 'delete_transient("abra_setup_needed");' >/dev/null; adm activate abra >/dev/null
[ "$(ev 'echo var_export(get_transient("abra_setup_needed"),true);')" = "'1'" ] && res PASS "A1 switch back with setup incomplete sets abra_setup_needed" || res BUG "A1 transient not set"
ev 'update_option("abra_setup_complete",true);delete_transient("abra_setup_needed");' >/dev/null; adm activate twentytwentyfive >/dev/null; adm activate abra >/dev/null
[ "$(ev 'echo var_export(get_transient("abra_setup_needed"),true);')" = "false" ] && res PASS "A2 abra_setup_complete present => no setup nag on re-activation" || res BUG "A2 nag despite complete"

# E. setup twice idempotent
reset; adm setup >/dev/null; a=$(ev 'echo count(get_posts(["post_type"=>"page","post_status"=>"any","numberposts"=>-1]));'); adm setup >/dev/null; b=$(ev 'echo count(get_posts(["post_type"=>"page","post_status"=>"any","numberposts"=>-1]));')
[ "$a" = "$b" ] && res PASS "E setup twice: page count stable ($a)" || res BUG "E setup twice created pages ($a -> $b)"

# F. pre-existing user pages
reset; ev 'wp_set_current_user(1); wp_insert_post(["post_type"=>"page","post_title"=>"My Home","post_name"=>"home","post_status"=>"draft","post_content"=>"USER HOME CONTENT"]); wp_insert_post(["post_type"=>"page","post_title"=>"Notes","post_name"=>"blog","post_status"=>"private","post_content"=>"USER BLOG PAGE"]); update_option("show_on_front","page"); update_option("page_on_front",get_page_by_path("about")->ID);' >/dev/null
adm setup >/dev/null
[ "$(ev 'echo get_page_by_path("home")->post_content;')" = "USER HOME CONTENT" ] && res PASS "F1 existing home/blog page content not overwritten" || res BUG "F1 content changed"
[ "$(ev 'echo get_post_status(get_option("page_on_front"));')" = "publish" ] && res PASS "F2 front page is published" || res BUG "F2 draft/private user 'home' page becomes page_on_front (visitors get $(curl -s -o /dev/null -w %{http_code} $B/) on /)"
[ "$(ev 'echo get_page_by_path("about")->ID == 0 ? 1 : (get_option("page_on_front")==get_page_by_path("about")->ID ? 0 : 1);')" = "0" ] && res PASS "F3 user's configured front page kept" || res BUG "F3 pre-existing page_on_front (About) silently replaced"

# D. trash path
reset; adm setup >/dev/null
ev 'wp_trash_post(get_page_by_path("abra-design-system")->ID);' >/dev/null; adm setup >/dev/null
n=$(ev 'echo count(get_posts(["post_type"=>"page","post_status"=>["trash","private","publish","draft"],"numberposts"=>-1,"s"=>"Design System"]));')
[ "$n" = "1" ] && res PASS "D1 trashed design-system page restored, no duplicate" || res BUG "D1 trashed design-system page NOT restored: $n pages titled Design System (trash lookup by slug misses '__trashed' suffix)"
reset; ev 'wp_set_current_user(1); $id=wp_insert_post(["post_type"=>"page","post_title"=>"Home","post_name"=>"home","post_status"=>"publish","post_content"=>"USER HOME CONTENT"]); wp_trash_post($id);' >/dev/null; adm setup >/dev/null
[ "$(ev 'echo get_page_by_path("home")->post_content;')" = "USER HOME CONTENT" ] && res PASS "D2 trashed user home restored as front page" || res BUG "D2 trashed 'home' with user content left in trash; blank new Home page set as front page (content auto-purged after 30d)"

# C. permalinks
reset; "${W[@]}" rewrite structure '' --hard >/dev/null 2>&1; adm setup >/dev/null
[ "$(ev 'echo get_option("permalink_structure");')" = "/%postname%/" ] && [ "$(curl -s -o /dev/null -w %{http_code} $B/blog/)" = "200" ] && res PASS "C1 plain permalinks -> pretty, /blog/ 200" || res BUG "C1 plain->pretty failed"
reset; "${W[@]}" rewrite structure '/%year%/%monthnum%/%postname%/' --hard >/dev/null 2>&1; adm setup >/dev/null
[ "$(ev 'echo get_option("permalink_structure");')" = "/%year%/%monthnum%/%postname%/" ] && res PASS "C2 custom permalink structure preserved" || res BUG "C2 setup silently replaced existing permalink structure; old post URL /2026/01/fixture-post-01/ now $(curl -s -o /dev/null -w %{http_code} $B/2026/01/fixture-post-01/)"
"${W[@]}" rewrite structure '/%postname%/' --hard >/dev/null 2>&1

# G. child via setup, design-system template inherited
reset; adm setup "Lifecycle Child" >/dev/null
[ "$(ev 'echo get_stylesheet();')" = "lifecycle-child" ] && res PASS "G1 setup created+activated child" || res BUG "G1 child not active"
node "$HERE/../upgrade/admin.js" "$B" get /abra-design-system/ >/dev/null 2>&1
# G2: collision => silent failure
reset; "${W[@]}" theme activate abra >/dev/null; adm setup "Lifecycle Child" >/dev/null
[ "$(ev 'echo get_stylesheet();')" = "lifecycle-child" ] && res PASS "G2 existing child folder name handled" || res BUG "G2 child name collision: setup reports success ('Abra is set up') but theme stays $(ev 'echo get_stylesheet();') - WP_Error swallowed"
grep -ci 'PHP \(Notice\|Warning\|Deprecated\|Fatal\)' "$WD/server.log" | xargs -I{} printf '     php-notices-in-server.log=%s\n' {}

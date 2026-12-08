#!/usr/bin/env bash
# Theme-lifecycle scenarios against a running fixture site.
#   tests/wp-compat/upgrade/lifecycle.sh <port> <workdir>      (site started by tests/wp-compat/site.sh start <ver> <port> <workdir>)
# Prints "PASS|BUG <scenario>: detail". Mutates the site (run on a throwaway fixture). Playwright: see ../README.md.
set -uo pipefail
PORT=$1; WD=$2; B=http://localhost:$PORT; HERE="$(cd "$(dirname "$0")" && pwd)"
export WPC_PLAYWRIGHT="$HERE/../playwright.cjs"   # node -e snippets: require(process.env.WPC_PLAYWRIGHT)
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
[ "$(ev 'echo get_post_status(get_page_by_path("blog")->ID);')" = "private" ] && res PASS "F4 private user 'blog' page left private (not published, not used)" || res BUG "F4 private blog page changed"
[ "$(ev 'echo get_option("abra_setup_complete") ? 1 : 0;')" = "0" ] && res PASS "F5 setup not marked complete when pages could not be set up" || res BUG "F5 setup marked complete despite skipped steps"
# F6: explicit opt-in replaces the current front page (Home and Blog now published)
ev 'foreach(["home","blog"] as $s) wp_update_post(["ID"=>get_page_by_path($s)->ID,"post_status"=>"publish"]);' >/dev/null
o=$(node "$HERE/setup_flow.js" "$B" setup '{"pages":true,"ds":false,"replace":true}')
[ "$(ev 'echo get_option("page_on_front")==get_page_by_path("home")->ID ? 1 : 0;')" = "1" ] && grep -q "^NOTICE Abra is set up" <<<"$o" && res PASS "F6 'Replace the current front page' opt-in replaces About with Home" || res BUG "F6 opt-in replace failed: $o"
# F7: without opt-in the result notice says the front page was kept
reset; ev 'update_option("show_on_front","page"); update_option("page_on_front",get_page_by_path("about")->ID);' >/dev/null
o=$(node "$HERE/setup_flow.js" "$B" setup '{"pages":true,"ds":false}')
grep -q 'ITEM NULL – Kept “About” as the front page' <<<"$o" && grep -q "abra_setup=incomplete" <<<"$o" && [ "$(ev 'echo get_option("page_on_front")==get_page_by_path("about")->ID ? 1 : 0;')" = "1" ] && res PASS "F7 front page kept without opt-in and reported in the notice" || res BUG "F7 $o"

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
o=$(node "$HERE/setup_flow.js" "$B" form | grep "FIELD set_permalinks")
[ "$o" = "FIELD set_permalinks unchecked" ] && res PASS "C3 custom structure: permalink box rendered unchecked" || res BUG "C3 $o"
reset; node "$HERE/setup_flow.js" "$B" setup '{"pages":false,"ds":false,"permalinks":true}' >/dev/null
[ "$(ev 'echo get_option("permalink_structure");')" = "/%postname%/" ] && res PASS "C4 explicit permalink opt-in changes a custom structure" || res BUG "C4 opt-in ignored"
reset; "${W[@]}" rewrite structure '' --hard >/dev/null 2>&1
o=$(node "$HERE/setup_flow.js" "$B" form | grep "FIELD set_permalinks")
[ "$o" = "FIELD set_permalinks checked" ] && res PASS "C5 plain permalinks: box pre-checked" || res BUG "C5 $o"
"${W[@]}" rewrite structure '/%postname%/' --hard >/dev/null 2>&1

# G. child via setup, design-system template inherited
reset; adm setup "Lifecycle Child" >/dev/null
[ "$(ev 'echo get_stylesheet();')" = "lifecycle-child" ] && res PASS "G1 setup created+activated child" || res BUG "G1 child not active"
node "$HERE/../upgrade/admin.js" "$B" get /abra-design-system/ >/dev/null 2>&1
# G2: collision => silent failure
reset; "${W[@]}" theme activate abra >/dev/null; adm setup "Lifecycle Child" >/dev/null
o=$(node "$HERE/setup_flow.js" "$B" setup '{"child":"Lifecycle Child","pages":false,"ds":false}')
[ "$(ev 'echo get_stylesheet();')" = "abra" ] && grep -q 'ITEM false ✗ Child theme not created: A theme folder named “lifecycle-child” already exists' <<<"$o" && grep -q "abra_setup=incomplete" <<<"$o" && [ "$(ev 'echo get_option("abra_setup_complete") ? 1 : 0;')" = "0" ] && res PASS "G2 child name collision: error notice, theme unchanged, setup left incomplete" || res BUG "G2 collision handling: $o"
o=$(node "$HERE/setup_flow.js" "$B" setup '{"child":"!!!","pages":false,"ds":false}')
grep -q 'ITEM false ✗ Child theme not created: Enter a project name with at least one letter or number' <<<"$o" && res PASS "G3 unusable name '!!!': clear error notice" || res BUG "G3 $o"
o=$(node "$HERE/setup_flow.js" "$B" setup '{"child":"Abra","pages":false,"ds":false}')
grep -q 'ITEM false ✗ Child theme not created: “abra” is the folder of the theme you are using now' <<<"$o" && res PASS "G4 name 'Abra' (parent): clear error notice" || res BUG "G4 $o"
ev 'update_option("abra_setup_complete", true);' >/dev/null   # the dashboard child notice is hidden while setup is due
o=$(node "$HERE/setup_flow.js" "$B" create-child "Lifecycle Child")
[ "$(ev 'echo get_stylesheet();')" = "abra" ] && grep -q 'NOTICE The child theme was not created' <<<"$o" && grep -q 'already exists' <<<"$o" && res PASS "G5 dashboard create-child collision: error notice, no wp_die, theme unchanged" || res BUG "G5 $o"

# H. delete + reinstall through the real admin flow resets setup state
"${W[@]}" theme delete lifecycle-child >/dev/null 2>&1
ev 'update_option("abra_setup_complete",true); update_option("abra_child_dismissed",true); delete_transient("abra_setup_needed");' >/dev/null
adm activate twentytwentyfive >/dev/null
adm activate abra >/dev/null
[ "$(ev 'echo (get_option("abra_setup_complete")?1:0),(get_option("abra_child_dismissed")?1:0);')" = "11" ] && res PASS "H1 plain deactivate/reactivate keeps setup state" || res BUG "H1 setup state lost on reactivation"
adm activate twentytwentyfive >/dev/null
(cd "$WD/wordpress/wp-content/themes" && rm -f "$WD/abra-reinstall.zip" && zip -qr "$WD/abra-reinstall.zip" abra)
del=$(node -e '
const { chromium } = require(process.env.WPC_PLAYWRIGHT); (async () => { const [base]=process.argv.slice(1); const b=await chromium.launch(); const p=await b.newPage();
 await p.goto(base+"/wp-login.php"); await p.fill("#user_login","admin"); await p.fill("#user_pass","admin"); await Promise.all([p.waitForNavigation(),p.click("#wp-submit")]);
 await p.goto(base+"/wp-admin/themes.php?theme=abra"); p.on("dialog", d => d.accept());
 await p.click(".theme-overlay .delete-theme"); await p.waitForTimeout(4000); console.log("deleted-ui", await p.evaluate(() => !document.querySelector("[data-slug=abra]"))); await b.close(); })();' "$B" 2>&1 | grep -v TUNNEL)
[ ! -d "$WD/wordpress/wp-content/themes/abra" ] && res PASS "H2 Abra deleted via Appearance > Themes > Delete ($del)" || res BUG "H2 delete via UI failed: $del"
"${W[@]}" theme install "$WD/abra-reinstall.zip" >/dev/null 2>&1
adm activate abra >/dev/null
[ "$(ev 'echo (get_option("abra_setup_complete")?1:0),(get_option("abra_child_dismissed")?1:0),(get_transient("abra_setup_needed")?1:0);')" = "001" ] && res PASS "H3 reinstall + activate: setup state cleared, setup prompt offered again" || res BUG "H3 after reinstall: complete,dismissed,needed=$(ev 'echo (get_option("abra_setup_complete")?1:0),(get_option("abra_child_dismissed")?1:0),(get_transient("abra_setup_needed")?1:0);')"
node "$HERE/admin.js" "$B" get /wp-admin/index.php >/dev/null
o=$(node -e '
const { chromium } = require(process.env.WPC_PLAYWRIGHT); (async () => { const [base]=process.argv.slice(1); const b=await chromium.launch(); const p=await b.newPage();
 await p.goto(base+"/wp-login.php"); await p.fill("#user_login","admin"); await p.fill("#user_pass","admin"); await Promise.all([p.waitForNavigation(),p.click("#wp-submit")]);
 await p.goto(base+"/wp-admin/index.php"); console.log(/Set up your project/.test(await p.content()), !!(await p.$("#abra-child-notice"))); await b.close(); })();' "$B" 2>&1 | grep -v TUNNEL)
[ "$o" = "true false" ] && res PASS "H4 dashboard shows the setup prompt again (and not the child notice: setup has its own child step)" || res BUG "H4 dashboard prompts: $o"
ev 'update_option("abra_setup_complete",true); delete_transient("abra_setup_needed");' >/dev/null
grep -ci 'PHP \(Notice\|Warning\|Deprecated\|Fatal\)' "$WD/server.log" | xargs -I{} printf '     php-notices-in-server.log=%s\n' {}; true

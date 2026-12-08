#!/usr/bin/env bash
# Site Editor data is carried over when a child theme is created through the real setup flow.
#   tests/wp-compat/upgrade/child-copy.sh <port> <workdir> [wp-version=7.2]
# Starts a fresh fixture, edits the parent's index template, header part, Global Styles (palette, font, custom CSS)
# and legacy Additional CSS via REST/core APIs, creates the child via themes.php?page=abra-setup, then checks the
# front end, REST and Site Editor. Prints PASS/FAIL lines.
set -uo pipefail
PORT=$1; WD=$2; VER=${3:-7.2}; HERE="$(cd "$(dirname "$0")" && pwd)"; B=http://localhost:$PORT
export NODE_PATH=${NODE_PATH:-/usr/local/lib/node_modules_global}
W=(php "$WD/wp-cli.phar" --allow-root --path="$WD/wordpress")
"$HERE/../site.sh" stop "$WD" >/dev/null 2>&1 || true   # a stale server.pid makes start print "stopped" first, which head -1 would cut off
"$HERE/../site.sh" start "$VER" "$PORT" "$WD" | head -1
ver=$("${W[@]}" core version)
res() { printf '%-4s [WP %s] %s\n' "$1" "$ver" "$2"; }
ok() { if eval "$2"; then res PASS "$1"; else res FAIL "$1 ${3:-}"; fi; }
ev() { "${W[@]}" eval "$1" 2>&1 | tail -1; }
markers() { # prints which user markers a URL shows
	local h; h=$(curl -s "$B$1")
	for m in 'USER INDEX TEMPLATE' 'USER HEADER PART' '--wp--preset--color--brand: #ff0066' 'background-color: #fffbe6' '.user-header-marker{border-bottom:5px solid #ff0066}' 'font-family--userfont: Georgia, serif' 'abra-legacy-css-marker'; do
		grep -qF -- "$m" <<<"$h" && printf '1' || printf '0'
	done
}
PARENT_POSTS='echo count(get_posts(["post_type"=>["wp_template","wp_template_part","wp_global_styles"],"post_status"=>"any","numberposts"=>-1,"tax_query"=>[["taxonomy"=>"wp_theme","field"=>"name","terms"=>"abra"]]]));'
child_posts() { ev 'echo count(get_posts(["post_type"=>["wp_template","wp_template_part","wp_global_styles"],"post_status"=>"any","numberposts"=>-1,"tax_query"=>[["taxonomy"=>"wp_theme","field"=>"name","terms"=>"'"$1"'"]]]));'; }

"${W[@]}" eval-file "$HERE/customise.php" >/dev/null
ev 'wp_update_custom_css_post(".abra-legacy-css-marker{color:red}");' >/dev/null
before=$(markers /blog/); fbefore=$(markers /); pbefore=$(ev "$PARENT_POSTS")
ok "setup: parent customisations visible before (/blog/ markers=$before)" '[ "$before" = "1111111" ]'

out=$(node "$HERE/setup_flow.js" "$B" setup '{"child":"Copy Proj","pages":true,"ds":true}')
echo "$out" | sed 's/^/     /'
ok "child created via setup flow and active" '[ "$(ev "echo get_stylesheet();")" = "copy-proj" ]'
ok "setup reports success" 'grep -q "^NOTICE Abra is set up" <<<"$out"'
ok "notice states exact copy counts" 'grep -qF "Copied your Site Editor changes to the child theme: 1 template, 1 template part, your Global Styles, your Additional CSS." <<<"$out"'
ok "no PHP messages during setup" '! grep -q "^PHP" <<<"$out"'
after=$(markers /blog/)
ok "front end unchanged after switch (/blog/ markers $before -> $after)" '[ "$after" = "$before" ]'
fafter=$(markers /)
ok "front page / unchanged after switch (markers $fbefore -> $fafter)" '[ "$fafter" = "$fbefore" ] && [ "$fbefore" = "0111111" ]'
ok "parent's posts untouched ($pbefore)" '[ "$(ev "$PARENT_POSTS")" = "$pbefore" ]'
ok "child has 3 copied posts" '[ "$(child_posts copy-proj)" = "3" ]'
ok "copied template keeps slug 'index' (no -2 suffix)" '[ "$(ev '\''echo get_posts(["post_type"=>"wp_template","numberposts"=>1,"tax_query"=>[["taxonomy"=>"wp_theme","field"=>"name","terms"=>"copy-proj"]]])[0]->post_name;'\'')" = "index" ]'
ok "copied part keeps area term 'header'" '[ "$(ev '\''$p=get_posts(["post_type"=>"wp_template_part","numberposts"=>1,"tax_query"=>[["taxonomy"=>"wp_theme","field"=>"name","terms"=>"copy-proj"]]])[0]; echo implode(",",wp_get_object_terms($p->ID,"wp_template_part_area",["fields"=>"slugs"]));'\'')" = "header" ]'
snap=$("${W[@]}" eval-file "$HERE/snapshot.php" 2>&1)
ok "REST templates/copy-proj//index is the user's (source=custom, marker)" 'grep -A3 "templates/copy-proj//index" <<<"$snap" | tr -d " \n" | grep -q "\"source\":\"custom\",\"has_marker\":true"'
ok "REST template-parts/copy-proj//header is the user's" 'grep -A3 "template-parts/copy-proj//header" <<<"$snap" | tr -d " \n" | grep -q "\"source\":\"custom\",\"has_marker\":true"'
ok "REST global-styles user post for child has the saved styles" 'grep -q "\"background\": \"#fffbe6\"" <<<"$snap" && grep -q "user-header-marker" <<<"$snap"'
gsid=$(grep -o '"gs_id": [0-9]*' <<<"$snap" | grep -o '[0-9]*')
ok "child user global styles is a new post (id $gsid) tagged copy-proj" '[ "$(ev "echo implode(\",\",wp_get_object_terms($gsid,\"wp_theme\",[\"fields\"=>\"names\"]));")" = "copy-proj" ]'
ok "REST /wp/v2/global-styles/themes/copy-proj 200" '[ "$(ev "wp_set_current_user(1); echo rest_do_request(new WP_REST_Request(\"GET\",\"/wp/v2/global-styles/themes/copy-proj\"))->get_status();")" = "200" ]'
ok "Additional CSS linked via custom_css_post_id theme mod" '[ "$(ev "echo get_post(get_theme_mod(\"custom_css_post_id\"))->post_name;")" = "copy-proj" ]'
# Site Editor: the editor's own REST preload sees the child's user data
se=$(node -e '
const { chromium } = require("playwright"); (async () => { const [base]=process.argv.slice(1); const b=await chromium.launch(); const p=await b.newPage();
 await p.goto(base+"/wp-login.php"); await p.fill("#user_login","admin"); await p.fill("#user_pass","admin"); await Promise.all([p.waitForNavigation(),p.click("#wp-submit")]);
 const errs=[]; p.on("pageerror",e=>errs.push(e.message));
 await p.goto(base+"/wp-admin/site-editor.php?postType=wp_template&postId=copy-proj//index&canvas=edit"); await p.waitForTimeout(6000);
 const r=await p.evaluate(async()=>{const n=wpApiSettings.nonce;const g=async u=>(await fetch(u,{headers:{"X-WP-Nonce":n}})).json();
   const t=await g("/wp-json/wp/v2/templates/copy-proj//index?context=edit"); const id=(await g("/wp-json/wp/v2/themes?status=active"))[0]._links["wp:user-global-styles"][0].href;
   const gs=await g(id+"?context=edit"); return {tpl:/USER INDEX TEMPLATE/.test(t.content.raw), gs:gs.styles&&gs.styles.color&&gs.styles.color.background, css:gs.styles&&gs.styles.css};});
 let canvas=""; for (const f of p.frames()) { try { canvas += await f.content(); } catch(e){} }
 console.log(JSON.stringify({...r, canvasTemplate:/USER INDEX TEMPLATE/.test(canvas), canvasHeader:/USER HEADER PART/.test(canvas), errs:errs.slice(0,3)})); await b.close(); })();' "$B" 2>&1 | grep -v TUNNEL)
echo "     site-editor: $se"
ok "Site Editor loads the child's index template and global styles" 'grep -q "\"tpl\":true,\"gs\":\"#fffbe6\"" <<<"$se" && grep -q "\"canvasTemplate\":true,\"canvasHeader\":true" <<<"$se"'

# Idempotent: recreate the same child (folder deleted, posts left behind) -> nothing duplicated, notice says kept
"${W[@]}" theme activate abra >/dev/null; "${W[@]}" theme delete copy-proj >/dev/null 2>&1
out2=$(node "$HERE/setup_flow.js" "$B" create-child "Copy Proj")
echo "$out2" | sed 's/^/     /'
ok "re-creating the child does not duplicate copied posts (child posts=$(child_posts copy-proj))" '[ "$(child_posts copy-proj)" = "3" ]'
ok "re-create notice reports items kept" 'grep -qF "4 items the child theme already had were kept as they were." <<<"$out2"'
ok "parent's posts still untouched" '[ "$(ev "$PARENT_POSTS")" = "$pbefore" ]'
ok "front end still shows user data after re-create" '[ "$(markers /blog/)" = "$before" ]'
grep -c 'PHP \(Notice\|Warning\|Deprecated\|Fatal\)' "$WD/server.log" | xargs -I{} printf '     php-messages-in-server.log=%s\n' {}
"$HERE/../site.sh" stop "$WD" >/dev/null

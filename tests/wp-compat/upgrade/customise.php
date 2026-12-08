<?php
// Run: wp eval-file customise.php  -- creates Site Editor user data for the ACTIVE stylesheet via REST (same path as the editor).
wp_set_current_user(1);
$ss = get_stylesheet();
function abra_up_rest($method, $route, $body = null) {
	$r = new WP_REST_Request($method, $route);
	if ($body) { $r->set_header('content-type', 'application/json'); $r->set_body(wp_json_encode($body)); }
	$res = rest_do_request($r);
	if ($res->is_error()) { fwrite(STDERR, "REST $method $route FAILED: " . wp_json_encode($res->get_data()) . "\n"); return null; }
	return $res->get_data();
}
$index = '<!-- wp:template-part {"slug":"header","tagName":"header"} /--><!-- wp:group {"tagName":"main","layout":{"type":"constrained"}} --><main class="wp-block-group"><!-- wp:heading {"level":1} --><h1 class="wp-block-heading">USER INDEX TEMPLATE</h1><!-- /wp:heading --><!-- wp:query {"query":{"inherit":true}} --><div class="wp-block-query"><!-- wp:post-template --><!-- wp:post-title {"isLink":true,"level":2} /--><!-- /wp:post-template --></div><!-- /wp:query --></main><!-- /wp:group --><!-- wp:template-part {"slug":"footer","tagName":"footer"} /-->';
$t = abra_up_rest('POST', '/wp/v2/templates', ['slug'=>'index','theme'=>$ss,'status'=>'publish','title'=>'Index','content'=>$index]);
echo "template: ", $t['id'] ?? 'FAIL', "\n";
$h = '<!-- wp:group {"tagName":"header","align":"full","className":"user-header-marker","layout":{"type":"flex","justifyContent":"space-between"}} --><header class="wp-block-group alignfull user-header-marker"><!-- wp:site-title {"level":0} /--><!-- wp:paragraph --><p>USER HEADER PART</p><!-- /wp:paragraph --></header><!-- /wp:group -->';
$p = abra_up_rest('POST', '/wp/v2/template-parts', ['slug'=>'header','theme'=>$ss,'status'=>'publish','area'=>'header','title'=>'Header','content'=>$h]);
echo "part: ", $p['id'] ?? 'FAIL', "\n";
$gsid = WP_Theme_JSON_Resolver::get_user_global_styles_post_id();
$gs = ['version'=>3,'isGlobalStylesUserThemeJSON'=>true,
 'settings'=>['color'=>['palette'=>['theme'=>[['slug'=>'brand','name'=>'Brand','color'=>'#ff0066'],['slug'=>'ink','name'=>'Ink','color'=>'#112233']]],'custom'=>false],
   'typography'=>['fontFamilies'=>['theme'=>[['slug'=>'userfont','name'=>'User Font','fontFamily'=>'Georgia, serif']]]]],
 'styles'=>['color'=>['background'=>'#fffbe6','text'=>'var(--wp--preset--color--ink)'],'typography'=>['fontFamily'=>'var(--wp--preset--font-family--userfont)'],
   'elements'=>['link'=>['color'=>['text'=>'var(--wp--preset--color--brand)']]],
   'blocks'=>['core/post-title'=>['color'=>['text'=>'#ff0066'],'typography'=>['fontSize'=>'37px']],'core/button'=>['border'=>['radius'=>'13px']]],
   'css'=>'.user-header-marker{border-bottom:5px solid #ff0066}']];
$g = abra_up_rest('POST', "/wp/v2/global-styles/$gsid", $gs);
echo "global-styles id $gsid: ", $g ? 'saved' : 'FAIL', "\n";
echo "gs_post_id=$gsid\n";

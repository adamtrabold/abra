<?php
// wp eval-file snapshot.php  -> prints a stable summary of user customisations as seen via the REST API / options.
wp_set_current_user(1);
$out = [];
$out['db_version'] = get_option('db_version'); $out['wp'] = get_bloginfo('version');
$out['stylesheet'] = get_stylesheet(); $out['template'] = get_template();
$id = WP_Theme_JSON_Resolver::get_user_global_styles_post_id();
$r = rest_do_request(new WP_REST_Request('GET', "/wp/v2/global-styles/$id"));
$d = $r->get_data(); $out['gs_id'] = $id; $out['gs_status'] = $r->get_status();
$out['gs_styles'] = $d['styles'] ?? null; $out['gs_settings'] = $d['settings'] ?? null;
foreach (['templates/' . get_stylesheet() . '//index', 'template-parts/' . get_stylesheet() . '//header'] as $route) {
	$r = rest_do_request(new WP_REST_Request('GET', "/wp/v2/$route"));
	$d = $r->get_data();
	$out[$route] = ['status' => $r->get_status(), 'source' => $d['source'] ?? null, 'has_marker' => (bool) preg_match('/USER (INDEX TEMPLATE|HEADER PART)/', $d['content']['raw'] ?? '')];
}
$q = new WP_Query(['post_type'=>['wp_template','wp_template_part','wp_global_styles','wp_navigation'],'post_status'=>'any','posts_per_page'=>-1,'orderby'=>'ID']);
$out['posts'] = array_map(fn($p) => "$p->ID:$p->post_type:$p->post_name", $q->posts);
$out['active_plugins'] = get_option('active_plugins');
echo wp_json_encode($out, JSON_PRETTY_PRINT|JSON_UNESCAPED_SLASHES), "\n";

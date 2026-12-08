<?php
/**
 * Deterministic fixture content for the Abra theme.
 *
 *   wp eval-file tests/wp-compat/seed.php
 *
 * Idempotent (upserts by slug) and deterministic: fixed slugs, fixed dates, no
 * random content, no network, no external images (SVGs generated locally).
 * See FIXTURE.md for the resulting URL list.
 */

// wp-cli runs eval-file in function scope: keep state in closures / prefixed functions.
wp_set_current_user(1);          // admin => unfiltered_html, so block markup is stored verbatim
kses_remove_filters();

const ABRA_SEED_DATE = '2026-01-01 12:00:00';

function abra_seed_upsert(string $type, string $slug, array $args): int
{
	$existing = get_posts([
		'name' => $slug, 'post_type' => $type, 'post_status' => 'any',
		'numberposts' => 1, 'suppress_filters' => true,
	]);
	$date = $args['post_date'] ?? ABRA_SEED_DATE;
	$data = array_merge([
		'post_type'     => $type,
		'post_name'     => $slug,
		'post_status'   => 'publish',
		'post_author'   => 1,
		'post_date'     => $date,
		'post_date_gmt' => $date,           // site timezone is UTC
		'comment_status' => 'closed',
		'ping_status'   => 'closed',
	], $args);
	if ($existing) {
		$data['ID'] = $existing[0]->ID;
		$id = wp_update_post($data, true);
	} else {
		$id = wp_insert_post($data, true);
	}
	if (is_wp_error($id)) {
		fwrite(STDERR, "seed: failed to upsert $type/$slug: " . $id->get_error_message() . "\n");
		exit(1);
	}
	global $wpdb;                              // pin modified dates so re-runs don't drift
	$wpdb->update($wpdb->posts, ['post_modified' => $date, 'post_modified_gmt' => $date], ['ID' => $id]);
	clean_post_cache($id);
	return (int) $id;
}

// ── 0. Remove WordPress's default dynamic content ────────────────────────────
foreach ([['post', 'hello-world'], ['page', 'sample-page'], ['page', 'privacy-policy']] as [$t, $s]) {
	foreach (get_posts(['name' => $s, 'post_type' => $t, 'post_status' => 'any', 'numberposts' => -1]) as $p) {
		wp_delete_post($p->ID, true);
	}
}
foreach (get_comments(['status' => 'all', 'author_email' => 'wapuu@wordpress.example']) as $c) {
	wp_delete_comment($c->comment_ID, true);
}
update_option('wp_page_for_privacy_policy', 0);

// ── 1. Settings ──────────────────────────────────────────────────────────────
$opts = [
	'blogname'                => 'Abra Fixture',
	'blogdescription'         => 'Deterministic test site',
	'timezone_string'         => 'UTC',
	'gmt_offset'              => 0,
	'date_format'             => 'F j, Y',
	'time_format'             => 'g:i a',
	'start_of_week'           => 1,
	'permalink_structure'     => '/%postname%/',   // pretty permalinks ON (matches Abra's own setup screen)
	'posts_per_page'          => 5,                // 12 posts => 3 pages of results
	'show_on_front'           => 'page',
	'show_avatars'            => 0,                // no gravatar / network
	'default_comment_status'  => 'closed',
	'default_ping_status'     => 'closed',
	'default_pingback_flag'   => 0,
	'comment_moderation'      => 0,
	'comment_previously_approved' => 0,
	'require_name_email'      => 1,
	'thread_comments'         => 1,
	'page_comments'           => 0,
	'users_can_register'      => 0,
	'blog_public'             => 0,
	'use_smilies'             => 0,
	'abra_setup_complete'     => true,             // suppress the theme's admin setup nag
];
foreach ($opts as $k => $v) {
	update_option($k, $v);
}
delete_transient('abra_setup_needed');
wp_update_user(['ID' => 1, 'display_name' => 'Fixture Admin', 'nickname' => 'Fixture Admin']);

// ── 2. Local SVG media (no network) ──────────────────────────────────────────
$media_dir = WP_CONTENT_DIR . '/uploads/abra-fixtures';
wp_mkdir_p($media_dir);
function abra_seed_svg(string $file, int $w, int $h, string $c1, string $c2, string $label): void
{
	$svg = <<<SVG
<svg xmlns="http://www.w3.org/2000/svg" width="$w" height="$h" viewBox="0 0 $w $h">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="$c1"/><stop offset="1" stop-color="$c2"/></linearGradient></defs>
<rect width="$w" height="$h" fill="url(#g)"/>
<circle cx="{$w}" cy="0" r="{$h}" fill="#ffffff" fill-opacity="0.15"/>
<text x="50%" y="50%" text-anchor="middle" dominant-baseline="middle" font-family="sans-serif" font-size="32" fill="#ffffff">$label</text>
</svg>
SVG;
	file_put_contents($file, $svg . "\n");
}
$images = [
	'landscape' => [1200, 800, '#3b5b92', '#7fb7be', 'Landscape 1200x800'],
	'portrait'  => [800, 1000, '#8e3b46', '#e0a458', 'Portrait 800x1000'],
	'square-a'  => [600, 600, '#2d6a4f', '#95d5b2', 'Square A'],
	'square-b'  => [600, 600, '#5a189a', '#c77dff', 'Square B'],
	'square-c'  => [600, 600, '#b5651d', '#f4d58d', 'Square C'],
];
$img_url = [];
$att_id  = [];
foreach ($images as $key => [$w, $h, $c1, $c2, $label]) {
	abra_seed_svg("$media_dir/$key.svg", $w, $h, $c1, $c2, $label);
	$img_url[$key] = content_url("/uploads/abra-fixtures/$key.svg");
	$id = abra_seed_upsert('attachment', "fixture-$key", [
		'post_title' => "Fixture $key", 'post_status' => 'inherit', 'post_mime_type' => 'image/svg+xml',
		'guid' => $img_url[$key], 'post_content' => '',
	]);
	update_post_meta($id, '_wp_attached_file', "abra-fixtures/$key.svg");
	update_post_meta($id, '_wp_attachment_image_alt', "Fixture $key");
	wp_update_attachment_metadata($id, ['width' => $w, 'height' => $h, 'file' => "abra-fixtures/$key.svg", 'sizes' => []]);
	$att_id[$key] = $id;
}

// ── 3. Taxonomy ──────────────────────────────────────────────────────────────
$cats = [];
foreach (['news' => 'News', 'notes' => 'Notes'] as $slug => $name) {
	$t = term_exists($slug, 'category') ?: wp_insert_term($name, 'category', ['slug' => $slug]);
	$cats[$slug] = (int) (is_array($t) ? $t['term_id'] : $t);
}

// ── 4. Posts (12) ────────────────────────────────────────────────────────────
$sentences = [
	'The quick brown fox jumps over the lazy dog while the afternoon light drifts across the page.',
	'Typography is the craft of arranging type so that written language is legible, readable and appealing.',
	'A blank canvas holds every possibility, and every decision made on it is a deliberate one.',
	'Good spacing is invisible: readers notice its absence long before they notice its presence.',
	'Tokens turn one-off values into shared decisions, so a change in one place is a change everywhere.',
	'Contrast, rhythm and proportion are the quiet engines behind most layouts that simply feel right.',
];
$post_ids = [];
for ($i = 1; $i <= 11; $i++) {
	$n   = str_pad((string) $i, 2, '0', STR_PAD_LEFT);
	$a   = $sentences[$i % 6];
	$b   = $sentences[($i + 2) % 6];
	$c   = $sentences[($i + 4) % 6];
	$body = "<!-- wp:paragraph -->\n<p>$a</p>\n<!-- /wp:paragraph -->\n\n"
		. "<!-- wp:paragraph -->\n<p>$b $c</p>\n<!-- /wp:paragraph -->\n\n"
		. "<!-- wp:heading -->\n<h2 class=\"wp-block-heading\">Section heading $n</h2>\n<!-- /wp:heading -->\n\n"
		. "<!-- wp:paragraph -->\n<p>$c $a</p>\n<!-- /wp:paragraph -->";
	$post_ids[$i] = abra_seed_upsert('post', "fixture-post-$n", [
		'post_title'    => "Fixture post $n",
		'post_content'  => $body,
		'post_excerpt'  => $a,
		'post_date'     => sprintf('2026-01-%02d 12:00:00', $i),
		'post_category' => [$i % 2 ? $cats['news'] : $cats['notes']],
		'tags_input'    => ['fixture', $i % 3 ? 'alpha' : 'beta'],
	]);
}
foreach ([1, 2, 3] as $i) {
	set_post_thumbnail($post_ids[$i], $att_id['landscape']);
}
// Post 12: comments enabled + 2 approved comments.
$comments_post = abra_seed_upsert('post', 'fixture-comments', [
	'post_title'     => 'Fixture post with comments',
	'post_content'   => "<!-- wp:paragraph -->\n<p>{$sentences[0]}</p>\n<!-- /wp:paragraph -->\n\n<!-- wp:paragraph -->\n<p>{$sentences[3]}</p>\n<!-- /wp:paragraph -->",
	'post_excerpt'   => $sentences[0],
	'post_date'      => '2026-01-12 12:00:00',
	'post_category'  => [$cats['news']],
	'comment_status' => 'open',
]);
if (!get_comments(['post_id' => $comments_post, 'count' => true, 'status' => 'all'])) {
	$c1 = wp_insert_comment([
		'comment_post_ID' => $comments_post, 'comment_author' => 'Ada Fixture', 'comment_author_email' => 'ada@fixture.example',
		'comment_author_url' => '', 'comment_author_IP' => '127.0.0.1', 'comment_agent' => 'seed',
		'comment_content' => 'First comment: a short, plain remark to exercise the comment list.',
		'comment_date' => '2026-01-13 09:00:00', 'comment_date_gmt' => '2026-01-13 09:00:00', 'comment_approved' => 1,
	]);
	wp_insert_comment([
		'comment_post_ID' => $comments_post, 'comment_parent' => $c1, 'comment_author' => 'Grace Fixture', 'comment_author_email' => 'grace@fixture.example',
		'comment_author_url' => '', 'comment_author_IP' => '127.0.0.1', 'comment_agent' => 'seed',
		'comment_content' => 'Second comment: a threaded reply to the first.',
		'comment_date' => '2026-01-13 10:30:00', 'comment_date_gmt' => '2026-01-13 10:30:00', 'comment_approved' => 1,
	]);
}
wp_update_comment_count($comments_post);

// ── 5. Navigation (wp_navigation post: 2 levels of submenu) ──────────────────
// Stub pages the menu points at.
$stub = [];
foreach (['about' => 'About', 'team' => 'Team', 'careers' => 'Careers', 'services' => 'Services', 'contact' => 'Contact'] as $slug => $title) {
	$stub[$slug] = abra_seed_upsert('page', $slug, [
		'post_title'   => $title,
		'post_content' => "<!-- wp:paragraph -->\n<p>{$sentences[1]}</p>\n<!-- /wp:paragraph -->",
	]);
}
$home_id = abra_seed_upsert('page', 'home', ['post_title' => 'Home', 'post_content' => '']);   // content set below
$blog_id = abra_seed_upsert('page', 'blog', ['post_title' => 'Blog', 'post_content' => '']);
update_option('page_on_front', $home_id);
update_option('page_for_posts', $blog_id);

$nav_link = static function (string $label, int $id): string {
	$url = get_permalink($id);
	return '<!-- wp:navigation-link ' . wp_json_encode(['label' => $label, 'type' => 'page', 'id' => $id, 'url' => $url, 'kind' => 'post-type'], JSON_UNESCAPED_SLASHES) . ' /-->';
};
$nav_custom = static function (string $label, string $url): string {
	return '<!-- wp:navigation-link ' . wp_json_encode(['label' => $label, 'url' => $url, 'kind' => 'custom'], JSON_UNESCAPED_SLASHES) . ' /-->';
};
$nav_sub = static function (string $label, string $url, array $children): string {
	return '<!-- wp:navigation-submenu ' . wp_json_encode(['label' => $label, 'type' => 'custom', 'url' => $url, 'kind' => 'custom'], JSON_UNESCAPED_SLASHES) . " -->\n"
		. implode("\n", $children) . "\n<!-- /wp:navigation-submenu -->";
};
$nav_content = implode("\n", [
	$nav_link('Home', $home_id),
	$nav_link('Blog', $blog_id),
	$nav_sub('About', get_permalink($stub['about']), [
		$nav_link('Team', $stub['team']),
		$nav_sub('Company', '#', [                       // 2nd-level submenu
			$nav_link('Careers', $stub['careers']),
			$nav_link('Contact', $stub['contact']),
		]),
	]),
	$nav_sub('Services', get_permalink($stub['services']), [
		$nav_custom('Design', get_permalink($stub['services']) . '#design'),
		$nav_custom('Development', get_permalink($stub['services']) . '#development'),
	]),
]);
$nav_id = abra_seed_upsert('wp_navigation', 'primary-navigation', [
	'post_title' => 'Primary navigation', 'post_content' => $nav_content,
]);

// ── 6. Home + Kitchen-sink page ──────────────────────────────────────────────
$u = $img_url;
$P = static fn(string $t, string $attrs = '', string $cls = ''): string =>
	"<!-- wp:paragraph$attrs -->\n<p" . ($cls ? " class=\"$cls\"" : '') . ">$t</p>\n<!-- /wp:paragraph -->";
$H = static fn(int $l, string $t): string =>
	'<!-- wp:heading' . ($l === 2 ? '' : " {\"level\":$l}") . " -->\n<h$l class=\"wp-block-heading\">$t</h$l>\n<!-- /wp:heading -->";
$img = static fn(string $k, string $extra = '', string $cap = '', string $attr = ''): string =>
	"<!-- wp:image {\"sizeSlug\":\"large\",\"linkDestination\":\"none\"$attr} -->\n<figure class=\"wp-block-image size-large$extra\"><img src=\"{$GLOBALS['abra_img'][$k]}\" alt=\"Fixture $k\"/>"
	. ($cap ? "<figcaption class=\"wp-element-caption\">$cap</figcaption>" : '') . "</figure>\n<!-- /wp:image -->";
$GLOBALS['abra_img'] = $img_url;
$btn = static fn(string $t, string $cls = ''): string =>
	'<!-- wp:button' . ($cls ? " {\"className\":\"$cls\"}" : '') . " -->\n<div class=\"wp-block-button" . ($cls ? " $cls" : '') . "\"><a class=\"wp-block-button__link wp-element-button\" href=\"#\">$t</a></div>\n<!-- /wp:button -->";
$li = static fn(string $t, string $nested = ''): string => "<!-- wp:list-item -->\n<li>$t$nested</li>\n<!-- /wp:list-item -->";
$query = static fn(int $id, int $per): string =>
	'<!-- wp:query {"queryId":' . $id . ',"query":{"perPage":' . $per . ',"pages":0,"offset":0,"postType":"post","order":"desc","orderBy":"date","author":"","search":"","exclude":[],"sticky":"","inherit":false}} -->'
	. "\n<div class=\"wp-block-query\"><!-- wp:post-template -->\n<!-- wp:post-title {\"isLink\":true,\"level\":3} /-->\n<!-- wp:post-date /-->\n<!-- wp:post-excerpt /-->\n<!-- /wp:post-template -->\n\n"
	. "<!-- wp:query-pagination -->\n<!-- wp:query-pagination-previous /-->\n<!-- wp:query-pagination-numbers /-->\n<!-- wp:query-pagination-next /-->\n<!-- /wp:query-pagination --></div>\n<!-- /wp:query -->";

// Home
$home = implode("\n\n", [
	$H(1, 'Welcome to Abra Fixture'),
	$P($sentences[2]),
	"<!-- wp:buttons -->\n<div class=\"wp-block-buttons\">" . $btn('Read the blog') . $btn('About', 'is-style-outline') . "</div>\n<!-- /wp:buttons -->",
	$H(2, 'Latest posts'),
	$query(1, 3),
]);
abra_seed_upsert('page', 'home', ['post_title' => 'Home', 'post_content' => $home]);

$padding = '"style":{"spacing":{"padding":{"top":"1rem","right":"1rem","bottom":"1rem","left":"1rem"}},"border":{"width":"1px","style":"solid"}}';
$pad_css = 'border-style:solid;border-width:1px;padding-top:1rem;padding-right:1rem;padding-bottom:1rem;padding-left:1rem';
$grp = static fn(string $attrs, string $inner, string $cls = ''): string =>
	"<!-- wp:group $attrs -->\n<div class=\"wp-block-group$cls\" style=\"$GLOBALS[abra_pad_css]\">$inner</div>\n<!-- /wp:group -->";
$GLOBALS['abra_pad_css'] = $pad_css;
$mini = fn(string $t): string => $P($t);

$blocks = [];
$blocks[] = $H(1, 'Heading level 1');
foreach ([2, 3, 4, 5, 6] as $l) { $blocks[] = $H($l, "Heading level $l"); }
$blocks[] = $P($sentences[0] . ' <strong>Bold</strong>, <em>italic</em>, <s>strike</s>, <code>inline code</code>, <a href="#">a link</a>, H<sub>2</sub>O and x<sup>2</sup>.');
$blocks[] = $P($sentences[1] . ' ' . $sentences[2] . ' ' . $sentences[3], ' {"dropCap":true}', 'has-drop-cap');
$blocks[] = $P('Right-aligned paragraph.', ' {"align":"right"}', 'has-text-align-right');
$blocks[] = "<!-- wp:list -->\n<ul class=\"wp-block-list\">" . $li('Unordered one') . $li('Unordered two', "<!-- wp:list -->\n<ul class=\"wp-block-list\">" . $li('Nested a') . $li('Nested b') . "</ul>\n<!-- /wp:list -->") . $li('Unordered three') . "</ul>\n<!-- /wp:list -->";
$blocks[] = "<!-- wp:list {\"ordered\":true} -->\n<ol class=\"wp-block-list\">" . $li('Ordered one') . $li('Ordered two') . $li('Ordered three') . "</ol>\n<!-- /wp:list -->";
$blocks[] = "<!-- wp:quote -->\n<blockquote class=\"wp-block-quote\"><!-- wp:paragraph -->\n<p>{$sentences[4]}</p>\n<!-- /wp:paragraph --><cite>Quote citation</cite></blockquote>\n<!-- /wp:quote -->";
$blocks[] = "<!-- wp:pullquote -->\n<figure class=\"wp-block-pullquote\"><blockquote><p>{$sentences[5]}</p><cite>Pullquote citation</cite></blockquote></figure>\n<!-- /wp:pullquote -->";
$tbl = static fn(string $cls): string =>
	"<!-- wp:table" . ($cls ? " {\"className\":\"$cls\"}" : '') . " -->\n<figure class=\"wp-block-table" . ($cls ? " $cls" : '') . "\"><table class=\"has-fixed-layout\"><thead><tr><th>Name</th><th>Role</th><th>Count</th></tr></thead><tbody>"
	. "<tr><td>Alpha</td><td>First</td><td>1</td></tr><tr><td>Beta</td><td>Second</td><td>2</td></tr><tr><td>Gamma</td><td>Third</td><td>3</td></tr></tbody><tfoot><tr><td>Total</td><td></td><td>6</td></tr></tfoot></table><figcaption class=\"wp-element-caption\">Table caption</figcaption></figure>\n<!-- /wp:table -->";
$blocks[] = $tbl('');
$blocks[] = $tbl('is-style-stripes');
$blocks[] = "<!-- wp:code -->\n<pre class=\"wp-block-code\"><code>function hello() {\n\treturn 'world';\n}</code></pre>\n<!-- /wp:code -->";
$blocks[] = "<!-- wp:preformatted -->\n<pre class=\"wp-block-preformatted\">Preformatted   text keeps\n   its   spacing.</pre>\n<!-- /wp:preformatted -->";
$blocks[] = "<!-- wp:verse -->\n<pre class=\"wp-block-verse\">Verse line one,\nverse line two.</pre>\n<!-- /wp:verse -->";
$blocks[] = "<!-- wp:buttons -->\n<div class=\"wp-block-buttons\">" . $btn('Fill button') . $btn('Outline button', 'is-style-outline') . "</div>\n<!-- /wp:buttons -->";
$col = static fn(string $t, string $w = ''): string =>
	'<!-- wp:column' . ($w ? " {\"width\":\"$w\"}" : '') . " -->\n<div class=\"wp-block-column\"" . ($w ? " style=\"flex-basis:$w\"" : '') . ">" . $P($t) . "</div>\n<!-- /wp:column -->";
$blocks[] = "<!-- wp:columns -->\n<div class=\"wp-block-columns\">" . $col('Column one') . $col('Column two') . $col('Column three') . "</div>\n<!-- /wp:columns -->";
$blocks[] = "<!-- wp:columns -->\n<div class=\"wp-block-columns\">" . $col('Wide column', '66.66%') . $col('Narrow column', '33.33%') . "</div>\n<!-- /wp:columns -->";
$blocks[] = $grp("{" . $padding . "}", $P('Group: default (constrained) layout.'));
$blocks[] = "<!-- wp:group {\"layout\":{\"type\":\"flex\",\"flexWrap\":\"nowrap\"},$padding} -->\n<div class=\"wp-block-group\" style=\"$pad_css\">" . $P('Row item A') . $P('Row item B') . $P('Row item C') . "</div>\n<!-- /wp:group -->";
$blocks[] = "<!-- wp:group {\"layout\":{\"type\":\"flex\",\"orientation\":\"vertical\"},$padding} -->\n<div class=\"wp-block-group\" style=\"$pad_css\">" . $P('Stack item A') . $P('Stack item B') . "</div>\n<!-- /wp:group -->";
$blocks[] = "<!-- wp:group {\"layout\":{\"type\":\"grid\",\"columnCount\":3},$padding} -->\n<div class=\"wp-block-group\" style=\"$pad_css\">" . $P('Grid 1') . $P('Grid 2') . $P('Grid 3') . $P('Grid 4') . $P('Grid 5') . $P('Grid 6') . "</div>\n<!-- /wp:group -->";
$blocks[] = "<!-- wp:cover {\"url\":\"{$u['landscape']}\",\"dimRatio\":50,\"minHeight\":240,\"minHeightUnit\":\"px\"} -->\n<div class=\"wp-block-cover\" style=\"min-height:240px\"><span aria-hidden=\"true\" class=\"wp-block-cover__background has-background-dim\"></span><img class=\"wp-block-cover__image-background\" alt=\"\" src=\"{$u['landscape']}\" data-object-fit=\"cover\"/><div class=\"wp-block-cover__inner-container\"><!-- wp:heading {\"textAlign\":\"center\",\"level\":3} -->\n<h3 class=\"wp-block-heading has-text-align-center\">Cover block</h3>\n<!-- /wp:heading --></div></div>\n<!-- /wp:cover -->";
$blocks[] = $img('landscape', '', 'Image caption');
$blocks[] = $img('landscape', ' alignwide', 'Wide image', ',"align":"wide"');
$gi = fn(string $k): string => "<!-- wp:image {\"sizeSlug\":\"large\",\"linkDestination\":\"none\"} -->\n<figure class=\"wp-block-image size-large\"><img src=\"{$u[$k]}\" alt=\"Fixture $k\"/></figure>\n<!-- /wp:image -->";
$blocks[] = "<!-- wp:gallery {\"linkTo\":\"none\"} -->\n<figure class=\"wp-block-gallery has-nested-images columns-default is-cropped\">" . $gi('square-a') . $gi('square-b') . $gi('square-c') . "</figure>\n<!-- /wp:gallery -->";
$blocks[] = "<!-- wp:separator -->\n<hr class=\"wp-block-separator has-alpha-channel-opacity\"/>\n<!-- /wp:separator -->";
$blocks[] = "<!-- wp:separator {\"className\":\"is-style-wide\"} -->\n<hr class=\"wp-block-separator has-alpha-channel-opacity is-style-wide\"/>\n<!-- /wp:separator -->";
$blocks[] = "<!-- wp:separator {\"className\":\"is-style-dots\"} -->\n<hr class=\"wp-block-separator has-alpha-channel-opacity is-style-dots\"/>\n<!-- /wp:separator -->";
$blocks[] = "<!-- wp:spacer {\"height\":\"40px\"} -->\n<div style=\"height:40px\" aria-hidden=\"true\" class=\"wp-block-spacer\"></div>\n<!-- /wp:spacer -->";
$blocks[] = "<!-- wp:details -->\n<details class=\"wp-block-details\"><summary>Details summary (closed)</summary>" . $P('Hidden details content.') . "</details>\n<!-- /wp:details -->";
$blocks[] = "<!-- wp:details {\"showContent\":true} -->\n<details class=\"wp-block-details\" open><summary>Details summary (open)</summary>" . $P('Visible details content.') . "</details>\n<!-- /wp:details -->";
$blocks[] = "<!-- wp:media-text {\"mediaType\":\"image\"} -->\n<div class=\"wp-block-media-text is-stacked-on-mobile\"><figure class=\"wp-block-media-text__media\"><img src=\"{$u['portrait']}\" alt=\"Fixture portrait\"/></figure><div class=\"wp-block-media-text__content\">" . $H(3, 'Media and text') . $P($sentences[3]) . "</div></div>\n<!-- /wp:media-text -->";
$blocks[] = '<!-- wp:search {"label":"Search","buttonText":"Search"} /-->';
$blocks[] = $query(2, 3);
$blocks[] = '<!-- wp:navigation {"ref":' . $nav_id . ',"overlayMenu":"never"} /-->';
abra_seed_upsert('page', 'kitchen-sink', ['post_title' => 'Kitchen sink', 'post_content' => implode("\n\n", $blocks)]);

// ── 7. Private design-system page ────────────────────────────────────────────
$ds = abra_seed_upsert('page', 'abra-design-system', ['post_title' => 'Design System', 'post_status' => 'private', 'post_content' => '']);
update_post_meta($ds, '_wp_page_template', 'design-system');

// ── 8. Housekeeping ──────────────────────────────────────────────────────────
global $wp_rewrite;
$wp_rewrite->set_permalink_structure('/%postname%/');
flush_rewrite_rules();
wp_cache_flush();
echo "seed: ok (home=$home_id blog=$blog_id nav=$nav_id comments_post=$comments_post design_system=$ds)\n";

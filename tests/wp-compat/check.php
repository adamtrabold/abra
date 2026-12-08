<?php
/**
 * WordPress compatibility smoke test for Abra.
 *
 * Run inside a WordPress install with the theme active:
 *   wp eval-file tests/wp-compat/check.php
 *
 * Runs every check and reports each one; exits 1 at the end if any check failed.
 */

// wp-cli's eval-file runs this in function scope, so use $GLOBALS explicitly.
$GLOBALS['abra_failures'] = [];

function abra_check(string $label, bool $ok, string $detail = ''): void
{
	echo ($ok ? "  PASS  " : "  FAIL  ") . $label . ($detail !== '' ? " — $detail" : '') . "\n";
	if (!$ok) {
		$GLOBALS['abra_failures'][] = $label;
	}
}

global $wp_version;
echo "WordPress $wp_version / PHP " . PHP_VERSION . "\n";

// ── 1. Theme loads ───────────────────────────────────────────────────────────
$theme = wp_get_theme();
abra_check('Theme "abra" is active', $theme->get_stylesheet() === 'abra', $theme->get_stylesheet());
abra_check('Theme has no errors', !$theme->errors(), $theme->errors() ? $theme->errors()->get_error_message() : '');
abra_check('Theme is a block theme', wp_is_block_theme());

// ── 2. theme.json parses and zero-design defaults hold ───────────────────────
$settings = wp_get_global_settings();
// The default* flags hide WordPress's default presets from the editor. Core still
// prints their --wp--preset--* custom properties and has-* utility classes on the
// front end; they do nothing until something uses them. So these checks assert the
// flags, not that the CSS output is free of presets.
abra_check('Default palette disabled', ($settings['color']['defaultPalette'] ?? null) === false);
abra_check('Default font sizes disabled', ($settings['typography']['defaultFontSizes'] ?? null) === false);
abra_check('Default shadow presets disabled', ($settings['shadow']['defaultPresets'] ?? null) === false);
abra_check('Theme palette is empty', empty($settings['color']['palette']['theme'] ?? []));
abra_check('Theme font sizes are empty', empty($settings['typography']['fontSizes']['theme'] ?? []));
abra_check('Lightbox off and not editable', ($settings['lightbox']['enabled'] ?? null) === false && ($settings['lightbox']['allowEditing'] ?? null) === false);
// Core's own theme.json turns "Enlarge on click" on for the Image block, so Abra repeats the switch there.
abra_check(
	'Image block lightbox not editable',
	wp_get_global_settings(['blocks', 'core/image', 'lightbox', 'allowEditing']) === false,
	var_export(wp_get_global_settings(['blocks', 'core/image', 'lightbox', 'allowEditing']), true)
);
// Button's dimensions.width setting exists from WordPress 7.0; 6.x has none, so there is nothing to switch off.
if (version_compare($GLOBALS['wp_version'], '7.0-alpha', '>=')) {
	abra_check(
		'Button block width control off',
		wp_get_global_settings(['blocks', 'core/button', 'dimensions', 'width']) === false,
		var_export(wp_get_global_settings(['blocks', 'core/button', 'dimensions', 'width']), true)
	);
}

// Settings that only exist in newer WordPress versions (older ones ignore the keys).
$abra_versioned = [
	'7.0-alpha' => [
		'Line indent control off (typography.textIndent)' => ['typography', 'textIndent'],
		'Width control off (dimensions.width)'            => ['dimensions', 'width'],
		'Height control off (dimensions.height)'          => ['dimensions', 'height'],
	],
	'7.2-alpha' => [
		// 7.2 adds text shadow presets (Light / Strong). Abra must opt out.
		'Text shadow support is disabled'                 => ['typography', 'textShadow'],
		'Default text shadow presets disabled'            => ['typography', 'defaultTextShadowPresets'],
		'Hide block control off (blockVisibility)'        => ['blockVisibility', 'allowEditing'],
		'Background clip control off'                     => ['background', 'backgroundClip'],
	],
];
foreach ($abra_versioned as $since => $checks) {
	if (version_compare($wp_version, $since, '<')) {
		continue;
	}
	foreach ($checks as $label => $path) {
		$value = _wp_array_get($settings, $path);
		abra_check($label, $value === false, var_export($value, true));
	}
}

// Core's default button look and the pullquote size come from core's theme.json;
// Abra blanks them in its own theme.json, so the generated CSS must not contain them.
$abra_global_css = wp_get_global_stylesheet(['styles']);
abra_check("Core's default button background is not output", stripos($abra_global_css, '#32373c') === false);
abra_check("Core's default button padding is not output", strpos($abra_global_css, 'calc(0.667em + 2px)') === false);
abra_check("Core's pullquote font size is not output", !preg_match('/wp-block-pullquote\)\s*\{[^}]*font-size/', $abra_global_css));

// Block style variations (functions.php section 4).
foreach (['core/button', 'core/image', 'core/quote', 'core/separator', 'core/site-logo', 'core/social-links', 'core/table', 'core/tag-cloud'] as $abra_block) {
	$abra_type = WP_Block_Type_Registry::get_instance()->get_registered($abra_block);
	if ($abra_type) {
		$abra_names = array_column((array) $abra_type->styles, 'name');
		$abra_names = array_merge($abra_names, array_keys(WP_Block_Styles_Registry::get_instance()->get_registered_styles_for_block($abra_block)));
		abra_check("No style variations on $abra_block", !$abra_names, implode(', ', $abra_names));
	}
}

// ── 3. Templates and parts resolve ───────────────────────────────────────────
// The required set, plus every file in templates/ (a template added later is checked without editing this list).
$abra_templates = ['index', 'single', 'page', 'archive', 'search', '404', 'design-system'];
foreach ((array) glob(get_template_directory() . '/templates/*.html') as $abra_file) {
	$abra_templates[] = basename($abra_file, '.html');
}
foreach (array_unique($abra_templates) as $slug) {
	$tpl = get_block_template(get_stylesheet() . '//' . $slug, 'wp_template');
	abra_check("Template '$slug' resolves", $tpl instanceof WP_Block_Template);
}
foreach (['header', 'footer'] as $slug) {
	$part = get_block_template(get_stylesheet() . '//' . $slug, 'wp_template_part');
	abra_check("Template part '$slug' resolves", $part instanceof WP_Block_Template);
}

// ── 4. Pattern + category registered ─────────────────────────────────────────
abra_check(
	"Pattern category 'abra' registered",
	WP_Block_Pattern_Categories_Registry::get_instance()->is_registered('abra')
);
abra_check(
	"Pattern 'abra/example-hero' registered",
	WP_Block_Patterns_Registry::get_instance()->is_registered('abra/example-hero')
);

// ── 5. Styles enqueue without notices ────────────────────────────────────────
abra_check("Theme does not opt in to 'wp-block-styles'", !current_theme_supports('wp-block-styles'));
// Render blocks that have a decorative "theme" stylesheet, the way a page does, so
// core enqueues whatever stylesheets those blocks would get.
do_blocks(
	'<!-- wp:quote --><blockquote class="wp-block-quote"><!-- wp:paragraph --><p>Q</p><!-- /wp:paragraph --></blockquote><!-- /wp:quote -->'
	. '<!-- wp:pullquote --><figure class="wp-block-pullquote"><blockquote><p>P</p></blockquote></figure><!-- /wp:pullquote -->'
	. '<!-- wp:table --><figure class="wp-block-table"><table><tbody><tr><td>T</td></tr></tbody></table></figure><!-- /wp:table -->'
	. '<!-- wp:code --><pre class="wp-block-code"><code>C</code></pre><!-- /wp:code -->'
	. '<!-- wp:separator --><hr class="wp-block-separator has-alpha-channel-opacity"/><!-- /wp:separator -->'
);
do_action('wp_enqueue_scripts');
abra_check("Style 'abra-style' enqueued", wp_style_is('abra-style', 'enqueued'));
abra_check("Style 'abra-global' enqueued", wp_style_is('abra-global', 'enqueued'));
abra_check("Style 'abra-blocks' enqueued", wp_style_is('abra-blocks', 'enqueued'));
$abra_decorative = array_values(array_filter(
	wp_styles()->queue,
	fn (string $handle): bool => $handle === 'wp-block-library-theme' || (bool) preg_match('/^wp-block-[a-z0-9-]+-theme$/', $handle)
));
abra_check('No decorative block stylesheets (wp-block-*-theme) enqueued', !$abra_decorative, implode(', ', $abra_decorative));
// The submenu reset lives in blocks.css (which also loads in the editor), not in inline CSS on abra-style (front end
// only). edits.mjs checks front end and editor agree.
$abra_blocks_css = (string) file_get_contents(get_template_directory() . '/assets/css/blocks.css');
abra_check(
	'Nav submenu reset in blocks.css uses core\'s selector specificity',
	str_contains($abra_blocks_css, '.wp-block-navigation:not(.has-background) .wp-block-navigation__submenu-container')
		&& str_contains($abra_blocks_css, '.wp-block-navigation:not(.has-text-color) .wp-block-navigation__submenu-container')
);
abra_check(
	'blocks.css is not an editor style (it loads as a block asset, before Global Styles; edits.mjs checks the result)',
	!array_filter((array) get_editor_stylesheets(), fn ($s): bool => str_contains((string) $s, 'blocks.css'))
);

// ── 6. Child theme generator ─────────────────────────────────────────────────
abra_check('abra_generate_child() exists', function_exists('abra_generate_child'));
if (function_exists('abra_generate_child')) {
	$result = abra_generate_child('abra-compat-test', 'Abra Compat Test');
	abra_check(
		'Child theme generates without WP_Error',
		!is_wp_error($result),
		is_wp_error($result) ? $result->get_error_message() : ''
	);
	$child_dir = get_theme_root() . '/abra-compat-test';
	abra_check('Child theme style.css written', file_exists($child_dir . '/style.css'));
	if (is_dir($child_dir)) {
		require_once ABSPATH . 'wp-admin/includes/file.php';
		WP_Filesystem();
		global $wp_filesystem;
		$wp_filesystem->delete($child_dir, true);
	}
}

// ── Result ───────────────────────────────────────────────────────────────────
echo "\n";
$failures = $GLOBALS['abra_failures'];
if ($failures) {
	fwrite(STDERR, count($failures) . " check(s) failed:\n - " . implode("\n - ", $failures) . "\n");
	exit(1);
}
echo "All checks passed.\n";

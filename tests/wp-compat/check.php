<?php
/**
 * WordPress compatibility smoke test for Abra.
 *
 * Run inside a WordPress install with the theme active:
 *   wp eval-file tests/wp-compat/check.php
 *
 * Exits non-zero on the first failed assertion group (all groups still report).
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
// Core keeps its default arrays in the merged data. NOTE: the default* flags only
// hide default presets in the editor UI; the front-end CSS still emits their custom
// properties and utility classes (confirmed by audit). These checks assert the flags
// are set, not that the CSS output is clean.
abra_check('Default palette disabled', ($settings['color']['defaultPalette'] ?? null) === false);
abra_check('Default font sizes disabled', ($settings['typography']['defaultFontSizes'] ?? null) === false);
abra_check('Default shadow presets disabled', ($settings['shadow']['defaultPresets'] ?? null) === false);
abra_check('Theme palette is empty', empty($settings['color']['palette']['theme'] ?? []));
abra_check('Theme font sizes are empty', empty($settings['typography']['fontSizes']['theme'] ?? []));

// 7.2 adds text shadow presets (Light / Strong). Abra must opt out.
if (version_compare($wp_version, '7.2-alpha', '>=')) {
	abra_check(
		'Text shadow support is disabled',
		($settings['typography']['textShadow'] ?? null) === false,
		var_export($settings['typography']['textShadow'] ?? null, true)
	);
	abra_check(
		'Default text shadow presets disabled',
		($settings['typography']['defaultTextShadowPresets'] ?? null) === false,
		var_export($settings['typography']['defaultTextShadowPresets'] ?? null, true)
	);
}

// ── 3. Templates and parts resolve ───────────────────────────────────────────
foreach (['index', 'single', 'page', 'archive', '404', 'design-system'] as $slug) {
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
do_action('wp_enqueue_scripts');
abra_check("Style 'abra-style' enqueued", wp_style_is('abra-style', 'enqueued'));
abra_check("Style 'abra-global' enqueued", wp_style_is('abra-global', 'enqueued'));
abra_check("'wp-block-library-theme' dequeued", !wp_style_is('wp-block-library-theme', 'enqueued'));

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

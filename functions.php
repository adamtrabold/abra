<?php

declare(strict_types=1);

require_once get_template_directory() . '/lib/child-theme-generator.php';
require_once get_template_directory() . '/lib/setup.php';

// ─────────────────────────────────────────────────────────────────────────────
// 1. THEME SETUP
// Block themes require explicit opt-in for wide/full alignment and responsive
// embeds — these are not on by default. Editor styles won't load at all without
// add_editor_style(); block themes skip the classic style queue. (blocks.css
// reaches the editor through section 2, not add_editor_style(): see there.)
//
// Abra deliberately does NOT call add_theme_support('wp-block-styles'). That
// opt-in is what loads core's decorative "theme" stylesheets (quote and
// pullquote borders, table and code borders, separator and caption looks;
// per block as wp-block-{name}-theme, or as wp-block-library-theme).
// To get WordPress's look back, add this line inside the function below:
//     add_theme_support('wp-block-styles');
// ─────────────────────────────────────────────────────────────────────────────
add_action('after_setup_theme', function (): void {
	add_theme_support('align-wide');
	add_theme_support('responsive-embeds');
	add_editor_style('assets/css/editor.css');
});

// ─────────────────────────────────────────────────────────────────────────────
// 2. ENQUEUE STYLES
// style.css carries the theme header and serves as the canonical theme
// stylesheet. global.css and blocks.css are optional — they only load if they
// exist, so this works in new installs before those files are built.
// Order matters. blocks.css overrides core block CSS with the same selectors,
// so it must print after core's block styles; block themes enqueue those
// while rendering the template, before this hook runs. Priority 9 puts Abra
// BEFORE global-styles (core, priority 10) and child-theme sheets (priority
// 10), so theme.json / Site Editor styles and a child's CSS still win at
// equal specificity. Each file depends on the one before, and blocks.css
// also depends on wp-block-library so core's shared block CSS (common.css,
// printed inline on that handle) comes before it.
// ─────────────────────────────────────────────────────────────────────────────
add_action('wp_enqueue_scripts', function (): void {
	$theme   = wp_get_theme();
	$version = $theme->get('Version');

	wp_enqueue_style('abra-style', get_stylesheet_uri(), [], $version);

	$css_files = [
		'abra-global' => '/assets/css/global.css',
		'abra-blocks' => '/assets/css/blocks.css',
	];

	$previous = 'abra-style';
	foreach ($css_files as $handle => $path) {
		$full_path = get_template_directory() . $path;
		if (file_exists($full_path)) {
			$deps = 'abra-blocks' === $handle ? [$previous, 'wp-block-library'] : [$previous];
			wp_enqueue_style($handle, get_template_directory_uri() . $path, $deps, $version);
			$previous = $handle;
		}
	}
}, 9);

// The editor gets blocks.css the same way it gets core's block CSS: as a
// block asset (enqueue_block_assets), which loads inside the editor canvas
// before the editor styles and Global Styles. add_editor_style() would put it
// after Global Styles (and, in WordPress 6.x, prefix it with
// .editor-styles-wrapper), so a Global Styles edit could show on the front
// end but not in the editor. The front end is handled above.
add_action('enqueue_block_assets', function (): void {
	$path = '/assets/css/blocks.css';
	if (!is_admin() || !file_exists(get_template_directory() . $path)) {
		return;
	}
	wp_enqueue_style('abra-blocks', get_template_directory_uri() . $path, ['wp-block-library'], wp_get_theme()->get('Version'));
});

// ─────────────────────────────────────────────────────────────────────────────
// 3. PER-BLOCK CSS LOADING
// WordPress loads all block CSS in one bundle by default. This loads each
// block's CSS only when that block appears on the page — leaner payloads on
// pages that use only a handful of blocks. (With this on, a theme that opts in
// to 'wp-block-styles' gets per-block wp-block-{name}-theme sheets instead of
// wp-block-library-theme. Abra doesn't opt in, see section 1.)
// ─────────────────────────────────────────────────────────────────────────────
add_filter('should_load_separate_core_block_assets', '__return_true');

// ─────────────────────────────────────────────────────────────────────────────
// 4. REMOVE CORE BLOCK STYLE VARIATIONS
// Core ships named looks for some blocks (Button Outline, Image Rounded, Quote
// Plain, Separator Wide/Dots, Table Stripes, Site Logo Rounded, Social Icons
// Logos only/Pill shape, Tag Cloud Outline). They are design decisions, so
// Abra removes them from the editor's Styles panel. They are declared in each
// block's block.json, which both PHP and the editor read, so they are removed
// in both places: here on the server, and in the editor by
// assets/js/unregister-block-styles.js (same list, passed below).
// Undo: delete a block (or a style name) from the list. Register your own
// looks with register_block_style() as usual; this list only affects core's.
// ─────────────────────────────────────────────────────────────────────────────
function abra_removed_block_styles(): array
{
	return [
		'core/button'       => ['fill', 'outline'],
		'core/image'        => ['default', 'rounded'],
		'core/quote'        => ['default', 'plain'],
		'core/separator'    => ['default', 'wide', 'dots'],
		'core/site-logo'    => ['default', 'rounded'],
		'core/social-links' => ['default', 'logos-only', 'pill-shape'],
		'core/table'        => ['regular', 'stripes'],
		'core/tag-cloud'    => ['default', 'outline'],
	];
}

add_filter('block_type_metadata', function (array $metadata): array {
	$remove = abra_removed_block_styles()[$metadata['name'] ?? ''] ?? [];
	if ($remove && !empty($metadata['styles'])) {
		$metadata['styles'] = array_values(array_filter(
			$metadata['styles'],
			fn (array $style): bool => !in_array($style['name'] ?? '', $remove, true)
		));
	}
	return $metadata;
});

add_action('init', function (): void {
	// Anything registered with register_block_style() rather than block.json.
	$registry = WP_Block_Styles_Registry::get_instance();
	foreach (abra_removed_block_styles() as $block => $names) {
		foreach ($names as $name) {
			if ($registry->is_registered($block, $name)) {
				unregister_block_style($block, $name);
			}
		}
	}
}, 99);

add_action('enqueue_block_editor_assets', function (): void {
	$path = '/assets/js/unregister-block-styles.js';
	wp_enqueue_script(
		'abra-unregister-block-styles',
		get_template_directory_uri() . $path,
		['wp-blocks', 'wp-dom-ready', 'wp-hooks'],
		(string) filemtime(get_template_directory() . $path),
		false
	);
	wp_add_inline_script(
		'abra-unregister-block-styles',
		'window.abraRemovedBlockStyles = ' . wp_json_encode(abra_removed_block_styles()) . ';',
		'before'
	);
});

// ─────────────────────────────────────────────────────────────────────────────
// 5 + 6 + 7. INLINE BASELINE STYLES (single enqueue hook, priority 20)
//
// 5. ADMIN BAR HEIGHT AS CSS CUSTOM PROPERTY
//    WordPress hardcodes admin bar height with !important on html { margin-top }
//    but provides no CSS custom property. Abra exposes --admin-bar-height so
//    any fixed or sticky element can offset itself without magic numbers.
//
// 6. NAV SUBMENU COLOR RESET
//    WordPress hardcodes background: #fff, a 1px border and color: #000 on
//    navigation submenus when no color is set. No theme.json key controls
//    this — it lives in core block CSS. Reset to inherit so Abra's palette
//    flows through. The selectors copy core's own (:not(.has-background) and
//    :not(.has-text-color)) so they have the same specificity and win by
//    loading later; a shorter selector loses. Submenu position, show/hide and
//    the open/close behaviour are untouched.
//
// 7. BODY MARGIN RESET
//    WordPress does not reset the browser default 8px body margin in block
//    themes. Without this, full-width sections bleed into a visible gap.
//
// All three are combined into one hook call to minimise hook dispatch overhead.
// ─────────────────────────────────────────────────────────────────────────────
add_action('wp_enqueue_scripts', function (): void {
	$css = 'body { margin: 0; }
		:root { --admin-bar-height: 0px; }
		.admin-bar { --admin-bar-height: 32px; }
		@media screen and (max-width: 782px) { .admin-bar { --admin-bar-height: 46px; } }
		.wp-block-navigation:not(.has-background) .wp-block-navigation__submenu-container { background-color: inherit; border: none; }
		.wp-block-navigation:not(.has-text-color) .wp-block-navigation__submenu-container { color: inherit; }';
	wp_add_inline_style('abra-style', $css);
}, 20);

// ─────────────────────────────────────────────────────────────────────────────
// 8. REGISTER PATTERN CATEGORY
// Patterns shipped with Abra are grouped under a dedicated "Abra" category so
// they don't get lost among core and plugin patterns in the inserter.
// ─────────────────────────────────────────────────────────────────────────────
add_action('init', function (): void {
	register_block_pattern_category('abra', ['label' => 'Abra']);
});

// First-run setup lives in lib/setup.php.

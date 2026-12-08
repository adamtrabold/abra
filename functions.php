<?php

declare(strict_types=1);

// ─────────────────────────────────────────────────────────────────────────────
// 1. THEME SETUP
// Block themes require explicit opt-in for wide/full alignment and responsive
// embeds — these are not on by default. (The editor stylesheets are added in
// section 2, not with add_editor_style(): see there.)
//
// Abra deliberately does NOT call add_theme_support('wp-block-styles'). That
// opt-in is what loads core's decorative "theme" stylesheets (quote and
// pullquote borders, code borders, separator and caption looks; per block as
// wp-block-{name}-theme, or as wp-block-library-theme).
// To get WordPress's look back, add this line inside the function below:
//     add_theme_support('wp-block-styles');
// ─────────────────────────────────────────────────────────────────────────────
add_action('after_setup_theme', function (): void {
	add_theme_support('align-wide');
	add_theme_support('responsive-embeds');
});

// ─────────────────────────────────────────────────────────────────────────────
// 2. ENQUEUE STYLES
// global.css (the reset) and blocks.css (the block baseline) load on the front
// end and in the editor. They are optional: each loads only if it exists.
// They are always the parent's files, versioned with the parent's version,
// even when a child theme is active (a child loads its own CSS itself).
//
// Front end. Order matters. blocks.css overrides core block CSS with the same
// selectors, so it must print after core's block styles; block themes enqueue
// those while rendering the template, before this hook runs. Priority 9 puts
// Abra BEFORE global-styles (core, priority 10) and child-theme sheets
// (priority 10), so theme.json / Site Editor styles and a child's CSS still
// win at equal specificity. Each file depends on the one before, and
// blocks.css also depends on wp-block-library so core's shared block CSS
// (common.css, printed inline on that handle) comes before it.
// 'abra-style' has no file: it carries the inline CSS of section 5.
// ─────────────────────────────────────────────────────────────────────────────
function abra_version(): string
{
	return (string) wp_get_theme(get_template())->get('Version');
}

add_action('wp_enqueue_scripts', function (): void {
	wp_register_style('abra-style', false, [], abra_version());
	wp_enqueue_style('abra-style');

	$css_files = [
		'abra-global' => '/assets/css/global.css',
		'abra-blocks' => '/assets/css/blocks.css',
	];

	$previous = 'abra-style';
	foreach ($css_files as $handle => $path) {
		if (file_exists(get_template_directory() . $path)) {
			$deps = 'abra-blocks' === $handle ? [$previous, 'wp-block-library'] : [$previous];
			wp_enqueue_style($handle, get_template_directory_uri() . $path, $deps, abra_version());
			$previous = $handle;
		}
	}
}, 9);

// Editor, blocks.css: loaded the same way core's block CSS is, as a block
// asset (enqueue_block_assets), so inside the editor canvas it comes after
// WordPress's block CSS and before the editor styles and Global Styles.
// add_editor_style() would put it after Global Styles (and, in WordPress 6.x,
// prefix it with .editor-styles-wrapper), so a Global Styles edit could show
// on the front end but not in the editor.
add_action('enqueue_block_assets', function (): void {
	$path = '/assets/css/blocks.css';
	if (!is_admin() || !file_exists(get_template_directory() . $path)) {
		return;
	}
	wp_enqueue_style('abra-blocks', get_template_directory_uri() . $path, ['wp-block-library'], abra_version());
});

// Editor, global.css then editor.css: added to the editor canvas's styles
// ahead of Global Styles, as on the front end. They are not block assets
// because global.css styles plain elements (body, a, img...), which must not
// reach the admin screen around the canvas. add_editor_style() isn't used
// because it puts them after Global Styles and, with a child theme active,
// loads the child's file of the same name instead of the parent's.
add_filter('block_editor_settings_all', function (array $settings): array {
	$styles = [];
	foreach (['/assets/css/global.css', '/assets/css/editor.css'] as $path) {
		$file = get_template_directory() . $path;
		if (is_readable($file)) {
			$styles[] = [
				'css'            => (string) file_get_contents($file), // phpcs:ignore WordPress.WP.AlternativeFunctions.file_get_contents_file_get_contents -- Local theme file; the editor needs the CSS text inline.
				'baseURL'        => get_template_directory_uri() . $path,
				'__unstableType' => 'theme',
				'isGlobalStyles' => false,
			];
		}
	}
	$settings['styles'] = array_merge($styles, $settings['styles'] ?? []);
	return $settings;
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
// assets/js/unregister-block-styles.js, which gets this same list from PHP.
//
// Undo, in the parent: delete a block (or a style name) from the list.
// Undo, from a child theme: filter the list, for example
//     add_filter('abra_removed_block_styles', function (array $styles): array {
//         unset($styles['core/button']);   // bring back Fill and Outline
//         return $styles;
//     });
// Register your own looks with register_block_style() as usual; this list
// only affects the style names in it.
// ─────────────────────────────────────────────────────────────────────────────
function abra_removed_block_styles(): array
{
	$styles = [
		'core/button'       => ['fill', 'outline'],
		'core/image'        => ['default', 'rounded'],
		'core/quote'        => ['default', 'plain'],
		'core/separator'    => ['default', 'wide', 'dots'],
		'core/site-logo'    => ['default', 'rounded'],
		'core/social-links' => ['default', 'logos-only', 'pill-shape'],
		'core/table'        => ['regular', 'stripes'],
		'core/tag-cloud'    => ['default', 'outline'],
	];

	/**
	 * Filters the core block style variations Abra removes.
	 *
	 * @param array<string, string[]> $styles Block name => style names to remove.
	 */
	$styles = apply_filters('abra_removed_block_styles', $styles);

	$clean = [];
	foreach (is_array($styles) ? $styles : [] as $block => $names) {
		if (is_string($block) && is_array($names)) {
			$clean[$block] = array_values(array_filter($names, 'is_string'));
		}
	}
	return $clean;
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
	wp_enqueue_script(
		'abra-unregister-block-styles',
		get_template_directory_uri() . '/assets/js/unregister-block-styles.js',
		['wp-blocks', 'wp-dom-ready', 'wp-hooks'],
		abra_version(),
		false
	);
	// The filtered list, so the editor removes exactly what PHP removes.
	wp_add_inline_script(
		'abra-unregister-block-styles',
		'window.abraRemovedBlockStyles = ' . wp_json_encode((object) abra_removed_block_styles()) . ';',
		'before'
	);
});

// ─────────────────────────────────────────────────────────────────────────────
// 5. ADMIN BAR HEIGHT AS CSS CUSTOM PROPERTY
// WordPress hardcodes admin bar height with !important on html { margin-top }
// but provides no CSS custom property. Abra exposes --admin-bar-height so any
// fixed or sticky element can offset itself without magic numbers. Printed
// inline on the 'abra-style' handle (section 2).
// ─────────────────────────────────────────────────────────────────────────────
add_action('wp_enqueue_scripts', function (): void {
	wp_add_inline_style(
		'abra-style',
		':root { --admin-bar-height: 0px; }
		.admin-bar { --admin-bar-height: 32px; }
		@media screen and (max-width: 782px) { .admin-bar { --admin-bar-height: 46px; } }'
	);
}, 20);

// ─────────────────────────────────────────────────────────────────────────────
// 6. REGISTER PATTERN CATEGORY
// Patterns shipped with Abra are grouped under a dedicated "Abra" category so
// they don't get lost among core and plugin patterns in the inserter.
// ─────────────────────────────────────────────────────────────────────────────
add_action('init', function (): void {
	register_block_pattern_category('abra', ['label' => __('Abra', 'abra')]);
});

// ─────────────────────────────────────────────────────────────────────────────
// 7. ADMIN TOOLS
// lib/setup.php: the first-run setup page (creates the starter pages on
// request). lib/child-theme-generator.php: the "create a child theme" notice
// and generator. Both only add admin screens and actions; neither changes how
// the site looks.
// ─────────────────────────────────────────────────────────────────────────────
require_once get_template_directory() . '/lib/child-theme-generator.php';
require_once get_template_directory() . '/lib/setup.php';

<?php
/**
 * Plugin Name: Abra audit probe switch (mu-plugin, test tooling only)
 * ?abra_probe=info          -> appends a JSON dump of the printed stylesheets/handles to the page footer
 * ?abra_probe=info,noseparate -> also forces should_load_separate_core_block_assets=false (after the theme's filter)
 * ?abra_probe=info,nowbs    -> also removes theme support for wp-block-styles (after the theme added it)
 */
if (!defined('ABSPATH') || empty($_GET['abra_probe'])) { return; }
$abra_probe = explode(',', (string) $_GET['abra_probe']);
if (in_array('noseparate', $abra_probe, true)) { add_filter('should_load_separate_core_block_assets', '__return_false', 999); }
if (in_array('nowbs', $abra_probe, true)) { add_action('after_setup_theme', fn() => remove_theme_support('wp-block-styles'), 99); }
add_action('wp_footer', function () {
	$s = wp_styles();
	$out = [
		'wp_version' => $GLOBALS['wp_version'],
		'should_load_separate' => wp_should_load_separate_core_block_assets(),
		'wp_block_styles_support' => current_theme_supports('wp-block-styles'),
		'is_registered_library_theme' => isset($s->registered['wp-block-library-theme']),
		'library_theme_src' => $s->registered['wp-block-library-theme']->src ?? null,
		'library_theme_enqueued' => in_array('wp-block-library-theme', $s->queue, true),
		'library_theme_done' => in_array('wp-block-library-theme', $s->done, true),
		'done' => array_values($s->done),
	];
	echo '<script id="abra-probe" type="application/json">' . wp_json_encode($out) . '</script>';
}, 99999);

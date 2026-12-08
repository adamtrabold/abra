<?php
// mu-plugin: forces RTL when the cookie abra_rtl=1 is present (no language pack needed; api.wordpress.org
// translation download is not reachable/needed). Copy into wp-content/mu-plugins/.
if (!empty($_COOKIE['abra_rtl'])) {
	add_filter('locale', fn() => 'ar');
	add_action('after_setup_theme', function () { global $wp_locale; if ($wp_locale) { $wp_locale->text_direction = 'rtl'; } }, 0);
}

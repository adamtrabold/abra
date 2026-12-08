<?php
// wp eval-file: create the scratch page used by neutrality.mjs (blocks outside the main fixture).
wp_set_current_user(1); kses_remove_filters();
$id = wp_insert_post(['post_type' => 'page', 'post_status' => 'publish', 'post_title' => 'Neutrality scratch', 'post_name' => 'neutrality-scratch',
	'post_content' => file_get_contents(__DIR__ . '/scratch-blocks.html'), 'post_date' => '2026-01-01 12:00:00', 'post_date_gmt' => '2026-01-01 12:00:00', 'comment_status' => 'open']);
echo "scratch page $id\n";

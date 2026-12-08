<?php

declare(strict_types=1);

if (!is_admin()) {
	return;
}

// ─────────────────────────────────────────────────────────────────────────────
// PERMISSION
// Creating a child theme writes a new folder into wp-content/themes, which is
// a theme install. WordPress only lets users with install_themes do that, and
// install_themes is already denied by core when DISALLOW_FILE_MODS is on and,
// on multisite, for everyone except network (super) admins. Switching to the
// new theme also needs switch_themes. The explicit file-mod check gives
// plugins a named context to veto it.
// ─────────────────────────────────────────────────────────────────────────────
function abra_user_can_create_child(): bool
{
	return wp_is_file_mod_allowed('abra_generate_child')
		&& current_user_can('install_themes')
		&& current_user_can('switch_themes');
}

// Why the current user can't create a child theme, in plain words.
function abra_child_permission_message(): string
{
	if (!wp_is_file_mod_allowed('abra_generate_child')) {
		return __('This site doesn\'t allow WordPress to add or change theme files, so Abra can\'t create a child theme here. A developer can create one by hand.', 'abra');
	}
	if (is_multisite() && !current_user_can('install_themes')) {
		return __('On a multisite network only a network admin can add themes. Ask them to create the child theme.', 'abra');
	}
	return __('Your account isn\'t allowed to install themes, so Abra can\'t create a child theme for you. Ask a site administrator.', 'abra');
}

// ─────────────────────────────────────────────────────────────────────────────
// ADMIN NOTICE
// Shows when Abra is active as the parent theme (no child active), only to
// users who are allowed to create a child theme. Offers a one-field form to
// generate and activate one.
// ─────────────────────────────────────────────────────────────────────────────
add_action('admin_notices', function (): void {
	if (get_template() !== get_stylesheet()) {
		return;
	}
	if (get_option('abra_child_dismissed')) {
		return;
	}
	$screen = get_current_screen();
	if (!in_array($screen?->id, ['dashboard', 'themes'], true)) {
		return;
	}
	if (!abra_user_can_create_child()) {
		return;
	}
	$action_url  = admin_url('admin-post.php');
	$dismiss_url = wp_nonce_url(admin_url('admin-post.php?action=abra_dismiss_child'), 'abra_dismiss_child');
	?>
	<div class="notice notice-info" id="abra-child-notice">
		<form method="post" action="<?php echo esc_url($action_url); ?>" style="display:flex;align-items:center;gap:1.25rem;padding:0.5rem 0;">
			<?php wp_nonce_field('abra_create_child', 'abra_nonce'); ?>
			<input type="hidden" name="action" value="abra_create_child">
			<?php // Abra logo, Copyright 2026 Adam Trabold, GPL v2 or later ?>
			<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1014.98" height="48" aria-label="Abra" style="display:block;flex-shrink:0;margin-left:0.5rem;">
				<path fill="#1c0e02" d="M518.67,638.64c0-1.09-.05-2.18-.13-3.26,64.66-3.82,124.49-12.15,176.35-23.94l-183.68,326.6h488.8l-201.96-359.1c56.09-24.42,89.31-54.74,89.31-87.58,0-47.14-68.47-89.08-174.79-115.85,106.32-26.77,174.79-68.7,174.79-115.85,0-80.84-201.3-146.38-449.62-146.38v230.46L244.4,0,0,434.55h437.73v119.31c-81.28-38.29-216.09-63.33-368.68-63.33v524.46h449.62l-229.39-247.19c136.9-25.39,229.39-73.71,229.39-129.15Z"/>
			</svg>
			<div style="display:flex;align-items:center;gap:0.75rem;flex-wrap:wrap;">
				<p style="margin:0;"><?php esc_html_e('Build directly in this theme, or generate a child theme to keep your project separate from Abra updates.', 'abra'); ?></p>
				<input type="text" name="abra_child_name" placeholder="<?php esc_attr_e('Project name', 'abra'); ?>" style="width:180px;" required>
				<button type="submit" class="button button-primary"><?php esc_html_e('Create Child Theme', 'abra'); ?></button>
				<a href="<?php echo esc_url($dismiss_url); ?>" style="color:inherit;opacity:0.5;font-size:0.85em;text-decoration:none;"><?php esc_html_e('Dismiss', 'abra'); ?></a>
			</div>
		</form>
	</div>
	<?php
});

// ─────────────────────────────────────────────────────────────────────────────
// DISMISS HANDLER
// ─────────────────────────────────────────────────────────────────────────────
add_action('admin_post_abra_dismiss_child', function (): void {
	if (!abra_user_can_create_child()) {
		wp_die(esc_html__('Sorry, you are not allowed to do this.', 'abra'), '', ['response' => 403]);
	}
	check_admin_referer('abra_dismiss_child');
	update_option('abra_child_dismissed', true);
	wp_safe_redirect(wp_get_referer() ?: admin_url());
	exit;
});

// ─────────────────────────────────────────────────────────────────────────────
// CREATE CHILD HANDLER
// ─────────────────────────────────────────────────────────────────────────────
add_action('admin_post_abra_create_child', function (): void {
	if (!abra_user_can_create_child()) {
		wp_die(esc_html(abra_child_permission_message()), '', ['response' => 403]);
	}
	check_admin_referer('abra_create_child', 'abra_nonce');

	$raw    = isset($_POST['abra_child_name']) && is_string($_POST['abra_child_name']) ? wp_unslash($_POST['abra_child_name']) : '';
	$result = abra_create_and_activate_child($raw);

	if (is_wp_error($result)) {
		abra_set_admin_result(false, __('The child theme was not created. Nothing was changed.', 'abra'), [
			['ok' => false, 'text' => $result->get_error_message()],
		]);
		wp_safe_redirect(wp_get_referer() ?: admin_url('themes.php'));
		exit;
	}

	abra_set_admin_result(true, sprintf(
		/* translators: %s: child theme name */
		__('Child theme “%s” created and activated.', 'abra'),
		$result['name']
	), [
		['ok' => true, 'text' => abra_describe_copied($result['copied'])],
	]);
	wp_safe_redirect(admin_url('themes.php'));
	exit;
});

// ─────────────────────────────────────────────────────────────────────────────
// CREATE + ACTIVATE
// Shared by the dashboard notice and the setup page. Returns
// ['name', 'slug', 'copied'] or a WP_Error; on any error the active theme is
// left unchanged and nothing half-written is left behind.
// ─────────────────────────────────────────────────────────────────────────────
function abra_create_and_activate_child(string $raw_name): array|WP_Error
{
	if (!abra_user_can_create_child()) {
		return new WP_Error('abra_child_forbidden', abra_child_permission_message());
	}
	if (get_template() !== get_stylesheet()) {
		return new WP_Error('abra_child_active', __('A child theme is already active.', 'abra'));
	}

	$name      = abra_sanitize_child_name($raw_name);
	$slug      = sanitize_title($name);
	$generated = abra_generate_child($slug, $name);
	if (is_wp_error($generated)) {
		return $generated;
	}

	// Only switch to a theme WordPress can actually load. Switching to a
	// missing or broken theme blanks the front end until core reverts it.
	$parent = get_stylesheet();
	wp_clean_themes_cache();
	$theme = wp_get_theme($slug);
	if (!$theme->exists() || $theme->errors() || $theme->get_template() !== $parent) {
		abra_remove_child_dir($slug);
		return new WP_Error('abra_child_invalid', __('The child theme files could not be loaded by WordPress, so they were removed and the active theme was not changed.', 'abra'));
	}

	// Copy the parent's Site Editor changes so the site looks the same after
	// the switch. Rolls itself back on failure.
	$copied = abra_copy_site_editor_data($parent, $slug);
	if (is_wp_error($copied)) {
		abra_remove_child_dir($slug);
		return $copied;
	}

	if (is_multisite()) {
		// Allow the new theme on this site only (as Network Admin → Sites →
		// Themes does); it is not network-enabled.
		$allowed        = (array) get_option('allowedthemes', []);
		$allowed[$slug] = true;
		update_option('allowedthemes', $allowed, false);
	}

	switch_theme($slug);
	if (get_stylesheet() !== $slug) {
		return new WP_Error('abra_child_switch', __('The child theme was created but WordPress did not activate it. Activate it from Appearance → Themes.', 'abra'));
	}
	if ($copied['custom_css_post_id'] > 0) {
		set_theme_mod('custom_css_post_id', $copied['custom_css_post_id']);
	}

	return ['name' => $name, 'slug' => $slug, 'copied' => $copied];
}

// ─────────────────────────────────────────────────────────────────────────────
// NAME + SLUG
// The name ends up in a CSS comment header and in Markdown files. Remove
// anything that could end the comment or open PHP, control/format characters
// and line breaks (sanitize_text_field keeps U+2028/U+2029 and zero-width
// characters), then collapse whitespace.
// ─────────────────────────────────────────────────────────────────────────────
function abra_sanitize_child_name(string $raw): string
{
	$name = sanitize_text_field($raw);
	$name = (string) preg_replace('/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]+/u', ' ', $name);
	do {
		$before = $name;
		$name   = str_replace(['*/', '/*', '?>', '<?'], ' ', $name);
	} while ($name !== $before);
	return trim((string) preg_replace('/\s+/u', ' ', $name));
}

function abra_validate_child_slug(string $slug, string $name): ?WP_Error
{
	if ($name === '' || !preg_match('/^[a-z0-9%_-]+$/', $slug) || !preg_match('/[a-z0-9]/', $slug)) {
		return new WP_Error('abra_child_name', __('Enter a project name with at least one letter or number. It is used as the theme folder name.', 'abra'));
	}

	$taken = new WP_Error('abra_child_exists', sprintf(
		/* translators: %s: theme folder name */
		__('A theme folder named “%s” already exists in wp-content/themes/. Choose a different project name.', 'abra'),
		$slug
	));

	if (in_array($slug, [get_template(), get_stylesheet()], true)) {
		return new WP_Error('abra_child_parent', sprintf(
			/* translators: %s: theme folder name */
			__('“%s” is the folder of the theme you are using now. Choose a different project name.', 'abra'),
			$slug
		));
	}

	// Core's bundled default themes are the wordpress.org names a project is
	// realistically going to collide with, and they can be checked offline.
	// Other wordpress.org names would need a themes_api() call on every
	// submit; instead the generated style.css sets "Update URI: false", which
	// stops wordpress.org from ever offering an update for the child.
	if (preg_match('/^twenty(ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|nineteen|twenty(one|two|three|four|five|six|seven|eight|nine)?)$/', $slug)) {
		return new WP_Error('abra_child_reserved', sprintf(
			/* translators: %s: theme folder name */
			__('“%s” is the folder name of a WordPress default theme. Choose a different project name.', 'abra'),
			$slug
		));
	}

	if (wp_get_theme($slug)->exists()) {
		return $taken;
	}

	// Case-insensitive check against everything in the themes folder, so a
	// name that only differs in case can't clash on macOS/Windows hosts.
	$root = get_theme_root(get_template());
	foreach (scandir($root) ?: [] as $entry) {
		if (strtolower($entry) === $slug) {
			return $taken;
		}
	}

	return null;
}

// ─────────────────────────────────────────────────────────────────────────────
// FILESYSTEM
// Only the "direct" method is supported: other methods need FTP/SSH
// credentials from a form, and writing as a different user would leave files
// the web server can't manage.
// ─────────────────────────────────────────────────────────────────────────────
function abra_child_filesystem(): WP_Filesystem_Base|WP_Error
{
	require_once ABSPATH . 'wp-admin/includes/file.php';

	$root = get_theme_root(get_template());
	if (get_filesystem_method([], $root) !== 'direct' || !WP_Filesystem([], $root)) {
		return new WP_Error('abra_child_fs', __('WordPress can\'t write to the themes folder on this server without FTP or SSH details, so Abra can\'t create the child theme here.', 'abra'));
	}

	global $wp_filesystem;
	return $wp_filesystem;
}

function abra_remove_child_dir(string $slug): void
{
	if ($slug === '' || in_array($slug, [get_template(), get_stylesheet()], true)) {
		return;
	}
	$fs = abra_child_filesystem();
	if (!is_wp_error($fs)) {
		$fs->delete(get_theme_root(get_template()) . '/' . $slug, true);
	}
	wp_clean_themes_cache();
}

// ─────────────────────────────────────────────────────────────────────────────
// GENERATOR
// Writes the child theme folder. Every write is checked; on the first failure
// the folder is removed again and a WP_Error is returned. The folder itself is
// created with a single non-recursive mkdir, which fails if anything already
// has that name, so two simultaneous requests can't both write into it.
// ─────────────────────────────────────────────────────────────────────────────
function abra_generate_child(string $slug, string $name): bool|WP_Error
{
	$name  = abra_sanitize_child_name($name);
	$error = abra_validate_child_slug($slug, $name);
	if ($error) {
		return $error;
	}

	$fs = abra_child_filesystem();
	if (is_wp_error($fs)) {
		return $fs;
	}

	$parent_dir = get_template_directory();
	$child_dir  = dirname($parent_dir) . '/' . $slug;

	if (file_exists($child_dir) || is_link($child_dir)) {
		return new WP_Error('abra_child_exists', sprintf(
			/* translators: %s: theme folder name */
			__('A theme folder named “%s” already exists in wp-content/themes/. Choose a different project name.', 'abra'),
			$slug
		));
	}

	if (!$fs->mkdir($child_dir, FS_CHMOD_DIR)) {
		return new WP_Error('abra_child_mkdir', sprintf(
			/* translators: %s: theme folder name */
			__('Could not create the folder wp-content/themes/%s. Check that WordPress can write to the themes folder.', 'abra'),
			$slug
		));
	}

	$result = abra_write_child_files($fs, $parent_dir, $child_dir, $slug, $name);
	if (is_wp_error($result)) {
		$fs->delete($child_dir, true);
		return $result;
	}

	return true;
}

function abra_write_child_files(WP_Filesystem_Base $fs, string $parent_dir, string $child_dir, string $slug, string $name): bool|WP_Error
{
	$fail = fn (string $path): WP_Error => new WP_Error('abra_child_write', sprintf(
		/* translators: %s: file path inside the child theme */
		__('Could not create %s in the child theme folder, so the child theme was not created.', 'abra'),
		$path
	));

	$dirs = ['acf-json', 'templates', 'parts', 'patterns'];
	foreach ($dirs as $dir) {
		if (!$fs->mkdir($child_dir . '/' . $dir, FS_CHMOD_DIR)) {
			return $fail($dir . '/');
		}
	}

	$files = [
		'style.css'                 => abra_child_style_css($name),
		'theme.json'                => abra_child_theme_json(),
		'theme-json-reference.json' => abra_child_theme_reference_json(),
		'functions.php'             => abra_child_functions_php(),
		'CLAUDE.md'                 => abra_child_claude_md($name),
		'DESIGN.md'                 => abra_child_design_md($name),
		'acf-json/.gitkeep'         => '',
	];

	// Templates (skip design-system.html, a parent dev tool) and parts.
	foreach (['templates', 'parts'] as $dir) {
		foreach (glob($parent_dir . '/' . $dir . '/*.html') ?: [] as $src) {
			if (basename($src) === 'design-system.html') {
				continue;
			}
			$content = $fs->get_contents($src);
			if ($content === false) {
				return $fail($dir . '/' . basename($src));
			}
			$files[$dir . '/' . basename($src)] = $content;
		}
	}

	// Patterns: update the abra/ namespace to the child slug.
	foreach (glob($parent_dir . '/patterns/*.php') ?: [] as $src) {
		$content = $fs->get_contents($src);
		if ($content === false) {
			return $fail('patterns/' . basename($src));
		}
		$files['patterns/' . basename($src)] = str_replace('abra/', $slug . '/', $content);
	}

	foreach ($files as $path => $content) {
		if (!$fs->put_contents($child_dir . '/' . $path, $content, FS_CHMOD_FILE)) {
			return $fail($path);
		}
	}

	// Blocks: update the abra/ namespace to the child slug in block.json.
	if (is_dir($parent_dir . '/blocks')) {
		$copied = abra_copy_dir_transformed(
			$fs,
			$parent_dir . '/blocks',
			$child_dir . '/blocks',
			fn (string $content, string $file): string =>
				basename($file) === 'block.json'
					? str_replace(['"abra/', '"category": "abra"'], ['"' . $slug . '/', '"category": "' . $slug . '"'], $content)
					: $content
		);
		if (is_wp_error($copied)) {
			return $copied;
		}
	}

	$child_screenshot_src = $parent_dir . '/screenshot-child.png';
	if (file_exists($child_screenshot_src) && !$fs->copy($child_screenshot_src, $child_dir . '/screenshot.png', false, FS_CHMOD_FILE)) {
		return $fail('screenshot.png');
	}

	return true;
}

function abra_copy_dir_transformed(WP_Filesystem_Base $fs, string $src, string $dst, callable $transform): bool|WP_Error
{
	$fail = fn (string $path): WP_Error => new WP_Error('abra_child_write', sprintf(
		/* translators: %s: file path */
		__('Could not copy %s into the child theme folder.', 'abra'),
		$path
	));

	if (!$fs->is_dir($dst) && !$fs->mkdir($dst, FS_CHMOD_DIR)) {
		return $fail($dst);
	}

	$iterator = new RecursiveIteratorIterator(
		new RecursiveDirectoryIterator($src, FilesystemIterator::SKIP_DOTS),
		RecursiveIteratorIterator::SELF_FIRST
	);

	foreach ($iterator as $item) {
		$relative  = substr($item->getPathname(), strlen($src) + 1);
		$dest_path = $dst . '/' . $relative;

		if ($item->isDir()) {
			if (!$fs->is_dir($dest_path) && !$fs->mkdir($dest_path, FS_CHMOD_DIR)) {
				return $fail($relative);
			}
			continue;
		}
		$content = $fs->get_contents($item->getPathname());
		if ($content === false || !$fs->put_contents($dest_path, $transform($content, $item->getPathname()), FS_CHMOD_FILE)) {
			return $fail($relative);
		}
	}

	return true;
}

// ─────────────────────────────────────────────────────────────────────────────
// COPY SITE EDITOR DATA
// Templates, template parts and Global Styles edited in the Site Editor are
// stored as posts tagged with the theme's stylesheet (wp_theme taxonomy), so a
// new child theme would start without them and the site would visibly change.
// This duplicates the parent's posts for the child. Originals are not touched.
// Idempotent: anything the child already has (same type and slug, or any
// Global Styles post) is kept and counted as "existing".
// Global Styles are found by WordPress through the wp_theme term alone (no
// theme mod or option stores the ID); the legacy Additional CSS post is found
// through the custom_css_post_id theme mod, which the caller sets after the
// switch. Revisions are not copied.
// Returns counts, or a WP_Error after deleting anything it created.
// ─────────────────────────────────────────────────────────────────────────────
function abra_copy_site_editor_data(string $from, string $to): array|WP_Error
{
	global $wpdb;

	$counts  = ['wp_template' => 0, 'wp_template_part' => 0, 'wp_global_styles' => 0, 'custom_css' => 0, 'existing' => 0, 'custom_css_post_id' => 0];
	$created = [];
	// Nothing can be tagged with a theme that has no wp_theme term yet. Use
	// post_name__in, not "name": a "name" query is treated as a singular
	// query and WP_Query then ignores the tax_query.
	$by_theme = fn (string $type, string $theme, array $extra = []): array => !term_exists($theme, 'wp_theme') ? [] : get_posts(array_merge([
		'post_type'        => $type,
		'post_status'      => ['publish', 'draft', 'pending', 'private', 'future'],
		'numberposts'      => -1,
		'orderby'          => 'ID',
		'order'            => 'ASC',
		'suppress_filters' => true,
		'tax_query'        => [['taxonomy' => 'wp_theme', 'field' => 'name', 'terms' => $theme]],
	], $extra));
	$rollback = function (string $message) use (&$created): WP_Error {
		foreach ($created as $id) {
			wp_delete_post($id, true);
		}
		return new WP_Error('abra_child_copy', $message);
	};

	$sources = array_merge($by_theme('wp_template', $from), $by_theme('wp_template_part', $from));
	// WordPress only reads the newest published Global Styles post.
	$sources = array_merge($sources, $by_theme('wp_global_styles', $from, ['post_status' => 'publish', 'numberposts' => 1, 'orderby' => 'date', 'order' => 'DESC']));

	foreach ($sources as $post) {
		$is_styles = $post->post_type === 'wp_global_styles';
		$slug      = $is_styles ? 'wp-global-styles-' . urlencode($to) : $post->post_name;

		$existing = $is_styles
			? $by_theme('wp_global_styles', $to, ['numberposts' => 1, 'fields' => 'ids'])
			: $by_theme($post->post_type, $to, ['numberposts' => 1, 'fields' => 'ids', 'post_name__in' => [$post->post_name]]);
		if ($existing) {
			$counts['existing']++;
			continue;
		}

		$content = $post->post_content;
		if (!$is_styles) {
			// Template-part blocks may name the theme they belong to.
			$content = (string) preg_replace_callback(
				'/<!--\s+wp:(?:core\/)?template-part\s+\{.*?\}\s+\/?-->/s',
				fn (array $m): string => str_replace('"theme":"' . $from . '"', '"theme":"' . $to . '"', $m[0]),
				$content
			);
		}

		$new_id = wp_insert_post(wp_slash([
			'post_type'      => $post->post_type,
			'post_status'    => $post->post_status,
			'post_title'     => $post->post_title,
			'post_name'      => $slug,
			'post_content'   => $content,
			'post_excerpt'   => $post->post_excerpt,
			'post_author'    => $post->post_author,
			'menu_order'     => $post->menu_order,
			'comment_status' => $post->comment_status,
			'ping_status'    => $post->ping_status,
		]), true);
		if (is_wp_error($new_id) || !$new_id) {
			return $rollback(sprintf(
				/* translators: %s: template or style name */
				__('Could not copy “%s” from the Site Editor to the child theme, so the child theme was not created.', 'abra'),
				$post->post_title
			));
		}
		$created[] = (int) $new_id;

		$terms = wp_set_object_terms((int) $new_id, $to, 'wp_theme');
		foreach (get_object_taxonomies($post->post_type) as $taxonomy) {
			if ($taxonomy === 'wp_theme' || is_wp_error($terms)) {
				continue;
			}
			$slugs = wp_get_object_terms($post->ID, $taxonomy, ['fields' => 'slugs']);
			if (!is_wp_error($slugs) && $slugs) {
				$terms = wp_set_object_terms((int) $new_id, $slugs, $taxonomy);
			}
		}
		if (is_wp_error($terms)) {
			return $rollback(__('Could not tag the copied Site Editor data for the child theme, so the child theme was not created.', 'abra'));
		}

		foreach (get_post_meta($post->ID) as $key => $values) {
			if (in_array($key, ['_edit_lock', '_edit_last', '_wp_old_slug', '_wp_trash_meta_status', '_wp_trash_meta_time', '_wp_desired_post_slug'], true)) {
				continue;
			}
			foreach ($values as $value) {
				add_post_meta((int) $new_id, $key, wp_slash(maybe_unserialize($value)));
			}
		}

		// wp_insert_post() checks template slugs for uniqueness against the
		// active theme (still the parent here), so it may have added "-2".
		// The child has no post with this slug (checked above): set it back.
		if (get_post_field('post_name', (int) $new_id) !== $slug) {
			$wpdb->update($wpdb->posts, ['post_name' => $slug], ['ID' => (int) $new_id]);
			clean_post_cache((int) $new_id);
		}

		$counts[$post->post_type]++;
	}

	// Legacy Additional CSS (Customizer), stored per stylesheet.
	$css_post = wp_get_custom_css_post($from);
	if ($css_post && trim($css_post->post_content) !== '') {
		$child_css = wp_get_custom_css_post($to);
		if ($child_css) {
			$counts['existing']++;
		} else {
			$css_copy = wp_update_custom_css_post($css_post->post_content, ['stylesheet' => $to]);
			if (is_wp_error($css_copy)) {
				return $rollback(__('Could not copy Additional CSS to the child theme, so the child theme was not created.', 'abra'));
			}
			$created[]                    = $css_copy->ID;
			$counts['custom_css']         = 1;
			$counts['custom_css_post_id'] = $css_copy->ID;
		}
	}

	return $counts;
}

// One sentence describing what abra_copy_site_editor_data() copied.
function abra_describe_copied(array $copied): string
{
	$parts = [];
	if ($copied['wp_template']) {
		/* translators: %d: number of templates */
		$parts[] = sprintf(_n('%d template', '%d templates', $copied['wp_template'], 'abra'), $copied['wp_template']);
	}
	if ($copied['wp_template_part']) {
		/* translators: %d: number of template parts */
		$parts[] = sprintf(_n('%d template part', '%d template parts', $copied['wp_template_part'], 'abra'), $copied['wp_template_part']);
	}
	if ($copied['wp_global_styles']) {
		$parts[] = __('your Global Styles', 'abra');
	}
	if ($copied['custom_css']) {
		$parts[] = __('your Additional CSS', 'abra');
	}

	$text = $parts
		/* translators: %s: list such as "2 templates, 1 template part, your Global Styles" */
		? sprintf(__('Copied your Site Editor changes to the child theme: %s.', 'abra'), implode(', ', $parts))
		: __('There were no Site Editor changes to copy to the child theme.', 'abra');
	if ($copied['existing']) {
		$text .= ' ' . sprintf(
			/* translators: %d: number of items */
			_n('%d item the child theme already had was kept as it was.', '%d items the child theme already had were kept as they were.', $copied['existing'], 'abra'),
			$copied['existing']
		);
	}
	return $text;
}

// ─────────────────────────────────────────────────────────────────────────────
// FILE TEMPLATES
// ─────────────────────────────────────────────────────────────────────────────
function abra_child_style_css(string $name): string
{
	$name     = abra_sanitize_child_name($name);
	$template = get_template();
	// "Update URI: false" tells wordpress.org never to offer an update for this
	// theme, even if a theme with the same folder name exists there.
	return "/*\nTheme Name: {$name}\nTemplate:   {$template}\nVersion:    1.0.0\nUpdate URI: false\n*/\n";
}

function abra_child_theme_json(): string
{
	$data = [
		'$schema' => 'https://schemas.wp.org/trunk/theme.json',
		'version' => 3,
		'settings' => [
			'custom' => [
				'_comment' => 'Copy token groups from theme-json-reference.json here to override Abra defaults.',
			],
		],
	];

	return wp_json_encode($data, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES) . "\n";
}

function abra_child_theme_reference_json(): string
{
	return <<<'JSON'
{
	"$schema": "https://schemas.wp.org/trunk/theme.json",
	"version": 3,

	"_instructions": "This is a reference of all WordPress theme.json settings — not an active config file. Everything here is in its suppressed/empty/off state. Copy any section you need into your theme.json and fill in your values. Delete what you don't use.",

	"settings": {

		"_note": "Each top-level key under settings maps to a WordPress feature area. Copy only the keys you need.",

		"color": {
			"_note": "palette items: { slug, color, name }. Set booleans to true to enable the feature in the editor.",
			"palette": [],
			"gradients": [],
			"duotone": [],
			"custom": false,
			"customGradient": false,
			"customDuotone": false,
			"defaultPalette": false,
			"defaultGradients": false,
			"defaultDuotone": false,
			"link": false,
			"heading": false,
			"button": false,
			"caption": false,
			"background": false,
			"text": false
		},

		"typography": {
			"_note": "fontFamilies items: { slug, name, fontFamily }. fontSizes items: { slug, name, size }.",
			"fontFamilies": [],
			"fontSizes": [],
			"customFontSize": false,
			"dropCap": false,
			"fluid": false,
			"fontStyle": false,
			"fontWeight": false,
			"letterSpacing": false,
			"lineHeight": false,
			"textDecoration": false,
			"textTransform": false,
			"writingMode": false
		},

		"spacing": {
			"_note": "spacingSizes items: { slug, name, size }. units controls which units appear in the editor spacing pickers.",
			"spacingSizes": [],
			"customSpacingSize": false,
			"margin": false,
			"padding": false,
			"blockGap": false,
			"units": ["px", "em", "rem", "%", "vw", "vh"]
		},

		"shadow": {
			"_note": "presets items: { slug, name, shadow }. shadow is a CSS box-shadow string, e.g. '0 2px 8px rgba(0,0,0,0.1)'.",
			"presets": [],
			"defaultPresets": false
		},

		"border": {
			"color": false,
			"radius": false,
			"style": false,
			"width": false
		},

		"dimensions": {
			"aspectRatio": false,
			"minHeight": false
		},

		"layout": {
			"_note": "contentSize is the default content column width; wideSize is the wide-aligned width. Set as CSS length values, e.g. '720px' or 'clamp(16rem, 90vw, 56rem)'.",
			"contentSize": "",
			"wideSize": ""
		},

		"custom": {
			"_note": "Arbitrary key-value tokens. Naming formula: settings.custom.{group}.{key} → CSS var --wp--custom--{group}--{key}. camelCase keys become kebab-case. Example: custom.branding.primaryColor → --wp--custom--branding--primary-color.",
			"branding": {
				"primaryColor": "",
				"secondaryColor": "",
				"accentColor": ""
			}
		}

	}
}
JSON;
}

function abra_child_claude_md(string $name): string
{
	$name = abra_sanitize_child_name($name);
	return "# {$name}\n\nA child theme built on [Abra](https://github.com/adamtrabold/abra).\n\n## Source of truth\n\nRead \`theme.json\` for all active token values — this is always current. Use \`theme-json-reference.json\` to see what WordPress settings are available to add.\n\n## FSE rules\n\nSee the parent theme's \`CLAUDE.md\` for full FSE rules and key failure modes.\n\n## Where to write changes\n\nAll changes for this project go in this child theme — not the parent Abra theme.\n- Tokens → theme.json\n- CSS → assets/css/global.css or assets/css/blocks.css\n- Custom ACF blocks → blocks/ (needs ACF PRO, see below)\n- Patterns → patterns/\n\n## ACF\n\nThe free Advanced Custom Fields plugin adds custom fields; field groups save to \`acf-json/\` so they can be versioned. Custom ACF blocks need ACF PRO: \`functions.php\` registers every \`blocks/*/block.json\` only when ACF PRO is active. No blocks/ folder is created for you.\n";
}

function abra_child_design_md(string $name): string
{
	$name = abra_sanitize_child_name($name);
	return "# {$name} — Design\n\nDesign decisions for this project live in \`theme.json\`. Read it before any visual work — this file is always the source of truth for what's actually defined.\n\nUse \`theme-json-reference.json\` as a copy-pasteable menu of available WordPress settings.\n\nIf working from a Figma file, the [Abra Figma Kit](https://www.figma.com/community/file/1669854326293587407) is the canonical reference for core block shapes, states, and component anatomy.\n\n## Color palette\n\n[Add your palette here — define colors in settings.color.palette in theme.json as named slugs, then document usage decisions below]\n\n## Typography\n\n[Add your type system here — define fonts in settings.typography.fontFamilies and sizes in settings.typography.fontSizes in theme.json]\n\n## Custom tokens\n\n[Document any settings.custom tokens you add — the formula is: settings.custom.{group}.{key} → --wp--custom--{group}--{key}]\n\n## Constraints and notes\n\n[Document design decisions, naming rationale, and rules you discover as you build]\n";
}

function abra_child_functions_php(): string
{
	return <<<'PHP'
<?php

declare(strict_types=1);

// ─────────────────────────────────────────────────────────────────────────────
// 1. ACF JSON SYNC
// Saves field group JSON to this child theme's acf-json/ folder.
// Priority 20 overrides the parent theme's save path.
// Both parent and child acf-json/ are searched on load.
// ─────────────────────────────────────────────────────────────────────────────
if (class_exists('ACF')) {
	add_filter('acf/settings/save_json', fn () => get_stylesheet_directory() . '/acf-json', 20);

	add_filter('acf/settings/load_json', function (array $paths): array {
		$paths[] = get_stylesheet_directory() . '/acf-json';
		return $paths;
	});
}

// ─────────────────────────────────────────────────────────────────────────────
// 2. AUTO-REGISTER ACF BLOCKS (ACF PRO only)
// Custom ACF blocks are an ACF PRO feature; the free ACF plugin only adds
// fields, so this does nothing unless ACF PRO is active. With ACF PRO, every
// blocks/{name}/block.json is registered — create the blocks/ folder yourself.
// ─────────────────────────────────────────────────────────────────────────────
add_action('init', function (): void {
	if (!function_exists('acf_register_block_type')) {
		return;
	}

	$blocks_dir = get_stylesheet_directory() . '/blocks/';

	if (!is_dir($blocks_dir)) {
		return;
	}

	foreach (glob($blocks_dir . '*/block.json') ?: [] as $block_json) {
		register_block_type(dirname($block_json));
	}
});

// ─────────────────────────────────────────────────────────────────────────────
// 3. ENQUEUE CHILD THEME STYLES
// Loads assets/css/global.css and assets/css/blocks.css if they exist.
// Create either file to have it automatically picked up.
// ─────────────────────────────────────────────────────────────────────────────
add_action( 'wp_enqueue_scripts', function() {
	$theme_dir = get_stylesheet_directory();
	$theme_uri = get_stylesheet_directory_uri();
	$version   = wp_get_theme()->get( 'Version' );

	if ( file_exists( $theme_dir . '/assets/css/global.css' ) ) {
		wp_enqueue_style( 'child-global', $theme_uri . '/assets/css/global.css', [], $version );
	}
	if ( file_exists( $theme_dir . '/assets/css/blocks.css' ) ) {
		wp_enqueue_style( 'child-blocks', $theme_uri . '/assets/css/blocks.css', [], $version );
	}
} );
PHP;
}

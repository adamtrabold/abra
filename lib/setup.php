<?php

declare(strict_types=1);

// ─────────────────────────────────────────────────────────────────────────────
// FIRST-RUN SETUP
// On activation, flags that setup is needed. A dedicated admin page collects
// explicit consent before creating pages or changing any settings. Nothing
// that already exists (permalinks, front page, posts page, pages) is replaced
// unless the user ticked a box that names it.
// ─────────────────────────────────────────────────────────────────────────────

// ─────────────────────────────────────────────────────────────────────────────
// PAGE LOOKUP
// get_page_by_path() matches on slug and type only, so it returns a page in
// any status (draft, pending, private, future, trash). A page trashed the
// normal way isn't found by its slug: wp_trash_post() renames the slug to
// "<slug>__trashed" and keeps the original in the _wp_desired_post_slug meta.
// A page inserted straight into the trash keeps its plain slug, though, and
// is found, so abra_find_page() filters trashed pages out, and
// abra_find_trashed_page() looks for both kinds.
// ─────────────────────────────────────────────────────────────────────────────
function abra_find_page(string $slug): ?WP_Post
{
	$page = get_page_by_path($slug, OBJECT, 'page');
	return $page instanceof WP_Post && $page->post_status !== 'trash' ? $page : null;
}

function abra_find_trashed_page(string $slug): ?WP_Post
{
	$args = ['post_type' => 'page', 'post_status' => 'trash', 'post_parent' => 0, 'numberposts' => 1, 'orderby' => 'modified', 'order' => 'DESC'];
	$found = array_merge(
		get_posts($args + ['meta_key' => '_wp_desired_post_slug', 'meta_value' => $slug]),
		get_posts($args + ['post_name__in' => [$slug, $slug . '__trashed']])
	);
	return $found[0] ?? null;
}

// Restores a trashed page to the status it had before it was trashed (draft
// if unknown, e.g. a page created directly in the trash). Core would restore
// it as a draft; keeping the old status means a published page comes back
// published, and anything else stays unpublished.
function abra_restore_trashed_page(WP_Post $page): ?WP_Post
{
	$status = function ($new_status, $post_id, $previous_status): string {
		return in_array($previous_status, ['publish', 'private', 'draft', 'pending', 'future'], true) ? $previous_status : 'draft';
	};
	add_filter('wp_untrash_post_status', $status, 10, 3);
	$restored = wp_untrash_post($page->ID);
	remove_filter('wp_untrash_post_status', $status, 10);

	return $restored ? get_post($page->ID) : null;
}

/**
 * Finds, restores or creates the published page for $slug.
 * Returns ['id' => int (0 if unusable), 'text' => what happened].
 * An existing page that is not published is never used and never changed:
 * setting a draft or private page as the front page makes "/" a 404.
 */
function abra_prepare_published_page(string $title, string $slug): array
{
	$page = abra_find_page($slug);

	if (!$page) {
		$trashed = abra_find_trashed_page($slug);
		if ($trashed) {
			$page = abra_restore_trashed_page($trashed);
			if ($page && $page->post_status === 'publish') {
				return ['id' => $page->ID, 'text' => sprintf(
					/* translators: %s: page title */
					__('Restored the page “%s” from the trash.', 'abra'),
					get_the_title($page)
				)];
			}
			if ($page) {
				return ['id' => 0, 'text' => sprintf(
					/* translators: 1: page title, 2: page address */
					__('Restored the page “%1$s” (%2$s) from the trash as a draft. It was not set up: publish it, then run setup again.', 'abra'),
					get_the_title($page),
					'/' . $page->post_name . '/'
				)];
			}
		}
	}

	if ($page && $page->post_status === 'publish') {
		return ['id' => $page->ID, 'text' => sprintf(
			/* translators: %s: page title */
			__('Used your existing page “%s”.', 'abra'),
			get_the_title($page)
		)];
	}

	if ($page) {
		return ['id' => 0, 'text' => sprintf(
			/* translators: 1: page address, 2: page title, 3: post status such as Draft */
			__('A page at %1$s (“%2$s”) already exists but is not published (%3$s), so it was not used or changed. Publish it, or rename its address, then run setup again.', 'abra'),
			'/' . $slug . '/',
			get_the_title($page),
			get_post_status_object($page->post_status)?->label ?? $page->post_status
		)];
	}

	$id = wp_insert_post([
		'post_title'  => $title,
		'post_name'   => $slug,
		'post_type'   => 'page',
		'post_status' => 'publish',
	], true);
	if (is_wp_error($id) || !$id) {
		return ['id' => 0, 'text' => sprintf(
			/* translators: %s: page title */
			__('Could not create the page “%s”.', 'abra'),
			$title
		)];
	}
	return ['id' => (int) $id, 'text' => sprintf(
		/* translators: %s: page title */
		__('Created the page “%s”.', 'abra'),
		$title
	)];
}

/**
 * Finds, restores or creates the private Design System page.
 *
 * Rule for an existing page at /abra-design-system/: it is treated as Abra's
 * own only if it carries Abra's marker meta (set on every page Abra creates)
 * or uses the design-system template (which is all older Abra versions set).
 * Abra's own page is made private again, whatever its status, because the
 * user ticked "Create Design System page", which is described as private.
 * Any other page with that address belongs to someone else: it is left
 * exactly as it is (status, template, content) and the step reports it.
 */
function abra_prepare_design_system_page(): array
{
	$slug  = 'abra-design-system';
	$owned = fn (WP_Post $p): bool => get_post_meta($p->ID, '_abra_design_system', true) === '1'
		|| get_post_meta($p->ID, '_wp_page_template', true) === 'design-system';

	$page = abra_find_page($slug);
	$note = '';
	if (!$page) {
		$trashed = abra_find_trashed_page($slug);
		if ($trashed && $owned($trashed)) {
			$page = abra_restore_trashed_page($trashed);
			$note = __('Restored the Design System page from the trash.', 'abra');
		}
	}

	if ($page && !$owned($page)) {
		return ['ok' => false, 'text' => sprintf(
			/* translators: 1: page address, 2: page title */
			__('A page at %1$s (“%2$s”) already exists and was not created by Abra, so it was left as it is. Rename its address or delete it, then run setup again.', 'abra'),
			'/' . $slug . '/',
			get_the_title($page)
		)];
	}

	if ($page) {
		if ($page->post_status !== 'private') {
			$updated = wp_update_post(['ID' => $page->ID, 'post_status' => 'private'], true);
			if (is_wp_error($updated)) {
				return ['ok' => false, 'text' => __('Could not make the Design System page private.', 'abra')];
			}
		}
		$id   = $page->ID;
		$note = $note ?: __('The private Design System page already existed.', 'abra');
	} else {
		$id = wp_insert_post([
			'post_title'  => __('Design System', 'abra'),
			'post_name'   => $slug,
			'post_type'   => 'page',
			'post_status' => 'private',
		], true);
		if (is_wp_error($id) || !$id) {
			return ['ok' => false, 'text' => __('Could not create the Design System page.', 'abra')];
		}
		$note = __('Created the private Design System page at /abra-design-system/.', 'abra');
	}

	update_post_meta((int) $id, '_wp_page_template', 'design-system');
	update_post_meta((int) $id, '_abra_design_system', '1');
	return ['ok' => true, 'text' => $note];
}

// Label of the setup page's "replace" checkbox. One checkbox covers both the
// front page and the posts page; the handler quotes the same label.
function abra_replace_pages_label(): string
{
	return __('Replace the current front page and posts page', 'abra');
}

// The published page the site currently uses for $option (page_on_front or
// page_for_posts), if it is not $wanted_id. Unpublished or missing targets are
// already broken, so replacing them needs no extra consent.
function abra_conflicting_page(string $option, int $wanted_id): ?WP_Post
{
	if ($option === 'page_on_front' && get_option('show_on_front') !== 'page') {
		return null;
	}
	$current = get_post((int) get_option($option));
	if (!$current || $current->post_type !== 'page' || $current->post_status !== 'publish' || $current->ID === $wanted_id) {
		return null;
	}
	return $current;
}

// ─────────────────────────────────────────────────────────────────────────────
// ACTIVATION, REINSTALL AND DELETION
// abra_setup_complete, abra_child_dismissed and the abra_setup_needed
// transient outlive the theme files. A theme's code is never loaded while
// WordPress deletes it (only inactive themes, which aren't the parent of the
// active theme, can be deleted), so the delete_theme hook below only runs if
// some other code path loads Abra. A reinstall is therefore also detected on
// activation: when Abra is switched away from, the inode and change time of
// its style.css are stored; if they differ when Abra is next activated from a
// non-Abra theme, its files were replaced (deleted and reinstalled, or updated
// while inactive) and setup is offered again.
// theme_mods_abra is WordPress's to manage and is left alone.
// ─────────────────────────────────────────────────────────────────────────────
function abra_forget_setup(): void
{
	delete_option('abra_setup_complete');
	delete_option('abra_child_dismissed');
	delete_option('abra_install_fingerprint');
	delete_transient('abra_setup_needed');
}

function abra_install_fingerprint(): string
{
	$file = dirname(__DIR__) . '/style.css';
	clearstatcache(true, $file);
	return file_exists($file) ? fileinode($file) . ':' . filectime($file) : '';
}

add_action('delete_theme', function ($stylesheet): void {
	if ($stylesheet === basename(dirname(__DIR__))) {
		abra_forget_setup();
	}
});

add_action('switch_theme', function ($new_name, $new_theme = null): void {
	if ($new_theme instanceof WP_Theme && $new_theme->get_template() === basename(dirname(__DIR__))) {
		return; // Switching between Abra and an Abra child theme.
	}
	update_option('abra_install_fingerprint', abra_install_fingerprint(), false);
}, 10, 2);

add_action('after_switch_theme', function ($old_name = '', $old_theme = null): void {
	$from_outside = !($old_theme instanceof WP_Theme) || $old_theme->get_template() !== basename(dirname(__DIR__));
	if ($from_outside) {
		$stored = get_option('abra_install_fingerprint');
		if (is_string($stored) && $stored !== '' && $stored !== abra_install_fingerprint()) {
			abra_forget_setup();
		}
		delete_option('abra_install_fingerprint');
	}

	if (get_option('abra_setup_complete')) {
		return;
	}
	set_transient('abra_setup_needed', true, DAY_IN_SECONDS);
}, 10, 2);

// ─────────────────────────────────────────────────────────────────────────────
// ADMIN NOTICE
// Shown on every admin page except the setup page itself, to users who can
// run setup, for one day after Abra is activated (the abra_setup_needed
// transient expires) or until setup completes, whichever comes first. While
// it shows, the child theme notice (lib/child-theme-generator.php) stays
// hidden, because the setup page offers the child theme too.
// ─────────────────────────────────────────────────────────────────────────────

function abra_setup_notice_due(): bool
{
	return !get_option('abra_setup_complete')
		&& get_transient('abra_setup_needed')
		&& current_user_can('manage_options');
}

add_action('admin_notices', function (): void {
	if (!abra_setup_notice_due()) {
		return;
	}
	if (get_current_screen()?->id === 'appearance_page_abra-setup') {
		return;
	}
	$setup_url = admin_url('themes.php?page=abra-setup');
	?>
	<div class="notice notice-info">
		<p>
			<?php esc_html_e('Abra is activated.', 'abra'); ?>
			<a href="<?php echo esc_url($setup_url); ?>" class="button button-primary" style="margin-left:8px;">
				<?php esc_html_e('Set up your project →', 'abra'); ?>
			</a>
		</p>
	</div>
	<?php
});

// ─────────────────────────────────────────────────────────────────────────────
// RESULT NOTICE
// Handlers store what happened for the current user; the next admin page
// shows it once. Each item: ['ok' => true|false|null, 'text' => string]
// (null = skipped).
// ─────────────────────────────────────────────────────────────────────────────

function abra_set_admin_result(bool $ok, string $title, array $items): void
{
	set_transient('abra_result_' . get_current_user_id(), ['ok' => $ok, 'title' => $title, 'items' => $items], 5 * MINUTE_IN_SECONDS);
}

add_action('admin_notices', function (): void {
	$key    = 'abra_result_' . get_current_user_id();
	$result = get_transient($key);
	if (!is_array($result)) {
		return;
	}
	delete_transient($key);
	$failed = array_filter($result['items'], fn (array $i): bool => $i['ok'] === false);
	$class  = $result['ok'] ? 'notice-success' : ($failed ? 'notice-error' : 'notice-warning');
	?>
	<div class="notice <?php echo esc_attr($class); ?> is-dismissible" id="abra-result-notice">
		<p><strong><?php echo esc_html($result['title']); ?></strong></p>
		<?php if ($result['items']): ?>
			<ul style="list-style:none;margin-left:0;">
				<?php foreach ($result['items'] as $item): ?>
					<?php // data-abra-ok is read by the tests (tests/wp-compat): "true", "false" or "NULL" (skipped). ?>
					<li data-abra-ok="<?php echo esc_attr($item['ok'] === true ? 'true' : ($item['ok'] === false ? 'false' : 'NULL')); ?>">
						<?php echo $item['ok'] === true ? '&#10003;' : ($item['ok'] === false ? '&#10007;' : '&#8211;'); ?>
						<?php echo esc_html($item['text']); ?>
					</li>
				<?php endforeach; ?>
			</ul>
		<?php endif; ?>
	</div>
	<?php
});

// ─────────────────────────────────────────────────────────────────────────────
// SETUP PAGE
// ─────────────────────────────────────────────────────────────────────────────

add_action('admin_menu', function (): void {
	add_theme_page(
		__('Set Up Abra', 'abra'),
		__('Set Up Abra', 'abra'),
		'manage_options',
		'abra-setup',
		'abra_render_setup_page'
	);
});

function abra_render_setup_page(): void
{
	if (!current_user_can('manage_options')) {
		return;
	}

	$acf_active      = class_exists('ACF');
	$can_install_acf = current_user_can('install_plugins');
	$acf_install_url = wp_nonce_url(
		admin_url('update.php?action=install-plugin&plugin=advanced-custom-fields'),
		'install-plugin_advanced-custom-fields'
	);
	$child_active = get_template() !== get_stylesheet();
	$can_child    = abra_user_can_create_child();

	$home          = abra_find_page('home');
	$blog          = abra_find_page('blog');
	$front_current = abra_conflicting_page('page_on_front', $home?->ID ?? 0);
	$posts_current = abra_conflicting_page('page_for_posts', $blog?->ID ?? 0);
	$permalinks    = (string) get_option('permalink_structure');
	?>
	<div class="wrap" style="max-width:640px;">
		<h1><?php esc_html_e('Set Up Abra', 'abra'); ?></h1>
		<p><?php esc_html_e('Choose what to set up. Everything here is optional — you can skip any step, and you can come back and run it again.', 'abra'); ?></p>

		<form method="post" action="<?php echo esc_url(admin_url('admin-post.php')); ?>">
			<?php wp_nonce_field('abra_setup', 'abra_setup_nonce'); ?>
			<input type="hidden" name="action" value="abra_setup">

			<?php // ── Section 1: ACF ───────────────────────────────────────── ?>
			<div style="border:1px solid #ddd;border-radius:4px;padding:20px 24px;margin-bottom:20px;">
				<h2 style="margin-top:0;"><?php esc_html_e('Advanced Custom Fields', 'abra'); ?></h2>
				<p><?php esc_html_e('The free ACF plugin lets you add custom fields to pages and posts — a hero image, a testimonial, a team member\'s role. Building your own custom blocks with ACF needs ACF PRO.', 'abra'); ?></p>
				<?php if ($acf_active): ?>
					<p style="color:#46b450;">&#10003; <?php esc_html_e('ACF is active.', 'abra'); ?></p>
				<?php elseif ($can_install_acf): ?>
					<a href="<?php echo esc_url($acf_install_url); ?>" class="button button-secondary">
						<?php esc_html_e('Install free ACF', 'abra'); ?>
					</a>
				<?php elseif (!wp_is_file_mod_allowed('abra_install_acf')): ?>
					<p style="color:#666;"><?php esc_html_e('Installing plugins is turned off on this site, so ACF has to be added by whoever manages the site\'s files.', 'abra'); ?></p>
				<?php else: ?>
					<p style="color:#666;"><?php esc_html_e('Your account can\'t install plugins on this site. Ask an administrator who can to install ACF.', 'abra'); ?></p>
				<?php endif; ?>
			</div>

			<?php // ── Section 2: Child theme ───────────────────────────────── ?>
			<div style="border:1px solid #ddd;border-radius:4px;padding:20px 24px;margin-bottom:20px;">
				<h2 style="margin-top:0;"><?php esc_html_e('Child theme', 'abra'); ?></h2>
				<?php if ($child_active): ?>
					<p style="color:#46b450;">&#10003; <?php esc_html_e('A child theme is already active.', 'abra'); ?></p>
				<?php elseif (!$can_child): ?>
					<p><?php esc_html_e('A child theme keeps your project files separate from Abra so future theme updates don\'t overwrite your work.', 'abra'); ?></p>
					<p style="color:#666;"><?php echo esc_html(abra_child_permission_message()); ?></p>
				<?php else: ?>
					<p><?php esc_html_e('A child theme keeps your project files separate from Abra so future theme updates don\'t overwrite your work. Any templates, template parts and Global Styles you have changed in the Site Editor are copied to it, so your site looks the same.', 'abra'); ?></p>
					<label style="display:flex;align-items:center;gap:8px;margin-bottom:12px;">
						<input type="checkbox" name="create_child" value="1" checked>
						<?php esc_html_e('Create a child theme for this project', 'abra'); ?>
					</label>
					<label>
						<?php esc_html_e('Project name', 'abra'); ?><br>
						<input
							type="text"
							name="child_theme_name"
							placeholder="<?php esc_attr_e('My Project', 'abra'); ?>"
							style="width:100%;max-width:320px;margin-top:4px;"
						>
					</label>
				<?php endif; ?>
			</div>

			<?php // ── Section 3: Starter pages ─────────────────────────────── ?>
			<div style="border:1px solid #ddd;border-radius:4px;padding:20px 24px;margin-bottom:24px;">
				<h2 style="margin-top:0;"><?php esc_html_e('Starter pages', 'abra'); ?></h2>

				<label style="display:flex;align-items:flex-start;gap:8px;margin-bottom:12px;">
					<input type="checkbox" name="create_pages" value="1" checked style="margin-top:3px;">
					<span>
						<?php esc_html_e('Create Home and Blog pages and use them as the front page and posts page', 'abra'); ?><br>
						<small style="color:#666;"><?php esc_html_e('Existing published pages at /home/ and /blog/ are used as they are.', 'abra'); ?></small>
					</span>
				</label>

				<?php if ($front_current || $posts_current): ?>
					<label style="display:flex;align-items:flex-start;gap:8px;margin:0 0 12px 24px;">
						<input type="checkbox" name="replace_front" value="1" style="margin-top:3px;">
						<span>
							<?php echo esc_html(abra_replace_pages_label()); ?><br>
							<small style="color:#666;">
								<?php
								$current = array_filter([
									$front_current ? sprintf(
										/* translators: %s: page title */
										__('Front page is now “%s”.', 'abra'),
										get_the_title($front_current)
									) : '',
									$posts_current ? sprintf(
										/* translators: %s: page title */
										__('Posts page is now “%s”.', 'abra'),
										get_the_title($posts_current)
									) : '',
								]);
								echo esc_html(implode(' ', $current) . ' ' . __('Leave this unticked to keep them.', 'abra'));
								?>
							</small>
						</span>
					</label>
				<?php endif; ?>

				<?php if ($permalinks === '/%postname%/'): ?>
					<p style="margin:0 0 12px;color:#46b450;">&#10003; <?php esc_html_e('Permalinks already use /%postname%/.', 'abra'); ?></p>
				<?php else: ?>
					<label style="display:flex;align-items:flex-start;gap:8px;margin-bottom:12px;">
						<input type="checkbox" name="set_permalinks" value="1" <?php checked($permalinks, ''); ?> style="margin-top:3px;">
						<span>
							<?php esc_html_e('Set the permalink structure to /%postname%/', 'abra'); ?><br>
							<small style="color:#666;">
								<?php
								if ($permalinks === '') {
									esc_html_e('Currently plain (?p=123) addresses.', 'abra');
								} else {
									echo esc_html(sprintf(
										/* translators: %s: current permalink structure */
										__('Currently %s. Changing it changes the address of every post and can break existing links.', 'abra'),
										$permalinks
									));
								}
								?>
							</small>
						</span>
					</label>
				<?php endif; ?>

				<label style="display:flex;align-items:flex-start;gap:8px;">
					<input type="checkbox" name="create_design_system" value="1" checked style="margin-top:3px;">
					<span>
						<?php esc_html_e('Create Design System page', 'abra'); ?><br>
						<small style="color:#666;"><?php esc_html_e('Private page at /abra-design-system/ — shows HTML elements at browser defaults.', 'abra'); ?></small>
					</span>
				</label>
			</div>

			<p>
				<button type="submit" class="button button-primary button-large">
					<?php esc_html_e('Set Up Abra', 'abra'); ?>
				</button>
				<a href="<?php echo esc_url(admin_url()); ?>" style="margin-left:12px;color:#666;">
					<?php esc_html_e('Skip for now', 'abra'); ?>
				</a>
			</p>
		</form>

		<p style="margin-top:24px;padding-top:24px;border-top:1px solid #eee;">
			<a href="https://www.figma.com/community/file/1669854326293587407" target="_blank" rel="noopener">
				<?php esc_html_e('Open the Abra Figma Kit →', 'abra'); ?>
			</a>
		</p>
	</div>
	<?php
}

// ─────────────────────────────────────────────────────────────────────────────
// FORM HANDLER
// Runs each ticked step, records what really happened, and only marks setup
// complete when every ticked step succeeded. Otherwise the user lands back on
// the setup page with a list of what worked and what didn't.
// ─────────────────────────────────────────────────────────────────────────────

add_action('admin_post_abra_setup', function (): void {
	if (!current_user_can('manage_options')) {
		wp_die(esc_html__('Sorry, you are not allowed to set up Abra.', 'abra'), '', ['response' => 403]);
	}
	check_admin_referer('abra_setup', 'abra_setup_nonce');
	if (sanitize_text_field(wp_unslash($_SERVER['REQUEST_METHOD'] ?? '')) !== 'POST') {
		wp_die(esc_html__('Please submit the setup form.', 'abra'), '', ['response' => 405]);
	}

	$ticked = fn (string $key): bool => !empty($_POST[$key]);
	$items  = [];
	$all_ok = true;
	$add    = function (?bool $ok, string $text) use (&$items, &$all_ok): void {
		$items[] = ['ok' => $ok, 'text' => $text];
		if ($ok !== true) {
			$all_ok = false;
		}
	};

	// Child theme
	if ($ticked('create_child')) {
		if (get_template() !== get_stylesheet()) {
			$add(true, __('A child theme is already active.', 'abra'));
		} else {
			// phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized -- sanitised by abra_sanitize_child_name() in abra_create_and_activate_child().
			$raw    = isset($_POST['child_theme_name']) && is_string($_POST['child_theme_name']) ? wp_unslash($_POST['child_theme_name']) : '';
			$result = abra_create_and_activate_child($raw);
			if (is_wp_error($result)) {
				$add(false, sprintf(
					/* translators: %s: reason */
					__('Child theme not created: %s', 'abra'),
					$result->get_error_message()
				));
			} else {
				$add(true, sprintf(
					/* translators: %s: child theme name */
					__('Created and activated the child theme “%s”.', 'abra'),
					$result['name']
				));
				$add(true, abra_describe_copied($result['copied']));
			}
		}
	}

	// Starter pages
	if ($ticked('create_pages')) {
		$home = abra_prepare_published_page(__('Home', 'abra'), 'home');
		$blog = abra_prepare_published_page(__('Blog', 'abra'), 'blog');
		$add($home['id'] ? true : false, $home['text']);
		$add($blog['id'] ? true : false, $blog['text']);

		$replace = $ticked('replace_front');
		$front   = $home['id'] ? abra_conflicting_page('page_on_front', $home['id']) : null;
		if ($home['id'] && $front && !$replace) {
			$add(null, sprintf(
				/* translators: 1: page title, 2: label of the "replace" checkbox */
				__('Kept “%1$s” as the front page. Tick “%2$s” to use Home instead.', 'abra'),
				get_the_title($front),
				abra_replace_pages_label()
			));
		} elseif ($home['id']) {
			update_option('show_on_front', 'page');
			update_option('page_on_front', $home['id']);
			$add(true, __('Home is the front page.', 'abra'));
		}

		$posts = $blog['id'] ? abra_conflicting_page('page_for_posts', $blog['id']) : null;
		if ($blog['id'] && $posts && !$replace) {
			$add(null, sprintf(
				/* translators: 1: page title, 2: label of the "replace" checkbox */
				__('Kept “%1$s” as the posts page. Tick “%2$s” to use Blog instead.', 'abra'),
				get_the_title($posts),
				abra_replace_pages_label()
			));
		} elseif ($blog['id'] && get_option('show_on_front') === 'page') {
			update_option('page_for_posts', $blog['id']);
			$add(true, __('Blog is the posts page.', 'abra'));
		} elseif ($blog['id']) {
			$add(null, __('Blog was not set as the posts page because the site does not use a static front page.', 'abra'));
		}
	}

	// Permalinks
	if ($ticked('set_permalinks')) {
		if (get_option('permalink_structure') !== '/%postname%/') {
			global $wp_rewrite;
			$wp_rewrite->set_permalink_structure('/%postname%/');
			flush_rewrite_rules();
		}
		$add(true, __('Permalinks use /%postname%/.', 'abra'));
	}

	// Design system page
	if ($ticked('create_design_system')) {
		$ds = abra_prepare_design_system_page();
		$add($ds['ok'], $ds['text']);
	}

	if ($all_ok) {
		delete_transient('abra_setup_needed');
		update_option('abra_setup_complete', true);
		abra_set_admin_result(true, __('Abra is set up. Happy building.', 'abra'), $items);
		wp_safe_redirect(admin_url('index.php?abra_setup=done'));
		exit;
	}

	abra_set_admin_result(false, __('Setup is not finished. Items marked ✗ or – were not done; fix them and run setup again.', 'abra'), $items);
	wp_safe_redirect(admin_url('themes.php?page=abra-setup&abra_setup=incomplete'));
	exit;
});

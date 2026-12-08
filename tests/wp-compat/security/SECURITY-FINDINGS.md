# Abra security / robustness review (WordPress 7.2, fixture on SQLite, php -S)

> **Status update:** findings F1–F10 below were reproduced against the original code and have since been fixed in `lib/setup.php` and `lib/child-theme-generator.php`; the `t*.js` suites now assert the fixed behaviour (see `run-all.sh`). The table is kept as the record of what was found.


Scope: `functions.php`, `lib/setup.php`, `lib/child-theme-generator.php`, `lib/js/dismiss-notice.js`, `patterns/example-hero.php`, `index.php`.
Method: line-by-line review + runtime tests (Playwright APIRequestContext + wp-cli) against `site.sh start 7.2`; PHPCS 3 + WPCS 3.
Re-run: `tests/wp-compat/security/run-all.sh <workdir> [port]`. Raw outputs: `results-*.txt|json`. Test files: `lib.js`, `t1`..`t7`, `summarize.js`.

## Source / sink inventory

| Entry point | Reachable by | Checks | Sinks |
|---|---|---|---|
| `admin_post_abra_setup` (setup.php:196) | any logged-in user can hit admin-post.php; **no `nopriv`** | `manage_options` then `check_admin_referer('abra_setup')` (dies on failure) | `abra_generate_child` (mkdir/file_put_contents/copy), `switch_theme`, `wp_insert_post`/`wp_update_post`, `update_option` x5, `set_permalink_structure`, `flush_rewrite_rules`, `update_post_meta`, `wp_redirect` (constant admin URL) |
| `admin_post_abra_create_child` (child-theme-generator.php:60) | any logged-in user | nonce first, then `switch_themes` | same generator + `switch_theme`, `wp_safe_redirect` |
| `admin_post_abra_dismiss_child` (:50) | any logged-in user | nonce only, **no capability check** | `update_option('abra_child_dismissed')` (site-global) |
| `admin_menu` page `abra-setup` (setup.php:92) | `manage_options` (menu + render re-check) | yes | static HTML, no user data reflected |
| `admin_notices` x3 | notice 1 `manage_options`; notice 2 (`abra_setup=done`) all; **child-generator notice: all roles** | n/a | `$_GET['abra_setup']` only compared with `'done'`, never echoed; `get_current_screen()?->` null-safe |
| `lib/js/dismiss-notice.js` | not enqueued anywhere; `wp_dismiss_notice` AJAX action and `window.wp_dismiss_notice` do not exist | n/a | dead code (anon + admin POST to admin-ajax returns `0`/400) |
| REST / AJAX / `nopriv` | none registered by the theme | n/a | n/a |
| Input -> name: `sanitize_text_field(wp_unslash())` -> `sanitize_title()` slug | | | slug ends up in a path (`dirname(parent)/slug`), in `str_replace` over copied pattern files, and in `switch_theme()`; name ends up in `style.css`, `CLAUDE.md`, `DESIGN.md` via double-quoted PHP strings (values are not re-interpreted) |
| Generated PHP | `functions.php` is a NOWDOC (`<<<'PHP'`), no interpolation; `theme.json` via `json_encode`; reference JSON is a NOWDOC; patterns copied from parent with slug substitution | | no user value reaches a `.php` file except the slug in pattern files, and `sanitize_title` limits it to `[a-z0-9%_-]` |

## Findings

Severity scale: High = site outage / privilege boundary; Medium = wrong data/state or silent destructive overwrite; Low = hardening; Info = no action required.
"Confirmed" = reproduced on WP 7.2 fixture. "Code" = code-level argument only.

| # | Sev | Where | Evidence | Status |
|---|---|---|---|---|
| F1 | **High** | child-theme-generator.php:89-160 (return value), :81, setup.php:208 | Generator never checks `wp_mkdir_p`/`file_put_contents`/`copy` results and always returns `true`; callers then `switch_theme($slug)` to a directory that does not exist (or is a plain file). Repro: `chattr +i wp-content/themes` (simulates read-only FS even as root; t5), or a regular file named `blocker` in themes/, then POST `abra_create_child` or `abra_setup` (create_child, name "RO Proj"/"Blocker"). Result: `stylesheet=template=ro-proj`, **front end returns HTTP 200 with a 0-byte body** (t5b) until an admin loads wp-admin, where core prints "The active theme is broken. Reverting to the default theme" and silently switches to another theme (Abra is deactivated). With display_errors on the response is 200 + warnings; with it off it is a normal 302 = apparent success. | Confirmed |
| F2 | **Medium** | setup.php:196-236 | The handler sets `abra_setup_complete` and redirects to "Abra is set up. Happy building." unconditionally. Child-theme failures are swallowed: `WP_Error` (name collides with `abra`, `ipsum`, any theme dir, or slug sanitises to empty: `..`, `.`, `-`, `!!!`, `<?php ...?>`, `%2e%2e`, spaces) is ignored and the success notice still shows, the setup nag is cleared and the setup page can never be reused to retry from the notice. Same for the 0-slug case (message in create_child handler is the confusing "A theme folder named '' already exists"). t2 `setup` mode shows `created=[]` and 302 `abra_setup=done` for 12 of 45 inputs. | Confirmed |
| F3 | **Medium** | child-theme-generator.php:63, setup.php:197 | Capability is wrong for what is done. Writing a theme directory is an `install_themes` operation (and `DISALLOW_FILE_MODS` forbids it). Setup handler only needs `manage_options`; create-child handler needs `switch_themes`. Multisite repro (t6, w2 fixture, Network-enabled Abra, non-super-admin administrator of the main site: `manage_options=true switch_themes=true install_themes=false`): POST `abra_create_child` -> 302, new dir `wp-content/themes/squatted-by-site-admin` created in the *network-shared* themes dir and **activated although not network-enabled** (`theme list`: enabled=no, status=active). `theme-install.php` is 500 for the same user. With `DISALLOW_FILE_MODS=true` (single site) both handlers still write the theme and switch to it (t5 D/D2), and the setup page still offers the ACF install link. Generated content is static (no RCE), but it is a file-write + theme-switch that core denies to this user. | Confirmed |
| F4 | Medium | setup.php:204-214 | `create_pages` (checked by default) overwrites existing site config without looking: `permalink_structure` `/%year%/%monthnum%/%postname%/` -> `/%postname%/` (breaks inbound URLs), `page_on_front` of an existing front page replaced (t7). It is disclosed in the form text and needs a POST, so consent exists, but the box is pre-checked and nothing warns that settings already exist. `blog_public` is never touched (good). | Confirmed |
| F5 | Medium | setup.php:12-17 (`get_page_by_path`) | `get_page_by_path()` returns pages in **any** status including draft/trash, so the `trash` branch (:19-23) is dead code and a draft or trashed `home`/`blog` page is returned as-is and wired as front/posts page: with an existing draft "home", `/` returns **404** to visitors; a trashed `blog` stays in trash and is set as `page_for_posts` (t7). Same helper keeps an already-*published* `abra-design-system` page public (an editor can pre-create it; t7: status stays `publish`, template forced, anon 200). | Confirmed |
| F6 | Low | child-theme-generator.php:50-55 and :14-45 | Dismiss handler has no capability check and the "create child" notice/form (with a valid nonce) is rendered on the dashboard/themes screen for **every role** (subscriber, author, editor; t1). Any subscriber can set the site-global `abra_child_dismissed` for admins (verified: 302, option=1). Rejected attempts to create a theme are `wp_die` 500. | Confirmed |
| F7 | Low | child-theme-generator.php:94-100, 104-108 | Slug is only checked with `is_dir`; no check against wp.org theme slugs. A project named e.g. "Twenty Twenty Six" creates `twentytwentysix/`, which core's update check can later offer to overwrite with the wp.org theme (user work lost). Also `is_dir` + create is not atomic (3 parallel identical submits all returned 302; same content, no corruption; t7). | Code |
| F8 | Low | child-theme-generator.php:195 | `Theme Name:` is the raw sanitized name: `a */ b` and `a ?> b` are truncated by WP's header parser to `a`; `<?php x` is stored HTML-escaped; U+2028 passes through. Header parses cleanly for all 45 inputs (`wp_get_theme()->errors()` null, parent=abra). Cosmetic only. | Confirmed |
| F9 | Low | child-theme-generator.php:116,150,183,209 | Direct `file_put_contents`/`file_get_contents`/`json_encode` instead of WP_Filesystem/`wp_json_encode` (PHPCS warnings). On hosts with `FS_METHOD=ftpext/ssh2` the web user cannot write, which feeds F1. Permissions are fine on a 022 umask (dirs 755, files 644, no symlinks created). | Confirmed |
| F10 | Low | setup.php:234 | `wp_redirect()` with constant `admin_url()` (PHPCS warning); not exploitable. `wp_safe_redirect` would be conventional. | Confirmed |
| F11 | Info | setup.php:72 | `$_GET['abra_setup']` is only compared to `'done'` (PHPCS flags missing unslash/sanitise; false positive, not output). | Confirmed |
| F12 | Info | lib/js/dismiss-notice.js | Dead file: not enqueued, no `wp_dismiss_notice` action. Remove or wire up; if wired, the AJAX handler needs a nonce and a capability check. | Confirmed |
| F13 | Info | setup.php:196-199 | Handler uses a state-changing GET path too: `GET admin-post.php?action=abra_setup&abra_setup_nonce=<valid>` is accepted (302) but all inputs read from `$_POST`, so it only marks setup complete. Nonce-protected; no CSRF without the nonce (403). | Confirmed |
| F14 | Info | child-theme-generator.php:195 + slug | Non-ASCII names give percent-encoded folder names (`%e4%b8%ad...`, `%f0%9f%9a%80-launch`); themes still load and render. Names > 200 chars are truncated by `sanitize_title` to 200, so no NAME_MAX failure. | Confirmed |

## Things that passed (all runtime-confirmed unless noted)

- No `nopriv`, no REST route, no AJAX handler; anonymous POST to both handlers = 400. Subscriber/author/editor: setup page 403, setup handler with admin's nonce 500 (wp_die), no write.
- Missing / wrong-action / junk nonce: 403 for both handlers, themes dir unchanged. Cross-origin POST (Origin/Referer evil.example) without nonce 403; with a valid nonce it passes (nonces are the only CSRF defence, which is standard and a cross-origin page cannot read the nonce).
- Path traversal: `../../x` -> slug `x`; `..`, `.`, `-`, `a/b` -> `a-b`, `a\b..\..\c` -> `ab-c`, NUL (raw and `%00`) stripped, `%2e%2e` -> empty. Across 45 inputs x 2 handlers, **no file anywhere outside `wp-content/themes/<slug>/`** was created or modified (find -newer on the whole work dir; no symlinks created).
- Code injection: `<?php`, `?>`, `*/`, `PHP`/`JSON`/`EOT`, `'; system('id'); //`, `{$_GET[a]} ${x}`, `$(id)` all produce a child with `php -l` clean `functions.php` + patterns, `theme.json` that parses, and the front page renders with no PHP messages and no command output. (The literal text `system('id')` appears only in style.css/CLAUDE.md/DESIGN.md as data.) Newline/CRLF/U+2028 header-injection attempts (`X\nTemplate: twentytwentyfive`) are flattened to one line by `sanitize_text_field`; `Template:` stays `abra`.
- Slug collisions: `abra`, `Abra`, `twentytwentyfive`, `ipsum` (existing) -> WP_Error, nothing written/overwritten, active theme unchanged. Empty name: no-op.
- Generated child activates and renders on 7.2: front, /blog/, design-system, themes.php, site-editor.php, dashboard, setup page (setup page then reports "child theme already active"); `is_block_theme()` true, parent=abra.
- All 8 checkbox combinations x run twice (t3): each checkbox does only its own action; second run is idempotent (same page IDs, no duplicate pages/themes); `blog_public` never changed.
- Design System page is created `private` with template `design-system`. Anon/subscriber: 404 on `/abra-design-system/`, `?p=`, `?page_id=`; REST `/wp/v2/pages/<id>` 401, list/slug/search return `[]`; `/wp/v2/search` `[]`; WP sitemap provider (checked in-process with blog_public=1; `php -S` cannot serve `wp-sitemap.xml` itself) omits it; main/page/comments feeds contain no title; oEmbed 404. Only editor/admin (core `read_private_pages`) can view it. Page has no `noindex` meta, which is fine while private; becomes indexable if someone publishes it (see F5).
- Setup page: `blog_public` untouched; permalinks/front page only changed on a POST with the pages box checked (but see F4).

## Static checks

- `phpcs --standard=WordPress --sniffs=WordPress.Security.*,WordPress.WP.Capabilities,WordPress.WP.AlternativeFunctions,...` (WPCS 3, installed via composer from packagist): 0 EscapeOutput, 0 NonceVerification errors on handlers; only F9/F10/F11 warnings, see `results-phpcs-security.txt`. PHPCompatibilityWP 8.0-: clean.
- Not run: Theme Check / Plugin Check (plugin-check targets plugins; theme-check is unmaintained) - zips are downloadable but I did not run them.

## Suggested fixes (not applied)

1. (F1) In `abra_generate_child`, check every `wp_mkdir_p`, `file_put_contents`, `copy` result (use a small `$write` closure that returns a `WP_Error` on false), on first failure `rmdir`-recursively the partial `$child_dir`, and return the `WP_Error`. In both callers only call `switch_theme()` after `is_wp_error()` is false **and** `wp_get_theme($slug)->exists()`.
2. (F2) In `admin_post_abra_setup`, collect failures; on a child error redirect to the setup page with an error notice and do not call `update_option('abra_setup_complete')` for the child step (or at least show a warning notice). Reject empty `$slug` with a clear message ("Use letters or numbers in the project name") before calling the generator.
3. (F3) Replace the capability tests with `current_user_can('install_themes') && current_user_can('switch_themes') && wp_is_file_mod_allowed('abra_generate_child')` in both handlers, and hide the child-theme section/notice when false. Hide the ACF install button unless `current_user_can('install_plugins')` and file mods allowed.
4. (F4) Default `create_pages` unchecked when `permalink_structure` is non-empty or `page_on_front` is set, and list what will be overwritten ("currently /%year%/%postname%/"), or only set the permalink structure if it is empty (plain).
5. (F5) In `abra_get_or_create_page`, use a `get_posts` lookup with explicit `post_status => [publish, draft, pending, private, future, trash]`; if the found page is not `publish` (or `private` for the design system) call `wp_update_post` to set the requested status; for the design system always force `private`.
6. (F6) Add `current_user_can('manage_options')` (or `switch_themes`) in `abra_dismiss_child` and to the child-theme notice before rendering it; store dismissal per-user with `update_user_meta` if per-admin behaviour is wanted.
7. (F7) Warn/refuse when `wp_get_themes()` or the wp.org theme API knows the slug, or append a suffix; create with `mkdir()` (atomic) instead of `is_dir` then `wp_mkdir_p`.
8. (F9/F10/F12) Use `wp_json_encode`, `wp_safe_redirect`, and delete or wire (with nonce+cap) `dismiss-notice.js`.

## What I could not verify

- Real read-only filesystem via a non-root PHP user (the sandbox runs as root; `chattr +i` was used to emulate EROFS/EPERM) and FTP/SSH `FS_METHOD` hosts.
- Behaviour with `display_errors=off` was reasoned from the 200-vs-302 difference, not run (fixture sets WP_DEBUG_DISPLAY true); the blank front end (F1) was observed with display on, since the warnings are emitted in the admin request, not the front request.
- Windows/macOS case-insensitive filesystem slug collisions (`Abra` vs `abra` handled by `sanitize_title` lowercase; reserved names such as `CON` were created fine on ext4).
- Sitemaps over HTTP (php -S 404s `*.xml`), checked via the provider API instead; Apache/nginx rules; object-cache/transient behaviour beyond `abra_setup_needed` (set on `after_switch_theme`, 1 day, deleted by the handler; only read by users with `manage_options`).
- Network-admin (`/wp-admin/network/themes.php`) interplay beyond F3; subdomain multisite.
- WordPress.org Theme Check / Plugin Check results.

## Verdict

No injection, traversal, CSRF, or unauthenticated/low-privilege write path was found: the name-to-file pipeline is safe for every hostile input tried, the Design System page is genuinely private, and nothing outside `wp-content/themes/<slug>/` is touched. It is **not ready to ship as-is** on robustness grounds: F1 (a failed write still switches the active theme to a non-existent one and blanks the public site) and F2 (success is reported and setup marked complete regardless) are real failure-mode bugs, F3 is a privilege-boundary gap on multisite / `DISALLOW_FILE_MODS` sites, and F4/F5 can change an existing site's permalinks/front page or point it at a draft/trashed page. Fix F1-F5 (all small, local changes); the rest is hardening.

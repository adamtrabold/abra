=== Abra ===

Contributors: adamtrabold
Donate link:
Tags: blog, one-column, custom-logo, custom-menu, editor-style, featured-images, full-site-editing, block-patterns, wide-blocks
Requires at least: 6.7
Tested up to: 7.2
Requires PHP: 8.0
License: GNU General Public License v2 or later
License URI: http://www.gnu.org/licenses/gpl-2.0.html

A minimal WordPress block theme starter. Zero styles, zero opinions. Your foundation.

== Description ==

Abra is a minimal WordPress block theme starter for the Gutenberg era. It ships with zero design opinions — no colors, no typography presets, no spacing defaults — so you start from a genuinely clean slate rather than overriding someone else's choices.

Every WordPress default design decision has been explicitly reset. Andy Bell's Modern CSS Reset smooths a few browser defaults (box sizing, bottom margins, line heights, responsive media); everything else is the browser's own rendering. What remains is a structural scaffold: the minimum set of templates, template parts, and patterns needed to build a custom site without fighting the theme.

Features:
* Full site editing (FSE) ready
* Zero default styles — complete design freedom
* Minimal template set: index, single, page, archive, search, 404
* Optional private Design System page at /abra-design-system (created by the setup page) showing HTML elements at browser defaults
* Child theme generator — create a child theme in one click from the setup page or the dashboard
* Clean token architecture via theme.json

== Installation ==

1. Download the theme zip.
2. In your WordPress admin, go to Appearance → Themes → Add New → Upload Theme.
3. Upload the zip and click Install Now.
4. Activate the theme.
5. After activation, a notice links to the setup page. It can create starter pages, set the permalink structure, install the free ACF plugin and create a child theme. Nothing is changed unless you tick it.

== Frequently Asked Questions ==

= Why are there no styles? =

Abra is a starter theme, not a finished design. The goal is to give you a clean foundation with no defaults to override. Add your own styles via theme.json tokens and CSS: in a child theme's theme.json and assets/css/ if you use one, otherwise in Abra's.

= Does Abra require ACF? =

No. ACF (Advanced Custom Fields) is an optional recommended plugin. Abra works without it.

= How do I create a child theme? =

After activating Abra, open the setup page (Appearance → Set Up Abra, or the link in the notice); it has a child theme step. After setup, a notice on the Dashboard and Themes screens offers the same. Enter your project name and click Create Child Theme — Abra generates a ready-to-edit child theme and activates it automatically.

= Where do I put my styles? =

With a child theme active, in the child: site-wide CSS in its assets/css/global.css, block-specific CSS in its assets/css/blocks.css. Both load after Abra's CSS and before Global Styles, on the front end and in the editor, so a rule there with the same selector as Abra's wins. Don't edit Abra's files while a child is active: an Abra update replaces them. Without a child theme, use Abra's own assets/css/global.css and assets/css/blocks.css. Tokens (colours, font sizes, spacing) go in theme.json.

== Developer Tools ==

The git repository (https://github.com/adamtrabold/abra) has development files that are left out of the theme zip:

* `_dev/claude/commands/`: the `/abra-build` and `/abra-review` Claude Code slash commands. Claude Code reads commands from `.claude/commands/` in the folder you open it in, so copy them there: `mkdir -p .claude/commands && cp _dev/claude/commands/*.md .claude/commands/`
* `tests/wp-compat/`: compatibility tests against real WordPress installs. See `tests/wp-compat/README.md`.

== Screenshots ==

1. The Abra logo, displayed in the WordPress admin theme browser.

== Changelog ==

= 1.0.0 =
* Initial release.

== Privacy Policy ==

Abra does not collect any user data.

== Resources ==

* Andy Bell's Modern CSS Reset, Copyright Andy Bell, MIT License, https://andy-bell.co.uk/a-more-modern-css-reset/

* Abra Logo, Copyright 2026 Adam Trabold, GPL v2 or later

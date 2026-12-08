# Abra WordPress-compatibility tests

Every suite builds its WordPress sites with `site.sh` (WordPress on SQLite, `php -S`; no MySQL, no Docker). The
seeded fixture (pages, posts, menus, credentials `admin`/`admin`) is described in [FIXTURE.md](FIXTURE.md).

## Setup

- **All suites:** `php` 8.0+ with `pdo_sqlite`, `curl`, `unzip`, network access to wordpress.org and
  raw.githubusercontent.com. Downloads are cached in `~/.cache/abra-wp-compat` (`WPC_CACHE=off` to disable).
- **Browser suites** (marked *Playwright* below): one install for all of them, in this folder:
  ```
  cd tests/wp-compat && npm ci && npx playwright install chromium
  ```
  `package.json` pins Playwright (and axe-core, pixelmatch, pngjs). Every script loads Playwright through
  `playwright.cjs`, which tries this folder's `node_modules` first, then a preinstalled copy (`NODE_PATH`,
  `/opt/node-tools/node_modules`, `npm root -g`). In a sandbox with Playwright and Chromium preinstalled, skip the
  install; only the a11y suite needs `npm ci` there (for axe-core). CI always runs `npm ci` and installs the pinned
  version's Chromium (`.github/actions/browser-suite`).
- **schema.sh:** `python3` with `jsonschema` (`pip install jsonschema`).
- **phpcs:** `composer global require wp-coding-standards/wpcs:^3 phpcompatibility/phpcompatibility-wp:^2.1`, then
  `phpcs` in the theme root (rules: `phpcs.xml.dist`).

## Suites

Run commands from the repository root. `<wd>` is a work directory the suite wipes and fills; use a temp dir.

| Suite | Command | Port(s) | Needs | CI | What it proves |
|---|---|---|---|---|---|
| Smoke checks | `tests/wp-compat/run.sh 7.2` (`PORT`, `WORKDIR` env) | 8099 | php | yes, every WP/PHP in the matrix | Theme loads without errors; `check.php`: theme.json zero-defaults hold, every template and part resolves, patterns register, Abra's stylesheets enqueue and no decorative `wp-block-*-theme` sheet does, the child generator works; key URLs render with no PHP notices. |
| theme.json schema | `tests/wp-compat/schema.sh 7.2 [port] [<wd>]` | 8098 | php, python3 + jsonschema | yes (`schema`) | `theme.json`, and the `theme.json` and `theme-json-reference.json` a generated child gets, validate against the WP 7.2 schema (Gutenberg `wp/7.2` branch). |
| phpcs | `phpcs` | – | phpcs + WPCS | yes (`lint`) | Escaping, nonces, input sanitising, i18n text domain, `abra` prefixing, PHP 8.0+ compatibility. Errors fail; warnings are shown. |
| Neutrality | `node visual/neutrality.mjs --versions 7.2 --out <wd>` | 8111 | Playwright | yes | No WordPress CSS styles the page beyond the browser defaults and `global.css`, except the rules in `visual/neutrality-allowlist.json` (each with its reason). |
| Admin edits | `node visual/edits.mjs --versions 7.2 --out <wd>` | 8112 | Playwright | yes | Global Styles, per-block settings, template and template-part edits show on the front end and in the post editor and Site Editor canvases; front end and editor agree on Abra's baseline (e.g. nav submenus); CSS in a generated child theme's `assets/css/` applies in all three places. A control run without Abra's CSS tells Abra's failures from WordPress's. |
| Visual regression | `node visual/visual.mjs --versions 7.1.5,7.2 --out <wd>` | 8101 | Playwright | no | Screenshots and computed styles of every fixture page match between two WordPress versions (pixel diff). |
| Editor | `tests/wp-compat/editor/run.sh <wd> [base=8121]` | 8121–8125 | Playwright | no | The block editor and Site Editor offer none of WordPress's default palette, sizes, shadows etc.; the 7.2 text-shadow UI is hidden by the opt-out (checked against a scratch theme without it); the setup page works on an unseeded install. 7.2 and 7.1. |
| Deprecation audit | `tests/wp-compat/audit/run_audit.sh <wd>` | 8131–8134 | php, python3 | no | No deprecation notices or `_doing_it_wrong` calls on a seeded site and a fresh install + setup, on 7.2 and 7.1 (collector mu-plugin). Also: `audit/deprecations_static.py`, `audit/probe.js`, `audit/leaks.js`, `audit/validate_theme_json.py` (schema report and key diff across versions). |
| a11y / runtime | `tests/wp-compat/a11y/run.sh 7.2 8141 <wd> [outdir]` | 8141 | Playwright, axe-core (`npm ci`) | no | axe-core, headings/landmarks, keyboard navigation and focus, submenus inside the viewport, console/network health, RTL, reduced motion, forced colours, print. See `a11y/README.md`. |
| Upgrade | `tests/wp-compat/upgrade/upgrade.sh 8151 <wd> [from=7.1.5] [to=7.2]` | 8151 | Playwright, python3 | no | Customisations (Site Editor, Global Styles, child theme) survive an in-place core update, pixel-compared. |
| Child copy | `tests/wp-compat/upgrade/child-copy.sh 8152 <wd> [ver=7.2]` | 8152 | Playwright | no | Creating a child copies the parent's Site Editor templates, parts, Global Styles and Additional CSS. |
| Multisite | `tests/wp-compat/upgrade/multisite.sh 8153 <wd> [ver=7.2]` | 8153 | Playwright | no | Setup and child creation on multisite; a site admin cannot create themes. |
| Lifecycle | `site.sh start 7.2 8154 <wd>`, then `tests/wp-compat/upgrade/lifecycle.sh 8154 <wd>` | 8154 | Playwright | no | Setup state across deactivate/reactivate, delete and reinstall; setup page edge cases. |
| Plugins | `site.sh start 7.2 8155 <wd>`, then `tests/wp-compat/upgrade/plugins.sh 8155 <wd>` | 8155 | Playwright | no | Abra alongside common plugins. |
| Security | `tests/wp-compat/security/run-all.sh <wd> [port=8161] [ver=7.2]` | 8161 | Playwright | no | Setup and child-creation handlers: capabilities, nonces, hostile theme names, failure handling, consent. Findings: `security/SECURITY-FINDINGS.md`. |

Default ports never overlap, so any suites can run at the same time. 8100 is free for a hand-started dev site
(`site.sh start 7.2 8100 <wd>`).

## CI

`.github/workflows/wp-compat.yml`: `lint` (PHP syntax, JSON, phpcs), `schema`, `wp-compat` (smoke checks on the
WP/PHP matrix), `neutrality` and `edits`. The two browser jobs share `.github/actions/browser-suite`.

# Abra WP-compat fixture site

```
tests/wp-compat/site.sh start [--no-seed] <wp-version> <port> <workdir>   # e.g. start 7.2 8100 /tmp/x/fixture72
tests/wp-compat/site.sh serve <port> <workdir>                             # restart php -S on an existing install
tests/wp-compat/site.sh stop <workdir>
```

`start` wipes `<workdir>`, installs WordPress (SQLite, `php -S`), copies in and activates the theme (without what
`.gitattributes` export-ignores, so the site gets what the theme zip ships), runs `seed.php`, and returns when the
site answers (about 7 s; downloads are cached in `~/.cache/abra-wp-compat`, see `lib.sh`). `--no-seed` skips
`seed.php`: a plain install with the setup prompt still pending, used by `run.sh`, `schema.sh`, `audit/fresh.sh` and
the editor suite's setup test. `PHP_CLI_SERVER_WORKERS=4` gives `php -S` parallel workers (the editors need them).
The PID is in `<workdir>/server.pid`; logs are `install.log`, `seed.log`, `server.log`. Base URL is
`http://localhost:<port>/`. Which suite uses which port: README.md.

## Credentials

- Login: `http://localhost:<port>/wp-login.php`, user `admin`, password `admin`
- Site Editor: `/wp-admin/site-editor.php`

## Settings (deterministic)

Pretty permalinks ON (`/%postname%/`), timezone UTC, 5 posts per page, avatars off (no gravatar), comments closed
except on one post, cron and auto-updates disabled, `blog_public` 0. Default Hello World, Sample Page and the
Privacy Policy draft are deleted. All dates are fixed in 2026-01; images are local SVGs in
`wp-content/uploads/abra-fixtures/`. Two fresh installs on the same port produce byte-identical HTML.

## URLs to screenshot (`<B>` = base URL)

| URL | Expect | What it covers |
|---|---|---|
| `<B>/` | 200 | Front page "Home" (page template, query loop of 3 posts, buttons) |
| `<B>/blog/` | 200 | Posts page (index template), 5 posts |
| `<B>/blog/page/2/`, `/blog/page/3/` | 200 | Paged archive (12 posts, 5 per page) |
| `<B>/kitchen-sink/` | 200 | Page with every common core block (h1-h6, lists, quote, pullquote, tables, code, preformatted, verse, buttons, columns, 4 group layouts, cover, image, gallery, separators, spacer, details, media-text, search, query loop, navigation) |
| `<B>/fixture-post-01/` | 200 | Single post with featured image (posts 01-03 have one), prev/next links |
| `<B>/fixture-comments/` | 200 | Single post with comments open and 2 approved comments (one threaded reply) |
| `<B>/about/` | 200 | Plain page; `/team/`, `/careers/`, `/services/`, `/contact/` are similar stubs |
| `<B>/category/news/`, `<B>/tag/alpha/`, `<B>/author/admin/`, `<B>/2026/01/` | 200 | Archive template |
| `<B>/?s=fixture` | 200 | Search results |
| `<B>/?s=zzzznomatch` | 200 | Search with no results |
| `<B>/abra-design-system/` | 200 when logged in as admin, 404 otherwise | Private page, `design-system` template |
| `<B>/nonexistent-url/` (also `<B>/?p=99999`) | 404 | 404 template |

Posts: `fixture-post-01` to `fixture-post-11` (2026-01-01..11) and `fixture-comments` (2026-01-12).
Categories `news`/`notes`, tags `fixture`/`alpha`/`beta`.

## Navigation

`wp_navigation` post "Primary navigation" (slug `primary-navigation`), which the header's `core/navigation`
falls back to: Home, Blog, About (Team, Company (Careers, Contact)), Services (Design, Development).
Submenus open on hover (`open-on-hover-click`), so a screenshot of the submenu colours needs `page.hover()`
on "About" and then on "Company". The kitchen-sink page has a second copy of the same menu.

## Logging in from Playwright

```js
await page.goto(`${B}/wp-login.php`);
await page.fill('#user_login', 'admin'); await page.fill('#user_pass', 'admin');
await Promise.all([page.waitForNavigation(), page.click('#wp-submit')]);
// then: await page.goto(`${B}/abra-design-system/`)
```

// Abra admin-edit regression test: do edits made in WordPress admin actually show?
//
//   node edits.mjs --versions 7.2 --out /tmp/edits [--port 8112] [--no-control] [--keep-running]
//
// For each WordPress version it boots the seeded fixture site (../site.sh), then turns the site's copy of Abra
// (never the repo) into a "designer has started" scenario: a small palette, two font sizes, a font family, a spacing
// size, and the controls a designer would switch on (text/background/link colour, font size, padding, borders).
// Then, logged in as admin, it makes edits through the editors' own data layer (the same store actions and REST
// saves the panels use; clicking every panel is too slow and brittle for CI):
//   - Global Styles: root text colour, font family and font size; link, heading and button element colours;
//     block styles for Button, Quote, Pullquote, Table, Cover, Navigation, Search, Code and List.
//   - A post whose blocks carry per-block settings (colour, font size, padding, border) on blocks blocks.css touches.
//   - A template edit (single: Post Title colour and size) and a template-part edit (footer: Site Title colour).
// Each edit is asserted three ways: it saved (read back over REST), the front end's computed style shows it, and the
// editor canvas (post editor iframe; Site Editor iframe for the template checks) shows the same value.
// Abra's own baseline is checked the same way (front end and editor must agree), e.g. the navigation submenu reset.
// Unless --no-control is given, it then empties Abra's CSS in the site copy (blocks.css, global.css, editor.css) and
// measures again: the "control" tells whether a failure is Abra's (passes without Abra's CSS) or WordPress's own
// (fails either way).
// Last, the child-theme path designers are told to use: it generates a child with abra_generate_child() (as the
// setup page does), activates it, adds rules to the child's assets/css/blocks.css and global.css, and asserts they
// apply on the front end, in the post editor canvas and in the Site Editor canvas (where = child / child-tpl).
// Exit 1 if any edit fails because of Abra or fails to save, unless it is listed in KNOWN below (reported, with the
// reason, but not failing). Failures WordPress itself causes are reported but don't fail the run. 2 = usage/infra.
// Runtime: about a minute per version once WordPress is downloaded.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const SITE_SH = path.resolve(HERE, '..', 'site.sh');
const THEME_JSON = path.resolve(HERE, '..', '..', '..', 'theme.json');
const die = (m) => { console.error(m); process.exit(2); };
const argv = process.argv.slice(2); const opt = { port: '8112' }; const flags = new Set();
for (let i = 0; i < argv.length; i++) { const k = argv[i].slice(2); if (['no-control', 'keep-running'].includes(k)) flags.add(k); else opt[k] = argv[++i]; }
if (!opt.versions || !opt.out) die('usage: node edits.mjs --versions 7.2 --out <dir> [--port 8112] [--no-control] [--keep-running]');
const OUT = path.resolve(opt.out); const PORT = Number(opt.port); const BASE = `http://localhost:${PORT}`;
const versions = opt.versions.split(',').map(s => s.trim());
const loadPlaywright = () => require('../playwright.cjs'); // the shared resolver (README.md: Playwright)
const { chromium } = loadPlaywright();
const sh = (...a) => execFileSync(a[0], a.slice(1), { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });

// ── Scenario: what a designer adds to theme.json on day one ──────────────────────────────────────────────────────
const PALETTE = { ink: '#1a1a1a', paper: '#fdfaf3', accent: '#b8312f', sky: '#2b6cb0' };
const RGB = Object.fromEntries(Object.entries(PALETTE).map(([k, h]) => [k, `rgb(${parseInt(h.slice(1, 3), 16)}, ${parseInt(h.slice(3, 5), 16)}, ${parseInt(h.slice(5, 7), 16)})`]));
function scenarioThemeJson() {
	const t = JSON.parse(fs.readFileSync(THEME_JSON, 'utf8'));
	const s = t.settings;
	s.color = { ...s.color, text: true, background: true, link: true, heading: true, button: true, palette: Object.entries(PALETTE).map(([slug, color]) => ({ slug, name: slug, color })) };
	s.typography = { ...s.typography, fontSizes: [{ slug: 'small', name: 'Small', size: '0.875rem' }, { slug: 'large', name: 'Large', size: '1.75rem' }], fontFamilies: [{ slug: 'serif', name: 'Serif', fontFamily: 'Georgia, serif' }] };
	s.spacing = { ...s.spacing, padding: true, spacingSizes: [{ slug: '30', name: 'Medium', size: '1.5rem' }] };
	s.border = { ...s.border, color: true, style: true, width: true };
	return JSON.stringify(t, null, '\t');
}
const v = (k) => `var(--wp--preset--color--${k})`;
const S30 = 'var(--wp--preset--spacing--30)';
const PAD = { top: S30, right: S30, bottom: S30, left: S30 };
const GS = {
	color: { text: v('ink') },
	typography: { fontFamily: 'var(--wp--preset--font-family--serif)', fontSize: 'var(--wp--preset--font-size--small)' },
	elements: { link: { color: { text: v('accent') } }, heading: { color: { text: v('sky') } }, button: { color: { background: v('accent'), text: v('paper') } } },
	blocks: {
		'core/button': { spacing: { padding: PAD }, border: { width: '3px', style: 'solid', color: v('ink') } },
		'core/quote': { border: { left: { width: '4px', style: 'solid', color: v('accent') } }, color: { background: v('paper') } },
		'core/pullquote': { color: { text: v('accent') }, typography: { fontSize: 'var(--wp--preset--font-size--large)' }, spacing: { padding: PAD } },
		'core/table': { border: { width: '2px', style: 'solid', color: v('accent') }, color: { background: v('paper') } },
		'core/cover': { color: { text: v('accent') }, spacing: { padding: PAD } },
		'core/navigation': { typography: { fontSize: 'var(--wp--preset--font-size--large)' }, color: { text: v('sky') } },
		'core/search': { border: { width: '2px', style: 'solid', color: v('accent') }, color: { background: v('paper') } },
		'core/code': { color: { background: v('paper') }, spacing: { padding: PAD }, typography: { fontFamily: 'var(--wp--preset--font-family--serif)' } },
		'core/list': { color: { text: v('sky') }, spacing: { padding: { left: S30 } } },
	},
};

// ── Checks: [id, where, selector, property, expected, saved] ─────────────────────────────────────────────────────
// where: 'post' (front end = the post, editor = post editor canvas) or 'tpl' (front end = the post, editor = Site
// Editor canvas of the single template). saved: a Global Styles path (array) or a substring of saved content.
const px = (n) => `${n}px`;
const CHECKS = [
	['GS root: text colour', 'post', 'body', 'color', RGB.ink, ['color', 'text']],
	['GS root: font family', 'post', 'body', 'font-family', /Georgia/, ['typography', 'fontFamily']],
	['GS root: font size', 'post', 'body', 'font-size', px(14), ['typography', 'fontSize']],
	['GS element: link colour', 'post', '.t-gs-p a', 'color', RGB.accent, ['elements', 'link', 'color', 'text']],
	['GS element: heading colour', 'post', '.t-gs-h', 'color', RGB.sky, ['elements', 'heading', 'color', 'text']],
	['GS element: button background', 'post', '.t-gs-button .wp-block-button__link', 'background-color', RGB.accent, ['elements', 'button', 'color', 'background']],
	['GS element: button text', 'post', '.t-gs-button .wp-block-button__link', 'color', RGB.paper, ['elements', 'button', 'color', 'text']],
	['GS Button: padding', 'post', '.t-gs-button .wp-block-button__link', 'padding-top', px(24), ['blocks', 'core/button', 'spacing', 'padding', 'top']],
	['GS Button: border width', 'post', '.t-gs-button .wp-block-button__link', 'border-top-width', px(3), ['blocks', 'core/button', 'border', 'width']],
	['GS Quote: left border', 'post', '.t-gs-quote', 'border-left-width', px(4), ['blocks', 'core/quote', 'border', 'left', 'width']],
	['GS Quote: background', 'post', '.t-gs-quote', 'background-color', RGB.paper, ['blocks', 'core/quote', 'color', 'background']],
	['GS Pullquote: text colour', 'post', '.t-gs-pullquote', 'color', RGB.accent, ['blocks', 'core/pullquote', 'color', 'text']],
	['GS Pullquote: font size', 'post', '.t-gs-pullquote', 'font-size', px(28), ['blocks', 'core/pullquote', 'typography', 'fontSize']],
	['GS Pullquote: padding', 'post', '.t-gs-pullquote', 'padding-top', px(24), ['blocks', 'core/pullquote', 'spacing', 'padding', 'top']],
	['GS Table: border width', 'post', '.t-gs-table table', 'border-top-width', px(2), ['blocks', 'core/table', 'border', 'width']],
	['GS Table: background', 'post', '.t-gs-table table', 'background-color', RGB.paper, ['blocks', 'core/table', 'color', 'background']],
	['GS Cover: padding', 'post', '.t-gs-cover', 'padding-top', px(24), ['blocks', 'core/cover', 'spacing', 'padding', 'top']],
	['GS Cover: text colour', 'post', '.t-gs-cover p', 'color', RGB.accent, ['blocks', 'core/cover', 'color', 'text']],
	['GS Navigation: font size', 'post', '.t-gs-nav .wp-block-navigation-item__content', 'font-size', px(28), ['blocks', 'core/navigation', 'typography', 'fontSize']],
	['GS Navigation: text colour', 'post', '.t-gs-nav .wp-block-navigation-item__content', 'color', RGB.sky, ['blocks', 'core/navigation', 'color', 'text']],
	['GS Search: input border', 'post', '.t-gs-search .wp-block-search__input', 'border-top-width', px(2), ['blocks', 'core/search', 'border', 'width']],
	['GS Search: button background', 'post', '.t-gs-search .wp-block-search__button', 'background-color', RGB.paper, ['blocks', 'core/search', 'color', 'background']],
	['GS Code: background', 'post', '.t-gs-code', 'background-color', RGB.paper, ['blocks', 'core/code', 'color', 'background']],
	['GS Code: padding', 'post', '.t-gs-code', 'padding-top', px(24), ['blocks', 'core/code', 'spacing', 'padding', 'top']],
	['GS Code: font family', 'post', '.t-gs-code', 'font-family', /Georgia/, ['blocks', 'core/code', 'typography', 'fontFamily']],
	['GS List: text colour', 'post', '.t-gs-list', 'color', RGB.sky, ['blocks', 'core/list', 'color', 'text']],
	['GS List: padding-left', 'post', '.t-gs-list', 'padding-left', px(24), ['blocks', 'core/list', 'spacing', 'padding', 'left']],
	['Block Paragraph: colour', 'post', '.t-in-p', 'color', RGB.accent, 't-in-p has-accent-color'],
	['Block Paragraph: font size', 'post', '.t-in-p', 'font-size', px(28), 'has-large-font-size'],
	['Block Button: background', 'post', '.t-in-button .wp-block-button__link', 'background-color', RGB.sky, 'has-sky-background-color'],
	['Block Button: text colour', 'post', '.t-in-button .wp-block-button__link', 'color', RGB.paper, 'has-paper-color'],
	['Block Button: padding', 'post', '.t-in-button .wp-block-button__link', 'padding-top', px(24), 'padding-top:var(--wp--preset--spacing--30)'],
	['Block Button: border width', 'post', '.t-in-button .wp-block-button__link', 'border-top-width', px(2), 'border-width:2px'],
	['Block Quote: border', 'post', '.t-in-quote', 'border-top-width', px(3), 'border-width:3px'],
	['Block Quote: background', 'post', '.t-in-quote', 'background-color', RGB.paper, /wp:quote \{[^\n]*"backgroundColor":"paper"/],
	['Block Pullquote: colour', 'post', '.t-in-pullquote', 'color', RGB.accent, 't-in-pullquote has-accent-color'],
	['Block Pullquote: font size', 'post', '.t-in-pullquote', 'font-size', px(28), 't-in-pullquote has-accent-color has-text-color has-large-font-size'],
	['Block Pullquote: padding', 'post', '.t-in-pullquote', 'padding-top', px(24), 'padding-top:var(--wp--preset--spacing--30)'],
	['Block Table: border', 'post', '.t-in-table table', 'border-top-width', px(2), 'has-border-color has-accent-border-color'],
	['Block Table: background', 'post', '.t-in-table table', 'background-color', RGB.paper, 'has-paper-background-color'],
	['Block Cover: min height', 'post', '.t-in-cover', 'min-height', px(200), 'min-height:200px'],
	['Block Cover: overlay colour', 'post', '.t-in-cover .wp-block-cover__background', 'background-color', RGB.accent, 'has-accent-background-color'],
	['Block Cover: overlay opacity', 'post', '.t-in-cover .wp-block-cover__background', 'opacity', '0.7', 'has-background-dim-70'],
	['Block Cover: text colour', 'post', '.t-in-cover p', 'color', RGB.sky, 'has-sky-color'],
	['Block Cover: padding', 'post', '.t-in-cover', 'padding-top', px(24), 'padding-top:var(--wp--preset--spacing--30)'],
	['Block Navigation: link colour', 'post', '.t-in-nav .wp-block-navigation-item__content', 'color', RGB.accent, '"textColor":"accent"'],
	['Block Navigation: font size', 'post', '.t-in-nav .wp-block-navigation-item__content', 'font-size', px(14), '"fontSize":"small"'],
	['Block Search: input border', 'post', '.t-in-search .wp-block-search__input', 'border-top-width', px(2), '"borderColor":"accent"'],
	['Block Search: button background', 'post', '.t-in-search .wp-block-search__button', 'background-color', RGB.paper, '"backgroundColor":"paper"'],
	['Block Code: background', 'post', '.t-in-code', 'background-color', RGB.paper, 't-in-code has-paper-background-color'],
	['Block Code: padding', 'post', '.t-in-code', 'padding-top', px(24), 'padding-top:var(--wp--preset--spacing--30)'],
	['Block List: colour', 'post', '.t-in-list', 'color', RGB.sky, 't-in-list has-sky-color'],
	['Block Separator: colour', 'post', '.t-in-sep', 'background-color', RGB.accent, 'has-accent-background-color'],
	['Block File: font size', 'post', '.t-in-file', 'font-size', px(28), 't-in-file has-large-font-size'],
	['Block Social Icons: icon colour', 'post', '.t-in-social .wp-block-social-link-anchor', 'color', RGB.accent, '"iconColor":"accent"'],
	['Block Social Icons: icon background', 'post', '.t-in-social .wp-social-link', 'background-color', RGB.paper, '"iconBackgroundColor":"paper"'],
	['Block Image: border', 'post', '.t-in-image img', 'border-top-width', px(3), 'border-width:3px'],
	['Block Group: background', 'post', '.t-in-group', 'background-color', RGB.paper, 't-in-group has-paper-background-color'],
	['Block Group: padding', 'post', '.t-in-group', 'padding-top', px(24), 'padding-top:var(--wp--preset--spacing--30)'],
	// Abra's own baseline must still apply in both places (blocks.css loads in the editor too). No control for these.
	['Baseline: table cell padding (blocks.css)', 'post', '.t-gs-table td', 'padding-top', px(1), null],
	['Baseline: pullquote text-align (blocks.css)', 'post', '.t-gs-pullquote', 'text-align', 'start', null],
	['Baseline: search input padding (blocks.css)', 'post', '.t-gs-search .wp-block-search__input', 'padding-top', px(1), null],
	// Navigation submenu: core paints it white with a 1px border when the menu has no colours; Abra resets that.
	// Front end and editor must show the same (transparent, no border).
	['Baseline: nav submenu background', 'post', '.t-sub-nav .wp-block-navigation__submenu-container', 'background-color', 'rgba(0, 0, 0, 0)', null],
	['Baseline: nav submenu border', 'post', '.t-sub-nav .wp-block-navigation__submenu-container', 'border-top-width', px(0), null],
	['Template: Post Title colour', 'tpl', '.t-tpl-title', 'color', RGB.accent, 't-tpl-title'],
	['Template: Post Title font size', 'tpl', '.t-tpl-title', 'font-size', px(28), 't-tpl-title'],
	['Template part: Site Title colour', 'tpl', '.t-part-site', 'color', RGB.sky, 't-part-site'],
	['Template part: Site Title link colour', 'tpl', '.t-part-site a', 'color', RGB.sky, 't-part-site'],
	// Child theme (CHILD_CSS below). No control: the rules are the child's own CSS.
	['Child blocks.css: new rule', 'child', '.t-gs-p', 'letter-spacing', px(7), null],
	['Child blocks.css: overrides an Abra baseline', 'child', '.t-gs-table td', 'padding-top', px(9), null],
	['Child global.css: new rule', 'child', '.t-gs-h', 'word-spacing', px(11), null],
	['Child blocks.css: Site Editor canvas', 'child-tpl', '.wp-block-post-title', 'letter-spacing', px(7), null],
];
const CHILD = 'abra-edits-child';
const CHILD_CSS = {
	'blocks.css': '\n/* edits.mjs child-theme scenario */\n.t-gs-p, .wp-block-post-title { letter-spacing: 7px; }\n'
		+ '/* Same selector as Abra\'s blocks.css: the child loads later, so it wins (child DESIGN.md). */\n.wp-block-table td,\n.wp-block-table th { padding: 9px; }\n',
	'global.css': '\n/* edits.mjs child-theme scenario */\n.t-gs-h { word-spacing: 11px; }\n',
};
const isChild = (c) => c[1].startsWith('child');

// Blocks for the test post, built in the editor (so the markup is what the editor itself saves).
const POST_BLOCKS = String.raw`(() => {
	const c = wp.blocks.createBlock; const S = 'var:preset|spacing|30'; const pad = { top: S, right: S, bottom: S, left: S };
	const cells = { body: [{ cells: [{ content: 'a', tag: 'td' }, { content: 'b', tag: 'td' }] }] };
	const img = '/wp-content/uploads/abra-fixtures/featured-1.svg';
	return [
		c('core/paragraph', { content: 'Plain paragraph with <a href="#x">a link</a>.', className: 't-gs-p' }),
		c('core/heading', { content: 'Plain heading', level: 2, className: 't-gs-h' }),
		c('core/buttons', {}, [c('core/button', { text: 'Plain button', url: '#', className: 't-gs-button' })]),
		c('core/quote', { className: 't-gs-quote' }, [c('core/paragraph', { content: 'Plain quote' })]),
		c('core/pullquote', { value: 'Plain pullquote', citation: 'Cite', className: 't-gs-pullquote' }),
		c('core/table', { className: 't-gs-table', ...cells }),
		c('core/cover', { className: 't-gs-cover', url: img, dimRatio: 50 }, [c('core/paragraph', { content: 'Plain cover' })]),
		c('core/navigation', { className: 't-gs-nav' }, [c('core/navigation-link', { label: 'Plain nav', url: '#' })]),
		c('core/navigation', { className: 't-sub-nav', overlayMenu: 'never' }, [c('core/navigation-submenu', { label: 'Sub parent', url: '#' }, [c('core/navigation-link', { label: 'Sub child', url: '#' })])]),
		c('core/search', { className: 't-gs-search', label: 'Search', buttonText: 'Search' }),
		c('core/code', { className: 't-gs-code', content: 'plain()' }),
		c('core/list', { className: 't-gs-list' }, [c('core/list-item', { content: 'Plain item' })]),
		c('core/paragraph', { content: 'Block paragraph', className: 't-in-p', textColor: 'accent', fontSize: 'large' }),
		c('core/buttons', {}, [c('core/button', { text: 'Block button', url: '#', className: 't-in-button', backgroundColor: 'sky', textColor: 'paper', borderColor: 'ink', style: { spacing: { padding: pad }, border: { width: '2px', style: 'solid' } } })]),
		c('core/quote', { className: 't-in-quote', backgroundColor: 'paper', borderColor: 'accent', style: { border: { width: '3px', style: 'solid' } } }, [c('core/paragraph', { content: 'Block quote' })]),
		c('core/pullquote', { value: 'Block pullquote', className: 't-in-pullquote', textColor: 'accent', fontSize: 'large', style: { spacing: { padding: pad } } }),
		c('core/table', { className: 't-in-table', backgroundColor: 'paper', borderColor: 'accent', style: { border: { width: '2px', style: 'solid' } }, ...cells }),
		c('core/cover', { className: 't-in-cover', overlayColor: 'accent', dimRatio: 70, minHeight: 200, minHeightUnit: 'px', textColor: 'sky', style: { spacing: { padding: pad } } }, [c('core/paragraph', { content: 'Block cover' })]),
		c('core/navigation', { className: 't-in-nav', textColor: 'accent', fontSize: 'small' }, [c('core/navigation-link', { label: 'Block nav', url: '#' })]),
		c('core/search', { className: 't-in-search', label: 'Search', buttonText: 'Go', borderColor: 'accent', backgroundColor: 'paper', style: { border: { width: '2px', style: 'solid' } } }),
		c('core/code', { className: 't-in-code', content: 'block()', backgroundColor: 'paper', style: { spacing: { padding: pad } } }),
		c('core/list', { className: 't-in-list', textColor: 'sky' }, [c('core/list-item', { content: 'Block item' })]),
		c('core/separator', { className: 't-in-sep', backgroundColor: 'accent' }),
		c('core/file', { className: 't-in-file', href: '#', fileName: 'doc.pdf', textLinkHref: '#', showDownloadButton: true, downloadButtonText: 'Download', fontSize: 'large' }),
		c('core/social-links', { className: 't-in-social', iconColor: 'accent', iconColorValue: '${PALETTE.accent}', iconBackgroundColor: 'paper', iconBackgroundColorValue: '${PALETTE.paper}' }, [c('core/social-link', { service: 'wordpress', url: 'https://example.com' })]),
		c('core/image', { className: 't-in-image', url: img, alt: 'x', caption: 'Caption', borderColor: 'accent', style: { border: { width: '3px', style: 'solid' } } }),
		c('core/group', { className: 't-in-group', backgroundColor: 'paper', style: { spacing: { padding: pad } } }, [c('core/paragraph', { content: 'Block group' })]),
	];
})()`;

// Abra failures that are known and owned outside the files this test guards. Keep this list empty when possible.
const KNOWN = {};

const getPath = (o, p) => p.reduce((a, k) => (a == null ? a : a[k]), o);
const match = (actual, exp) => (exp instanceof RegExp ? exp.test(actual || '') : actual === exp);

async function login(page) {
	await page.goto(`${BASE}/wp-login.php`); await page.fill('#user_login', 'admin'); await page.fill('#user_pass', 'admin');
	await Promise.all([page.waitForNavigation(), page.click('#wp-submit')]);
}
async function quietGuides(page) {
	await page.evaluate(() => { for (const [s, k] of [['core/edit-post', 'welcomeGuide'], ['core/edit-site', 'welcomeGuide'], ['core/edit-site', 'welcomeGuideStyles'], ['core/edit-site', 'welcomeGuidePage'], ['core/edit-site', 'welcomeGuideTemplate'], ['core', 'welcomeGuide']]) { try { wp.data.dispatch('core/preferences').set(s, k, false); } catch { /* */ } } });
}
async function measure(frame, checks) {
	return frame.evaluate((cs) => cs.map(([id, sel, prop]) => { const el = document.querySelector(sel); return [id, el ? getComputedStyle(el).getPropertyValue(prop).trim() : '(missing)']; }), checks.map(c => [c[0], c[2], c[3]]));
}
async function canvas(page) {
	const h = await page.waitForSelector('iframe[name="editor-canvas"]', { timeout: 60000 });
	const f = await h.contentFrame(); await f.waitForSelector('body.editor-styles-wrapper, .editor-styles-wrapper', { timeout: 60000 });
	await page.waitForTimeout(2500); return f;
}

async function runVersion(ver) {
	const work = path.join(OUT, ver, '_work'); fs.mkdirSync(path.dirname(work), { recursive: true });
	const wp = (...a) => sh('php', path.join(work, 'wp-cli.phar'), '--allow-root', `--path=${path.join(work, 'wordpress')}`, ...a);
	try { sh(SITE_SH, 'stop', work); } catch { /* */ }
	console.log(`[${ver}] starting WordPress on :${PORT}`);
	sh(SITE_SH, 'start', ver, String(PORT), work);
	const themeDir = path.join(work, 'wordpress', 'wp-content', 'themes', 'abra');
	fs.writeFileSync(path.join(themeDir, 'theme.json'), scenarioThemeJson());
	const browser = await chromium.launch(); const errors = [];
	const res = { version: ver, saved: {}, front: {}, editor: {}, controlFront: {}, controlEditor: {} };
	try {
		const ctx = await browser.newContext({ viewport: { width: 1400, height: 1000 } }); const page = await ctx.newPage();
		page.setDefaultTimeout(30000); page.on('pageerror', e => errors.push(String(e).slice(0, 200)));
		await login(page);

		// 1. Global Styles + template + template part, from the Site Editor's data layer.
		await page.goto(`${BASE}/wp-admin/site-editor.php`);
		await page.waitForFunction(() => window.wp?.data?.select('core')?.__experimentalGetCurrentGlobalStylesId?.(), null, { timeout: 60000 });
		await quietGuides(page);
		const ids = await page.evaluate(async ({ GS, POST_BLOCKS_SRC }) => {
			const d = wp.data; const core = d.select('core'); const act = d.dispatch('core');
			const gsId = core.__experimentalGetCurrentGlobalStylesId();
			const rec = await d.resolveSelect('core').getEntityRecord('root', 'globalStyles', gsId);
			act.editEntityRecord('root', 'globalStyles', gsId, { styles: GS, settings: rec.settings || {} });
			await act.saveEditedEntityRecord('root', 'globalStyles', gsId);
			const c = wp.blocks.createBlock;
			const tplId = `${(await d.resolveSelect('core').getCurrentTheme()).stylesheet}//single`;
			const tpl = await d.resolveSelect('core').getEntityRecord('postType', 'wp_template', tplId);
			const tplBlocks = wp.blocks.parse(tpl.content.raw);
			const walk = (bs) => bs.forEach(b => { if (b.name === 'core/post-title') { b.attributes.className = 't-tpl-title'; b.attributes.textColor = 'accent'; b.attributes.fontSize = 'large'; } walk(b.innerBlocks); });
			walk(tplBlocks);
			act.editEntityRecord('postType', 'wp_template', tplId, { content: wp.blocks.serialize(tplBlocks) });
			await act.saveEditedEntityRecord('postType', 'wp_template', tplId);
			const partId = tplId.replace('//single', '//footer');
			const part = await d.resolveSelect('core').getEntityRecord('postType', 'wp_template_part', partId);
			const partBlocks = wp.blocks.parse(part.content.raw);
			const walkP = (bs) => bs.forEach(b => { if (b.name === 'core/site-title') { b.attributes.className = 't-part-site'; b.attributes.textColor = 'sky'; } walkP(b.innerBlocks); });
			walkP(partBlocks);
			act.editEntityRecord('postType', 'wp_template_part', partId, { content: wp.blocks.serialize(partBlocks) });
			await act.saveEditedEntityRecord('postType', 'wp_template_part', partId);
			return { gsId, tplId, partId };
		}, { GS });

		// 2. The test post, built in the post editor.
		await page.goto(`${BASE}/wp-admin/post-new.php`);
		await page.waitForFunction(() => window.wp?.data?.select('core/block-editor') && wp.blocks.getBlockTypes().length > 50, null, { timeout: 60000 });
		await quietGuides(page); await canvas(page);
		const post = await page.evaluate(async (src) => {
			const blocks = (0, eval)(src);
			wp.data.dispatch('core/block-editor').resetBlocks(blocks);
			wp.data.dispatch('core/editor').editPost({ title: 'Abra edits test', status: 'publish' });
			await wp.data.dispatch('core/editor').savePost();
			const p = wp.data.select('core/editor').getCurrentPost(); return { id: p.id, link: p.link };
		}, POST_BLOCKS);

		// 3. Saved? Read everything back over REST.
		const back = await page.evaluate(async ({ ids, post }) => ({
			gs: await wp.apiFetch({ path: `/wp/v2/global-styles/${ids.gsId}?context=edit` }),
			post: (await wp.apiFetch({ path: `/wp/v2/posts/${post.id}?context=edit` })).content.raw,
			tpl: (await wp.apiFetch({ path: `/wp/v2/templates/${ids.tplId}?context=edit` })).content.raw,
			part: (await wp.apiFetch({ path: `/wp/v2/template-parts/${ids.partId}?context=edit` })).content.raw,
		}), { ids, post });
		for (const c of CHECKS) {
			const s = c[5]; const text = c[1] === 'tpl' ? back.tpl + back.part : back.post;
			res.saved[c[0]] = s === null ? true : Array.isArray(s) ? getPath(back.gs.styles, s) != null : s instanceof RegExp ? s.test(text) : text.includes(s);
		}

		const measureAll = async (frontKey, editorKey) => {
			await page.goto(post.link); await page.waitForLoadState('load');
			Object.assign(res[frontKey], Object.fromEntries(await measure(page.mainFrame(), CHECKS.filter(c => !isChild(c)))));
			await page.goto(`${BASE}/wp-admin/post.php?post=${post.id}&action=edit`);
			const f = await canvas(page);
			Object.assign(res[editorKey], Object.fromEntries(await measure(f, CHECKS.filter(c => c[1] === 'post'))));
			await page.goto(`${BASE}/wp-admin/site-editor.php?postType=wp_template&postId=${encodeURIComponent(ids.tplId)}&canvas=edit`);
			const f2 = await canvas(page); await f2.waitForSelector('.t-tpl-title', { timeout: 30000 }).catch(() => {});
			Object.assign(res[editorKey], Object.fromEntries(await measure(f2, CHECKS.filter(c => c[1] === 'tpl'))));
		};
		await measureAll('front', 'editor');
		if (!flags.has('no-control')) {
			const saved = {};
			for (const f of ['blocks.css', 'global.css', 'editor.css']) {
				const file = path.join(themeDir, 'assets', 'css', f); saved[file] = fs.readFileSync(file);
				fs.writeFileSync(file, '/* emptied by edits.mjs control run */\n');
			}
			await measureAll('controlFront', 'controlEditor');
			for (const [file, buf] of Object.entries(saved)) fs.writeFileSync(file, buf);
		}

		// 4. Child theme: generated the way the setup page does it, then the designer's CSS goes in the child.
		const gen = wp('eval', `$r = function_exists('abra_generate_child') ? abra_generate_child('${CHILD}', 'Abra Edits Child') : new WP_Error('x', 'abra_generate_child() missing'); echo is_wp_error($r) ? 'ERROR ' . $r->get_error_message() : 'OK';`).trim();
		if (!gen.endsWith('OK')) throw new Error(`child theme generation failed: ${gen}`);
		wp('theme', 'activate', CHILD);
		const childCss = path.join(path.dirname(themeDir), CHILD, 'assets', 'css'); fs.mkdirSync(childCss, { recursive: true });
		for (const [f, css] of Object.entries(CHILD_CSS)) fs.appendFileSync(path.join(childCss, f), css);
		await page.goto(post.link); await page.waitForLoadState('load');
		Object.assign(res.front, Object.fromEntries(await measure(page.mainFrame(), CHECKS.filter(isChild))));
		await page.goto(`${BASE}/wp-admin/post.php?post=${post.id}&action=edit`);
		Object.assign(res.editor, Object.fromEntries(await measure(await canvas(page), CHECKS.filter(c => c[1] === 'child'))));
		await page.goto(`${BASE}/wp-admin/site-editor.php?postType=wp_template&postId=${encodeURIComponent(`${CHILD}//single`)}&canvas=edit`);
		const f3 = await canvas(page); await f3.waitForSelector('.wp-block-post-title', { timeout: 30000 }).catch(() => {});
		Object.assign(res.editor, Object.fromEntries(await measure(f3, CHECKS.filter(c => c[1] === 'child-tpl'))));
		res.post = post; res.errors = [...new Set(errors)];
	} finally { await browser.close(); if (!flags.has('keep-running')) { try { sh(SITE_SH, 'stop', work); } catch { /* */ } } }
	return res;
}

fs.mkdirSync(OUT, { recursive: true });
const all = []; let abraFailures = 0; let saveFailures = 0;
for (const ver of versions) {
	let r; try { r = await runVersion(ver); } catch (e) { die(`[${ver}] ${e.stack || e}`); }
	all.push(r);
	for (const c of CHECKS) {
		const [id, , , , exp] = c; const ok = (k) => match(r[k][id], exp);
		const control = flags.has('no-control') || c[5] === null ? null : ok('controlFront') && ok('controlEditor');
		const pass = ok('front') && ok('editor');
		const cause = pass ? '' : control === false ? 'wordpress' : KNOWN[id] ? 'abra, known' : 'abra';
		r[id] = { saved: r.saved[id], front: r.front[id], editor: r.editor[id], pass, control, cause };
		// An unsaved Global Styles or template edit is a failure; an unsaved block setting means this WordPress
		// version's block has no such setting (WordPress drops it), which is reported as a WordPress-side failure.
		if (!r.saved[id] && (Array.isArray(c[5]) || c[1] === 'tpl')) saveFailures++;
		if (cause === 'abra') abraFailures++;
	}
}
const L = ['# Abra admin-edit test', '', `Expected values: palette ${JSON.stringify(PALETTE)}, small 14px, large 28px, spacing 30 = 24px.`, ''];
for (const r of all) {
	L.push(`## WordPress ${r.version}`, '', '| edit | saved | front end | editor canvas | expected | result | without Abra CSS (front / editor) |', '|---|---|---|---|---|---|---|');
	for (const c of CHECKS) {
		const id = c[0]; const x = r[id]; const exp = c[4] instanceof RegExp ? String(c[4]) : c[4];
		const ctl = x.control === null ? '-' : `${r.controlFront[id]} / ${r.controlEditor[id] ?? '-'}`;
		L.push(`| ${id} | ${x.saved ? 'yes' : '**NO**'} | ${x.front} | ${x.editor ?? '-'} | ${exp} | ${x.pass ? 'ok' : `**FAIL (${x.cause})**`} | ${ctl} |`);
	}
	const known = CHECKS.filter(c => r[c[0]].cause === 'abra, known');
	if (known.length) L.push('', 'Known Abra issues (not failing the run):', ...known.map(c => `- ${c[0]}: ${KNOWN[c[0]]}`));
	if (r.errors?.length) L.push('', 'Page errors:', ...r.errors.map(e => `- ${e}`));
	L.push('');
}
fs.writeFileSync(path.join(OUT, 'edits.md'), L.join('\n'));
fs.writeFileSync(path.join(OUT, 'edits.json'), JSON.stringify(all, null, 1));
const wpFail = all.reduce((n, r) => n + CHECKS.filter(c => r[c[0]].cause === 'wordpress').length, 0);
if (abraFailures || saveFailures) { console.log(`FAIL: ${abraFailures} edit(s) blocked by Abra, ${saveFailures} not saved (${wpFail} WordPress-side). See ${path.join(OUT, 'edits.md')}`); process.exit(1); }
console.log(`OK: every edit saved and shows on the front end and in the editor (${wpFail} WordPress-side failure(s) reported). See ${path.join(OUT, 'edits.md')}`);

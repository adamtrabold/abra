#!/usr/bin/env node
/**
 * Abra editor / Site Editor compatibility spec (plain Node + Playwright, no runner).
 *
 *   node editor.spec.mjs --base http://localhost:8121 --label 7.2 --out results-7.2.json \
 *        --shots /tmp/shots [--fresh http://localhost:8124] [--mode abra|noopt]
 *
 *   --base   seeded fixture site (tests/wp-compat/site.sh)           (required)
 *   --fresh  UNSEEDED install with the theme activated (setup-page test G); skipped when absent
 *   --mode   abra  (default): theme as shipped; text-shadow UI must be absent
 *            noopt: scratch copy of the theme WITHOUT the two text-shadow keys; the 7.2 text-shadow UI must appear
 *            (proves the opt-out is what hides it). Only use against a scratch theme, never the repo theme.
 *
 * Statuses: PASS | FAIL (violates Abra's zero-default promise or breaks) | WARN (WP default/control that
 * theme.json cannot remove, or informational) | SKIP.  Each result has attribution: abra | wp-core | seed | infra.
 * Exit code is 1 when any FAIL has attribution != 'seed'.
 * Playwright comes from the shared resolver ../playwright.cjs (see ../README.md).
 */
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
const require = createRequire(import.meta.url);
const { chromium } = require('../playwright.cjs');

const args = Object.fromEntries(process.argv.slice(2).reduce((a, x, i, all) => (x.startsWith('--') ? [...a, [x.slice(2), all[i + 1] && !all[i + 1].startsWith('--') ? all[i + 1] : true]] : a), []));
const BASE = (args.base || 'http://localhost:8121').replace(/\/$/, '');
const FRESH = args.fresh ? String(args.fresh).replace(/\/$/, '') : null;
const LABEL = args.label || 'wp';
const MODE = args.mode || 'abra';
const OUT = args.out || `results-${LABEL}.json`;
const SHOTS = args.shots || path.join(path.dirname(path.resolve(OUT)), 'shots');
fs.mkdirSync(SHOTS, { recursive: true });

const results = [];
const extra = { canvasDiff: null, controlInventory: {}, settings: null, warningsSeen: [] };
const rec = (id, name, status, detail = '', attribution = 'abra') => {
	results.push({ id, name, status, detail: String(detail).slice(0, 1500), attribution });
	console.log(`${status.padEnd(4)} ${id.padEnd(10)} ${name}${detail && status !== 'PASS' ? '  -- ' + String(detail).slice(0, 300) : ''}`);
};
const check = (id, name, ok, detail = '', attribution = 'abra', failStatus = 'FAIL') => rec(id, name, ok ? 'PASS' : failStatus, ok ? '' : detail, attribution);
const shot = async (page, name) => { const f = path.join(SHOTS, `${LABEL}-${name}.png`); await page.screenshot({ path: f }).catch(() => {}); return f; };

// ---------------------------------------------------------------- monitoring
const mon = { console: [], pageerrors: [], failed: [], http: [], external: 0 };
const isLocal = (u) => { try { return ['localhost', '127.0.0.1'].includes(new URL(u).hostname); } catch { return u.startsWith('blob:') || u.startsWith('data:'); } };
function attach(page) {
	page.on('console', (m) => {
		const loc = m.location()?.url || '';
		if (m.type() === 'error') { if (loc && !isLocal(loc)) { mon.external++; return; } mon.console.push(`${m.text().slice(0, 240)} @${loc.slice(0, 100)}`); }
		if (m.type() === 'warning') { const t = m.text().slice(0, 200); if (!extra.warningsSeen.includes(t)) extra.warningsSeen.push(t); }
	});
	page.on('pageerror', (e) => mon.pageerrors.push(String(e).slice(0, 300)));
	page.on('requestfailed', (r) => {
		const u = r.url(); const err = r.failure()?.errorText || '';
		if (!isLocal(u)) { mon.external++; return; }
		if (u.startsWith('blob:') || /ERR_ABORTED/.test(err)) return; // navigation / iframe teardown noise
		mon.failed.push(`${err} ${u.slice(0, 160)}`);
	});
	page.on('response', (r) => { if (r.status() >= 400 && isLocal(r.url())) mon.http.push(`${r.status()} ${r.url().slice(0, 160)}`); });
}
const mark = () => ({ c: mon.console.length, p: mon.pageerrors.length, f: mon.failed.length, h: mon.http.length });
const since = (m) => ({ console: mon.console.slice(m.c), pageerrors: mon.pageerrors.slice(m.p), failed: mon.failed.slice(m.f), http: mon.http.slice(m.h) });
const monDetail = (s) => JSON.stringify(s);
const monClean = (s) => !s.console.length && !s.pageerrors.length && !s.failed.length;

// ---------------------------------------------------------------- helpers
async function login(page, base) {
	await page.goto(base + '/wp-login.php');
	await page.fill('#user_login', 'admin'); await page.fill('#user_pass', 'admin');
	await Promise.all([page.waitForNavigation(), page.click('#wp-submit')]);
}
async function disableGuides(page, base) {
	await page.goto(base + '/wp-admin/post-new.php?post_type=page');
	await page.waitForFunction(() => window.wp?.data?.select('core/preferences'), null, { timeout: 60000 });
	await page.evaluate(() => {
		const p = wp.data.dispatch('core/preferences');
		for (const [s, k] of [['core/edit-post', 'welcomeGuide'], ['core/edit-site', 'welcomeGuide'], ['core/edit-site', 'welcomeGuideStyles'], ['core/edit-site', 'welcomeGuidePage'], ['core/edit-site', 'welcomeGuideTemplate'], ['core/edit-post', 'welcomeGuideTemplate']]) p.set(s, k, false);
	});
	await page.waitForTimeout(1500);
}
const ERR_BOUNDARY = /The editor has encountered an unexpected error|This block has encountered an error|Block contains unexpected or invalid content|Attempt Block Recovery/;
async function nonce(page, base) { return (await (await page.request.get(base + '/wp-admin/admin-ajax.php?action=rest-nonce')).text()).trim(); }
async function rest(page, base, n, method, route, data) {
	const [rp, ...qs] = route.split('&');
	const r = await page.request.fetch(`${base}/?rest_route=${rp}${qs.length ? '&' + qs.join('&') : ''}`, { method, headers: { 'X-WP-Nonce': n, 'Content-Type': 'application/json' }, data: data ? JSON.stringify(data) : undefined });
	let j = null; try { j = await r.json(); } catch {}
	return { status: r.status(), json: j };
}
/** Block-tree summary from wp.data (works in post editor and Site Editor). */
const blockAudit = () => {
	const se = wp.data.select('core/block-editor');
	const out = { total: 0, invalid: [], missing: 0, freeform: 0, names: {} };
	const walk = (bs) => { for (const b of bs) { out.total++; out.names[b.name] = (out.names[b.name] || 0) + 1; if (b.isValid === false) out.invalid.push(b.name); if (b.name === 'core/missing') out.missing++; if (b.name === 'core/freeform') out.freeform++; walk(se.getBlocks(b.clientId)); } };
	walk(se.getBlocks());
	return out;
};
async function waitBlocks(page, min = 1) {
	await page.waitForFunction((m) => (window.wp?.data?.select('core/block-editor')?.getBlocks().length || 0) >= m, min, { timeout: 60000 });
	await page.waitForTimeout(2500);
}
const selectBlock = (page, name, idx = 0) => page.evaluate(([n, i]) => {
	const se = wp.data.select('core/block-editor'); const found = [];
	const walk = (bs) => { for (const b of bs) { if (b.name === n) found.push(b.clientId); walk(se.getBlocks(b.clientId)); } };
	walk(se.getBlocks());
	if (!found[i]) return false;
	wp.data.dispatch('core/block-editor').selectBlock(found[i]); return true;
}, [name, idx]);

/** Inspect the sidebar for the selected block: every tab -> panel headings + every tools-panel options menu. */
async function inspectSelected(page) {
	const inspector = page.locator('.block-editor-block-inspector');
	const tabCount = await inspector.locator('[role=tab]').count();
	const labels = tabCount ? await inspector.locator('[role=tab]').evaluateAll((e) => e.map((x) => x.getAttribute('aria-label') || x.getAttribute('title') || x.innerText || x.id)) : ['(single)'];
	const tabs = {};
	for (let i = 0; i < labels.length; i++) {
		if (tabCount) { await inspector.locator('[role=tab]').nth(i).click(); await page.waitForTimeout(400); }
		const heads = await page.evaluate(() => [...new Set([...document.querySelectorAll('.block-editor-block-inspector h2, .block-editor-block-inspector h3, .block-editor-block-inspector .components-panel__body-title')].map((h) => h.innerText.trim()).filter(Boolean))]);
		const menus = {};
		const hs = inspector.locator('.components-tools-panel-header'); const c = await hs.count();
		for (let k = 0; k < c; k++) {
			const hd = hs.nth(k); const t = (await hd.innerText()).trim().split('\n')[0];
			try { await hd.locator('button').last().click({ timeout: 1500 }); await page.waitForTimeout(200); menus[t] = (await page.locator('.components-dropdown-menu__menu [role^=menuitem]').allInnerTexts()).map((s) => s.split('\n')[0].trim()); await page.keyboard.press('Escape'); } catch { menus[t] = ['(menu not openable)']; }
		}
		// visible, non-menu controls in the panel bodies (labels)
		const labelsVisible = await page.evaluate(() => [...new Set([...document.querySelectorAll('.block-editor-block-inspector label, .block-editor-block-inspector legend, .block-editor-block-inspector .components-base-control__label')].map((x) => x.innerText.trim()).filter(Boolean))]);
		tabs[labels[i]] = { heads, menus, labelsVisible };
	}
	return tabs;
}
const flat = (tabs) => Object.values(tabs).flatMap((t) => [...t.heads, ...t.labelsVisible, ...Object.entries(t.menus).flatMap(([k, v]) => [k, ...v])]);

// ---------------------------------------------------------------- main
(async () => {
	const browser = await chromium.launch();
	const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
	// No external network in the sandbox (and none wanted): s.w.org welcome GIFs etc. are aborted and counted, not failed.
	await ctx.route((u) => !isLocal(u.toString()), (r) => r.abort());
	const page = await ctx.newPage(); attach(page);
	let N;
	try {
		await login(page, BASE); await disableGuides(page, BASE); N = await nonce(page, BASE);
		const wpVersion = await page.evaluate(() => document.body.className.match(/version-(\d+-\d+)/)?.[1]?.replace('-', '.') || '?');
		extra.wpVersion = wpVersion;
		const pageBySlug = async (slug) => { const r = await rest(page, BASE, N, 'GET', `/wp/v2/pages&slug=${slug}&status=any&context=edit`); return r.json?.[0]; };
		const home = await pageBySlug('home'), ks = await pageBySlug('kitchen-sink');
		let ksf = await pageBySlug('kitchen-sink-fixed');
		if (!ksf && ks) { // seed.php bug workaround: first group block comment lacks outer braces
			const fixed = ks.content.raw.replace(/<!-- wp:group ("style":.*) -->/, '<!-- wp:group {$1} -->');
			ksf = (await rest(page, BASE, N, 'POST', '/wp/v2/pages', { title: 'Kitchen sink (seed fixed)', slug: 'kitchen-sink-fixed', status: 'draft', content: fixed })).json;
		}

		// ======================================================= A. Site Editor templates + parts
		const tpls = ['index', 'single', 'page', 'archive', '404', 'design-system'];
		const loads = [...tpls.map((t) => ['wp_template', t]), ['wp_template_part', 'header'], ['wp_template_part', 'footer']];
		for (const [type, slug] of loads) {
			const m = mark();
			await page.goto(`${BASE}/wp-admin/site-editor.php?postType=${type}&postId=${encodeURIComponent('abra//' + slug)}&canvas=edit`);
			let audit = null, err = null;
			try { await waitBlocks(page, 1); audit = await page.evaluate(blockAudit); } catch (e) { err = String(e).slice(0, 200); }
			const body = await page.locator('body').innerText().catch(() => '');
			const s = since(m);
			const id = `A.${type === 'wp_template' ? 'tpl' : 'part'}.${slug}`;
			const ok = !err && audit && audit.total > 0 && !ERR_BOUNDARY.test(body) && !audit.invalid.length && !audit.missing && monClean(s);
			check(id, `Site Editor loads ${type === 'wp_template' ? 'template' : 'part'} "${slug}": blocks present+valid, no error boundary, no console/page errors, no failed requests`, ok,
				err || `blocks=${audit?.total} invalid=${audit?.invalid} missing=${audit?.missing} boundary=${ERR_BOUNDARY.test(body)} mon=${monDetail(s)}`);
			if (!ok) await shot(page, `A-${slug}`);
			const httpNoise = s.http.filter((h) => !/\/(wp\/v2\/(users\/me|settings))/.test(h));
			if (httpNoise.length) rec(`${id}.http`, `HTTP >=400 responses while loading "${slug}"`, 'WARN', httpNoise.join(' ; '), 'wp-core');
		}

		// ======================================================= B. Global Styles
		{
			const m = mark();
			await page.goto(`${BASE}/wp-admin/site-editor.php?p=%2Fstyles`);
			const P = page.locator('[class*="navigator-provider"]').first();
			await P.waitFor({ timeout: 60000 }); await page.waitForTimeout(3000);
			const txt = async () => (await P.innerText()).replace(/\n+/g, ' | ');
			const btns = async () => P.locator('button').evaluateAll((e) => e.map((x) => x.getAttribute('aria-label') || x.innerText.trim()).filter(Boolean));
			const go = async (re) => { await P.getByRole('button', { name: re }).first().click({ timeout: 8000 }); await page.waitForTimeout(1100); };
			const back = async () => { await P.getByRole('button', { name: 'Back' }).first().click(); await page.waitForTimeout(600); };
			const gs = {};
			gs.root = await txt(); gs.rootBtns = await btns();
			await go(/^Typography$/); gs.typography = await txt();
			await go(/Font size presets/); gs.fontSizes = await txt(); await back();
			await go(/^Text$/); gs.textElement = await txt(); gs.textElementBtns = await btns(); await back(); await back();
			await go(/^Shadows$/); gs.shadows = await txt(); await back();
			await go(/^Layout$/); gs.layout = await txt(); await back();
			await go(/^Blocks/); gs.blocksList = await txt();
			gs.blocks = {};
			for (const b of ['Paragraph', 'Heading', 'Button', 'Image', 'Quote', 'Separator', 'Table', 'Group', 'Site Title']) {
				const el = P.getByRole('button', { name: b, exact: true }).first();
				if (!(await el.count())) { gs.blocks[b] = null; continue; }
				await el.click(); await page.waitForTimeout(900); gs.blocks[b] = { text: await txt(), btns: await btns() }; await back();
			}
			extra.globalStyles = gs;
			const DEFAULT_FONT_SIZES = /\b(Small|Medium|Large|Extra Large|X-Large)\b/;
			const DEFAULT_SHADOWS = /\b(Natural|Deep|Sharp|Outlined|Crisp)\b/;
			check('B.colors', 'Global Styles: no Colors screen / palette / gradient / duotone leaked (palette is empty)', !/\bColors?\b|Palette|Gradient|Duotone/i.test(gs.root + ' ' + gs.typography + gs.layout), gs.root);
			check('B.fontsizes', 'Global Styles > Typography: no default font-size presets (Small/Medium/Large/XL) and no fonts', !DEFAULT_FONT_SIZES.test(gs.fontSizes + gs.typography) && /No fonts installed/.test(gs.typography), gs.fontSizes);
			check('B.shadows', 'Global Styles > Shadows: no default shadow presets (Natural/Deep/Sharp/Outlined/Crisp)', !DEFAULT_SHADOWS.test(gs.shadows), gs.shadows);
			check('B.layout', 'Global Styles > Layout: only content/wide width, no padding/margin/block-gap controls', /CONTENT WIDTH/.test(gs.layout) && !/Padding|Margin|Block spacing|Gap/i.test(gs.layout), gs.layout);
			const tsAll = [gs.typography, gs.textElement, ...Object.values(gs.blocks).filter(Boolean).map((b) => b.text)].join(' ');
			const tsPresent = /Text shadow|TEXT SHADOWS/i.test(tsAll);
			if (MODE === 'noopt') check('B.textshadow.visible', 'CONTROL: without the opt-out keys the 7.2 text-shadow UI appears (Typography > "Text shadow presets", Text element, Paragraph)', tsPresent && /Text shadow presets/.test(gs.typography), 'text-shadow UI NOT found without opt-out');
			else check('B.textshadow', 'Global Styles: NO text-shadow presets / control anywhere (Typography, Text, Paragraph, Heading)', !tsPresent, `found: ${tsAll.match(/Text shadow[^|]*/gi)}`);
			if (wpVersion >= '7.2') {
				const leaks = [];
				for (const [b, v] of Object.entries(gs.blocks)) { if (!v) continue; for (const k of ['Line indent', 'STYLE VARIATIONS', 'Enlarge on click', 'WIDTH']) if (v.text.includes(k)) leaks.push(`${b}:${k}`); if (/\bStates\b/.test(v.text)) leaks.push(`${b}:States`); }
				rec('B.gs.controls', 'Global Styles per-block panels still offer WP controls (inventory)', leaks.length ? 'WARN' : 'PASS', leaks.join(', '), 'wp-core');
			}
			const s = since(m); check('B.mon', 'Global Styles screens: no console errors / failed requests', monClean(s), monDetail(s));
			await shot(page, 'B-styles');
		}

		// ======================================================= C. Post editor block validity
		const audits = {};
		for (const [id, label, p, attr] of [['home', 'Home page', home, 'seed'], ['ks', 'kitchen-sink page (as seeded)', ks, 'seed'], ['ksf', 'kitchen-sink page with seed.php group-comment bug repaired', ksf, 'abra']]) {
			if (!p) { rec(`C.${id}`, label, 'SKIP', 'page not found', 'infra'); continue; }
			const m = mark();
			await page.goto(`${BASE}/wp-admin/post.php?post=${p.id}&action=edit`);
			await waitBlocks(page, 2); await page.waitForTimeout(2000);
			const a = await page.evaluate(blockAudit); audits[id] = a;
			const s = since(m);
			const body = await page.locator('body').innerText().catch(() => '');
			const bad = a.invalid.length || a.missing || a.freeform;
			const attribution = id === 'ks' && bad ? 'seed' : 'abra';
			check(`C.${id}`, `${label}: zero invalid blocks, zero core/missing, zero core/freeform (blocks=${a.total})`, !bad && !ERR_BOUNDARY.test(body) && monClean(s),
				`invalid=${JSON.stringify(a.invalid)} missing=${a.missing} freeform=${a.freeform} mon=${monDetail(s)}` + (attribution === 'seed' ? ' | CAUSE: seed.php $padding lacks outer braces -> <!-- wp:group "style":{..} --> is not valid block JSON, parser turns the rest of the page into freeform/classic blocks (seed bug, not a theme bug)' : ''), attribution);
			if (bad) await shot(page, `C-${id}`);
		}

		// ======================================================= D. Inspector + new-standard control inventory
		if (ksf) {
			await page.goto(`${BASE}/wp-admin/post.php?post=${ksf.id}&action=edit`);
			await waitBlocks(page, 5); await page.waitForTimeout(2500);
			const blocks = ['core/paragraph', 'core/heading', 'core/group', 'core/buttons', 'core/button', 'core/navigation', 'core/navigation-submenu', 'core/navigation-link', 'core/list', 'core/quote', 'core/pullquote', 'core/image', 'core/columns', 'core/cover', 'core/separator', 'core/spacer', 'core/table', 'core/details', 'core/search', 'core/code', 'core/media-text', 'core/gallery', 'core/post-title'];
			const inv = extra.controlInventory;
			for (const b of blocks) {
				if (!(await selectBlock(page, b))) { inv[b] = null; continue; }
				await page.waitForTimeout(600);
				inv[b] = await inspectSelected(page);
			}
			const items = (b) => (inv[b] ? flat(inv[b]) : []);
			const typoMenu = (b) => Object.values(inv[b] || {}).flatMap((t) => Object.entries(t.menus).filter(([k]) => /^Typography/.test(k)).flatMap(([, v]) => v));
			// d1 text shadow
			for (const b of ['core/paragraph', 'core/heading']) {
				const hasTS = items(b).some((x) => /text shadow/i.test(x));
				if (MODE === 'noopt') { if (b === 'core/paragraph') check('D.textshadow.visible', 'CONTROL: without opt-out the Paragraph typography menu offers "Text shadow"', hasTS, JSON.stringify(typoMenu(b))); }
				else check(`D.textshadow.${b.slice(5)}`, `${b}: inspector has NO text-shadow control`, !hasTS, JSON.stringify(typoMenu(b)));
			}
			// d2 typography panel contents
			for (const b of ['core/paragraph', 'core/heading']) {
				const menu = typoMenu(b).filter((x) => x !== 'Reset all' && !/text shadow/i.test(x));
				const unexpected = menu.filter((x) => !/^(Line indent|Fit text)$/.test(x));
				check(`D.typo.${b.slice(5)}`, `${b}: Typography panel offers nothing beyond what theme.json allows (no font size/family/weight/style/line-height/letter-spacing/decoration/case/drop cap/columns)`, !unexpected.length, `unexpected: ${unexpected}`);
				const extras = menu.filter((x) => /^(Line indent|Fit text)$/.test(x));
				if (extras.length) rec(`D.typo.${b.slice(5)}.extras`, `${b}: Typography menu still offers ${extras.join(' + ')} (not disabled by Abra's theme.json)`, 'WARN', `menu=${JSON.stringify(typoMenu(b))}`, 'abra');
			}
			// d3 colours / spacing / border / shadow / dimensions absent where disabled
			const NO_PANEL = /^(Color|Colors|Border|Spacing|Padding|Margin|Shadow|Position|Background|Block spacing)$|Aspect ratio|Min.?height|Sticky|Duotone|Gradient|Radius|Palette/i;
			const offenders = [];
			for (const b of blocks) for (const x of items(b)) if (NO_PANEL.test(x)) offenders.push(`${b}:${x}`);
			const uniq = [...new Set(offenders)];
			const navColorOnly = uniq.filter((o) => !/^core\/navigation:Color$/.test(o));
			check('D.disabled', 'No Colour/Border/Spacing/Shadow/Position/Aspect-ratio/min-height/gradient/duotone controls on any inspected block (disabled in theme.json)', !navColorOnly.length, navColorOnly.join(', '));
			if (uniq.length > navColorOnly.length) rec('D.navcolor', 'Navigation block still shows a Color panel (overlay/submenu colours; no theme.json switch)', 'WARN', 'core/navigation Styles tab > Color', 'wp-core');
			// effective data-level settings
			const st = await page.evaluate(() => { const s = wp.data.select('core/block-editor').getSettings(); const f = s.__experimentalFeatures || {}; return { colors: s.colors?.length ?? null, gradients: s.gradients?.length ?? null, fontSizes: s.fontSizes?.length ?? null, spacingSizes: s.spacingSizes?.length ?? null, disableCustomColors: s.disableCustomColors, disableCustomFontSizes: s.disableCustomFontSizes, shadowsEnabled: f.shadow?.defaultPresets, textShadowEnabled: f.typography?.textShadow, textShadowDefaults: f.typography?.defaultTextShadowPresets, blockGap: f.spacing?.blockGap, lightbox: f.blocks?.['core/image']?.lightbox }; });
			extra.settings = st;
			check('D.settings', 'Effective editor settings: no palette/gradients/font sizes/spacing sizes, custom colours disabled, textShadow=false, defaultTextShadowPresets=false', (st.colors || 0) === 0 && (st.gradients || 0) === 0 && (st.fontSizes || 0) === 0 && (st.spacingSizes || 0) === 0 && st.disableCustomColors === true && (MODE === 'noopt' ? true : (st.textShadowEnabled === false || st.textShadowEnabled === undefined) && !st.textShadowDefaults), JSON.stringify(st));
			// d4 group / navigation / buttons
			const grp = items('core/group'), nav = items('core/navigation'), sub = items('core/navigation-submenu'), btns = [...items('core/buttons'), ...items('core/button')];
			check('D.group', 'Group: Layout panel only (no Spacing/Border/Color/Dimensions/Shadow); layout editing works', inv['core/group'] && grp.includes('Layout') && !grp.some((x) => /Dimensions|Spacing|Border|Color|Shadow|Padding|Margin/.test(x)), JSON.stringify(grp));
			check('D.nav', 'Navigation: Settings tab (submenu visibility, overlay) and submenu block inspectable', !!inv['core/navigation'] && !!inv['core/navigation-submenu'] && nav.some((x) => /SUBMENUS|Submenu Visibility/i.test(x)), `nav=${JSON.stringify(nav).slice(0, 400)} sub=${!!inv['core/navigation-submenu']}`);
			const dims = [...sub, ...items('core/navigation-link'), ...items('core/button')].filter((x) => x === 'Width' || x === 'Dimensions');
			if (dims.length) rec('D.width', 'Button / navigation-link / submenu still expose a "Dimensions > Width" control', 'WARN', 'core blocks keep own width control; theme.json dimensions.* does not remove it', 'wp-core');
			check('D.buttons', 'Buttons/Button inspectors render (Layout/Styles/Dimensions)', !!inv['core/buttons'] && !!inv['core/button'], JSON.stringify(btns).slice(0, 300));
			// d5 other WP-default offering controls: inventory flags
			const flag = [];
			const FL = [[/^Variation$/, 'block style variations (Default/Outline/Rounded/Plain/Stripes...)'], [/Aspect ratio/, 'aspect ratio'], [/^Height$|Min.?height/, 'height'], [/Show arrow/, 'submenu arrow'], [/Enlarge on click|Lightbox/i, 'lightbox']];
			for (const b of blocks) for (const [re, label] of FL) if (items(b).some((x) => re.test(x))) flag.push(`${b}: ${label}`);
			rec('D.inventory', 'Inspector controls still offering WP-provided values (aspect ratio / variations / heights / arrow / lightbox)', flag.length ? 'WARN' : 'PASS', [...new Set(flag)].join(' ; '), 'abra');
			// block toolbar / options
			await selectBlock(page, 'core/paragraph'); await page.waitForTimeout(500);
			await page.locator('.block-editor-block-toolbar button[aria-label="Options"]').first().click().catch(() => {});
			await page.waitForTimeout(300);
			const opts = (await page.locator('.components-dropdown-menu__menu [role^=menuitem]').allInnerTexts()).map((s) => s.split('\n')[0].trim());
			await page.keyboard.press('Escape');
			extra.paragraphOptionsMenu = opts;
			const new72 = opts.filter((o) => /^(Hide|Add note|Copy styles|Paste styles)$/.test(o));
			rec('D.options72', 'Block options menu contains 7.x design tools (Hide = block visibility, Add note, Copy/Paste styles); also Inspector Advanced > "Additional CSS" per block', new72.length ? 'WARN' : 'PASS', `options=${opts.join(', ')}`, 'wp-core');
			await shot(page, 'D-inspector');
		}

		// ======================================================= H. canvas (iframe) vs front end vs browser default
		if (ksf) {
			const SEL = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'p', 'ul', 'ol', 'li', 'blockquote', 'blockquote p', 'blockquote cite', '.wp-block-pullquote', '.wp-block-pullquote blockquote', 'table', 'th', 'td', 'figcaption', '.wp-block-button__link', '.wp-block-button.is-style-outline .wp-block-button__link', 'pre.wp-block-code', 'pre.wp-block-code code', 'pre.wp-block-preformatted', 'pre.wp-block-verse', 'hr.wp-block-separator', '.wp-block-columns', '.wp-block-column', '.wp-block-group', '.wp-block-cover', '.wp-block-details', '.wp-block-details summary', '.wp-block-media-text', '.wp-block-gallery', 'p a', 'strong', 'em', 'p code', 'sub', 'sup'];
			const PROPS = ['fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'lineHeight', 'color', 'backgroundColor', 'marginTop', 'marginRight', 'marginBottom', 'marginLeft', 'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft', 'borderTopWidth', 'borderTopStyle', 'borderTopColor', 'borderRadius', 'boxShadow', 'textShadow', 'textDecorationLine', 'textTransform', 'letterSpacing', 'textAlign', 'display'];
			const VISUAL = ['fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'color', 'backgroundColor', 'borderTopWidth', 'borderTopStyle', 'borderTopColor', 'borderRadius', 'boxShadow', 'textShadow', 'textDecorationLine', 'textTransform', 'letterSpacing'];
			const collect = ({ scope, sels, props }) => {
				const root = document.querySelector(scope); const out = {};
				if (!root) return null;
				for (const s of sels) { const el = root.querySelector(s); if (!el) { out[s] = null; continue; } const c = getComputedStyle(el); out[s] = Object.fromEntries(props.map((p) => [p, c[p]])); }
				return out;
			};
			await page.goto(`${BASE}/wp-admin/post.php?post=${ksf.id}&action=edit`);
			await waitBlocks(page, 5); await page.waitForTimeout(3000);
			const frame = page.frames().find((f) => f.name() === 'editor-canvas');
			const ed = frame ? await frame.evaluate(collect, { scope: '.is-root-container', sels: SEL, props: PROPS }) : null;
			const fe = await ctx.newPage(); attach(fe);
			await fe.goto(`${BASE}/?page_id=${ksf.id}&preview=true`);
			const fr = await fe.evaluate(collect, { scope: '.wp-block-post-content', sels: SEL, props: PROPS });
			const ua = await ctx.newPage();
			await ua.setContent('<!doctype html><html><body>' + ['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'p', 'ul', 'ol', 'li', 'blockquote', 'table', 'th', 'td', 'figcaption', 'a', 'pre', 'code', 'hr', 'div', 'details', 'summary', 'strong', 'em', 'sub', 'sup', 'cite', 'figure', 'span'].map((t) => ['hr', 'li'].includes(t) ? (t === 'hr' ? '<hr>' : '<ul><li>x</li></ul>') : ['th', 'td'].includes(t) ? `<table><tr><${t}>x</${t}></tr></table>` : t === 'summary' ? '<details><summary>x</summary></details>' : `<${t}>x</${t}>`).join('') + '</body></html>');
			const tagOf = (s) => { const last = s.split(' ').pop(); const m = last.match(/^[a-z][a-z0-9]*/); return m ? m[0] : /button__link/.test(s) ? 'a' : /pullquote|figure/.test(s) ? 'div' : /details summary/.test(s) ? 'summary' : /details/.test(s) ? 'details' : 'div'; };
			const uaTags = [...new Set(SEL.map(tagOf))];
			const uaCs = await ua.evaluate(({ tags, props }) => Object.fromEntries(tags.map((t) => { const el = document.querySelector(t); if (!el) return [t, null]; const c = getComputedStyle(el); return [t, Object.fromEntries(props.map((p) => [p, c[p]]))]; })), { tags: uaTags, props: PROPS });
			await ua.close(); await fe.close();
			if (!ed || !fr) { rec('H.canvas', 'Editor canvas vs front end computed styles', 'SKIP', `editor=${!!ed} front=${!!fr}`, 'infra'); }
			else {
				const missing = SEL.filter((s) => !ed[s] || !fr[s]);
				const edVsFront = [], edVsUA = [], frVsUA = [];
				for (const s of SEL) {
					if (!ed[s] || !fr[s]) continue;
					for (const p of PROPS) if (ed[s][p] !== fr[s][p]) edVsFront.push({ sel: s, prop: p, editor: ed[s][p], front: fr[s][p] });
					const u = uaCs[tagOf(s)] || null;
					for (const p of VISUAL) { if (u && ed[s][p] !== u[p]) edVsUA.push({ sel: s, prop: p, editor: ed[s][p], ua: u[p] }); if (u && fr[s][p] !== u[p]) frVsUA.push({ sel: s, prop: p, front: fr[s][p], ua: u[p] }); }
				}
				extra.canvasDiff = { missing, edVsFront, edVsUA, frVsUA };
				const edOnlyVisual = edVsUA.filter((d) => !frVsUA.some((f) => f.sel === d.sel && f.prop === d.prop));
				const box = edVsFront.filter((d) => /margin|padding|lineHeight/.test(d.prop));
				const vis = edVsFront.filter((d) => !/margin|padding|lineHeight|display/.test(d.prop));
				const fmt = (a) => [...new Set(a.slice(0, 12).map((d) => `${d.sel}.${d.prop}: editor=${d.editor ?? '-'} ${d.front !== undefined && d.editor !== undefined ? 'front=' + d.front : d.front !== undefined ? 'front=' + d.front + ' ua=' + d.ua : 'ua=' + d.ua}`))].join(' ; ');
				check('H.margins', `Editor canvas spacing (margin/padding/line-height) matches front end (${box.length} diffs over ${SEL.length - missing.length} selectors)`, box.length === 0, fmt(box));
				check('H.visual', `Editor canvas visual styles (font/colour/border/shadow/decoration) match the front end (${vis.length} diffs)`, vis.length === 0, fmt(vis));
				check('H.ua-editor', `Editor-only visual styling that differs from browser default but not in front end: none (${edOnlyVisual.length})`, edOnlyVisual.length === 0, fmt(edOnlyVisual));
				rec('H.ua-front', `Front end vs browser default visual diffs (informational: block-library / reset, ${frVsUA.length})`, frVsUA.length ? 'WARN' : 'PASS', fmt(frVsUA), 'abra');
				if (missing.length) rec('H.missing', 'Selectors not found in both documents', 'WARN', missing.join(', '), 'infra');
			}
			await shot(page, 'H-canvas');
		}

		// ======================================================= E. new post round trip
		{
			const m = mark();
			await page.goto(`${BASE}/wp-admin/post-new.php`);
			await page.waitForFunction(() => window.wp?.data?.select('core/editor') && wp.data.select('core/block-editor'), null, { timeout: 60000 });
			await page.waitForTimeout(2500);
			const title = `Editor RT ${Date.now()}`;
			await page.evaluate((t) => {
				wp.data.dispatch('core/editor').editPost({ title: t });
				const c = wp.blocks.createBlock; const bs = wp.data.dispatch('core/block-editor');
				bs.resetBlocks([c('core/heading', { content: 'RT heading', level: 2 }), c('core/paragraph', { content: 'RT paragraph text' }), c('core/list', {}, [c('core/list-item', { content: 'RT item' })]), c('core/quote', {}, [c('core/paragraph', { content: 'RT quote' })]), c('core/buttons', {}, [c('core/button', { text: 'RT button' })]), c('core/group', {}, [c('core/paragraph', { content: 'RT in group' })])]);
			}, title);
			await page.waitForTimeout(800);
			await page.getByRole('button', { name: 'Publish', exact: true }).first().click();
			await page.waitForTimeout(800);
			const confirm = page.locator('.editor-post-publish-panel__header-publish-button button, .editor-post-publish-panel button:has-text("Publish")').first();
			if (await confirm.count()) await confirm.click();
			let post = null;
			for (let i = 0; i < 30 && !post; i++) { await page.waitForTimeout(500); post = await page.evaluate(() => { const p = wp.data.select('core/editor').getCurrentPost(); return p.status === 'publish' ? { id: p.id, link: p.link } : null; }); }
			let ok = !!post, detail = 'not published', html = '';
			if (post) {
				const r = await page.request.get(post.link); html = await r.text();
				ok = r.status() === 200 && html.includes('RT paragraph text') && html.includes('RT heading') && html.includes('RT button') && html.includes('RT in group') && !/<b>(Warning|Notice|Fatal error|Deprecated)<\/b>/.test(html);
				detail = `status=${r.status()} php-notice=${/<b>(Warning|Notice|Fatal error|Deprecated)<\/b>/.test(html)}`;
				const del = await rest(page, BASE, N, 'DELETE', `/wp/v2/posts/${post.id}&force=true`);
				check('E.delete', 'Round-trip post deleted', del.status === 200, `status=${del.status}`, 'infra');
			}
			const s = since(m);
			check('E.roundtrip', 'New post: add blocks -> publish -> front end renders them (200, no PHP notices) -> delete', ok, detail);
			check('E.mon', 'New post editor session: no console errors / failed requests (the post editor also loads the single template)', monClean(s), monDetail(s));
		}

		// ======================================================= F. header template-part round trip
		{
			const route = '/wp/v2/template-parts/abra//header';
			const before = (await rest(page, BASE, N, 'GET', route)).json;
			const m = mark();
			await page.goto(`${BASE}/wp-admin/site-editor.php?postType=wp_template_part&postId=${encodeURIComponent('abra//header')}&canvas=edit`);
			await waitBlocks(page, 1);
			await page.evaluate(() => { const c = wp.blocks.createBlock('core/paragraph', { content: 'ABRA-HEADER-MARKER' }); wp.data.dispatch('core/block-editor').insertBlocks([c], 1, undefined, false); });
			await page.waitForTimeout(800);
			await page.getByRole('button', { name: 'Save', exact: true }).first().click();
			await page.waitForTimeout(800);
			const panelSave = page.locator('.entities-saved-states__panel button.editor-entities-saved-states__save-button, .entities-saved-states__panel button:has-text("Save")').first();
			if (await panelSave.count()) await panelSave.click();
			await page.waitForTimeout(3000);
			const saved = (await rest(page, BASE, N, 'GET', route)).json;
			const fe = await (await page.request.get(BASE + '/')).text();
			check('F.save', 'Header part edit saved (source becomes "custom") and front end shows the edit', saved?.source === 'custom' && fe.includes('ABRA-HEADER-MARKER'), `source=${saved?.source} marker=${fe.includes('ABRA-HEADER-MARKER')}`);
			const del = await rest(page, BASE, N, 'DELETE', route + '&force=true');
			const after = (await rest(page, BASE, N, 'GET', route)).json;
			const fe2 = await (await page.request.get(BASE + '/')).text();
			check('F.revert', 'Reverting (DELETE customisation) restores the file version: source=theme, front end marker gone', after?.source === 'theme' && !fe2.includes('ABRA-HEADER-MARKER') && JSON.stringify(after?.content?.raw) === JSON.stringify(before?.content?.raw), `del=${del.status} source=${after?.source} marker=${fe2.includes('ABRA-HEADER-MARKER')}`);
			const s = since(m); check('F.mon', 'Header round trip: no JS errors / failed requests', monClean(s), monDetail(s));
		}
		// tidy the helper page we may have created
		if (ksf && ksf.slug === 'kitchen-sink-fixed') await rest(page, BASE, N, 'DELETE', `/wp/v2/pages/${ksf.id}&force=true`);

		// ======================================================= G. Set Up Abra page on a FRESH install
		if (!FRESH) rec('G', 'Set Up Abra page', 'SKIP', 'no --fresh base given', 'infra');
		else {
			const fp = await ctx.newPage(); attach(fp);
			const m = mark();
			await login(fp, FRESH);
			await fp.goto(FRESH + '/wp-admin/index.php');
			const dash = await fp.content();
			check('G.notice', 'Admin notice "Abra is activated." with "Set up your project" link shown after activation', /Abra is activated/.test(dash) && /page=abra-setup/.test(dash), 'notice missing');
			check('G.nophp.dash', 'Dashboard: no PHP warnings/notices', !/<b>(Warning|Notice|Fatal error|Deprecated)<\/b>/.test(dash), dash.match(/<b>(Warning|Notice|Fatal error|Deprecated)<\/b>[^<]*/)?.[0]);
			await fp.goto(FRESH + '/wp-admin/themes.php?page=abra-setup');
			const setup = await fp.content();
			check('G.page', 'Appearance > Set Up Abra renders; banner hidden on this page; no PHP notices', /Set Up Abra/.test(setup) && !/Abra is activated/.test(setup) && !/<b>(Warning|Notice|Fatal error|Deprecated)<\/b>/.test(setup), setup.match(/<b>(Warning|Notice|Fatal error|Deprecated)<\/b>[^<]*/)?.[0] || 'unexpected content');
			await shot(fp, 'G-setup');
			await Promise.all([fp.waitForNavigation(), fp.getByRole('button', { name: 'Set Up Abra' }).click()]);
			const done = await fp.content();
			check('G.submit', 'Submitting the form (starter pages + design system) redirects with success notice, no PHP notices', /abra_setup=done/.test(fp.url()) && /Abra is set up/.test(done) && !/<b>(Warning|Notice|Fatal error|Deprecated)<\/b>/.test(done), `${fp.url()} ${done.match(/<b>(Warning|Notice|Fatal error|Deprecated)<\/b>[^<]*/)?.[0] || ''}`);
			const fn = await nonce(fp, FRESH);
			const settings = (await rest(fp, FRESH, fn, 'GET', '/wp/v2/settings')).json || {};
			const front = settings.page_on_front ? (await rest(fp, FRESH, fn, 'GET', `/wp/v2/pages/${settings.page_on_front}`)).json : null;
			const posts = settings.page_for_posts ? (await rest(fp, FRESH, fn, 'GET', `/wp/v2/pages/${settings.page_for_posts}`)).json : null;
			check('G.reading', 'Reading settings: show_on_front=page, front page "Home" (slug home), posts page "Blog" (slug blog)', settings.show_on_front === 'page' && front?.slug === 'home' && posts?.slug === 'blog' && front?.status === 'publish', JSON.stringify({ s: settings.show_on_front, f: front?.slug, p: posts?.slug }));
			const ds = (await rest(fp, FRESH, fn, 'GET', '/wp/v2/pages&slug=abra-design-system&status=private&context=edit')).json?.[0];
			check('G.ds', 'Design System page created private with template design-system', ds?.status === 'private' && ds?.template === 'design-system', JSON.stringify({ st: ds?.status, t: ds?.template }));
			const fr1 = await fp.request.get(FRESH + '/'), fr2 = await fp.request.get(FRESH + '/blog/');
			check('G.front', 'Front page and /blog/ (pretty permalinks) return 200 with no PHP notices', fr1.status() === 200 && fr2.status() === 200 && !/<b>(Warning|Notice|Fatal error|Deprecated)<\/b>/.test(await fr1.text() + await fr2.text()), `${fr1.status()} ${fr2.status()}`);
			await fp.goto(FRESH + '/wp-admin/index.php');
			check('G.nag', 'Setup notice gone after setup', !/Abra is activated/.test(await fp.content()), 'notice still shown');
			const s = since(m); check('G.mon', 'Setup flow: no console errors / failed requests', monClean(s), monDetail(s));
		}
	} catch (e) {
		rec('FATAL', 'spec aborted', 'FAIL', (e.stack || String(e)).slice(0, 800), 'infra');
		await shot(page, 'fatal');
	}
	extra.externalRequestsBlocked = mon.external;
	extra.httpSeen = [...new Set(mon.http)].slice(0, 40);
	await browser.close();
	const summary = results.reduce((a, r) => ((a[r.status] = (a[r.status] || 0) + 1), a), {});
	fs.writeFileSync(OUT, JSON.stringify({ label: LABEL, mode: MODE, base: BASE, summary, results, ...extra }, null, 2));
	console.log(`\n${LABEL} (${MODE}) summary: ${JSON.stringify(summary)} -> ${OUT}`);
	process.exit(results.some((r) => r.status === 'FAIL' && r.attribution !== 'seed') ? 1 : 0);
})();

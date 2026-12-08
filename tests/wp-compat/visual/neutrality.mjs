#!/usr/bin/env node
// Abra NEUTRALITY test: does WordPress CSS still style the page beyond "browser default + assets/css/global.css"?
//
//   node neutrality.mjs --versions 6.7.6,7.1.5,7.2 --out <dir> [--port 8111] [--allowlist neutrality-allowlist.json] [--no-scratch]
//
// For every element on every fixture page (+ a scratch page of extra blocks, + the logged-in design-system page) it
//   1. dumps computed styles of the live page,
//   2. disables every stylesheet except Abra's baseline (style.css, global.css and Abra's inline CSS on abra-style from
//      functions.php section 5, the admin-bar custom property; NOT blocks.css: its overrides must reproduce this reference, so it is checked like core's sheets)
//      and removes style="" attributes -> the REFERENCE (browser UA sheet + global.css),
//   3. diffs the two per element/property, and attributes each diff to the winning rule via CDP CSS.getMatchedStylesForNode
//      (file + selector). A diff only counts if a matched rule (or inline style) declares that property on that element itself;
//      differences that are merely inherited / layout consequences are counted but not listed.
// Bucket A = structural layout rules (layout-ish selector AND layout-ish property): listed for the user to accept.
// Bucket B = everything else (colour, font, border, margin, padding, display on text elements, ...): the leak list.
// Source kinds: abra-blocks (assets/css/blocks.css set a value that differs from the reference: an override bug), core-css (wp-includes/*), global-styles (theme.json -> global-styles inline CSS), block-support (generated
// wp-container-* / core-block-supports inline CSS), style-attr (inline style="" from block attributes in the content), other.
// Exit code 1 if the LAST version has bucket-B leaks not matched by the allowlist (entries: selector/property/source substrings,
// optional kind, optional bucket, optional exact: true = the selector is the whole winning selector, or one item of its list; see neutrality-allowlist.json). 2 = usage/infra error.
// Outputs <out>/neutrality.json, <out>/neutrality.md, <out>/<version>/neutrality.json.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SITE_SH = path.resolve(HERE, '..', 'site.sh');
const require = createRequire(import.meta.url);
const argv = process.argv.slice(2); const opt = { port: '8111', allowlist: path.join(HERE, 'neutrality-allowlist.json') }; const flags = new Set();
for (let i = 0; i < argv.length; i++) { const k = argv[i].slice(2); if (['no-scratch', 'keep-running'].includes(k)) flags.add(k); else opt[k] = argv[++i]; }
const die = m => { console.error(m); process.exit(2); };
if (!opt.versions || !opt.out) die('usage: node neutrality.mjs --versions 7.1.5,7.2 --out <dir> [--port 8111] [--allowlist file] [--no-scratch]');
const OUT = path.resolve(opt.out); const PORT = Number(opt.port); const BASE = `http://localhost:${PORT}`;
const versions = opt.versions.split(',').map(s => s.trim());
fs.mkdirSync(OUT, { recursive: true });
const sh = (...a) => execFileSync(a[0], a.slice(1), { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
const loadPlaywright = () => require('../playwright.cjs'); // the shared resolver (README.md: Playwright)

const PAGES = ['/', '/blog/', '/blog/page/2/', '/kitchen-sink/', '/fixture-post-01/', '/fixture-comments/', '/about/', '/category/news/', '/author/admin/', '/?s=fixture', '/?s=zzzznomatch', '/nonexistent-url/']
	.map(u => ({ url: u, id: u === '/' ? 'home' : u.replace(/^\/|\/$/g, '').replace(/[/?=&]+/g, '_'), auth: false }));
PAGES.push({ url: '/neutrality-scratch/', id: 'neutrality-scratch', auth: false, scratch: true });
PAGES.push({ url: '/abra-design-system/', id: 'abra-design-system@admin', auth: true });

const PROPS = ['display', 'position', 'float', 'margin-top', 'margin-right', 'margin-bottom', 'margin-left', 'padding-top', 'padding-right', 'padding-bottom', 'padding-left',
	'row-gap', 'column-gap', 'font-family', 'font-size', 'font-weight', 'font-style', 'line-height', 'letter-spacing', 'text-align', 'text-transform', 'text-decoration-line', 'text-shadow',
	'color', 'background-color', 'background-image', 'border-top-width', 'border-right-width', 'border-bottom-width', 'border-left-width', 'border-top-style', 'border-right-style', 'border-bottom-style', 'border-left-style',
	'border-top-color', 'border-top-left-radius', 'box-shadow', 'list-style-type', 'list-style-position', 'max-width', 'min-width', 'flex-direction', 'flex-wrap', 'justify-content', 'align-items',
	'overflow-x', 'overflow-wrap', 'word-break', 'white-space', 'vertical-align', 'opacity', 'visibility', 'cursor', 'box-sizing', 'text-wrap-mode', 'outline-style', 'border-collapse'];
// longhand -> declarations (shorthand / logical) that can set it
const _FAM_UNUSED = { margin: ['margin', 'margin-block', 'margin-inline'], padding: ['padding', 'padding-block', 'padding-inline'], border: ['border', 'border-width', 'border-style', 'border-color', 'border-block', 'border-inline', 'border-top', 'border-right', 'border-bottom', 'border-left', 'border-block-start', 'border-block-end', 'border-inline-start', 'border-inline-end', 'border-block-width', 'border-inline-width', 'border-block-style', 'border-inline-style', 'border-block-color', 'border-inline-color'] };
function declNames(prop) {
	const n = new Set([prop]);
	let m;
	if ((m = /^(margin|padding)-(top|right|bottom|left)$/.exec(prop))) {
		const f = m[1], ax = (m[2] === 'top' || m[2] === 'bottom') ? 'block' : 'inline', st = (m[2] === 'top' || m[2] === 'left') ? 'start' : 'end';
		[f, `${f}-${ax}`, `${f}-${ax}-${st}`].forEach(x => n.add(x));
	} else if ((m = /^border-(top|right|bottom|left)-(width|style|color)$/.exec(prop))) {
		const [, side, facet] = m, ax = (side === 'top' || side === 'bottom') ? 'block' : 'inline', st = (side === 'top' || side === 'left') ? 'start' : 'end';
		['border', `border-${facet}`, `border-${side}`, `border-${ax}`, `border-${ax}-${facet}`, `border-${ax}-${st}`, `border-${ax}-${st}-${facet}`].forEach(x => n.add(x));
	} else if (prop === 'border-top-left-radius') ['border-radius', 'border-start-start-radius'].forEach(x => n.add(x));
	if (prop.endsWith('-gap')) n.add('gap');
	if (prop.startsWith('font-') || prop === 'line-height') n.add('font');
	if (prop.startsWith('background-')) n.add('background');
	if (prop.startsWith('list-style-')) n.add('list-style');
	if (prop.startsWith('text-decoration-')) n.add('text-decoration');
	if (prop.startsWith('flex-')) { n.add('flex-flow'); }
	if (prop.startsWith('overflow-')) n.add('overflow');
	if (prop === 'max-width') n.add('max-inline-size');
	if (prop === 'min-width') n.add('min-inline-size');
	if (prop === 'overflow-wrap') n.add('word-wrap');
	return n;
}
const LAYOUT_PROPS = new Set(['display', 'position', 'float', 'row-gap', 'column-gap', 'flex-direction', 'flex-wrap', 'justify-content', 'align-items', 'max-width', 'min-width', 'overflow-x', 'box-sizing', 'margin-left', 'margin-right', 'padding-left', 'padding-right']);
const SIDE_PROPS = new Set(['margin-left', 'margin-right', 'padding-left', 'padding-right']);
const SIDE_SEL = /is-layout-|wp-container-|\.align(wide|full|left|right|center)\b|has-global-padding|screen-reader-text|skip-link/;
const STRUCT_SEL = /is-layout-|wp-container-|\.align(wide|full|left|right|center)\b|has-global-padding|wp-site-blocks|screen-reader-text|skip-link|wp-block-(columns|column|group|media-text|gallery|buttons|post-template|navigation|query)(?![\w-])|wp-block-navigation__|has-child|\.items-justified|\.is-(vertical|content-justification|nowrap)/;
const bucketOf = (selector, prop, kind) => (kind !== 'style-attr' && STRUCT_SEL.test(selector) && LAYOUT_PROPS.has(prop) && (!SIDE_PROPS.has(prop) || SIDE_SEL.test(selector))) ? 'A' : 'B';

async function analysePage(page, ctx, p) {
	const cdp = await ctx.newCDPSession(page);
	const headers = new Map();
	cdp.on('CSS.styleSheetAdded', ({ header }) => headers.set(header.styleSheetId, header));
	await cdp.send('DOM.enable'); await cdp.send('CSS.enable');
	const root = await cdp.send('DOM.getDocument', { depth: 0 });
	await page.evaluate(() => { let i = 0; document.body.querySelectorAll('*').forEach(e => e.setAttribute('data-nz', String(i++))); });
	const dump = () => page.evaluate((props) => {
		const o = {}; document.body.querySelectorAll('*').forEach(e => {
			if (/^(SCRIPT|STYLE|NOSCRIPT|LINK|TEMPLATE)$/.test(e.tagName) || e.closest('#wpadminbar')) return;
			const cs = getComputedStyle(e), r = { _t: e.tagName.toLowerCase(), _c: (e.getAttribute('class') || '').slice(0, 160) };
			for (const k of props) r[k] = cs.getPropertyValue(k); o[e.getAttribute('data-nz')] = r;
		}); return o;
	}, PROPS);
	const live = await dump();
	// static surface: default presets emitted by global styles + WP rules that match nothing on this page (unexercised blocks)
	const surface = await page.evaluate(() => {
		const out = { presetVars: {}, presetClasses: [], unexercised: {} };
		const strip = sel => sel.replace(/::[\w-]+(\([^)]*\))?/g, '').replace(/:(hover|focus|active|focus-visible|focus-within|visited|target)\b/g, '');
		const walk = (rules, src) => { for (const r of rules) {
			if (r.cssRules && !(r instanceof CSSStyleRule)) { walk(r.cssRules, src); continue; }
			if (!(r instanceof CSSStyleRule)) continue;
			if (src === 'global-styles-inline-css') {
				if (r.selectorText === ':root') for (const n of r.style) { const m = /^--wp--preset--([a-z-]+?)--/.exec(n); if (m) out.presetVars[m[1]] = (out.presetVars[m[1]] || 0) + 1; }
				else if (/^\.has-[\w-]+$/.test(r.selectorText)) out.presetClasses.push(r.selectorText);
			}
			let hit = false; try { hit = !!document.querySelector(strip(r.selectorText)); } catch { hit = true; }
			if (!hit) { const props = [...r.style].filter(n => !n.startsWith('--')); if (props.length) (out.unexercised[src] ||= []).push(r.selectorText.slice(0, 100) + ' { ' + props.slice(0, 6).join(', ') + ' }'); }
		} };
		for (const s of document.styleSheets) { const id = s.ownerNode && s.ownerNode.id || ''; const href = s.href || ''; if (id.startsWith('abra-') || href.includes('/themes/abra/')) continue;
			let rules; try { rules = s.cssRules; } catch { continue; } walk(rules, (href ? href.replace(/^https?:\/\/[^/]+\//, '').replace(/\?.*/, '') : id)); }
		return out;
	});
	// reference: only Abra's own sheets, no style attributes
	const state = await page.evaluate(() => {
		const saved = []; let off = 0;
		[...document.styleSheets].forEach(s => { const n = s.ownerNode; const id = n && n.id || ''; const href = s.href || '';
			const baseline = (id.startsWith('abra-') || href.includes('/themes/abra/')) && !(id.startsWith('abra-blocks') || href.includes('/assets/css/blocks.css'));
			if (!baseline) { s.disabled = true; off++; } });
		document.querySelectorAll('[style]').forEach(e => { saved.push([e.getAttribute('data-nz'), e.getAttribute('style')]); e.removeAttribute('style'); });
		window.__nzSaved = saved; return { disabled: off, styleAttrs: saved.length };
	});
	await page.waitForTimeout(100);
	const ref = await dump();
	await page.evaluate(() => { [...document.styleSheets].forEach(s => { s.disabled = false; }); (window.__nzSaved || []).forEach(([i, v]) => document.querySelector(`[data-nz="${i}"]`)?.setAttribute('style', v)); });
	// candidates grouped by signature
	const sigs = new Map(); let consequential = 0, total = 0;
	for (const [i, a] of Object.entries(live)) {
		const b = ref[i]; if (!b) continue;
		const diffs = PROPS.filter(k => a[k] !== b[k]); if (!diffs.length) continue;
		const sig = a._t + '|' + a._c + '|' + diffs.join(',');
		if (!sigs.has(sig)) sigs.set(sig, { first: i, els: [], diffs, a, b }); sigs.get(sig).els.push(i); total += diffs.length;
	}
	const srcName = async (h) => {
		if (!h) return '(unknown)';
		const u = (h.sourceURL || '').replace(/^https?:\/\/[^/]+\//, '').replace(/\?.*$/, '');
		if (/^\/?wp-(includes|content|admin)\//.test(u)) return u.replace(/^\//, '');
		let id = '';
		try { const d = await cdp.send('DOM.describeNode', { backendNodeId: h.ownerNode }); const at = d.node.attributes || []; const k = at.indexOf('id'); if (k >= 0) id = at[k + 1]; } catch { /* ignore */ }
		// Inline block CSS without a sourceURL (WordPress < 7.2): name it after the core file it was inlined from.
		const m = /^wp-block-(.+?)(-theme)?-inline-css$/.exec(id);
		if (m && m[1] !== 'library') return `wp-includes/blocks/${m[1]}/${m[2] ? 'theme' : 'style'}.min.css`;
		if (id) return `<style#${id}>`;
		return u || '(inline)';
	};
	const kindOf = (src, sel) => /\/assets\/css\/blocks\.css$/.test(src) ? 'abra-blocks' : /^wp-includes\/|^wp-admin\//.test(src) || /wp-block-[\w-]+-inline-css|wp-block-library|wp-block-.*-theme/.test(src) ? 'core-css'
		: /global-styles|block-style-variation/.test(src) ? 'global-styles' : /core-block-supports|wp-container/.test(src) || /wp-container-/.test(sel) ? 'block-support' : 'other';
	const leaks = [];
	for (const s of sigs.values()) {
		const { root: _r } = { root };
		const q = await cdp.send('DOM.querySelector', { nodeId: root.root.nodeId, selector: `[data-nz="${s.first}"]` });
		if (!q.nodeId) continue;
		let m; try { m = await cdp.send('CSS.getMatchedStylesForNode', { nodeId: q.nodeId }); } catch { continue; }
		const rules = (m.matchedCSSRules || []).filter(r => r.rule.origin !== 'user-agent');
		for (const prop of s.diffs) {
			const names = declNames(prop); let win = null;
			for (const r of rules) {
				const props = r.rule.style.cssProperties || [];
				for (const d of props) {
					if (d.disabled || !names.has(d.name)) continue;
					if (!win || d.important || !win.important) win = { rule: r.rule, d, important: !!d.important };
				}
			}
			const inl = (m.inlineStyle?.cssProperties || []).find(d => names.has(d.name));
			if (inl && !(win && win.important)) win = { inline: true, d: inl };
			if (!win) { consequential += s.els.length; continue; }
			let sel, src, kind, value = win.d.value;
			if (win.inline) { sel = 'style=""'; src = '(style attribute)'; kind = 'style-attr'; }
			else { sel = win.rule.selectorList.text; src = await srcName(headers.get(win.rule.styleSheetId)); kind = kindOf(src, sel); }
			const blockCls = (s.a._c.match(/wp-block-[\w-]+/) || sel.match(/wp-block-[\w-]+/) || [''])[0].replace(/__.*/, '') || s.a._t;
			leaks.push({ page: p.id, block: blockCls, tag: s.a._t, class: s.a._c.slice(0, 80), property: prop, refValue: s.b[prop], liveValue: s.a[prop], selector: sel, declared: `${win.d.name}: ${value}${win.important ? ' !important' : ''}`, source: src, kind, bucket: bucketOf(sel, prop, kind), elements: s.els.length });
		}
	}
	await cdp.detach();
	return { page: p.id, surface, elementsCompared: Object.keys(live).length, disabledSheets: state.disabled, styleAttrs: state.styleAttrs, differingProps: total, consequentialOnly: consequential, leaks };
}

async function runVersion(v) {
	const work = path.join(OUT, '_work', v); fs.mkdirSync(path.dirname(work), { recursive: true });
	try { sh(SITE_SH, 'stop', work); } catch { /* */ }
	console.log(`[${v}] starting WordPress on :${PORT}`);
	sh(SITE_SH, 'start', v, String(PORT), work);
	if (!flags.has('no-scratch')) sh('php', path.join(work, 'wp-cli.phar'), '--allow-root', `--path=${path.join(work, 'wordpress')}`, 'eval-file', path.join(HERE, 'neutrality-scratch.php'));
	const { chromium } = loadPlaywright(); const browser = await chromium.launch(); const pages = [];
	try {
		const mk = () => browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce', locale: 'en-US', timezoneId: 'UTC' });
		const ctx = await mk(); const actx = await mk(); const ap = await actx.newPage();
		await ap.goto(`${BASE}/wp-login.php`); await ap.fill('#user_login', 'admin'); await ap.fill('#user_pass', 'admin');
		await Promise.all([ap.waitForNavigation(), ap.click('#wp-submit')]);
		for (const p of PAGES) {
			if (p.scratch && flags.has('no-scratch')) continue;
			const c = p.auth ? actx : ctx; const page = p.auth ? ap : await c.newPage();
			await page.goto(BASE + p.url, { waitUntil: 'networkidle' });
			await page.evaluate(async () => { document.querySelectorAll('img[loading=lazy]').forEach(i => { i.loading = 'eager'; }); await document.fonts.ready; });
			if (p.scratch) { fs.mkdirSync(path.join(OUT, v), { recursive: true }); fs.writeFileSync(path.join(OUT, v, 'scratch.html'), await page.content()); }
			try { pages.push(await analysePage(page, c, p)); } catch (e) { console.error(`[${v}] ${p.id}: ${e.message}`); pages.push({ page: p.id, error: e.message, leaks: [] }); }
			if (!p.auth) await page.close();
		}
	} finally { await browser.close(); if (!flags.has('keep-running')) { try { sh(SITE_SH, 'stop', work); } catch { /* */ } } }
	// aggregate leaks by (kind, source, selector, property, declared)
	const agg = new Map();
	for (const pg of pages) for (const l of pg.leaks) {
		const k = [l.bucket, l.kind, l.source, l.selector, l.property, l.declared].join('\u0001');
		const e = agg.get(k) || { bucket: l.bucket, kind: l.kind, source: l.source, selector: l.selector, property: l.property, declared: l.declared, blocks: new Set(), pages: new Set(), elements: 0, example: `${l.tag}.${l.class}`.slice(0, 70), refValue: l.refValue, liveValue: l.liveValue };
		e.blocks.add(l.block); e.pages.add(l.page); e.elements += l.elements; agg.set(k, e);
	}
	const list = [...agg.values()].map(e => ({ ...e, blocks: [...e.blocks].sort(), pages: [...e.pages].sort() }));
	const pv = {}, pc = new Set(), un = {};
	for (const pg of pages) { if (!pg.surface) continue; for (const [k, n] of Object.entries(pg.surface.presetVars)) pv[k] = Math.max(pv[k] || 0, n); pg.surface.presetClasses.forEach(c => pc.add(c)); for (const [src, arr] of Object.entries(pg.surface.unexercised)) (un[src] ||= new Set()); for (const [src, arr] of Object.entries(pg.surface.unexercised)) arr.forEach(x => un[src].add(x)); }
	const surface = { presetVarsByGroup: pv, presetClasses: [...pc].sort(), unexercisedRules: Object.fromEntries(Object.entries(un).map(([k, v]) => [k, [...v]])) };
	const res = { version: v, surface, pages: pages.map(({ leaks, surface: _s, ...r }) => r), rules: list };
	fs.mkdirSync(path.join(OUT, v), { recursive: true }); fs.writeFileSync(path.join(OUT, v, 'neutrality.json'), JSON.stringify(res, null, 1));
	console.log(`[${v}] ${list.filter(r => r.bucket === 'B').length} bucket-B rule/property leaks, ${list.filter(r => r.bucket === 'A').length} bucket-A`);
	return res;
}

// ---- allowlist ----
let allow = []; try { allow = JSON.parse(fs.readFileSync(opt.allowlist, 'utf8')).allow || []; } catch { /* none */ }
// a.kind is Abra's reason class (structural / functional / content), not the source kind, so it is not matched.
const allowed = r => allow.find(a => (!a.bucket || a.bucket === r.bucket) && (!a.property || a.property === '*' || a.property === r.property) && (!a.selector || (a.exact ? r.selector.split(/\s*,\s*/).includes(a.selector) : r.selector.includes(a.selector))) && (!a.source || r.source.includes(a.source)));
const key = r => [r.selector, r.property, r.declared].join('|');

(async () => {
	const results = []; for (const v of versions) results.push(await runVersion(v));
	const last = results[results.length - 1]; const others = results.slice(0, -1);
	const keysOf = x => new Set(x.rules.filter(r => r.bucket === 'B').map(key));
	for (const r of last.rules) { const a = allowed(r); r.allowlisted = a ? a.kind || true : false; r.newVs = Object.fromEntries(others.map(o => [o.version, !keysOf(o).has(key(r))])); }
	fs.writeFileSync(path.join(OUT, 'neutrality.json'), JSON.stringify({ candidate: last.version, compared: others.map(o => o.version), results }, null, 1));
	// ---- markdown ----
	const L = [`# Abra neutrality report (candidate WP ${last.version})`, '', `Reference = browser UA stylesheet + Abra's own sheets (global.css, Abra inline baseline); all other stylesheets and style="" attributes removed.`, ''];
	for (const r of results) { const B = r.rules.filter(x => x.bucket === 'B'); L.push(`- WP ${r.version}: ${B.length} bucket-B (leak) rule/property pairs, ${r.rules.length - B.length} bucket-A (structural); elements compared per page: ${r.pages.map(p => p.page + '=' + (p.elementsCompared ?? 'ERR')).join(', ')}`); }
	const table = (rows, withNew) => { L.push(`| source | selector | property | declared | ref -> live | kind | blocks | pages | els |${withNew ? ' new vs ' + others.map(o => o.version).join('/') + ' |' : ''}`, `|---|---|---|---|---|---|---|---|---|${withNew ? '---|' : ''}`);
		for (const r of rows) L.push(`| ${r.source}${r.allowlisted ? ' (kept: ' + r.allowlisted + ')' : ''} | \`${r.selector.slice(0, 90)}\` | ${r.property} | \`${r.declared.slice(0, 60)}\` | ${r.refValue.slice(0, 20)} -> ${r.liveValue.slice(0, 20)} | ${r.kind} | ${r.blocks.slice(0, 4).join(' ')}${r.blocks.length > 4 ? '+' : ''} | ${r.pages.length} | ${r.elements} |${withNew ? ' ' + Object.entries(r.newVs).map(([v, n]) => (n ? 'NEW' : 'same') + '@' + v).join(' ') + ' |' : ''}`); L.push(''); };
	const sortR = (a, b) => (a.kind + a.source + a.selector).localeCompare(b.kind + b.source + b.selector);
	const Bl = last.rules.filter(r => r.bucket === 'B').sort(sortR);
	L.push('', `## Bucket B: leaks in WP ${last.version} (${Bl.filter(r => !r.allowlisted).length} not allowlisted)`, ''); table(Bl, true);
	L.push(`## Bucket A: structural layout rules Abra keeps (WP ${last.version})`, ''); table(last.rules.filter(r => r.bucket === 'A').sort(sortR), false);
	L.push(`## Default presets still emitted by global styles (inert until a has-*/var() is used; theme.json sets default*: false)`, '');
	for (const r of results) L.push(`- WP ${r.version}: preset custom properties by group ${JSON.stringify(r.surface.presetVarsByGroup)}; ${r.surface.presetClasses.length} utility classes (e.g. ${r.surface.presetClasses.filter(c => /shadow|font-size/.test(c)).slice(0, 8).join(' ')})`);
	const newCls = last.surface.presetClasses.filter(c => others.every(o => !o.surface.presetClasses.includes(c))); L.push('', `New utility classes in ${last.version} vs ${others.map(o => o.version).join('/')}: ${newCls.join(' ') || 'none'}`, '');
	L.push(`## WP rules on this site's pages that match no element (unexercised new/optional surface; decorative candidates), WP ${last.version}`, '');
	for (const [src, arr] of Object.entries(last.surface.unexercisedRules)) { const prev = others.map(o => new Set(o.surface.unexercisedRules[src] || [])); const fresh = arr.filter(x => prev.every(p => !p.has(x))); L.push(`- ${src}: ${arr.length} rules (${fresh.length} not present in ${others.map(o => o.version).join('/')}); e.g. ${arr.slice(0, 3).map(x => '\`' + x + '\`').join(' ; ')}`); }
	fs.writeFileSync(path.join(OUT, 'neutrality.md'), L.join('\n'));
	const bad = last.rules.filter(r => r.bucket === 'B' && !r.allowlisted && r.kind !== 'style-attr');
	if (bad.length) { console.error(`FAIL: ${bad.length} bucket-B leak(s) not in allowlist (see ${path.join(OUT, 'neutrality.md')})`); process.exit(1); }
	console.log('OK: no unallowlisted bucket-B leaks');
})().catch(e => { console.error(e); process.exit(2); });

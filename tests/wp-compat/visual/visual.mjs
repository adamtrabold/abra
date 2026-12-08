#!/usr/bin/env node
// Cross-WordPress-version visual regression for the Abra theme.
//
//   node visual.mjs --versions 7.1.5,7.2 --out /tmp/vis            # baseline(s) vs LAST version
//   node visual.mjs --versions 6.7.6,7.1.5,7.2 --out /tmp/vis      # 6.7.6:7.2 and 7.1.5:7.2
//   node visual.mjs --versions 7.2,7.2@b --out /tmp/noise          # noise floor (same version twice; "@x" = repeat label)
//
// Options: --port 8111  --threshold <pct changed pixels per page/viewport, default 0.01, see README note in header>
//          --pairs a:b,c:d (override pairs)  --skip-capture (re-diff existing captures)
//          --pm-threshold 0.1 (pixelmatch colour sensitivity)  --keep-running
//          --mask-admin-bar  blank the top 46px of logged-in (@admin) shots: the toolbar is core chrome, not theme output
// Threshold rationale: measured noise floor (same WP version installed+captured twice) is exactly 0.0000% on all 66 shots;
// smallest real core change seen is 0.0014% (a 16px chevron). 0.01% (~100px on a 1280x900 page) ignores icon-level flicker
// but fails on any text/layout shift.
// Exit code: 0 ok, 1 a page exceeded --threshold (or HTTP status differs), 2 usage/infra error.
// Needs: php, curl, unzip, network (downloads.wordpress.org), Playwright+Chromium (global), `npm install` here.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { PNG } from 'pngjs';
import pixelmatch from 'pixelmatch';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SITE_SH = path.resolve(HERE, '..', 'site.sh');
const require = createRequire(import.meta.url);

// ---------- args ----------
const argv = process.argv.slice(2);
const opt = { port: '8111', threshold: '0.01', 'pm-threshold': '0.1' };
const flags = new Set();
for (let i = 0; i < argv.length; i++) {
	const a = argv[i];
	if (!a.startsWith('--')) die(`unexpected argument ${a}`);
	const k = a.slice(2);
	if (['skip-capture', 'keep-running', 'mask-admin-bar'].includes(k)) flags.add(k);
	else opt[k] = argv[++i];
}
function die(m) { console.error(m); process.exit(2); }
if (!opt.versions || !opt.out) die('usage: node visual.mjs --versions 7.1.5,7.2 --out <dir> [--port 8111] [--threshold 0.05] [--pairs a:b]');
const OUT = path.resolve(opt.out);
const PORT = Number(opt.port);
const THRESH = Number(opt.threshold);
const PM = Number(opt['pm-threshold']);
const labels = opt.versions.split(',').map(s => s.trim()).filter(Boolean);
const wpVersion = l => l.split('@')[0];
const pairs = opt.pairs
	? opt.pairs.split(',').map(p => p.split(':'))
	: labels.slice(0, -1).map(l => [l, labels[labels.length - 1]]);
if (!pairs.length) die('need at least two --versions (or --pairs)');
fs.mkdirSync(OUT, { recursive: true });
const BASE = `http://localhost:${PORT}`;

// ---------- config (mirrors FIXTURE.md) ----------
const VIEWPORTS = [{ name: 'mobile', width: 390, height: 844 }, { name: 'tablet', width: 782, height: 1024 }, { name: 'desktop', width: 1280, height: 900 }];
const PAGES = [
	'/', '/blog/', '/blog/page/2/', '/blog/page/3/', '/kitchen-sink/', '/fixture-post-01/', '/fixture-comments/',
	'/about/', '/team/', '/careers/', '/services/', '/contact/',
	'/category/news/', '/tag/alpha/', '/author/admin/', '/2026/01/', '/?s=fixture', '/?s=zzzznomatch',
	'/nonexistent-url/', '/?p=99999',
].map(p => ({ url: p, id: slug(p), auth: false }));
PAGES.push({ url: '/abra-design-system/', id: 'abra-design-system@admin', auth: true });
function slug(u) { return (u === '/' ? 'home' : u.replace(/^\/|\/$/g, '').replace(/[/?=&]+/g, '_')); }

const FREEZE_CSS = `*,*::before,*::after{animation:none!important;transition:none!important;animation-delay:0s!important;scroll-behavior:auto!important;caret-color:transparent!important}
html{scrollbar-width:none}::-webkit-scrollbar{display:none}`;
const STYLE_PROPS = ['display', 'position', 'width', 'height', 'margin-top', 'margin-right', 'margin-bottom', 'margin-left', 'padding-top', 'padding-right', 'padding-bottom', 'padding-left',
	'row-gap', 'column-gap', 'font-family', 'font-size', 'font-weight', 'line-height', 'letter-spacing', 'color', 'background-color', 'border-top-width', 'border-top-color',
	'border-bottom-width', 'flex-direction', 'justify-content', 'align-items', 'text-decoration-line', 'text-transform', 'grid-template-columns', 'max-width', 'list-style-type', 'visibility', 'opacity'];

// ---------- helpers ----------
const sh = (...a) => execFileSync(a[0], a.slice(1), { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
const stripVer = s => s.replace(/([?&])ver=[^"'&\s)]*/g, '$1ver=X').replace(/\?ver=X(&|$)/g, '?ver=X$1');
const sha = s => crypto.createHash('sha1').update(s).digest('hex').slice(0, 10);
const readJson = f => JSON.parse(fs.readFileSync(f, 'utf8'));
const writeJson = (f, o) => fs.writeFileSync(f, JSON.stringify(o, null, 1));

function loadPlaywright() {
	const tries = ['playwright', ...(process.env.NODE_PATH || '').split(':').filter(Boolean).map(p => path.join(p, 'playwright')), '/opt/node-tools/node_modules/playwright'];
	for (const t of tries) { try { return require(t); } catch { /* next */ } }
	die('Playwright not found (require("playwright")); install/expose it via NODE_PATH. Do not `playwright install`.');
}

// ---------- capture ----------
async function capture(label) {
	const dir = path.join(OUT, label);
	const work = path.join(OUT, '_work', label);
	fs.rmSync(dir, { recursive: true, force: true });
	for (const d of ['shots', 'html', 'styles', 'css']) fs.mkdirSync(path.join(dir, d), { recursive: true });
	fs.mkdirSync(path.dirname(work), { recursive: true });
	console.log(`[${label}] starting WordPress ${wpVersion(label)} on :${PORT}`);
	try { sh(SITE_SH, 'stop', work); } catch { /* ignore */ }
	sh(SITE_SH, 'start', wpVersion(label), String(PORT), work);
	const { chromium } = loadPlaywright();
	const browser = await chromium.launch();
	const manifest = { label, wp: wpVersion(label), base: BASE, shots: [], css: {} };
	try {
		const cssSeen = new Map();
		const mkCtx = vp => browser.newContext({ viewport: { width: vp.width, height: vp.height }, reducedMotion: 'reduce', deviceScaleFactor: 1, locale: 'en-US', timezoneId: 'UTC', colorScheme: 'light' });
		const settle = async page => {
			await page.addStyleTag({ content: FREEZE_CSS });
			await page.evaluate(async () => {
				document.querySelectorAll('img[loading=lazy]').forEach(i => { i.loading = 'eager'; });
				await document.fonts.ready;
				await Promise.all([...document.images].map(i => i.complete ? 0 : new Promise(r => { i.onload = i.onerror = r; })));
			});
			await page.waitForLoadState('networkidle');
			await page.evaluate(() => window.scrollTo(0, 0));
			await page.waitForTimeout(150);
		};
		const track = page => page.on('response', async r => {
			try {
				if (r.request().resourceType() !== 'stylesheet') return;
				const u = new URL(r.url()); const key = u.pathname.replace(/^\//, '');
				if (!cssSeen.has(key)) cssSeen.set(key, stripVer(await r.text()));
			} catch { /* ignore */ }
		});
		const dumpStyles = (page) => page.evaluate((props) => {
			const out = {}; const els = [...document.body.querySelectorAll('*')].filter(e => !/^(SCRIPT|STYLE|NOSCRIPT|LINK)$/.test(e.tagName));
			for (const e of els) {
				let p = [], n = e; while (n && n !== document.body) { const sib = [...n.parentNode.children].filter(c => c.tagName === n.tagName); p.unshift(n.tagName.toLowerCase() + (sib.length > 1 ? `[${sib.indexOf(n) + 1}]` : '')); n = n.parentNode; }
				const cs = getComputedStyle(e); const o = { _c: (e.getAttribute('class') || '').slice(0, 120) };
				for (const k of props) o[k] = cs.getPropertyValue(k);
				out[p.join('>')] = o;
			}
			return out;
		}, STYLE_PROPS);

		const shoot = async (page, id, vpName, state, status, extra = {}) => {
			const file = `${id}${state ? '~' + state : ''}.${vpName}.png`;
			// hover states: viewport-only shot (a fullPage shot resizes the viewport, which drops :hover / closes the submenu)
			await page.screenshot({ path: path.join(dir, 'shots', file), fullPage: !state, animations: 'disabled' });
			const dims = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.scrollHeight]);
			manifest.shots.push({ key: `${id}${state ? '~' + state : ''}.${vpName}`, id, state, viewport: vpName, file, status, scroll: dims, ...extra });
		};

		for (const vp of VIEWPORTS) {
			const ctx = await mkCtx(vp);
			const page = await ctx.newPage(); track(page);
			// anonymous pages
			for (const p of PAGES.filter(p => !p.auth)) {
				const resp = await page.goto(BASE + p.url, { waitUntil: 'networkidle' });
				const status = resp.status();
				if (vp.name === 'desktop') {
					fs.writeFileSync(path.join(dir, 'html', p.id + '.html'), await resp.text());
				}
				await settle(page);
				await shoot(page, p.id, vp.name, '', status);
				fs.writeFileSync(path.join(dir, 'styles', `${p.id}.${vp.name}.json.gz`), zlib.gzipSync(JSON.stringify(await dumpStyles(page))));
			}
			// open submenu state (hover About, then Company) on the front page
			await page.goto(BASE + '/', { waitUntil: 'networkidle' }); await settle(page);
			const header = page.locator('header').first();
			let note = '';
			try {
				const about = header.getByRole('link', { name: 'About', exact: true }).first();
				if (await about.isVisible()) {
					await about.hover(); await page.waitForTimeout(250);
					const comp = header.getByRole('link', { name: 'Company', exact: true }).first();
					if (await comp.isVisible()) { await comp.hover(); await page.waitForTimeout(250); } else note = 'Company not visible after hovering About';
				} else note = 'About link not visible (menu collapsed behind toggle at this width)';
			} catch (e) { note = 'hover failed: ' + e.message.split('\n')[0]; }
			await page.evaluate(() => window.scrollTo(0, 0)); // hover can scroll the page sideways; hover state survives scrolling
			await shoot(page, 'home', vp.name, 'submenu', 200, { note });
			await ctx.close();

			// logged-in design-system page
			const actx = await mkCtx(vp); const apage = await actx.newPage(); track(apage);
			await apage.goto(`${BASE}/wp-login.php`, { waitUntil: 'networkidle' });
			await apage.fill('#user_login', 'admin'); await apage.fill('#user_pass', 'admin');
			await Promise.all([apage.waitForNavigation(), apage.click('#wp-submit')]);
			for (const p of PAGES.filter(p => p.auth)) {
				const resp = await apage.goto(BASE + p.url, { waitUntil: 'networkidle' });
				if (vp.name === 'desktop') fs.writeFileSync(path.join(dir, 'html', p.id + '.html'), await resp.text());
				await settle(apage); // note: admin bar is hidden-by-theme? it is captured as-is; identical on both sides
				await shoot(apage, p.id, vp.name, '', resp.status());
				fs.writeFileSync(path.join(dir, 'styles', `${p.id}.${vp.name}.json.gz`), zlib.gzipSync(JSON.stringify(await dumpStyles(apage))));
			}
			await actx.close();
		}
		for (const [k, v] of cssSeen) { const f = `css/${sha(k)}.css`; fs.writeFileSync(path.join(dir, f), v); manifest.css[k] = f; }
	} finally {
		await browser.close();
		if (!flags.has('keep-running')) { try { sh(SITE_SH, 'stop', work); } catch { /* ignore */ } }
	}
	writeJson(path.join(dir, 'manifest.json'), manifest);
	console.log(`[${label}] ${manifest.shots.length} screenshots`);
	return manifest;
}

// ---------- diff ----------
function readPng(f) { return PNG.sync.read(fs.readFileSync(f)); }
function pad(img, w, h) {
	if (img.width === w && img.height === h) return img;
	const o = new PNG({ width: w, height: h });
	for (let i = 0; i < o.data.length; i += 4) { o.data[i] = 255; o.data[i + 1] = 0; o.data[i + 2] = 255; o.data[i + 3] = 255; } // magenta pad: never equals page content
	PNG.bitblt(img, o, 0, 0, img.width, img.height, 0, 0);
	return o;
}
function bands(mask, w, h) { // vertical bands of changed rows, merged if gap < 40px, with x extent
	const rows = []; let cur = null;
	for (let y = 0; y < h; y++) {
		let x0 = -1, x1 = -1, n = 0;
		for (let x = 0; x < w; x++) if (mask[y * w + x]) { if (x0 < 0) x0 = x; x1 = x; n++; }
		if (n) { if (cur && y - cur.y1 < 40) { cur.y1 = y; cur.x0 = Math.min(cur.x0, x0); cur.x1 = Math.max(cur.x1, x1); cur.px += n; } else { cur = { y0: y, y1: y, x0, x1, px: n }; rows.push(cur); } }
	}
	return rows;
}
function thumb(png, width) {
	const s = Math.max(1, Math.floor(png.width / width)); const w = Math.ceil(png.width / s), h = Math.ceil(png.height / s);
	const t = new PNG({ width: w, height: h });
	for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
		let best = null;
		// prefer a red diff pixel inside the block so small changes stay visible
		for (let dy = 0; dy < s && !(best && best[0] === 255 && best[1] === 0); dy += Math.max(1, s >> 2)) for (let dx = 0; dx < s; dx += Math.max(1, s >> 2)) {
			const sx = x * s + dx, sy = y * s + dy; if (sx >= png.width || sy >= png.height) continue;
			const i = (sy * png.width + sx) * 4; const px = [png.data[i], png.data[i + 1], png.data[i + 2]];
			if (!best || (px[0] === 255 && px[1] === 0 && px[2] === 0)) best = px;
		}
		const o = (y * w + x) * 4; best = best || [255, 255, 255]; t.data[o] = best[0]; t.data[o + 1] = best[1]; t.data[o + 2] = best[2]; t.data[o + 3] = 255;
	}
	return t;
}

function diffPair(a, b, ma, mb, dir) {
	fs.mkdirSync(path.join(dir, 'diff'), { recursive: true }); fs.mkdirSync(path.join(dir, 'thumbs'), { recursive: true });
	const mbByKey = new Map(mb.shots.map(s => [s.key, s]));
	const res = [];
	for (const sa of ma.shots) {
		const sb = mbByKey.get(sa.key);
		if (!sb) { res.push({ key: sa.key, error: 'missing in ' + b }); continue; }
		const ia = readPng(path.join(OUT, a, 'shots', sa.file)), ib = readPng(path.join(OUT, b, 'shots', sb.file));
		const w = Math.max(ia.width, ib.width), h = Math.max(ia.height, ib.height);
		const pa = pad(ia, w, h), pb = pad(ib, w, h);
		if (flags.has('mask-admin-bar') && sa.id.endsWith('@admin')) for (const im of [pa, pb]) im.data.fill(255, 0, Math.min(h, 46) * w * 4);
		const d = new PNG({ width: w, height: h });
		const n = pixelmatch(pa.data, pb.data, d.data, w, h, { threshold: PM, includeAA: false });
		const mask = new Uint8Array(w * h);
		for (let i = 0; i < w * h; i++) mask[i] = (d.data[i * 4] === 255 && d.data[i * 4 + 1] === 0 && d.data[i * 4 + 2] === 0) ? 1 : 0;
		const bs = n ? bands(mask, w, h) : [];
		const r = {
			key: sa.key, id: sa.id, state: sa.state, viewport: sa.viewport, statusA: sa.status, statusB: sb.status,
			sizeA: [ia.width, ia.height], sizeB: [ib.width, ib.height], changedPixels: n, totalPixels: w * h, pct: +(100 * n / (w * h)).toFixed(4),
			bbox: bs.length ? { x0: Math.min(...bs.map(x => x.x0)), y0: bs[0].y0, x1: Math.max(...bs.map(x => x.x1)), y1: bs[bs.length - 1].y1 } : null,
			bands: bs.slice(0, 12), nBands: bs.length, note: sa.note || sb.note || undefined,
		};
		// Classification (Abra's job is to neutralise WP CSS, so a cross-version diff in PAGE CONTENT is an Abra finding):
		//   chrome       = only the logged-in admin toolbar changed (top 46px of an @admin shot) - not page content
		//   abra-leak    = anything else: WP CSS is still affecting the page. See neutrality.mjs for the offending rules.
		r.classification = !n ? 'identical' : (sa.id.endsWith('@admin') && r.bbox && r.bbox.y1 <= 46) ? 'chrome' : 'abra-failed-to-neutralise-wp-css';
		if (n) {
			// blend: faded page + diff overlay is pixelmatch's own output
			const f = `${sa.key}.png`; fs.writeFileSync(path.join(dir, 'diff', f), PNG.sync.write(d));
			fs.writeFileSync(path.join(dir, 'thumbs', f), PNG.sync.write(thumb(d, 240)));
			r.diff = `diff/${f}`; r.thumb = `thumbs/${f}`;
		}
		res.push(r);
	}
	return res;
}

// ---------- cause analysis (HTML / CSS / computed style) ----------
const ms = (arr) => { const m = new Map(); for (const x of arr) m.set(x, (m.get(x) || 0) + 1); return m; };
function msDiff(a, b) { const A = ms(a), B = ms(b), rem = [], add = []; for (const [k, v] of A) { const d = v - (B.get(k) || 0); for (let i = 0; i < d; i++) rem.push(k); } for (const [k, v] of B) { const d = v - (A.get(k) || 0); for (let i = 0; i < d; i++) add.push(k); } return { removed: rem, added: add }; }
const normHtml = h => stripVer(h).replace(/<meta name="generator"[^>]*>/g, '').replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, m => m.length > 400 ? `<script#${sha(m)}>` : m);
function htmlParts(h) {
	h = normHtml(h);
	const styles = [...h.matchAll(/<style\b([^>]*)>([\s\S]*?)<\/style>/g)].map(m => ({ id: (/id=["']([^"']+)/.exec(m[1]) || [])[1] || '(noid)', css: m[2] }));
	const links = [...h.matchAll(/<link\b[^>]*rel=["']stylesheet["'][^>]*>/g)].map(m => (/id=["']([^"']+)/.exec(m[0]) || [])[1] + ' ' + (/href=["']([^"']+)/.exec(m[0]) || [])[1]);
	const body = h.replace(/<style\b[\s\S]*?<\/style>/g, '').replace(/<head>[\s\S]*?<\/head>/, '');
	return { styles, links, body: body.split(/(?<=>)/).map(s => s.trim()).filter(Boolean) };
}
const rules = css => css.split('}').map(s => s.replace(/\s+/g, ' ').trim()).filter(Boolean).map(s => s + '}');
function causeFor(a, b, results) {
	const cause = { pages: {}, stylesheets: {} };
	const ids = [...new Set(results.filter(r => r.changedPixels).map(r => r.id))];
	for (const id of ids) {
		const fa = path.join(OUT, a, 'html', id + '.html'), fb = path.join(OUT, b, 'html', id + '.html');
		const c = {};
		if (fs.existsSync(fa) && fs.existsSync(fb)) {
			const A = htmlParts(fs.readFileSync(fa, 'utf8')), B = htmlParts(fs.readFileSync(fb, 'utf8'));
			const bd = msDiff(A.body, B.body); c.html = { removed: bd.removed.length, added: bd.added.length, removedSample: bd.removed.slice(0, 8), addedSample: bd.added.slice(0, 8) };
			const ld = msDiff(A.links, B.links); c.stylesheetLinks = ld;
			c.inlineStyles = {};
			const ia = Object.fromEntries(A.styles.map(s => [s.id, s.css])), ib = Object.fromEntries(B.styles.map(s => [s.id, s.css]));
			for (const k of new Set([...Object.keys(ia), ...Object.keys(ib)])) {
				if (ia[k] === ib[k]) continue;
				if (ia[k] === undefined || ib[k] === undefined) { c.inlineStyles[k] = { only: ia[k] === undefined ? b : a, bytes: (ia[k] ?? ib[k]).length }; continue; }
				const rd = msDiff(rules(ia[k]), rules(ib[k])); c.inlineStyles[k] = { removed: rd.removed.slice(0, 12), added: rd.added.slice(0, 12), removedCount: rd.removed.length, addedCount: rd.added.length };
			}
		}
		// computed styles (all viewports)
		c.computed = {};
		for (const vp of VIEWPORTS) {
			const sa = path.join(OUT, a, 'styles', `${id}.${vp.name}.json.gz`), sb = path.join(OUT, b, 'styles', `${id}.${vp.name}.json.gz`);
			if (!fs.existsSync(sa) || !fs.existsSync(sb)) continue;
			const A = JSON.parse(zlib.gunzipSync(fs.readFileSync(sa))), B = JSON.parse(zlib.gunzipSync(fs.readFileSync(sb)));
			const diffs = []; let onlyA = 0, onlyB = 0;
			for (const k of Object.keys(A)) { if (!(k in B)) { onlyA++; continue; } for (const p of STYLE_PROPS) if (A[k][p] !== B[k][p]) diffs.push({ el: k, cls: A[k]._c, prop: p, a: A[k][p], b: B[k][p] }); }
			for (const k of Object.keys(B)) if (!(k in A)) onlyB++;
			c.computed[vp.name] = { elementsCompared: Object.keys(A).length, propDiffs: diffs.length, elementsOnlyInA: onlyA, elementsOnlyInB: onlyB, sample: diffs.slice(0, 10) };
		}
		cause.pages[id] = c;
	}
	// external stylesheets, global (by path)
	const ma = readJson(path.join(OUT, a, 'manifest.json')).css, mb = readJson(path.join(OUT, b, 'manifest.json')).css;
	for (const k of new Set([...Object.keys(ma), ...Object.keys(mb)])) {
		if (!ma[k] || !mb[k]) { cause.stylesheets[k] = { only: ma[k] ? a : b }; continue; }
		const ta = fs.readFileSync(path.join(OUT, a, ma[k]), 'utf8'), tb = fs.readFileSync(path.join(OUT, b, mb[k]), 'utf8');
		if (ta === tb) continue;
		const rd = msDiff(rules(ta), rules(tb));
		cause.stylesheets[k] = { removedCount: rd.removed.length, addedCount: rd.added.length, removed: rd.removed.slice(0, 25), added: rd.added.slice(0, 25) };
	}
	return cause;
}

// ---------- report ----------
function report(allPairs) {
	const L = [`# Abra visual regression report`, ``, `Classification: \`chrome\` = logged-in admin toolbar only (not page content); \`abra-failed-to-neutralise-wp-css\` = WP CSS still changes the rendered page between versions (a finding against Abra). Rule-level attribution: neutrality.mjs.`, ``, `Threshold: ${THRESH}% changed pixels per page/viewport (pixelmatch colour threshold ${PM}). Base ${BASE}.`, ``];
	for (const p of allPairs) {
		const rs = p.results; const changed = rs.filter(r => r.changedPixels);
		L.push(`## ${p.a} vs ${p.b}`, ``, `${rs.length} shots compared, ${changed.length} with non-zero diff, ${p.failures.length} over threshold.`, ``);
		if (changed.length) {
			L.push(`| page | state | viewport | classification | changed % | px | size A -> B | bbox (x0,y0,x1,y1) | bands | diff |`, `|---|---|---|---|---|---|---|---|---|---|`);
			for (const r of changed.sort((x, y) => y.pct - x.pct)) {
				const bb = r.bbox ? `${r.bbox.x0},${r.bbox.y0},${r.bbox.x1},${r.bbox.y1}` : '';
				const bands = r.bands.slice(0, 3).map(b => `y${b.y0}-${b.y1}`).join(' ') + (r.nBands > 3 ? ` (+${r.nBands - 3})` : '');
				L.push(`| ${r.id} | ${r.state || '-'} | ${r.viewport} | ${r.classification} | ${r.pct}${r.pct > THRESH && r.classification !== 'chrome' ? ' **FAIL**' : ''} | ${r.changedPixels} | ${r.sizeA.join('x')} -> ${r.sizeB.join('x')} | ${bb} | ${bands} | [![](${p.name}/${r.thumb})](${p.name}/${r.diff}) |`);
			}
			L.push(``);
		}
		const same = rs.filter(r => !r.changedPixels && !r.error).length; L.push(`Identical: ${same} shots.`, ``);
		const st = rs.filter(r => r.statusA !== r.statusB); if (st.length) L.push(`HTTP status differences: ${st.map(r => `${r.key} ${r.statusA}->${r.statusB}`).join(', ')}`, ``);
		const cs = p.cause.stylesheets; const ck = Object.keys(cs);
		if (ck.length) { L.push(`### Changed external stylesheets (${p.a} -> ${p.b})`, ``); for (const k of ck) L.push(`- \`${k}\`: ${cs[k].only ? 'only in ' + cs[k].only : `-${cs[k].removedCount}/+${cs[k].addedCount} rules`}`); L.push(``); }
		for (const [id, c] of Object.entries(p.cause.pages)) {
			L.push(`### Cause data: ${id}`, ``);
			if (c.html) L.push(`- body HTML: -${c.html.removed}/+${c.html.added} fragments`);
			if (c.stylesheetLinks && (c.stylesheetLinks.added.length || c.stylesheetLinks.removed.length)) L.push(`- stylesheet links: removed ${JSON.stringify(c.stylesheetLinks.removed)}, added ${JSON.stringify(c.stylesheetLinks.added)}`);
			for (const [k, v] of Object.entries(c.inlineStyles || {})) L.push(`- inline style \`${k}\`: ${v.only ? 'only in ' + v.only : `-${v.removedCount}/+${v.addedCount} rules`}`);
			for (const [vp, v] of Object.entries(c.computed)) L.push(`- computed styles @${vp}: ${v.propDiffs} property diffs over ${v.elementsCompared} elements` + (v.sample[0] ? `; e.g. \`${v.sample[0].el}\` ${v.sample[0].prop}: ${v.sample[0].a} -> ${v.sample[0].b}` : ''));
			L.push(``);
		}
	}
	fs.writeFileSync(path.join(OUT, 'report.md'), L.join('\n'));
}

// ---------- main ----------
(async () => {
	const caps = {};
	for (const l of [...new Set(pairs.flat())]) {
		if (!labels.includes(l)) die(`pair label ${l} not in --versions`);
	}
	for (const l of labels) {
		const mf = path.join(OUT, l, 'manifest.json');
		caps[l] = flags.has('skip-capture') && fs.existsSync(mf) ? readJson(mf) : await capture(l);
	}
	const all = [];
	for (const [a, b] of pairs) {
		const name = `${a}__vs__${b}`; const dir = path.join(OUT, name);
		fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
		const results = diffPair(a, b, caps[a], caps[b], dir);
		const failures = results.filter(r => r.error || (r.pct > THRESH && r.classification !== 'chrome') || r.statusA !== r.statusB).map(r => r.key);
		const cause = causeFor(a, b, results);
		const maxPct = Math.max(0, ...results.map(r => r.pct || 0));
		all.push({ name, a, b, threshold: THRESH, maxPct, failures, results, cause });
		console.log(`${a} vs ${b}: ${results.filter(r => r.changedPixels).length}/${results.length} shots differ, max ${maxPct}%, ${failures.length} over ${THRESH}%`);
	}
	writeJson(path.join(OUT, 'results.json'), { generated: new Date().toISOString(), threshold: THRESH, pixelmatchThreshold: PM, pairs: all });
	report(all);
	const bad = all.flatMap(p => p.failures.map(f => `${p.name}: ${f}`));
	if (bad.length) { console.error(`FAIL: ${bad.length} shot(s) over threshold ${THRESH}%:\n  ` + bad.join('\n  ')); process.exit(1); }
	console.log(`OK. Report: ${path.join(OUT, 'report.md')}`);
})().catch(e => { console.error(e); process.exit(2); });

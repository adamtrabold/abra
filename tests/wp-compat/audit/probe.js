// Runtime probes for behaviours that depend on core internals (3a-3d). Needs `playwright` resolvable (NODE_PATH).
// usage: node probe.js <base-url>        (fixture site, admin/admin; getComputedStyle / DOM only - no screenshots)
const { chromium } = require('playwright');
const base = process.argv[2].replace(/\/$/, '');
function spec(sel) { // approximate selector specificity [a,b,c] for one complex selector
	let a = 0, b = 0, c = 0; sel = sel.trim();
	sel = sel.replace(/:where\([^)]*\)/g, '');
	sel = sel.replace(/:(not|is|has)\(([^)]*)\)/g, (m, f, arg) => { const parts = arg.split(',').map(spec); const mx = parts.sort((x, y) => (y[0] - x[0]) || (y[1] - x[1]) || (y[2] - x[2]))[0] || [0, 0, 0]; a += mx[0]; b += mx[1]; c += mx[2]; return ''; });
	a += (sel.match(/#[\w-]+/g) || []).length;
	b += (sel.match(/\.[\w-]+|\[[^\]]+\]|:(?!:)[\w-]+/g) || []).length;
	c += (sel.replace(/\[[^\]]*\]|[.#:][\w-]+|\([^)]*\)/g, ' ').match(/(^|[\s>+~])[a-zA-Z][\w-]*/g) || []).length + (sel.match(/::[\w-]+/g) || []).length;
	return [a, b, c];
}
const collect = ([propNames, selMatch]) => { // runs in page: all matching declarations for the first submenu container, in cascade-relevant order
	const el = document.querySelector(selMatch); if (!el) return { error: 'no element' };
	const out = []; let order = 0;
	const walk = (rules, sheetName, media) => { for (const r of rules) {
		if (r.cssRules && r.selectorText === undefined) { if (r.media && !window.matchMedia(r.media.mediaText).matches) continue; walk(r.cssRules, sheetName, r.media ? r.media.mediaText : media); continue; }
		if (!r.selectorText) continue;
		let matched = []; for (const s of r.selectorText.split(/,(?![^(]*\))/)) { try { if (el.matches(s.trim())) matched.push(s.trim()); } catch (e) {} }
		order++;
		if (!matched.length) continue;
		for (const p of propNames) { const v = r.style.getPropertyValue(p); if (v) out.push({ prop: p, value: v, important: r.style.getPropertyPriority(p) === 'important', selector: matched.join(' , '), sheet: sheetName, order }); }
	} };
	[...document.styleSheets].forEach((ss, i) => { let rules; try { rules = ss.cssRules; } catch (e) { return; } walk(rules, ss.ownerNode.id || ss.href || 'sheet' + i, null); });
	const cs = getComputedStyle(el);
	return { computed: Object.fromEntries(propNames.map(p => [p, cs.getPropertyValue(p)])), decls: out };
};
(async () => {
	const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } }); const p = await ctx.newPage();
	const res = {};
	const sheets = async (url) => { await p.goto(base + url, { waitUntil: 'load' }); const info = await p.evaluate(() => { const j = document.getElementById('abra-probe'); return { probe: j ? JSON.parse(j.textContent) : null, nodes: [...document.querySelectorAll('link[rel=stylesheet], style')].map(n => (n.tagName === 'LINK' ? 'link#' + n.id : 'style#' + n.id)) }; }); return info; };

	// ---- (a) nav submenu
	const props = ['background-color', 'color', 'border-top-style', 'border-top-width', 'border-top-color'];
	for (const [label, url] of [['home', '/?abra_probe=info'], ['kitchen-sink', '/kitchen-sink/?abra_probe=info']]) {
		await p.goto(base + url, { waitUntil: 'load' });
		const sel = '.wp-block-navigation .wp-block-navigation__submenu-container';
		const r = await p.evaluate(collect, [props, sel]);
		r.decls.forEach(d => { d.specificity = spec(d.selector.split(' , ')[0]).join(','); });
		// with Abra's inline override removed -> shows what core alone does
		const noOverride = await p.evaluate(([props, sel]) => { const st = document.getElementById('abra-style-inline-css'); const had = !!st; if (st) st.disabled = true; const cs = getComputedStyle(document.querySelector(sel)); const o = { hadInline: had, computed: Object.fromEntries(props.map(x => [x, cs.getPropertyValue(x)])) }; if (st) st.disabled = false; return o; }, [props, sel]);
		const parentBg = await p.evaluate(sel => getComputedStyle(document.querySelector(sel).parentElement).backgroundColor, sel);
		// hover state (About -> submenu visible), computed again
		let hover = null; try { await p.hover('.wp-block-navigation-item.has-child >> nth=0'); await p.waitForTimeout(400); hover = await p.evaluate(sel => { const cs = getComputedStyle(document.querySelector(sel)); return { bg: cs.backgroundColor, color: cs.color, border: cs.borderTopStyle + ' ' + cs.borderTopWidth, visibility: cs.visibility, opacity: cs.opacity }; }, sel); } catch (e) { hover = 'hover failed: ' + e.message.slice(0, 80); }
		res['3a_' + label] = { withAbraOverride: r.computed, withoutAbraOverride: noOverride, parentBg, hover, decls: r.decls.filter(d => /submenu|navigation/.test(d.selector)) };
	}
	// ---- (b)/(c) stylesheet lists
	for (const [label, url] of [['home', '/?abra_probe=info'], ['kitchen-sink', '/kitchen-sink/?abra_probe=info'], ['kitchen-sink noseparate', '/kitchen-sink/?abra_probe=info,noseparate'], ['kitchen-sink nowbs', '/kitchen-sink/?abra_probe=info,nowbs']]) {
		const s = await sheets(url); res['3bc_' + label] = s;
	}
	// decorative theme styles actually applied (kitchen sink): quote / table / pullquote borders
	for (const [label, url] of [['default', '/kitchen-sink/'], ['nowbs', '/kitchen-sink/?abra_probe=nowbs'], ['noseparate', '/kitchen-sink/?abra_probe=noseparate']]) {
		await p.goto(base + url, { waitUntil: 'load' });
		res['3b_decor_' + label] = await p.evaluate(() => { const g = (s, pr) => { const e = document.querySelector(s); return e ? getComputedStyle(e).getPropertyValue(pr) : 'n/a'; };
			return { 'quote border-left': g('.wp-block-quote', 'border-left-style') + ' ' + g('.wp-block-quote', 'border-left-width'), 'pullquote border-top': g('.wp-block-pullquote', 'border-top-style') + ' ' + g('.wp-block-pullquote', 'border-top-width'), 'table td border': g('.wp-block-table td', 'border-top-style') + ' ' + g('.wp-block-table td', 'border-top-width'), 'separator': g('.wp-block-separator', 'border-top-width'), 'image figcaption font-size': g('.wp-block-image figcaption', 'font-size'), 'code padding': g('.wp-block-code', 'padding-top'), 'search button': g('.wp-block-search__button', 'padding-top'),
				themeSheets: [...document.querySelectorAll('link[rel=stylesheet]')].map(l => l.id).filter(i => /-theme-css|library-theme/.test(i)) }; });
	}
	// ---- (d) editor styles in editor iframes (login first)
	await p.goto(base + '/wp-login.php'); await p.fill('#user_login', 'admin'); await p.fill('#user_pass', 'admin'); await Promise.all([p.waitForNavigation(), p.click('#wp-submit')]);
	const ed = {};
	for (const [label, url] of [['site-editor template canvas', '/wp-admin/site-editor.php?postType=wp_template&postId=abra%2F%2Findex&canvas=edit'], ['post editor (page)', '/wp-admin/post-new.php?post_type=page']]) {
		await p.goto(base + url, { waitUntil: 'load' });
		try {
			await p.waitForSelector('iframe[name="editor-canvas"]', { timeout: 45000 });
			const fr = p.frame({ name: 'editor-canvas' }); await fr.waitForSelector('body', { timeout: 20000 }); await p.waitForTimeout(2500);
			ed[label] = await fr.evaluate(() => ({ marker: getComputedStyle(document.body).getPropertyValue('--abra-editor-marker').trim(), globalMarginBody: getComputedStyle(document.body).margin, styleNodes: document.querySelectorAll('style').length, hasEditorCssText: [...document.querySelectorAll('style')].some(s => s.textContent.includes('abra-editor-marker')) }));
		} catch (e) { ed[label] = 'ERR ' + e.message.slice(0, 120); }
	}
	res['3d_editor'] = ed;
	console.log(JSON.stringify(res, null, 1)); await b.close();
})();

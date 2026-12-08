// Lists declarations from WP-originated stylesheets (everything except abra-* sheets) that match an element on the page
// and set decorative/typographic/spacing properties, grouped by sheet. usage: node leaks.js <base> <path>
const { chromium } = require('../playwright.cjs');
(async () => {
	const [base, path] = [process.argv[2].replace(/\/$/, ''), process.argv[3] || '/kitchen-sink/'];
	const b = await chromium.launch(); const p = await (await b.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
	await p.goto(base + path, { waitUntil: 'load' });
	const out = await p.evaluate(() => {
		const PROPS = /^(color|background.*|border.*|font.*|line-height|letter-spacing|text-(transform|decoration|shadow|indent)|box-shadow|padding.*|margin.*|outline.*|opacity|gap|--wp--(preset|custom).*)$/;
		const res = {}; const add = (sheet, sel, prop, val) => { const k = sheet; (res[k] = res[k] || {}); (res[k][prop] = res[k][prop] || new Set()).add(sel.slice(0, 70) + ' => ' + val.slice(0, 40)); };
		const walk = (rules, name) => { for (const r of rules) {
			if (r.cssRules && r.selectorText === undefined) { if (r.media && !matchMedia(r.media.mediaText).matches) continue; walk(r.cssRules, name); continue; }
			if (!r.selectorText || r.selectorText.startsWith(':root') || r.selectorText === 'body' && false) {}
			if (!r.selectorText) continue;
			let hit = false; try { hit = document.querySelector(r.selectorText.replace(/::?[a-z-]+(\([^)]*\))?$/, '')) !== null; } catch (e) {}
			if (!hit) continue;
			for (let i = 0; i < r.style.length; i++) { const pr = r.style[i]; if (PROPS.test(pr) && !pr.startsWith('--')) add(name, r.selectorText, pr, r.style.getPropertyValue(pr)); }
		} };
		[...document.styleSheets].forEach((ss, i) => { const n = ss.ownerNode.id || ss.href || 'sheet' + i; if (/^abra-/.test(n)) return; try { walk(ss.cssRules, n); } catch (e) {} });
		return Object.fromEntries(Object.entries(res).map(([s, pr]) => [s, Object.fromEntries(Object.entries(pr).map(([k, v]) => [k, [...v].slice(0, 3)]))]));
	});
	for (const [s, pr] of Object.entries(out)) { console.log('## ' + s); for (const [k, v] of Object.entries(pr)) console.log('   ' + k + ': ' + v.join(' | ')); }
	await b.close();
})();

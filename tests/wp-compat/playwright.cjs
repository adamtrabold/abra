// The one place every wp-compat suite gets Playwright from.
//
//   CommonJS:  const { chromium } = require('../playwright.cjs');
//   ESM:       const { chromium } = createRequire(import.meta.url)('../playwright.cjs');
//   node -e:   require(process.env.WPC_PLAYWRIGHT)     (lib.sh exports WPC_PLAYWRIGHT)
//
// Order:
//   1. tests/wp-compat/node_modules: `npm ci` in tests/wp-compat installs the version pinned in package.json
//      (CI does this, then `npx playwright install --with-deps chromium`).
//   2. Anything node itself resolves from here (NODE_PATH, a parent node_modules).
//   3. Each NODE_PATH entry, /opt/node-tools/node_modules and `npm root -g`: a preinstalled Playwright with its
//      Chromium already downloaded (the agent sandbox). Nothing needs installing there; don't run `playwright install`.
'use strict';
const path = require('path');

function* candidates() {
	yield path.join(__dirname, 'node_modules', 'playwright');
	yield 'playwright';
	for (const p of (process.env.NODE_PATH || '').split(path.delimiter).filter(Boolean)) yield path.join(p, 'playwright');
	yield '/opt/node-tools/node_modules/playwright';
	try {
		const g = require('child_process').execSync('npm root -g', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
		if (g) yield path.join(g, 'playwright');
	} catch { /* no npm */ }
}

let found = null;
for (const c of candidates()) {
	try { found = require(c); break; } catch (e) { if (e.code !== 'MODULE_NOT_FOUND') throw e; }
}
if (!found) {
	console.error('Playwright not found. Run `npm ci` in tests/wp-compat, then `npx playwright install chromium` once '
		+ '(or put an existing install, with its browsers, on NODE_PATH). See tests/wp-compat/README.md.');
	process.exit(2);
}
module.exports = found;

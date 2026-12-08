# a11y / front-end runtime checks

`./run.sh 7.2 8141 /tmp/x/w72 [outdir]` (run `npm ci` in tests/wp-compat first; see ../README.md). Chromium only (no firefox/webkit in the sandbox).
Scripts (each: `node X.js <baseUrl> <label> <outDir>`): `axe-structure.js` (axe-core, desktop+mobile, submenu open, admin design-system,
structure/headings/landmarks), `keyboard.js` (Tab/Enter/Space/Escape/Arrow, focus-visible, outline-suppression scan), `submenu.js`
(submenu inside viewport at 4 widths), `runtime.js` (console/network/stylesheets/CLS, median-of-5 timing), `rtl.js` (cookie-driven RTL via
`force-rtl-mu.php`, no language pack), `emulate.js` (reduced-motion, forced-colors, dark, print, 320px).

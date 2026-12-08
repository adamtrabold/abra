// Shared helpers for the Abra security tests. Usage: require('./lib')
// Env: B (base url, default http://localhost:8161), W (site workdir with wp-cli.phar + wordpress/, default
// <os tmpdir>/abra-security/w1). run-all.sh sets both.
const { request } = require('../playwright.cjs');
const { execFileSync, spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const B = process.env.B || 'http://localhost:8161';
const W = process.env.W || path.join(os.tmpdir(), 'abra-security', 'w1');
const WP = `${W}/wordpress`;
const THEMES = `${WP}/wp-content/themes`;

function wp(...args) {
  const r = spawnSync('php', [`${W}/wp-cli.phar`, '--allow-root', `--path=${WP}`, ...args], { encoding: 'utf8' });
  return (r.stdout || '').trim() + (r.status ? `\n[wp exit ${r.status}] ${r.stderr}` : '');
}
function wpEval(code) { return wp('eval', code); }

async function login(user, pass) {
  const ctx = await request.newContext({ baseURL: B, maxRedirects: 0 });
  await ctx.post('/wp-login.php', { form: { log: user, pwd: pass || user, 'wp-submit': 'Log In', redirect_to: B + '/wp-admin/', testcookie: 1 }, headers: { Cookie: 'wordpress_test_cookie=WP%20Cookie%20check' } });
  return ctx;
}
async function anon() { return request.newContext({ baseURL: B, maxRedirects: 0 }); }
async function scrape(ctx, url, name) {
  const r = await ctx.get(url);
  const t = await r.text();
  const m = t.match(new RegExp(`name="${name}"[^>]*value="([^"]+)"`)) || t.match(new RegExp(`value="([^"]+)"[^>]*name="${name}"`));
  return { status: r.status(), nonce: m && m[1], text: t };
}
function themeDirs() { return fs.readdirSync(THEMES).sort(); }
// Reset state between cases: remove generated themes, reactivate abra, clear flags.
function reset(keep = ['abra', 'index.php', 'twentytwentyfive', 'twentytwentyfour', 'twentytwentythree', 'ipsum']) {
  wp('theme', 'activate', 'abra');
  for (const d of fs.readdirSync(THEMES)) if (!keep.includes(d)) fs.rmSync(`${THEMES}/${d}`, { recursive: true, force: true });
  wp('option', 'delete', 'abra_setup_complete'); wp('option', 'delete', 'abra_child_dismissed');
}
// Assertion output: "PASS|FAIL <name> [detail]"; failures are counted and set the exit code via done().
let failures = 0;
function check(name, cond, detail = '') { if (!cond) failures++; console.log(`${cond ? 'PASS' : 'FAIL'} ${name}${detail ? '  [' + String(detail).slice(0, 300) + ']' : ''}`); return cond; }
function done() { console.log(failures ? `== ${failures} FAILED` : '== all passed'); process.exit(failures ? 1 : 0); }
// Follow a handler redirect with the same (logged-in) context and return the Abra result notice: {title, items:[{ok,text}]}.
async function resultNotice(ctx, location) {
  if (!location) return { title: null, items: [] };
  const t = await (await ctx.get(location.replace(B, ''))).text();
  const n = t.match(/<div class="notice [^"]*" id="abra-result-notice">([\s\S]*?)<\/div>/);
  if (!n) return { title: null, items: [] };
  const strip = h => h.replace(/<[^>]+>/g, ' ').replace(/&#8220;|&#8221;/g, '"').replace(/&#8217;/g, "'").replace(/\s+/g, ' ').trim();
  const items = [...n[1].matchAll(/<li data-abra-ok="(\w+)">([\s\S]*?)<\/li>/g)].map(m => ({ ok: m[1], text: strip(m[2]) }));
  return { title: strip((n[1].match(/<strong>([\s\S]*?)<\/strong>/) || [, ''])[1]), items };
}
function sh(cmd) { return spawnSync('bash', ['-c', cmd], { encoding: 'utf8' }).stdout.trim(); }
module.exports = { check, done, resultNotice, B, W, WP, THEMES, wp, wpEval, login, anon, scrape, themeDirs, reset, sh, fs, spawnSync, execFileSync };

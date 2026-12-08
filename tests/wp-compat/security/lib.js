// Shared helpers for the Abra security tests. Usage: require('./lib')
// Env: B (base url, default http://localhost:8161), W (workdir with wp-cli.phar + wordpress/)
const { request } = require('playwright');
const { execFileSync, spawnSync } = require('child_process');
const fs = require('fs');
const B = process.env.B || 'http://localhost:8161';
const W = process.env.W || '/tmp/claude-0/s/357638197649/scratchpad/security/w1';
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
function sh(cmd) { return spawnSync('bash', ['-c', cmd], { encoding: 'utf8' }).stdout.trim(); }
module.exports = { B, W, WP, THEMES, wp, wpEval, login, anon, scrape, themeDirs, reset, sh, fs, spawnSync, execFileSync };

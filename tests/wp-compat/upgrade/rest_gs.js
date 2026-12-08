// node rest_gs.js <base> <gs-id> : authenticated HTTP GET of /wp/v2/global-styles/<id> and templates, via the real REST endpoint
const { chromium } = require('../playwright.cjs');
(async () => { const [base,id]=process.argv.slice(2); const b=await chromium.launch(); const p=await b.newPage();
 await p.goto(base+'/wp-login.php'); await p.fill('#user_login','admin'); await p.fill('#user_pass','admin'); await Promise.all([p.waitForNavigation(),p.click('#wp-submit')]);
 await p.goto(base+'/wp-admin/site-editor.php'); const nonce=await p.evaluate(()=>window.wpApiSettings&&wpApiSettings.nonce);
 const r=await p.evaluate(async ([base,id,nonce])=>{const out={};for(const u of [`/wp-json/wp/v2/global-styles/${id}`,'/wp-json/wp/v2/templatesupgrade-proj//index','/wp-json/wp/v2/template-parts/upgrade-proj//header']){const x=await fetch(base+u,{headers:{'X-WP-Nonce':nonce}});const j=await x.json();out[u]={status:x.status,styles_color:j.styles&&j.styles.color,marker:/USER/.test(JSON.stringify(j.content||''))};}return out;},[base,id,nonce]);
 console.log(JSON.stringify(r)); await b.close(); })();

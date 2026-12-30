// Fotogramas del video: node video/render.cjs URL CARPETA [desde] [hasta] [salto] [ancho]   (necesita Playwright y un servidor estático en la raíz)
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const [url, out, from = 0, to = 599, step = 1, width = 1080] = process.argv.slice(2).map((x, i) => (i > 1 ? +x : x));
(async () => {
  fs.mkdirSync(out, { recursive: true }); const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: width / 2, height: width / 9 * 8 }, deviceScaleFactor: 2 }); p.setDefaultTimeout(0); p.on('pageerror', (e) => { console.error('ERROR', e.message); process.exitCode = 1; });
  await p.addInitScript(() => { let s = 1; Math.random = () => (s = (s * 16807) % 2147483647) / 2147483647; }); await p.goto(url + 'index.html?test&q=0'); await p.waitForFunction(() => window.__ready);
  await p.evaluate(async () => { document.querySelector('#i-demo').click(); window.__v = await import('/video/promo.js'); await document.fonts.load('40px Bungee', '¿¡'); await document.querySelector('#v-gift img').decode(); });
  for (let i = from; i <= to; i += step) { const f = path.join(out, String(i).padStart(4, '0') + '.png'); if (step === 1 && fs.existsSync(f)) continue; await p.evaluate((n) => __v.frame(n), i); await p.screenshot({ path: f + '.tmp', type: 'png' }); fs.renameSync(f + '.tmp', f); }
  if (to >= 599 && from === 0 || process.env.AUDIO) { const r = await p.evaluate(() => { __v.frame(599, false); return __v.sfx(); }); fs.writeFileSync(path.join(out, 'sfx.f32'), Buffer.from(r.pcm, 'base64')); fs.writeFileSync(path.join(out, 'sfx.json'), JSON.stringify(r.log)); }
  await b.close();
})();

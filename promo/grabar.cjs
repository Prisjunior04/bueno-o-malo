// Graba planos del video: node promo/grabar.cjs <carpeta> <planos|todos> [--rapido]    (necesita Playwright y `python3 -m http.server 8123` en la raíz)
// Cada fotograma se simula y dibuja por separado: el resultado no depende de la velocidad del equipo. Continúa donde se quedó.
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'); const [out, which] = process.argv.slice(2), fast = process.argv.includes('--rapido');
(async () => {
  fs.mkdirSync(out, { recursive: true }); const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 540, height: 960 }, deviceScaleFactor: fast ? 0.5 : 2 }); p.on('pageerror', (e) => console.error('ERROR', e.message)); const ph = path.join(out, 'fotos.json');
  const photos = fs.existsSync(ph) ? JSON.parse(fs.readFileSync(ph)) : null; await p.addInitScript((x) => { if (x) window.__photos = x; let s = 7; Math.random = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; }, photos);
  await p.goto('http://localhost:8123/index.html?test&q=' + (fast ? 3 : 0)); await p.waitForFunction(() => window.__ready, null, { timeout: 300000 }); await p.evaluate(async () => { window.P = await import('/promo/escena.js'); P.takeOver(); });
  if (which === 'fotos') { fs.writeFileSync(ph, JSON.stringify(await p.evaluate(() => P.portraits()))); return b.close(); }
  const total = await p.evaluate(() => P.SHOTS.length), list = which === 'todos' ? [...Array(total).keys()] : which.split(',').map(Number);
  for (const i of list) {
    const dir = path.join(out, String(i).padStart(2, '0')); fs.mkdirSync(dir, { recursive: true }); if (fs.existsSync(dir + '/ok')) continue; const n = await p.evaluate((i) => P.begin(i), i), t = Date.now(), every = fast ? 14 : 1; let last;
    for (let f = 0; f < n; f++) { if (fast && f % every && !(f === n - 1)) { last = await p.evaluate(() => { const d = __game.draw; __game.draw = () => {}; const r = P.frame(true); __game.draw = d; return r; }); continue; } last = await p.evaluate((q) => P.frame(q), fast); await p.screenshot({ path: `${dir}/${String(f).padStart(4, '0')}.jpg`, type: 'jpeg', quality: fast ? 85 : 98 }); }
    fs.writeFileSync(dir + '.json', JSON.stringify(await p.evaluate(() => P.sound()))); fs.writeFileSync(dir + '/ok', ''); console.log(`plano ${i}: ${n} fotogramas en ${((Date.now() - t) / 1000).toFixed(0)} s`, JSON.stringify(last));
  } await b.close();
})();

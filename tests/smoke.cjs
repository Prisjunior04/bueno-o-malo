// Prueba funcional: node tests/smoke.cjs [url]   (necesita Playwright con Chromium y un servidor estático)
const { chromium } = require('playwright'), assert = require('assert'); const url = (process.argv[2] || 'http://localhost:8123/') + 'index.html?test&q=4';
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 320, height: 568 } }), errs = [];
  p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text())); p.on('response', (r) => r.status() >= 400 && errs.push(r.status() + ' ' + r.url()));
  await p.goto(url); await p.waitForFunction(() => window.__ready, { timeout: 50000 }); const ok = (n) => console.log('ok  ' + n);
  const run = (s, draw) => p.evaluate(([s, draw]) => { const g = __game; for (let i = 0; i < s * 30; i++) g.step(1 / 30); if (draw) g.draw(); return { ph: g.director.phase, sc: { ...g.director.score }, q: g.queue.list.map((x) => x.name), cur: g.director.cur?.p?.name, num: g.director.num }; }, [s, draw]);
  let r = await run(4); assert(r.cur && r.q.length >= 4); ok('demo llena la cola y entra el primero: ' + r.cur);
  await p.click('#gear'); await p.fill('#i-name', '<b>Ana</b>'); await p.fill('#i-text', 'Hola <img src=x onerror=alert(1)>'); await p.click('#f-add .main'); r = await run(0.1); assert.equal(r.q[0], '<b>Ana</b>'); assert.equal(await p.locator('#panel img').count(), 0); ok('participante real pasa delante de la demo y el HTML no se interpreta');
  await p.click('#b-pause'); const t0 = await p.evaluate(() => __game.director.cur.pos.x + __game.cam.time); await run(2); assert.equal(t0, await p.evaluate(() => __game.director.cur.pos.x + __game.cam.time)); await p.click('#b-pause'); ok('pausar / continuar');
  await p.click('#b-skip'); r = await run(3.5); assert.equal(r.cur, '<b>Ana</b>'); assert.deepEqual(r.sc, { good: 0, bad: 0 }); ok('saltar turno no puntúa y entra Ana');
  await p.click('#i-reads');
  for (const [v, rn] of [['good', 0.1], ['bad', 0.9]]) {
    await p.evaluate((x) => (__game.director.rng = () => x), rn); const s0 = (await run(0)).sc[v]; let n = 0; do r = await run(0.25); while (r.ph !== v && n++ < 200); assert.equal(r.sc[v], s0 + 1); const name = r.cur; ok('veredicto ' + v + ' suma 1');
    await run(1); await p.click('#b-replay'); r = await run(2.5); assert.equal(r.cur, name); assert.equal(r.sc[v], s0 + 1); ok('repetir ' + v + ' no vuelve a puntuar'); n = 0; do r = await run(0.25); while (r.cur === name && n++ < 120); assert(r.cur !== name); ok('la salida ' + v + ' termina y entra el siguiente');
  }
  await p.click('#b-reset'); assert.equal(await p.textContent('#s-good'), '0'); ok('reiniciar marcadores');
  await p.click('#i-demo'); r = await run(0.1); assert.equal(r.q.length, 0); await run(30); r = await run(0.1); assert(!r.cur); ok('sin demo ni cola: espera sin fallar'); await p.click('#i-demo');
  // resistencia: muchos turnos sin crecer en memoria de GPU, tareas ni actores
  await p.evaluate(() => (__game.director.rng = Math.random)); for (let i = 0; i < 45; i++) await run(20, true); const m = () => p.evaluate(() => { const g = __game; return { geo: g.renderer.info.memory.geometries, tex: g.renderer.info.memory.textures, prog: g.renderer.info.programs.length, tasks: g.director.tasks.length, busy: g.director.actors.filter((a) => !a.free).length, turns: g.director.num, bad: g.director.actors.some((a) => !a.free && !(a.pos.y > -0.01)) }; });
  const a = await m(); for (let i = 0; i < 90; i++) await run(20, true); const c = await m(); console.log(a, c); assert(c.geo <= a.geo + 3 && c.tex <= a.tex + 3 && c.tasks <= 4 && c.busy <= 6 && !c.bad); ok(`resistencia: ${c.turns} turnos sin fugas`);
  // equidad del azar
  const s = await p.evaluate(() => { let n = 0; for (let i = 0; i < 1e5; i++) n += __game.director.rng() < 0.5; return n / 1e5; }); assert(Math.abs(s - 0.5) < 0.01); ok('azar 50/50: ' + s);
  await p.click('#b-full'); assert(!(await p.isVisible('#gear')) && !(await p.isVisible('#panel'))); ok('modo sin controles'); await p.mouse.dblclick(150, 250); await p.waitForTimeout(100); assert(await p.isVisible('#gear')); ok('doble toque los recupera');
  assert.deepEqual(errs, []); ok('sin errores de consola ni de red'); await b.close();
})().catch((e) => { console.error('FALLO', e); process.exit(1); });

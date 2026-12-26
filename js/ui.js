// Interfaz: tarjeta, marcadores, rótulo de veredicto y panel de control (separado de la escena).
const $ = (id) => document.getElementById(id);
export class UI {
  constructor({ director, queue, demo, sound, st, box }) {
    Object.assign(this, { director, queue, demo, sound, st, box }); const B = document.body.classList, card = $('card'), banner = $('banner');
    const layout = () => { $('score').style.transform = card.classList.contains('on') ? `translateY(${card.offsetHeight + box.clientWidth * 0.03}px)` : ''; };
    director.addEventListener('card', ({ detail: { p, num, replay } }) => { card.className = 'on'; $('c-num').textContent = `Participante n.º ${num}`; $('c-tag').textContent = replay ? 'Repetición' : 'En juicio'; $('c-name').textContent = p.name; $('c-text').textContent = `«${p.comment}»`; layout(); });
    director.addEventListener('verdict', ({ detail: { v, score, p } }) => { card.classList.add(v); $('c-tag').textContent = v === 'good' ? '¡Bueno!' : '¡Malo!'; banner.firstElementChild.textContent = v === 'good' ? '¡Bueno!' : '¡Malo!'; banner.lastElementChild.textContent = v === 'good' ? 'Al portal dorado' : 'Le toca cocotazo'; banner.className = v; void banner.offsetWidth; banner.classList.add('on'); this.score(score, v); });
    director.addEventListener('score', ({ detail }) => this.score(detail)); director.addEventListener('done', () => { card.className = ''; banner.className = ''; layout(); });
    addEventListener('resize', layout);
    // --- panel
    const open = (v) => { B.toggle('open', v); $('gear').setAttribute('aria-expanded', v); }; $('gear').onclick = () => open(true); $('p-close').onclick = () => open(false);
    $('f-add').onsubmit = (e) => { e.preventDefault(); const p = queue.add({ name: $('i-name').value, comment: $('i-text').value }); if (!p) return this.toast('Escribe un nombre (o la cola está llena).'); $('i-name').value = $('i-text').value = ''; $('i-name').blur(); $('i-text').blur(); this.toast(`${p.name} ya está en la fila`); };
    $('b-pause').onclick = () => { st.paused = !st.paused; $('b-pause').textContent = st.paused ? 'Continuar' : 'Pausar'; $('b-pause').setAttribute('aria-pressed', st.paused); if (sound.ctx) st.paused ? sound.ctx.suspend() : sound.ctx.resume(); };
    const resume = () => { if (st.paused) $('b-pause').click(); };
    $('b-skip').onclick = () => { resume(); this.toast(director.skip() ? 'Turno saltado' : 'No hay nadie en la plataforma'); };
    $('b-replay').onclick = () => { resume(); const r = director.replay(); this.toast(r === 'now' ? 'Repitiendo el último veredicto' : r === 'later' ? 'Se repetirá al terminar este turno' : 'Todavía no hay veredictos'); };
    $('b-reset').onclick = () => { director.resetScore(); this.toast('Marcadores en cero'); };
    $('b-sound').onclick = () => { sound.setOn(!sound.on); $('b-sound').textContent = sound.on ? 'Silenciar' : 'Activar sonido'; $('b-sound').setAttribute('aria-pressed', !sound.on); };
    $('i-demo').onchange = (e) => { if (e.target.checked) demo.start(queue); else { demo.stop(); queue.dropDemo(); } };
    $('i-reads').onchange = (e) => { director.reads = e.target.checked; };
    $('b-full').onclick = () => this.full(true);
    let tap = 0; box.addEventListener('pointerup', () => { sound.ctx && !st.paused && sound.unlock(); const t = performance.now(); if (B.contains('clean') && t - tap < 380) this.full(false); tap = t; });
    for (const e of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(e, () => { if (!(document.fullscreenElement || document.webkitFullscreenElement) && this.native) { this.native = false; B.remove('clean'); } });
    queue.addEventListener('change', () => this.list()); this.list();
    document.addEventListener('visibilitychange', () => { if (!document.hidden && st.running) { this.wake(); if (sound.ctx && !st.paused) sound.ctx.resume(); } });
  }
  ready(go) { const b = $('play'); b.disabled = false; b.onclick = () => { this.sound.unlock(); document.body.classList.add('play'); this.wake(); go(); }; }
  score(s, v) { $('s-good').textContent = s.good; $('s-bad').textContent = s.bad; if (v) { const e = $('s-' + v).parentElement; e.classList.remove('pop'); void e.offsetWidth; e.classList.add('pop'); } }
  list() { const q = this.queue; $('q-n').textContent = `(${q.size})`; $('q-list').replaceChildren(...q.peek(8).map((p) => { const li = document.createElement('li'), b = document.createElement('b'); b.textContent = p.name + (p.demo ? ' · demo' : ''); li.append(b, p.comment); return li; })); }
  toast(t, ms = 2200) { const e = $('toast'); e.textContent = t; e.classList.add('on'); clearTimeout(this.tt); this.tt = setTimeout(() => e.classList.remove('on'), ms); }
  /** iPhone no permite pantalla completa real en páginas web: ahí se ocultan los controles igualmente. */
  async full(on) {
    const B = document.body.classList, d = document.documentElement; B.remove('open'); B.toggle('clean', on);
    if (on) { this.toast('Toca dos veces la escena para volver a ver los controles', 2600); const f = d.requestFullscreen || d.webkitRequestFullscreen; if (f) try { await f.call(d); this.native = true; } catch { /* sin soporte */ } }
    else if (document.fullscreenElement || document.webkitFullscreenElement) { this.native = false; (document.exitFullscreen || document.webkitExitFullscreen).call(document); }
  }
  async wake() { try { this.lock = await navigator.wakeLock?.request('screen'); } catch { /* no disponible */ } }
}

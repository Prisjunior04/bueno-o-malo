// Interfaz: tarjeta, marcadores, rótulo de veredicto y panel de control (separado de la escena).
import { GIFTS } from './gifts.js';
import { JUDGES } from './brain.js';
const $ = (id) => document.getElementById(id), LABEL = { good: 'Bueno', bad: 'Malo', none: 'Sin veredicto' };
const el = (tag, text, props = {}) => Object.assign(document.createElement(tag), { textContent: text }, props);
export class UI {
  constructor({ director, queue, demo, sound, st, box, brain, gifts, tiktok }) {
    Object.assign(this, { director, queue, demo, sound, st, box, brain, gifts, tiktok, news: [] }); const B = document.body.classList, card = $('card'), banner = $('banner');
    const layout = () => { $('score').style.transform = card.classList.contains('on') ? `translateY(${card.offsetHeight + box.clientWidth * 0.03}px)` : ''; };
    // foto de perfil (o la inicial, si no hay) en la tarjeta y en el letrero del veredicto
    const face = (id, box) => { const f = el('span'); f.id = id; box.prepend(f); return (p) => { f.textContent = (p.user[0] ?? '?').toUpperCase(); if (p.photo) { const i = el('img', '', { alt: '', referrerPolicy: 'no-referrer', src: p.photo }); i.onerror = () => i.remove(); f.append(i); } }; };
    const cardFace = face('c-face', $('c-body')), bannerFace = face('b-face', banner);
    // invitación a participar mientras no haya ninguna persona real en juicio ni esperando
    const cta = el('div'); cta.id = 'cta'; cta.append(el('b', '¿Qué hiciste hoy? 👀'), el('span', 'Escríbelo en el chat y el juez decide: ¿BUENO o MALO?')); $('stage').append(cta);
    setInterval(() => { cta.hidden = queue.realCount > 0 || !!queue.current || director.phase !== 'idle'; }, 500);
    director.addEventListener('card', ({ detail: { p, num, replay } }) => { card.className = 'on'; $('c-num').textContent = `${p.demo ? 'Demo' : 'Participante'} n.º ${num}`; $('c-tag').textContent = replay ? 'Repetición' : JUDGES[p.judge]?.name ?? 'En juicio'; banner.className = ''; cardFace(p); $('c-name').textContent = p.name; $('c-text').textContent = `«${p.comment}»`; layout(); });
    director.addEventListener('verdict', ({ detail: { v, score, p } }) => { card.classList.add(v); $('c-tag').textContent = v === 'good' ? '¡Bueno!' : '¡Malo!'; say(p, v, v === 'good' ? '¡Bueno!' : '¡Malo!', v === 'good' ? 'Al portal dorado' : 'Le toca cocotazo'); this.score(score, v); });
    director.addEventListener('ask', ({ detail: { p } }) => { $('c-tag').textContent = 'Sin veredicto'; say(p, 'none', 'Sin veredicto', 'Comenta qué hiciste'); });
    director.addEventListener('undecided', ({ detail: { p } }) => { $('c-tag').textContent = 'Sin veredicto'; say(p, 'none', 'Sin veredicto', 'No suma ni resta'); });
    gifts.addEventListener('gift', ({ detail }) => { if (this.news.push(`¡Gracias! 🙏 ${detail.text}`) > 6) this.news.shift(); if (!this.telling) this.tell(); if (detail.judge) this.newJudge(detail.judge); });
    director.addEventListener('score', ({ detail }) => this.score(detail)); director.addEventListener('done', () => { card.className = ''; banner.className = ''; layout(); });
    const say = (p, cls, big, small) => { bannerFace(p); $('b-who').textContent = p.name; banner.querySelector('b').textContent = big; $('b-sub').textContent = small; banner.className = cls; void banner.offsetWidth; banner.classList.add('on'); };
    addEventListener('resize', layout);
    // --- panel
    const open = (v) => { B.toggle('open', v); $('gear').setAttribute('aria-expanded', v); }; $('gear').onclick = () => open(true); $('p-close').onclick = () => open(false);
    $('f-add').onsubmit = (e) => { e.preventDefault(); const p = queue.add({ user: $('i-name').value, comment: $('i-text').value }); if (!p) return this.toast('Escribe el usuario y su comentario (o la fila está llena).'); $('i-name').value = $('i-text').value = ''; $('i-name').blur(); $('i-text').blur(); this.toast(`${p.name} ya está en la fila`); };
    $('b-pause').onclick = () => { st.paused = !st.paused; $('b-pause').textContent = st.paused ? 'Continuar' : 'Pausar'; $('b-pause').setAttribute('aria-pressed', st.paused); if (sound.ctx) st.paused ? sound.ctx.suspend() : sound.ctx.resume(); };
    const resume = () => { if (st.paused) $('b-pause').click(); };
    $('b-skip').onclick = () => { resume(); this.toast(director.skip() ? 'Turno saltado' : 'No hay nadie en la plataforma'); };
    $('b-replay').onclick = () => { resume(); const r = director.replay(); this.toast(r === 'now' ? 'Repitiendo el último veredicto' : r === 'later' ? 'Se repetirá al terminar este turno' : 'Todavía no hay veredictos'); };
    $('b-reset').onclick = () => { director.resetScore(); this.toast('Marcadores en cero'); };
    $('b-sound').onclick = () => { sound.setOn(!sound.on); $('b-sound').textContent = sound.on ? 'Silenciar' : 'Activar sonido'; $('b-sound').setAttribute('aria-pressed', !sound.on); };
    $('i-demo').onchange = (e) => { if (e.target.checked) demo.start(queue); else { demo.stop(); queue.dropDemo(); } };
    $('b-full').onclick = () => this.full(true);
    let tap = 0; box.addEventListener('pointerup', () => { sound.ctx && !st.paused && sound.unlock(); const t = performance.now(); if (B.contains('clean') && t - tap < 380) this.full(false); tap = t; });
    for (const e of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(e, () => { if (!(document.fullscreenElement || document.webkitFullscreenElement) && this.native) { this.native = false; B.remove('clean'); } });
    queue.addEventListener('change', () => this.list()); brain.addEventListener('change', () => this.list()); for (const n of ['turn', 'card', 'ask', 'verdict', 'undecided', 'done']) director.addEventListener(n, () => this.list()); this.list(); this.live();
    // corrección manual: vale para quien está en juicio y para la fila, siempre antes de la animación
    $('panel').addEventListener('click', (e) => { const b = e.target.closest('[data-fix]'); if (!b) return; const p = [queue.current, ...queue.list].find((x) => x?.id === b.dataset.id); this.toast(p && brain.correct(p, p.manual === b.dataset.fix ? null : b.dataset.fix) ? `${p.name}: ${p.manual ? LABEL[p.manual] : 'decide el juez'}` : 'Ya hubo veredicto'); });
    // regalos simulados
    // cuadro de regalos siempre a la vista, para que el público sepa qué hace cada uno
    const menu = el('ul'); menu.id = 'menu'; menu.append(...Object.values(GIFTS).map((g) => { const li = el('li'); const k = Object.keys(GIFTS).find((n) => GIFTS[n] === g), i = el('i', k === 'dona' ? g.icon : ''); if (k !== 'dona') i.append(el('img', '', { src: `assets/gifts/${k}.png`, alt: '' })); li.append(i, el('b', g.short), el('small', `${g.coins ?? g.cost}`)); return li; })); $('stage').append(menu);
    $('g-row').append(...Object.entries(GIFTS).map(([k, g]) => { const b = el('button', g.label); b.append(el('small', g.text)); b.onclick = () => { const p = [...queue.list].find((x) => x.id === $('g-who').value); if (!p) return this.toast('No hay nadie en la fila'); gifts.receive({ id: p.id, user: p.user, gift: g.names[0], coins: g.coins, demo: true }); }; return b; }));
    document.addEventListener('visibilitychange', () => { if (!document.hidden && st.running) { this.wake(); if (sound.ctx && !st.paused) sound.ctx.resume(); } });
  }
  ready(go) { const b = $('play'); b.disabled = false; b.onclick = () => { this.sound.unlock(); document.body.classList.add('play'); this.wake(); go(); }; }
  score(s, v) { $('s-good').textContent = s.good; $('s-bad').textContent = s.bad; if (v) { const e = $('s-' + v).parentElement; e.classList.remove('pop'); void e.offsetWidth; e.classList.add('pop'); } }
  fix(p) { const d = el('div', '', { className: 'fix' }); for (const v of ['good', 'bad', 'none']) { const b = el('button', LABEL[v], { type: 'button' }); b.dataset.fix = v; b.dataset.id = p.id; b.setAttribute('aria-pressed', p.manual === v); d.append(b); } return d; }
  why(p) { if (p.manual) return `Corregido a mano: ${LABEL[p.manual]}`; const r = p.ruling; if (!r) return ''; if (r.state === 'pending') return 'Consultando al modelo de lenguaje…'; return `${LABEL[r.v]}: ${r.why} (${r.by}${r.fail ? '; el modelo no respondió' : ''})`; }
  row(p) { const li = document.createElement('li'); li.append(el('b', p.name + (p.demo ? ' · demo' : '')), ...(p.display ? [el('i', p.display)] : []), el('q', p.comment), el('small', this.why(p)), this.fix(p)); return li; }
  list() {
    const q = this.queue, c = q.current; $('q-n').textContent = `(${q.size})`; $('q-list').replaceChildren(...q.peek(8).map((p) => this.row(p)));
    $('now').replaceChildren(...(c && !c.closed ? [this.row(c)] : [el('li', c ? `${c.name}: el veredicto ya salió` : 'Nadie en la plataforma')])); $('j-name').textContent = JUDGES[this.brain.mode].name; $('j-by').textContent = this.brain.remote ? 'Analiza un modelo de lenguaje; si falla, reglas locales.' : 'Analizan reglas locales (no es inteligencia artificial).';
    const s = $('g-who'), old = s.value; s.replaceChildren(...q.peek(40).map((p, i) => el('option', `${i + 1}. ${p.name}`, { value: p.id }))); if (q.list.some((p) => p.id === old)) s.value = old;
  }
  /** Conexión con el LIVE a través del servidor propio. */
  live() {
    const t = this.tiktok, T = { apagado: 'Sin conexión con TikTok. Lo que ves es simulado.', conectando: 'Conectando con el LIVE…', conectado: 'Conectado al LIVE', sin_live: 'Esa cuenta no está en LIVE ahora. Se reintenta solo.', terminado: 'El LIVE terminó.', error: 'TikTok no aceptó la conexión. Se reintenta solo.' };
    $('t-host').value = t.host; $('t-base').value = t.base; $('t-key').value = t.key;
    const show = () => { const on = t.state !== 'apagado'; $('t-state').textContent = t.state === 'conectado' ? `Conectado al LIVE de @${t.host}` : (T[t.state] ?? t.state) + (t.detail ? ` (${t.detail})` : ''); $('t-state').className = t.state; $('t-go').textContent = on ? 'Desconectar' : 'Conectar con mi LIVE'; if (t.state === 'conectado' && $('i-demo').checked) $('i-demo').click(); };
    t.addEventListener('state', show); show();
    // Cada toque se ve: el botón cambia al instante y los errores quedan escritos (el aviso flotante lo tapa el panel).
    const go = $('t-go'), fail = (m) => { $('t-state').textContent = m; $('t-state').className = 'error'; $('t-state').scrollIntoView({ block: 'center', behavior: 'smooth' }); };
    $('f-live').noValidate = true;
    $('f-live').onsubmit = async (e) => {
      e.preventDefault(); if (t.state !== 'apagado') { t.stop(); this.brain.setRemote(null); return; }
      let base = $('t-base').value.trim() || (location.hostname.endsWith('github.io') ? '' : location.origin);
      if (base && !/^https?:\/\//i.test(base)) base = 'https://' + base;
      $('t-base').value = base; document.activeElement?.blur();
      t.config({ base, key: $('t-key').value, host: $('t-host').value });
      if (!t.base) { $('f-live').querySelector('details').open = true; return fail('Falta la dirección de tu servidor.'); }
      if (!t.host) return fail('Escribe tu @usuario de TikTok.');
      if (!t.key) { $('f-live').querySelector('details').open = true; return fail('Falta la clave del panel.'); }
      go.disabled = true; go.textContent = 'Conectando… espera'; $('t-state').textContent = 'Despertando el servidor. Puede tardar 1 minuto.';
      try { const s = await t.check(); this.brain.setRemote(s.ia ? (b) => t.post('/api/juzgar', b) : null); go.disabled = false; t.start(); $('t-state').scrollIntoView({ block: 'center', behavior: 'smooth' }); }
      catch (err) { go.disabled = false; go.textContent = 'Conectar con mi LIVE'; fail(err.message); }
    };
  }
  /** Cambio de juez: luces, confeti, fanfarria, letrero y toga de otro color. Va en una capa aparte: no toca el turno en curso. */
  newJudge({ mode, title, by, photo }) {
    const { judge, cam, fx } = this.director; cam.peek('newjudge', 6);   // la cámara va al juez y ahí cambia de color
    clearTimeout(this.st_); this.st_ = setTimeout(() => { judge.setStyle(mode); judge.setOwner(by); fx.burstStars(judge.root.position.clone().set(0, 7.6, -5.6), 16, 4, 1); this.sound.play('crown'); }, 1100); this.sound.play('fanfare'); this.director.fx.confettiBurst(); this.party?.remove(); clearTimeout(this.pt);
    const p = (this.party = el('div')); p.id = 'party'; const sign = el('div'); sign.className = 'sign'; const who = el('span'); who.className = 'who'; who.textContent = (by.replace('@', '')[0] ?? '?').toUpperCase(); if (photo) { const i = el('img', '', { alt: '', referrerPolicy: 'no-referrer', src: photo }); i.onerror = () => i.remove(); who.append(i); }
    sign.append(who, el('b', '¡NUEVO JUEZ!'), el('strong', title), el('em', '¡MUCHAS GRACIAS! 💛'), el('strong', by), el('span', 'Mil gracias por tu gran apoyo 🙌'));
    for (let i = 0; i < 46; i++) { const c = el('i'); c.style.cssText = `left:${Math.random() * 100}%;background:hsl(${(i * 47) % 360} 90% 60%);animation-delay:${Math.random() * 0.8}s;animation-duration:${1.6 + Math.random() * 1.4}s`; p.append(c); }
    p.append(sign); $('stage').append(p); this.pt = setTimeout(() => p.remove(), 6000);
  }
  tell() { const n = this.news.shift(); this.telling = !!n; if (n) { this.toast(n, 2600); setTimeout(() => this.tell(), 2900); } }
  toast(t, ms = 2200) { const e = $('toast'); e.textContent = t; e.classList.add('on'); clearTimeout(this.tt); this.tt = setTimeout(() => e.classList.remove('on'), ms); }
  /** iPhone no permite pantalla completa real en páginas web: ahí se ocultan los controles igualmente. */
  async full(on) {
    const B = document.body.classList, d = document.documentElement; B.remove('open'); B.toggle('clean', on);
    if (on) { this.toast('Toca dos veces la escena para volver a ver los controles', 2600); const f = d.requestFullscreen || d.webkitRequestFullscreen; if (f) try { await f.call(d); this.native = true; } catch { /* sin soporte */ } }
    else if (document.fullscreenElement || document.webkitFullscreenElement) { this.native = false; (document.exitFullscreen || document.webkitExitFullscreen).call(document); }
  }
  async wake() { try { this.lock = await navigator.wakeLock?.request('screen'); } catch { /* no disponible */ } }
}

// Interfaz: vida, regalos, nombre del atacante, títulos, derrota y panel de control (separado de la escena).
import { ATTACKS, FOLLOW, GIFTS } from './moves.js';
const $ = (id) => document.getElementById(id), num = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, '.');
const el = (tag, text = '', props = {}) => Object.assign(document.createElement(tag), { textContent: text }, props);
/** Foto de perfil, o la inicial si TikTok no la envía (o no carga). */
const face = (box, p) => { box.textContent = ([...p.user][0] ?? '?').toUpperCase(); if (p.photo) { const i = el('img', '', { alt: '', referrerPolicy: 'no-referrer', src: p.photo }); i.onerror = () => i.remove(); box.append(i); } };
export class UI {
  constructor({ director, turns, match, demo, sound, st, box, tiktok }) {
    Object.assign(this, { director, turns, match, demo, sound, st, box, tiktok }); const B = document.body.classList, hud = $('hud'), v = director.cam.v.clone();
    $('menu').append(...Object.entries(GIFTS).map(([k, g]) => { const li = el('li'); li.id = 'm-' + k; li.append(el('img', '', { src: `assets/gifts/${k}.png`, alt: g.gift }), el('b', g.label), el('strong', '−' + num(g.damage)), el('small', num(g.coins))); return li; })); $('h-moves').textContent = Object.values(ATTACKS).map((a) => a.label).join(' · '); $('h-fan').textContent = `Sígueme: combo de ${FOLLOW.combo.length} (−${num(FOLLOW.damage)})`;
    // --- partida
    const tag = $('tag'), title = $('title');
    director.addEventListener('turn', ({ detail: t }) => { const gift = t.kind === 'gift'; face(tag.querySelector('.face'), t); $('t-name').textContent = t.name; $('t-move').textContent = t.label + (t.demo ? ' (práctica)' : ''); $('t-dmg').textContent = '−' + num(t.damage); hud.classList.toggle('gift', gift); if (t.kind === 'comment') return; if (gift) $('m-' + t.move).classList.add('on'); face(title.querySelector('.face'), t); face($('z-who').querySelector('.face'), t); $('z-who').querySelector('b').textContent = t.name; title.querySelector('em').textContent = t.name + (t.total > 1 ? ` (${t.unit} de ${t.total})` : ''); title.querySelector('b').textContent = t.label; title.querySelector('small').textContent = (gift ? '' : '¡Nuevo seguidor! ') + `Quita ${num(t.damage)} de vida`; title.className = t.move; void title.offsetWidth; title.classList.add('on'); });
    director.addEventListener('done', () => { for (const li of $('menu').children) li.className = ''; title.className = ''; hud.classList.remove('gift'); });
    director.addEventListener('distance', ({ detail: d }) => { const on = d !== null; $('zoom').classList.toggle('on', on); hud.classList.toggle('zooming', on); if (on) $('z-dist').textContent = num(Math.round(d)) + ' m'; });
    director.addEventListener('cine', ({ detail: n }) => { hud.classList.toggle('cine', !!n); });
    director.addEventListener('combo', ({ detail: n }) => { $('combo').classList.toggle('on', n !== null); if (n !== null) $('combo').querySelector('b').textContent = n; });
    director.addEventListener('hit', ({ detail: { turn, damage } }) => { const big = turn.kind === 'gift', i = el('i', '−' + num(damage), { className: big ? 'big' : '' }); if (big) i.style.cssText = `left:50%;top:${turn.move === 'solar' ? 63 : 35}cqh`; else { v.copy(director.lastHit.p).project(director.cam.c); i.style.cssText = `left:${(v.x * 0.5 + 0.5) * 100 + 9}%;top:${(0.5 - v.y * 0.5) * 100 + 5}%`; } $('nums').append(i); setTimeout(() => i.remove(), big ? 2000 : 1100); });
    const life = () => { const k = match.life / match.max; $('l-num').textContent = num(match.life); $('l-fill').style.transform = $('l-ghost').style.transform = `scaleX(${k})`; $('life').classList.toggle('low', k > 0 && k < 0.2); };
    match.addEventListener('damage', ({ detail }) => { life(); if (detail.damage > 1000) { const e = $('life'); e.classList.remove('big'); void e.offsetWidth; e.classList.add('big'); } }); match.addEventListener('reset', life); life();
    director.addEventListener('defeat', ({ detail: t }) => { face($('ko').querySelector('.face'), t); $('k-name').textContent = t.name; $('k-move').textContent = t.label; $('ko').classList.add('on'); hud.classList.add('over'); }); director.addEventListener('restart', () => { $('ko').classList.remove('on'); hud.classList.remove('over'); });
    this.follow = () => { const G = director.guest, on = G.root.visible && !match.over && director.d < 7.5 && director.phase !== 'rebuild' && !hud.classList.contains('cine'); tag.classList.toggle('on', on); if (!on) return; G.headPos(v, 0.62).project(director.cam.c); const W = box.clientWidth, H = box.clientHeight, w = tag.offsetWidth, h = tag.offsetHeight; const x = Math.min(W - w - 6, Math.max(6, (v.x * 0.5 + 0.5) * W - w / 2)), y = Math.min(H * 0.8, Math.max($('next').offsetTop + W * 0.085, (0.5 - v.y * 0.5) * H - h)); tag.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; };
    // aviso inmediato: quien comenta ve su nombre al momento, aunque le toque esperar
    turns.addEventListener('entra', ({ detail: { turn: t, puesto } }) => { const L = $('llegan'), li = el('li'), f = el('span', '', { className: 'face' }), s = el('span'); face(f, t); s.append(el('b', t.name), el('small', `${t.label} · ${puesto === 1 ? 'sigue' : 'turno ' + num(puesto)}`)); li.append(f, s); L.append(li); while (L.children.length > 2) L.firstChild.remove(); setTimeout(() => li.remove(), 4000); });
    // --- panel
    const open = (o) => { B.toggle('open', o); $('gear').setAttribute('aria-expanded', o); }; $('gear').onclick = () => open(true); $('p-close').onclick = () => open(false);
    $('f-add').onsubmit = (e) => { e.preventDefault(); const t = turns.comment({ user: $('i-name').value || 'prueba', text: $('i-text').value }); if (!t) return this.toast('Ese comentario no pide ningún golpe'); $('i-text').value = ''; document.activeElement?.blur(); this.toast(`${t.name}: ${t.label}, en cola`); };
    $('g-row').append(...Object.entries(GIFTS).map(([k, g]) => { const b = el('button', g.label, { type: 'button' }); b.dataset.gift = k; b.append(el('small', `${g.gift} · −${num(g.damage)}`)); b.onclick = () => { turns.gift({ user: $('i-name').value || 'prueba', gift: g.gift, coins: g.coins, demo: true }); this.toast(`${g.label} en cola`); }; return b; }));
    $('b-fan').onclick = () => { turns.follow({ user: $('i-name').value || 'prueba', demo: true }); this.toast('Nuevo seguidor en cola'); };
    $('b-pause').onclick = () => { st.paused = !st.paused; $('b-pause').textContent = st.paused ? 'Continuar' : 'Pausar'; $('b-pause').setAttribute('aria-pressed', st.paused); sound.want = !st.paused; if (sound.ctx) st.paused ? sound.ctx.suspend() : sound.unlock(); };
    $('b-new').onclick = () => { if (!match.over && match.life < match.max && !this.sure) { this.sure = setTimeout(() => { this.sure = 0; $('b-new').textContent = 'Nueva partida'; }, 3500); $('b-new').textContent = 'Toca otra vez para reiniciar'; return; } clearTimeout(this.sure); this.sure = 0; $('b-new').textContent = 'Nueva partida'; director.restart(); this.toast('Partida nueva: vida completa'); };
    $('b-sound').onclick = () => { sound.setOn(!sound.on); $('b-sound').textContent = sound.on ? 'Silenciar' : 'Activar sonido'; $('b-sound').setAttribute('aria-pressed', !sound.on); };
    const mix = () => { $('b-live').textContent = 'Sonido para LIVE: ' + (sound.mix ? 'encendido' : 'apagado'); $('b-live').setAttribute('aria-pressed', sound.mix); }; mix();
    $('b-live').onclick = () => { sound.setMix(!sound.mix); if (st.paused) sound.ctx?.suspend(); mix(); };
    $('i-demo').onchange = (e) => { if (e.target.checked) demo.start(turns); else { demo.stop(); turns.dropDemo(); } };
    $('b-full').onclick = () => this.full(true); let tap = 0; const oir = () => { if (sound.ctx && !st.paused) sound.unlock(); }; for (const e of ['pointerup', 'touchend', 'keydown']) document.addEventListener(e, oir, true); for (const e of ['focus', 'pageshow']) addEventListener(e, oir); sound.onalert = (v) => $('mudo').classList.toggle('on', v);
    box.addEventListener('pointerup', () => { const t = performance.now(); if (B.contains('clean') && t - tap < 380) this.full(false); tap = t; });
    for (const e of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(e, () => { if (!(document.fullscreenElement || document.webkitFullscreenElement) && this.native) { this.native = false; B.remove('clean'); } });
    let due = false; const later = () => { if (due) return; due = true; setTimeout(() => { due = false; this.list(); }, 120); }; turns.addEventListener('change', later); this.list(); this.live(); setInterval(() => hud.classList.toggle('lista', $('next').classList.contains('on') && !hud.classList.contains('lista')), 5000);   // se turnan: qué comentar / quién va a golpear
    document.addEventListener('visibilitychange', () => { if (!document.hidden && st.running) { this.wake(); if (sound.ctx && !st.paused) sound.ctx.resume(); } });
  }
  ready(go) { const b = $('play'); b.disabled = false; b.onclick = () => { this.sound.unlock(); document.body.classList.add('play'); this.wake(); go(); }; if (this.tiktok.auto) this.tiktok.start(); }   // si ya estabas en LIVE, se reconecta sola al abrir
  list() {
    const q = this.turns, g = q.gifts, c = q.comments, s = q.follows.length; $('l-queue').textContent = [g && `${num(g)} ${g === 1 ? 'regalo' : 'regalos'} en espera`, s && `${num(s)} ${s === 1 ? 'seguidor' : 'seguidores'}`, c && `${num(c)} ${c === 1 ? 'comentario' : 'comentarios'} en cola`].filter(Boolean).join('  ·  ');
    // próximos en golpear: los regalos primero, con aro dorado y su icono
    const up = [...q.priority, ...q.follows, ...q.normal].slice(0, 5); $('next').classList.toggle('on', up.length > 0); $('n-list').replaceChildren(...up.map((t, i) => { const li = el('li', '', { className: t.kind }), f = el('span', '', { className: 'face' }); face(f, t); li.append(f); if (t.kind === 'gift') li.append(el('img', '', { className: 'g', src: `assets/gifts/${t.move}.png`, alt: t.label })); if (i === 0) li.append(el('b', t.name)); if (t.left > 1) li.append(el('u', '×' + t.left)); return li; }));
    const row = (t) => { const li = el('li'); li.append(el('b', t.name), ` · ${t.label}${t.left > 1 ? ' ×' + t.left : ''}`); return li; }, fill = (id, L) => $(id).replaceChildren(...(L.length ? L.slice(0, 12).map(row) : [el('li', 'Ninguno')])); $('q-gn').textContent = `(${g})`; $('q-n').textContent = `(${c})`; fill('q-gifts', q.priority); fill('q-list', q.normal);
  }
  /** Conexión con el LIVE a través del servidor propio. */
  live() {
    const t = this.tiktok, T = { apagado: 'Sin conexión con TikTok. Lo que ves es de práctica.', conectando: 'Conectando con el LIVE…', conectado: 'Conectado al LIVE', sin_live: 'Esa cuenta no está en LIVE ahora. Se reintenta solo.', terminado: 'El LIVE terminó.', error: 'TikTok no aceptó la conexión. Se reintenta solo.' };
    $('t-host').value = t.host; $('t-base').value = t.base; $('t-key').value = t.key; let log = false, clog = false;
    t.addEventListener('comment', ({ detail: d }) => { const li = el('li'); li.append(el('b', '@' + d.usuario), `: ${d.texto} → ${d.turn ? d.turn.label : 'no pide golpe'}`); if (!clog) { clog = true; $('c-log').replaceChildren(); } $('c-log').prepend(li); while ($('c-log').children.length > 40) $('c-log').lastChild.remove(); });
    t.addEventListener('gift', ({ detail: d }) => { const li = el('li'); li.append(el('b', '@' + d.usuario), ` · ${d.regalo} ×${d.cantidad} (${d.monedas} monedas): ${d.turn ? d.turn.label : 'sin ataque asignado'}`); if (!log) { log = true; $('g-log').replaceChildren(); } $('g-log').prepend(li); while ($('g-log').children.length > 25) $('g-log').lastChild.remove(); });
    const show = () => {
      const on = t.state !== 'apagado'; $('t-state').textContent = t.state === 'conectado' ? `Conectado al LIVE de @${t.host}` : (T[t.state] ?? t.state) + (t.detail ? ` (${t.detail})` : ''); $('t-state').className = t.state; $('t-go').textContent = on ? 'Desconectar' : 'Conectar con mi LIVE';
      if (t.state === 'conectado' && $('i-demo').checked) { $('i-demo').click(); if (!this.director.real) this.director.restart(); }   // el LIVE empieza con la vida completa, sin daño de práctica
    }; t.addEventListener('state', show); show();
    // Cada toque se ve: el botón cambia al instante y los errores quedan escritos (el aviso flotante lo tapa el panel).
    const go = $('t-go'), fail = (m) => { $('t-state').textContent = m; $('t-state').className = 'error'; $('t-state').scrollIntoView({ block: 'center', behavior: 'smooth' }); };
    $('f-live').noValidate = true;
    $('f-live').onsubmit = async (e) => {
      e.preventDefault(); if (t.state !== 'apagado') return t.quit();
      let base = $('t-base').value.trim() || (location.hostname.endsWith('github.io') ? '' : location.origin); if (base && !/^https?:\/\//i.test(base)) base = 'https://' + base;
      $('t-base').value = base; document.activeElement?.blur(); t.config({ base, key: $('t-key').value, host: $('t-host').value });
      if (!t.base) { $('f-live').querySelector('details').open = true; return fail('Falta la dirección de tu servidor.'); }
      if (!t.host) return fail('Escribe tu @usuario de TikTok.');
      if (!t.key) { $('f-live').querySelector('details').open = true; return fail('Falta la clave del panel.'); }
      go.disabled = true; go.textContent = 'Conectando… espera'; $('t-state').textContent = 'Despertando el servidor. Puede tardar 1 minuto.';
      try { await t.check(); go.disabled = false; t.start(); $('t-state').scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (err) { go.disabled = false; go.textContent = 'Conectar con mi LIVE'; fail(err.message); }
    };
  }
  toast(t, ms = 2200) { const e = $('toast'); e.textContent = t; e.classList.add('on'); clearTimeout(this.tt); this.tt = setTimeout(() => e.classList.remove('on'), ms); }
  /** iPhone no permite pantalla completa real en páginas web: ahí se ocultan los controles igualmente. */
  async full(on) {
    const B = document.body.classList, d = document.documentElement; B.remove('open'); B.toggle('clean', on);
    if (on) { this.toast('Toca dos veces la escena para volver a ver los controles', 2600); const f = d.requestFullscreen || d.webkitRequestFullscreen; if (f) try { await f.call(d); this.native = true; } catch { /* sin soporte */ } }
    else if (document.fullscreenElement || document.webkitFullscreenElement) { this.native = false; (document.exitFullscreen || document.webkitExitFullscreen).call(document); }
  }
  async wake() { try { this.lock = await navigator.wakeLock?.request('screen'); } catch { /* no disponible */ } }
}

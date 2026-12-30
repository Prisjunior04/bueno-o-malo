// Guion del video promocional. Se ejecuta DENTRO de la página del juego: usa su mundo, sus luchadores, sus secuencias y su interfaz.
// La unidad de montaje es la corchea de la música del juego (128 pulsos por minuto): 30 s = 128 corcheas, y todos los cortes caen en una.
import { at } from '../js/camera.js';
import { ATTACKS, GIFTS } from '../js/moves.js';
import { lookFor } from '../js/fighter.js';
import { lerp, smooth, clamp } from '../js/util.js';
export const E8 = 60 / 128 / 2, FPS = 60, frameOf = (e) => Math.round(e * E8 * FPS);
const g = window.__game, { director: D, cam, turns, match, ui } = g, $ = (s) => document.querySelector(s), hud = $('#hud');
const ease = (k) => 1 - (1 - clamp(k)) ** 3, mix = (A, B, k) => A.map((a, i) => Array.isArray(a) ? mix(a, B[i], k) : lerp(a, B[i], k));
const PEOPLE = ['lupitarayo', 'tonotrueno', 'ninaburbuja', 'memogalaxia', 'caroturbo', 'soficometa', 'pacopixel', 'milamango', 'rulorizo', 'danidinamo', 'cocoboom', 'gusgofre'];   // usuarios inventados

// --- sin nada que parezca un ring: fuera postes, cuerdas, estandartes y banderines (van seguidos tras el terreno)
const N = g.world.nature, i0 = N.indexOf(g.world.ground) + 1; for (const o of N.splice(i0, 5)) o.removeFromParent();
document.head.append(Object.assign(document.createElement('style'), { textContent: `
  #panel,#gear,#toast,#intro,#menu,#how{display:none!important} #stage{width:100vw!important}
  #next{opacity:0!important;top:calc(var(--top) + 19cqw)!important} #hud.cola #next{opacity:1!important}
  #acc,#blk{position:absolute;inset:0;width:100%;height:100%;pointer-events:none} #blk{background:#000;opacity:0}
  #chat{position:absolute;left:3cqw;bottom:3.2cqh;width:80cqw;display:flex;flex-direction:column;align-items:flex-start;gap:1.5cqw;pointer-events:none;color:#fff}
  #chat div{display:flex;align-items:center;gap:1.8cqw;padding:1cqw 3.4cqw 1cqw 1cqw;border-radius:7cqw;background:rgba(10,12,24,.55);transform-origin:left bottom}
  #chat .face{width:8.4cqw;height:8.4cqw;font-size:4.4cqw} #chat p{font-weight:700;font-size:3.1cqw;line-height:1.1;color:#cfd6ea} #chat b{display:block;font-weight:800;font-size:4.7cqw;line-height:1.1;color:#fff}
  #chat .xl{gap:2.6cqw;padding:1.4cqw 6cqw 1.4cqw 1.4cqw;border-radius:12cqw;background:rgba(10,12,24,.72)} #chat .xl .face{width:14cqw;height:14cqw;font-size:7cqw} #chat .xl p{font-size:4.2cqw} #chat .xl b{font-size:9.5cqw;line-height:1}` }));
const acc = document.createElement('canvas'), blk = document.createElement('div'), chat = document.createElement('div'); acc.id = 'acc'; blk.id = 'blk'; chat.id = 'chat'; $('#scene').after(acc); hud.after(chat, blk); const ax = acc.getContext('2d');

// --- reloj virtual: temporizadores y animaciones CSS avanzan con los fotogramas grabados, no con el reloj real
let now = 0, q = [], id = 1e6, rec = false; const sounds = [];
const born = new WeakMap(), fin = new WeakSet();
function css(all) { for (const a of document.getAnimations()) { if (fin.has(a)) continue; if (!born.has(a)) { born.set(a, now); a.pause(); } const t = (now - born.get(a)) * 1000, end = a.effect.getComputedTiming().endTime; if ((all || t >= end) && end !== Infinity) { fin.add(a); a.finish(); } else a.currentTime = t; } }
function tick(dt) { now += dt; for (const x of q.filter((x) => x.t <= now)) { q.splice(q.indexOf(x), 1); x.f(); } }
export function takeOver() {
  window.setTimeout = (f, ms = 0) => (q.push({ t: now + ms / 1000, f, id: ++id }), id); window.clearTimeout = (n) => { q = q.filter((x) => x.id !== n); };
  $('#i-demo').click(); for (const n of ['play', 'song', 'stopSong', 'duck']) g.sound[n] = (...a) => { if (rec) sounds.push([now, n, ...a]); };
}
// --- fotos de perfil: retrato del propio luchador de cada participante
export const photos = window.__photos ?? {};
export function portraits() {
  const G = D.guest, c = document.createElement('canvas'); c.width = c.height = 160; hud.style.display = 'none'; D.hero.root.visible = false; const out = {};
  for (const n of PEOPLE) { G.dress(lookFor(n)); G.root.visible = true; D.place(1); D.turnGuest(0); G.play('plantado', { fade: 0 }); G.face('happy', true); G.blink = 2; G.update(0.02); G.root.updateMatrixWorld(true); const h = G.headPos(new g.T.Vector3(), 0.10); cam.put(h.clone().add(at(-2.6, 1.3, 0.12)), h, 24); cam.update(0, 0); g.draw(); const s = $('#scene'), w = s.width; c.getContext('2d').drawImage(s, 0, (s.height - w) / 2, w, w, 0, 0, 160, 160); out[n] = c.toDataURL('image/jpeg', 0.9); }
  return out;
}
const fill = (box, u) => { box.textContent = u[0].toUpperCase(); if (photos[u]) box.append(Object.assign(new Image(), { src: photos[u] })); };
/** Comentario tal como lo ve el público en la zona de chat del LIVE (abajo a la izquierda) */
function say(u, text, xl, max = 4) { const d = document.createElement('div'), f = document.createElement('span'), p = document.createElement('p'); f.className = 'face'; fill(f, u); p.append('@' + u, Object.assign(document.createElement('b'), { textContent: text })); d.append(f, p); if (xl) d.className = 'xl'; d.t0 = now; chat.append(d); while (chat.children.length > max) chat.firstChild.remove(); if (rec) sounds.push([now, 'play', 'click', xl ? 8 : 5 + chat.children.length]); }
const hitTo = (u, text) => { const t = turns.comment({ user: u, text, id: u }); t.photo = photos[u]; turns.changed(); return t; };
const giftTo = (u, k) => { const x = GIFTS[k], t = turns.gift({ user: u, id: u, gift: x.gift, coins: x.coins }); t.photo = photos[u]; turns.changed(); };
const tHit = (k) => (5.4 - ATTACKS[k].dist) / 5 + ATTACKS[k].hit;      // segundos desde que entra hasta que conecta
let zoom = null; const sim = (s, dt = 1 / 60) => { for (let i = Math.round(s / dt); i > 0; i--) g.step(dt); };
const damage = (n) => { match.reset(); if (n) match.hit(n); };
const pose = (n, face, at_ = 0) => { D.hero.play(n, { once: true, fade: 0.15, at: at_ }); D.hero.face(face); D.heroBack = D.hero.acts[n].getClip().duration - at_; };

/** Golpe rápido: el corte entra a mitad de carrera y el impacto cae a las 2 corcheas */
const quick = (e0, e1, u, k, text, dmg, camera, before) => ({ e0, e1, init() { damage(dmg); for (const [a, b] of before) say(a, b); hitTo(u, text); say(u, text, false, 2); sim(tHit(k) - 2 * E8 + 0.05); }, camera });
/** Turno completo: entra, golpea, se va y desaparece. La cola es la real del juego, que acelera cuando hay mucha gente */
const turn = (e0, e1, i, L, camera) => ({ e0, e1, init() { damage(150 + 30 * i); hud.classList.add('cola'); for (let j = i; j < 30; j++) hitTo(PEOPLE[(j + 5) % 12], L[j % 5]); sim(0.10); for (const [j, x] of [...turns.normal].entries()) x.photo = photos[x.user]; }, frame() { D.rate = 1.62; }, camera });
const five = ['Jab', 'Recto', 'Gancho a la cara', 'Gancho al cuerpo', 'Uppercut'];
/** Tramo de un regalo: entra en el segundo `a` de su secuencia y avanza a la velocidad `r` */
const gift = (e0, e1, u, k, dmg, a, r, o = {}) => ({ e0, e1, r, ...o, init() { damage(dmg); giftTo(u, k); sim(a); } });

export const SHOTS = [
  // 00:00 · escenario, prado y protagonista
  { e0: 0, e1: 6, init() { hud.style.opacity = 0; sim(0.5); }, camera: (k) => mix([[27, 57, 15.5], [-2, 0, 9.5], 42], [[22, 45, 10.5], [-1, 0, 6.2], 42], k), frame: (k, s) => { blk.style.opacity = 1 - clamp(s / 0.45); } },
  { e0: 6, e1: 10, init() { hud.style.opacity = 0; sim(1); }, camera: (k) => mix([[3.2, 13.5, 0.42], [0.2, 0, 2.9], 46], [[2.0, 10.8, 0.62], [0.1, 0, 2.4], 44], k) },
  { e0: 10, e1: 17, init() { hud.style.opacity = 0; sim(1); pose('taunt', 'cocky'); }, camera: (k) => mix([[7.6, 6.4, 1.0], [0, 0, 1.75], 42], [[5.0, 4.4, 1.35], [0, 0, 1.62], 42], ease(k)), frame: (k, s) => { hud.style.opacity = clamp((s - 0.12) / 0.18); $('#life').style.transform = `scale(${lerp(1.35, 1, ease((s - 0.12) / 0.3))})`; } },
  // 00:04 · comentarios
  { e0: 17, e1: 29, init() { damage(0); sim(0.4); cam.shot('hero', 0); }, cues: [[0.10, () => say('lupitarayo', 'JAB', true)], [0.52, () => hitTo('lupitarayo', 'JAB')]] },
  quick(29, 34, 'tonotrueno', 'recto', 'recto', 30, (k) => mix([[4.6, 4.9, 1.5], [0.35, 0, 1.55], 42], [[4.0, 5.2, 1.4], [0.3, 0, 1.55], 42], k), [['lupitarayo', 'JAB']]),
  quick(34, 38, 'ninaburbuja', 'ganchoCara', 'gancho a la cara', 60, (k) => mix([[-2.9, 5.2, 1.9], [0.35, 0, 1.6], 42], [[-2.5, 5.6, 1.8], [0.3, 0, 1.6], 42], k), [['lupitarayo', 'JAB'], ['tonotrueno', 'recto']]),
  quick(38, 43, 'memogalaxia', 'ganchoCuerpo', 'gancho al cuerpo', 90, (k) => mix([[1.6, 7.2, 0.7], [0.4, 0, 1.55], 42], [[0.9, 6.8, 0.75], [0.35, 0, 1.55], 42], k), [['lupitarayo', 'JAB'], ['tonotrueno', 'recto'], ['ninaburbuja', 'gancho a la cara']]),
  quick(43, 47, 'caroturbo', 'uppercut', 'uppercut', 120, (k) => mix([[3.4, 5.8, 0.55], [0.25, 0, 1.75], 42], [[3.0, 6.2, 0.6], [0.2, 0, 1.75], 42], k), [['tonotrueno', 'recto'], ['ninaburbuja', 'gancho a la cara'], ['memogalaxia', 'gancho al cuerpo']]),
  // 00:11 · participantes, turnos y cola
  turn(47, 54, 0, five, (k) => mix([[2.6, 9.6, 1.7], [1.75, 0, 1.7], 47], [[1.9, 9.2, 1.6], [1.55, 0, 1.7], 47], k)),
  turn(54, 61, 1, five, (k) => mix([[-4.6, 4.4, 2.1], [1.2, 0, 1.55], 44], [[-4.9, 3.8, 2.0], [1.2, 0, 1.55], 44], k)),
  turn(61, 68, 2, five, (k) => mix([[6.8, 6.6, 1.2], [1.2, 0, 1.7], 46], [[6.2, 7.2, 1.35], [1.2, 0, 1.7], 46], k)),
  // 00:16 · Puño Meteórico: se corta antes de que aparezca el puño gigante (segundo 3,6 de su secuencia)
  gift(68, 84, 'milamango', 'meteoro', 0, 0.02, 0.945, { song: ['meteoro', 0] }),
  // Puño Solar: cinco pasos, se detiene, prepara el golpe y corte antes del contacto (segundo 4,8)
  gift(84, 88, 'soficometa', 'solar', 0, 0.80, 0.85, { song: ['solar', 1.72] }),
  gift(88, 90, 'soficometa', 'solar', 0, 1.75, 0.95, { late: 4 }),
  gift(90, 92, 'soficometa', 'solar', 0, 3.08, 0.95, { late: 6 }),
  gift(92, 97, 'soficometa', 'solar', 0, 3.60, 0.985, { late: 8 }),
  // Ráfaga Imparable: se corta en plena serie
  gift(97, 111, 'danidinamo', 'rafaga', 0, 0.72, 1, { subs: 3 }),
  // 00:26 · cierre
  { e0: 111, e1: 116, init() { damage(0); sim(1); pose('power', 'focus', 0.1); }, cues: [[0.5, () => D.hero.face('shout')]], camera: (k) => mix([[5.6, 5.0, 0.95], [0, 0, 1.72], 42], [[4.7, 4.4, 1.15], [0, 0, 1.66], 42], ease(k)) },
  { e0: 116, e1: 121, init() { damage(0); sim(1); }, camera: (k, s) => mix([[4.7, 4.4, 1.15], [0, 0, 1.66], 42], [[4.6, 4.3, 1.2], [0.42, -0.42, 1.60], 42], smooth(s / 0.55)), frame: (k, s) => { zoom = 1 + 0.98 * smooth(s / 0.55) + 0.05 * k; } },
  { e0: 121, e1: 128, init() { damage(0); sim(1.5); }, cues: [['lupitarayo', 'JAB'], ['pacopixel', 'uppercut'], ['cocoboom', 'recto'], ['ninaburbuja', 'gancho a la cara'], ['gusgofre', 'JAB'], ['rulorizo', 'gancho al cuerpo'], ['caroturbo', 'uppercut'], ['tonotrueno', 'JAB'], ['danidinamo', 'recto']].map(([u, t], i) => [0.02 + i * E8 / 2, () => say(u, t, false, 6)]), camera: (k) => mix([[5.4, 8.2, 0.75], [0, 0, 2.3], 44], [[8.4, 13.8, 2.6], [-0.5, 0, 3.6], 46], smooth(k * 0.9)), frame: (k, s) => { const a = 1 - clamp((s - 1.02) / 0.3); hud.style.opacity = a; chat.style.opacity = a; blk.style.opacity = smooth((s - 1.05) / 0.52); } },
];

let S = null, f = 0;
export function begin(i) {
  S = SHOTS[i]; let seed = 1000 + (S.late ? 13 : i) * 77; Math.random = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  rec = false; D.restart(); turns.clear(); turns.seen.clear(); chat.replaceChildren(); hud.classList.remove('cola'); hud.style.opacity = chat.style.opacity = 1; blk.style.opacity = 0; zoom = null; f = 0; now = 0; sounds.length = 0; for (const c of S.cues ?? []) c.done = false; sim(0.3); S.init(); while (q.length) q.shift().f(); ui.list(); $('#nums').replaceChildren();
  // los comentarios anteriores ya estaban en el chat; el título de un regalo sigue donde iba en el plano anterior
  for (const d of [...chat.children].slice(0, -1)) d.t0 = -9; 
  g.draw(); for (const a of document.getAnimations()) if (a instanceof CSSTransition || !S.r) { fin.add(a); a.finish(); } g.draw(); acc.width = innerWidth * devicePixelRatio; acc.height = innerHeight * devicePixelRatio; if (S.late) for (const a of document.getAnimations()) { born.set(a, -S.late * E8); a.pause(); }
  rec = true; if (S.song) sounds.push([0, 'song', ...S.song]); return frameOf(S.e1) - frameOf(S.e0);
}
/** Simula y dibuja un fotograma; con `subs` promedia varios instantes (desenfoque de movimiento real, obturador de 180°) */
export function frame(fast, dt0 = 1 / FPS) {
  const n = fast ? 1 : S.subs ?? 1, n2 = n > 1 ? n * 2 : 1, len = (S.e1 - S.e0) * E8; ax.globalAlpha = 1; let drawn = 0;
  for (let j = 0; j < n2; j++) {
    const s = f * dt0 + j * dt0 / n2, k = clamp(s / len); for (const c of S.cues ?? []) if (!c.done && s >= c[0]) { c.done = true; c[1](); } S.frame?.(k, s); if (zoom) { const w = innerWidth, h = innerHeight, vw = w / zoom, vh = h / zoom, x = clamp(0.722 * w - vw / 2, 0, w - vw), y = clamp((zoom - 1) * 0.055 * h, 0, h - vh); cam.c.setViewOffset(w, h, x, y, vw, vh); hud.style.transformOrigin = '0 0'; hud.style.transform = `scale(${zoom}) translate(${-x}px,${-y}px)`; } else { cam.c.clearViewOffset(); hud.style.transform = ''; }
    g.step(dt0 / n2 * (S.r ?? 1)); if (S.camera) { const [p, t, fov] = S.camera(k, s); cam.put(at(...p), at(...t), fov); cam.update(0, 1e-6); }
    if (j < n) { g.draw(); if (n > 1) { ax.globalAlpha = 1 / ++drawn; ax.drawImage($('#scene'), 0, 0, acc.width, acc.height); } }
  }
  acc.style.display = n > 1 ? '' : 'none'; for (const d of chat.children) { const a = now - d.t0; d.style.transform = `scale(${a < 0.09 ? lerp(0.5, 1.07, a / 0.09) : lerp(1.07, 1, clamp((a - 0.09) / 0.09))})`; d.style.opacity = clamp(a / 0.06); }
  css(); f++; tick(dt0); return { life: match.life, phase: D.phase };
}
export const sound = () => sounds.slice();

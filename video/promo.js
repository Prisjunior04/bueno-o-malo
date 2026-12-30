// Video promocional de 20 s montado DENTRO del juego: mismos modelos, valle y efectos, y la secuencia real del Puño Solar (director.solar).
// Se ejecuta en la página abierta por video/render.cjs. Todo depende solo del tiempo: el mismo fotograma sale siempre igual.
import * as T from '../vendor/three.bundle.js';
import { AXIS, SIDE } from '../js/world.js';
import { at } from '../js/camera.js';
import { lookFor } from '../js/fighter.js';
import { COLORS } from '../js/fx.js';
import { clamp, lerp, smooth, easeOut, easeOutBack } from '../js/util.js';

export const FPS = 30, LEN = 20;
const G0 = window.__game, D = G0.director, H = D.hero, G = D.guest, fx = G0.fx, E = G0.epic, cam = G0.cam, $ = (s) => document.querySelector(s), Z0 = new T.Vector3();
const num = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, '.'), up = (a, y = 0) => new T.Vector3().copy(AXIS).multiplyScalar(a).setY(y);
// Momento del video -> segundo de la secuencia del Puño Solar. No se quita ni se cambia ningún plano: solo respira más en los cinco pasos.
const FILM = [[7.45, 0], [8.0, 0.8], [9.3, 1.6], [9.9, 2.8], [10.55, 3.6], [11.05, 4.0], [11.8, 4.8], [12.2, 5.2], [12.55, 5.6], [13.2, 6.4], [14.25, 7.6], [14.4, 8.0]];
export const HIT = 11.8;
const film = (t) => { for (let i = 1; i < FILM.length; i++) { const [a, x] = FILM[i - 1], [b, y] = FILM[i]; if (t <= b) return x + (y - x) * (t - a) / (b - a); } return 8 + (t - 14.4); };
const rate = (t) => (t < FILM[0][0] - 1e-6 || t >= 14.4 ? 1 : (film(t + 1 / FPS) - film(t)) * FPS);

let now = 0, seed = 7; const log = [];
Math.random = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
for (const k of ['play']) G0.sound[k] = (n, ...a) => log.push([+now.toFixed(3), n, ...a]);
G0.sound.song = G0.sound.stopSong = G0.sound.duck = () => {};

// --- solo el valle: fuera postes, cuerdas, mástiles y banderines (parecían un ring)
{ const W = G0.world, i = W.nature.indexOf(W.ground) + 1; for (const o of W.nature.splice(i, 5)) o.visible = false; }

// --- rótulos
document.head.append(Object.assign(document.createElement('style'), { textContent: `
#hud>*:not(#life),#gear,#toast,#mudo,#intro{display:none!important}#hud,#hud *{transition:none!important;animation:none!important}#hud{opacity:1!important}
#life{transform-origin:50% 0}#l-num small{font-size:.62em;color:#ffd968;margin-left:.18em}
#v{position:absolute;inset:0;overflow:hidden;color:#fff;text-align:center;font-family:Bungee}#v>*{position:absolute;left:0;right:0;opacity:0;will-change:transform}
#v .o{paint-order:stroke fill;-webkit-text-stroke:1.5cqw #10131f}
#v-inv{top:21.2cqh;font-size:9.9cqw;line-height:1;white-space:nowrap;color:#ffd23f;filter:drop-shadow(0 1.2cqw 0 #7a1408) drop-shadow(0 0 5cqw #ff5a10aa)}#v-inv span{color:#fff}
#v-dark{inset:0;background:radial-gradient(ellipse at 50% 46%,#40200000 0,#1a0c02b0 55%,#0a0502e8 100%)}
#v-rays{top:46cqh;width:230cqw;height:230cqw;left:-65cqw!important;margin-top:-115cqw;background:repeating-conic-gradient(#ffc531 0 7deg,#ffc53100 7deg 20deg);-webkit-mask:radial-gradient(circle,#000 8%,#0008 24%,#0000 52%);mix-blend-mode:screen}
#v-halo{top:46cqh;height:120cqw;margin-top:-60cqw;background:radial-gradient(circle,#fff6d0 0,#ffc531cc 16%,#ff8a1f66 34%,#ff8a1f00 58%);mix-blend-mode:screen}
#v-gift{top:46cqh;height:58cqw;margin-top:-29cqw}#v-gift img{height:100%;filter:drop-shadow(0 0 2cqw #ffe27a) drop-shadow(0 0 6cqw #ffb020)}
#v-from{top:24.5cqh;font:800 6.6cqw/1.2 "Baloo 2";filter:drop-shadow(0 .5cqw 1cqw #000)}#v-from b{color:#ffe27a}
#v-name{top:63.5cqh;font-size:13.2cqw;line-height:1;color:#ffd23f;filter:drop-shadow(0 1.3cqw 0 #8a3a00) drop-shadow(0 0 5cqw #ffb020)}#v-name i{font-style:normal;-webkit-text-stroke:0;font-size:12cqw}
#v-dmg{top:73cqh;font-size:13.6cqw;line-height:1;color:#ffe04a;filter:drop-shadow(0 1.3cqw 0 #a01008) drop-shadow(0 0 4cqw #ff5a10);white-space:nowrap}#v-dmg small{font-size:.62em}
#v-shade{inset:0;background:linear-gradient(#0a0c1a00 52%,#0a0c1a60 74%,#0a0c1a80)}
#v-q{top:21.5cqh;font-size:11.4cqw;line-height:1.02;filter:drop-shadow(0 1.1cqw 0 #10131f)}
#v-live{top:67cqh;font-size:18.6cqw;line-height:.92;color:#ffd23f;filter:drop-shadow(0 1.7cqw 0 #c01d1f) drop-shadow(0 0 6cqw #ff5a10)}#v-live span{display:block;font-size:14cqw;color:#fff}
#v-flash{inset:0;background:#fff3d0}` }));
const v = Object.assign(document.createElement('div'), { id: 'v', innerHTML: `<div id="v-inv" class="o"><span>El</span> Invencible</div><div id="v-dark"></div><div id="v-rays"></div><div id="v-halo"></div><div id="v-gift"><img src="assets/gifts/solar.png"></div><div id="v-from"><b>@retador</b> envió el regalo</div><div id="v-name" class="o">Puño<br>Solar <i>☀️</i></div><div id="v-dmg" class="o">−300.000 <small>HP</small></div><div id="v-shade"></div><div id="v-q" class="o">¿Podrás<br>derrotarlo?</div><div id="v-live" class="o"><span>¡Entra a</span>mi LIVE!</div><div id="v-flash"></div>` });
$('#stage').append(v); const el = (n) => $('#v-' + n);
const show = (n, a, tf = '') => { const s = el(n).style; s.opacity = clamp(a); s.transform = tf; };
/** Entra de golpe (escala s -> 1) y se va desvaneciendo */
const slam = (n, t, a, b, s = 2.2, extra = '') => { const k = clamp((t - a) / 0.2), o = t < a ? 0 : clamp((t - a) / 0.08) * clamp((b - t) / 0.2); show(n, o, `${extra} scale(${lerp(s, 1, easeOutBack(k, 1.2)) + 0.02 * Math.max(0, t - a)})`); };
const giftAt = new T.Vector3();
function titles(t) {
  // vida: 10.000.000 -> 9.700.000 con el trozo perdido encendido
  const k = easeOut((t - HIT - 0.1) / 0.7), life = G0.match.life < G0.match.max ? lerp(1e7, 97e5, k) : 1e7; $('#l-num').innerHTML = num(life) + '<small>HP</small>'; $('#l-fill').style.transform = `scaleX(${life / 1e7})`;
  const g = smooth((t - 14.6) / 0.5); $('#l-ghost').style.transform = `scaleX(${lerp(1, 0.97, g)})`; $('#l-ghost').style.background = Math.floor(t * 10) % 2 ? '#fff' : '#ffe04a';
  const j = t > HIT ? Math.exp(-(t - HIT) * 5) : 0, z = smooth((t - 15.25) / 0.7) * (t < 16.6 ? 1 : 0), y0 = -30 * (1 - easeOutBack((t - 0.5) / 0.5, 1.1));
  $('#life').style.opacity = 1 - clamp((t - 5) / 0.15) * clamp((HIT - 0.02 - t) / 0.03); $('#life').style.transform = `translate(${Math.sin(t * 70) * j * 2.4}cqw,${y0 + z * 9 + Math.sin(t * 83) * j * 1.2}cqh) scale(${(0.92 + 0.13 * z) * (1 + 0.05 * j)})`;
  slam('inv', t, 1.6, 4.7, 2.4);
  // el regalo: aparece enorme, brilla y vuela hasta el puño del retador
  const a = clamp((t - 5) / 0.12) * clamp((6.6 - t) / 0.25), fly = smooth((t - 6.2) / 0.42); show('dark', a); show('rays', a * 0.62, `rotate(${t * 34}deg) scale(${lerp(0.4, 1, easeOut((t - 5) / 0.4))})`); show('halo', a * (0.8 + 0.14 * Math.sin(t * 17)), `scale(${lerp(0.5, 1, easeOut((t - 5) / 0.3))})`);
  G.root.updateMatrixWorld(true); G.hand('R', giftAt).project(cam.c); const gx = giftAt.x * 50 * fly, gy = ((0.5 - giftAt.y * 0.5) * 100 - 46) * fly;
  show('gift', t < 5 || t > 6.64 ? 0 : clamp((t - 5) / 0.06), `translate(${gx}cqw,${gy}cqh) scale(${lerp(3, 1, easeOutBack((t - 5) / 0.28, 1.4)) * (1 + 0.035 * Math.sin(t * 13)) * lerp(1, 0.13, fly)}) rotate(${Math.sin(t * 5) * 3 + fly * 340}deg)`);
  slam('from', t, 5.22, 6.35, 1.5); slam('name', t, 5.38, 6.4, 2.4);
  slam('dmg', t, HIT, 14.7, 2.6, `translate(${Math.sin(t * 77) * j * 2}cqw,${-52.5 * smooth((t - 13.0) / 0.3)}cqh)`);
  show('shade', clamp((t - 16.6) / 0.5)); slam('q', t, 16.75, 99, 2.2); const p = 1 + 0.03 * Math.sin((t - 17.75) * 2 * Math.PI / 0.8); slam('live', t, 17.75, 99, 2.8, `scale(${t > 18 ? p : 1})`);
  show('flash', Math.max(t >= 5 && t < 5.2 ? 0.85 * (1 - (t - 5) / 0.2) : 0, t >= 16.6 && t < 16.8 ? 0.6 * (1 - (t - 16.6) / 0.2) : 0));
}

// --- escena
const plano = (a, b, k, f0, f1 = f0) => cam.put(a[0].clone().lerp(b[0], k), a[1].clone().lerp(b[1], k), lerp(f0, f1, k));
/** Hasta el segundo b del video, fotograma a fotograma: fn(k, s) */
function* hasta(b, fn) { const a = now; while (now < b - 1e-4) { fn?.((now - a) / (b - a), now - a); yield 0; } }
function* escena() {
  // 1 · EL INVENCIBLE
  G.root.visible = false; H.play('idle', { fade: 0 }); H.face('focus', true); const A = [at(8.4, 3.6, 0.7), at(0, 0, 1.95)], B = [at(5.0, 1.8, 0.55), at(0, 0, 1.78)], go = () => plano(A, B, smooth(now / 5) * 0.75 + now / 5 * 0.25, 44, 42);
  yield* hasta(0.7, go); H.play('power', { once: true, fade: 0.15 }); yield* hasta(1.45, go); H.face('shout'); G0.sound.play('roar'); cam.shake(0.55); fx.dust(Z0, 14, 1.8); G0.world.gust(0, 0, 1); fx.ring(up(0, 0.06), { r: 5, d: 0.7, c: COLORS.WHITE }); fx.embers(Z0, 2, 14, COLORS.GOLD); yield* hasta(2.45, go);
  H.play('taunt', { once: true, fade: 0.25 }); H.face('cocky'); yield* hasta(5, go);
  // 2 · APARECE EL RETADOR: el regalo se convierte en su puño
  H.play('guard', { fade: 0 }); H.face('cocky', true); G.stop(); G.dress(lookFor(window.__look ?? 'fan1')); G.face('focus', true); D.turnGuest(0); D.place(7.2); G.play('walk', { fade: 0, speed: 1.45 }); D.mood(1.08, 1, 0.86); G0.sound.play('appear'); G0.sound.play('sun_on'); let shown = false, foot = 0;
  const C = [at(-3.3, 1.12, 1.8), at(5, -0.15, 1.35)], F = [at(-2.7, 1.25, 1.65), at(5, -0.15, 1.3)];
  yield* hasta(7.45, (k) => { D.place(lerp(7.2, 4.6, clamp((now - 6.45) / 1.05))); plano(C, F, smooth((now - 6) / 1.45), 40); if (now >= 6.55 && !shown) { shown = true; G.root.visible = true; G.aura('#ffa020', 0.35); const p = up(D.d, 1.1); fx.flare(p, 4, 0.5, [1.6, 0.9, 0.2], 0.5); fx.sparks(p, 60, 0.7, Z0, COLORS.WHITE, COLORS.GOLD, 1.2); fx.ring(up(D.d, 0.06), { r: 4, d: 0.6, c: COLORS.GOLD }); fx.lamp(p, '#ffb020', 160, 0.8); cam.shake(0.5); G0.sound.play('boom', 0.45); G0.sound.play('appear'); }
    if (shown) { fx.gather(G.hand('R', D.v), 0, 0.3); if (now > foot) { foot = now + 0.30; G0.sound.play('step', 1.4); fx.dust(G.root.position, 3, 0.8); } } });
  // 3 · EL ATAQUE: la secuencia del juego, entera
  yield* D.solar({ kind: 'gift', move: 'solar', damage: 300000, name: '@retador', label: 'Puño Solar' });
  // 4 · INVITACIÓN
  H.play('hitJab', { once: true, fade: 0.08, speed: 0.75 }); H.face('shock', true); D.heroBack = 0; const p0 = cam.p.clone(), t0 = cam.t.clone(), f0 = cam.f;
  let quieto = false; yield* hasta(16.6, (k) => { if (now > 16.0 && !quieto) { quieto = true; H.play('idle', { fade: 0.25 }); H.face('shock'); } const q = smooth(k * 1.25); H.bonePoint('head', D.v.set(0, 1.55, 0.1), D.w); cam.put(p0.clone().lerp(at(3.3, 0.7, 1.7), q), t0.clone().lerp(D.w.setY(D.w.y + 0.30), q), lerp(f0, 40, q)); });
  H.stop(); H.play('guard', { fade: 0 }); H.face('focus', true); D.mood(1.06, 1, 0.92); G0.sound.play('boom', 0.5); cam.shake(0.5); G0.world.gust(0, 0, 0.9); fx.dust(Z0, 10, 1.6);
  const az = 0.4, V = (d, y) => new T.Vector3(Math.sin(az) * d, y, Math.cos(az) * d); H.root.rotation.y = az + 0.12; const P = [[V(5.5, 0.5), V(0, 2.0)], [V(10.5, 1.0), V(0, 1.5)]]; let c = false;
  yield* hasta(99, (k, s) => { plano(P[0], P[1], easeOut(s / 3.4), 50, 48); if (now >= 17.75 && !c) { c = true; H.play('power', { once: true, fade: 0.1 }); H.face('shout'); cam.shake(0.7); G0.sound.play('boom', 0.6); fx.ring(up(0, 0.06), { r: 7, d: 0.8, c: COLORS.GOLD }); fx.sparks(up(0, 1.2), 70, 0.8, Z0, COLORS.WHITE, COLORS.GOLD, 1.4); G0.world.gust(0, 0, 1.2); } fx.embers(Z0, 4, 1, COLORS.GOLD); });
}
// tras la secuencia: la explosión llega al valle y el campeón se recompone delante de la cámara
D.finish = function* () {
  H.stop(); H.play('idle', { fade: 0 }); H.face('focus', true); D.mood(1.06, 1, 0.9); fx.heal(1.2); const a = now, p = at(5.4, 3.0, 1.35), q = at(4.6, 2.3, 1.3); let n = 0; G.root.visible = false; G.aura('#fff', 0);
  yield* hasta(15.25, (k) => { H.rebuild(k * 0.999); plano([p, at(0, 0, 1.75)], [q, at(0, 0, 1.75)], smooth(k), 46); if (k > n / 14) { n++; G0.sound.play('click', n); } fx.embers(Z0, 0.8, 1, COLORS.GOLD); });
  H.rebuild(1); H.U.uFlash.value = 1.4; const c = up(0, 1.1); fx.ring(up(0, 0.06), { r: 4, d: 0.6, c: COLORS.WHITE }); fx.sparks(c, 40, 0.5, Z0, COLORS.WHITE, COLORS.GOLD); fx.flare(c, 2.6, 0.4, [1.2, 1.1, 0.9], 0.4); G0.sound.play('whole');
};
// en el video los cinco pasos duran más y se ven de cerca: un apoyo de pie por cada paso, ni uno más
const play = G.play; G.play = function (n, o = {}) { return play.call(this, n, n === 'run' && now > 7.9 && now < 8.2 ? { ...o, speed: 2.083, at: 0.54 } : o); };
const fin = D.endAnime; D.endAnime = function () { fin.call(this); E.boom(Z0, 9, 0.8, [2.6, 1.5, 0.35]); fx.ball(up(0, 1.2), 2.6, 0.7, '#ff7a10', '#ffe08a'); fx.lamp(up(0, 1.4), '#ffb040', 260, 0.7); fx.wall(up(0, 1.2), 18, 1); for (let i = 0; i < 3; i++) fx.ring(up(0, 0.08 + i * 0.5), { r: 6 + i * 2, d: 0.6, c: COLORS.GOLD, delay: i * 0.06 }); cam.shake(0.9); G0.sound.play('boom', 0.7); };
/** El brazo se envuelve en energía dorada y anaranjada mientras la cámara lo recorre */
const a0 = new T.Vector3(), a1 = new T.Vector3(), OR = [3.0, 0.95, 0.10], GO = [3.2, 1.9, 0.35];
function brazo() {
  if (now < 9.95 || now >= 11.05) return; const k = clamp((now - 9.95) / 0.5); if (now < 10.55) G.aura('#ff9a18', 0.55 * k); G.root.updateMatrixWorld(true); G.bonePoint('upperarmR', D.v.set(-0.375, 1.30, 0), a0); G.bonePoint('handR', D.w.set(-0.375, 0.62, 0), a1);
  for (let j = 0; j < 9; j++) { const q = Math.random(), s = 0.16, p = D.v.copy(a0).lerp(a1, q); fx.light.add({ x: p.x + (Math.random() - 0.5) * s, y: p.y + (Math.random() - 0.5) * s, z: p.z + (Math.random() - 0.5) * s, vy: 0.5 + Math.random() * 0.9, vx: (Math.random() - 0.5) * 0.5, vz: (Math.random() - 0.5) * 0.5, size: 0.05 + 0.10 * Math.random(), grow: -0.12, life: 0.28 + 0.2 * Math.random(), a: 0.55 * k, c: j % 2 ? OR : GO, c2: OR, fin: 0.15 }); }
}
D.main = escena(); D.wait = 0; D.phase = 'video'; H.root.rotation.y = D.hero.root.rotation.y; H.stop();
G0.ui.follow = () => {};

let i = -1;
/** Avanza hasta el fotograma n (sin dibujar los intermedios) y lo dibuja */
export function frame(n, draw = true) { while (i < n) { i++; now = i / FPS; D.phase = 'video'; brazo(); D.update(rate(now) / FPS); } if (!draw) return; titles(now); for (const a of document.getAnimations()) a.cancel(); G0.draw(); }

/** Efectos de sonido del juego, renderizados sin tiempo real a partir de lo que pidió la escena */
export async function sfx() {
  const { Sound } = await import('../js/audio.js'), c = new OfflineAudioContext(2, 44100 * LEN, 44100), s = new Sound(), at0 = { currentTime: 0, state: 'running' };
  for (const k of ['createOscillator', 'createGain', 'createBufferSource', 'createBiquadFilter']) at0[k] = () => c[k]();
  s.ctx = at0; s.sfx = c.createGain(); s.sfx.connect(c.destination); s.sfx.gain.value = 0.5; const b = (s.noiseB = c.createBuffer(1, 88200, 44100)), d = b.getChannelData(0); for (let k = 0; k < d.length; k++) d[k] = Math.random() * 2 - 1;
  for (const [t, n, ...a] of log) { at0.currentTime = t; s.play(n, ...a); } const r = await c.startRendering(), o = new Float32Array(r.length * 2); for (let k = 0; k < r.length; k++) { o[k * 2] = r.getChannelData(0)[k]; o[k * 2 + 1] = r.getChannelData(1)[k]; }
  const u = new Uint8Array(o.buffer); let t = ''; for (let k = 0; k < u.length; k += 32768) t += String.fromCharCode(...u.subarray(k, k + 32768)); return { log, pcm: btoa(t) };
}

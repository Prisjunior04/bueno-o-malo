// Dirige los turnos: uno a la vez, primero regalos y después comentarios. Cada ataque es una secuencia (función generadora):
//   yield 0.5            espera medio segundo de juego
//   yield* this.tween()  ejecuta algo fotograma a fotograma durante un tiempo
import * as T from '../vendor/three.bundle.js';
import { ATTACKS, GIFTS } from './moves.js';
import { AXIS, SIDE, FACE } from './world.js';
import { Fighter, HERO_LOOK, lookFor } from './fighter.js';
import { COLORS } from './fx.js';
import { clamp, lerp, smooth, easeOutBack, damp } from './util.js';
const BACK = AXIS.clone().negate(), UP = new T.Vector3(0, 1, 0), Z0 = new T.Vector3();

export class Director extends EventTarget {
  constructor({ gltf, scene, world, fx, cam, post, sound, turns, match }) {
    super(); Object.assign(this, { scene, world, fx, cam, post, sound, turns, match, phase: 'idle', slow: 1, slowTo: 1, slowLeft: 0, rate: 1, idleT: 0, v: new T.Vector3(), w: new T.Vector3(), g: new T.Vector3(1, 1, 1), gTo: new T.Vector3(1, 1, 1), blurTo: 0, linesTo: 0, count: 0, base: 0 });
    this.hero = new Fighter(gltf, scene, true); this.hero.dress(HERO_LOOK); this.hero.root.visible = true; this.hero.root.rotation.y = FACE; this.hero.play('idle', { fade: 0 }); this.guest = new Fighter(gltf, scene); this.guest.dress(lookFor('x')); this.d = 9; this.zoomCam = new T.PerspectiveCamera(38, 1, 0.1, 2600); this.zoom = false;
  }
  emit(n, detail) { this.dispatchEvent(new CustomEvent(n, { detail })); }
  // --- utilidades de escena
  place(d, y = 0, side = 0) { this.d = d; this.guest.root.position.copy(AXIS).multiplyScalar(d).addScaledVector(SIDE, side).setY(y); this.world.sun.target.position.set(0, 0, 0); }
  turnGuest(k) { this.guest.root.rotation.y = FACE + Math.PI * (1 - k); }                       // k = 0 mira al protagonista, 1 se marcha
  *tween(T_, fn) { let t = 0; while (t < T_) { fn(clamp(t / T_), t); t += yield 0; } fn(1, T_); }
  freeze(f, real) { this.slow = f; this.slowLeft = real; }
  mood(r, g, b) { this.gTo.set(r, g, b); }
  flash(c, a) { this.post.U.flash.value.set(...c, a); }
  react(name, face = 'hurt') { this.hero.play(name, { once: true, fade: 0.04 }); this.hero.face(face); this.heroBack = this.hero.acts[name].getClip().duration; }
  steps(every, vol = 1) { this.stepT = (this.stepT ?? 0) - this.dt; if (this.stepT <= 0) { this.stepT = every; this.sound.play('step', vol); this.fx.dust(this.guest.root.position, 2, 0.7); } }
  // --- bucle de turnos
  start() { this.main = this.loop(); this.wait = 0; }
  *loop() {
    for (;;) {
      if (this.match.over) { this.phase = 'over'; return; } const t = this.turns.next(); if (!t) { this.phase = 'idle'; yield 0.1; continue; } this.idleT = 0; this.count++; if (!t.demo) this.real = true;
      const G = this.guest, n = this.turns.comments; this.rate = t.kind === 'comment' ? (n > 25 ? 1.8 : n > 8 ? 1.35 : 1) : 1; G.stop(); G.dress(lookFor(t.id)); G.face('focus', true); G.aura('#ff3010', 0); G.U.uAuraK.value = 0; this.turnGuest(0); this.phase = t.move; this.emit('turn', t);
      yield* (t.kind === 'comment' ? this.punchTurn(t) : this[t.move](t)); G.root.visible = false; this.rate = 1; this.turns.done(); this.emit('done', t);
      if (this.match.over) { yield* this.defeat(t); return; } yield 0.12;
    }
  }
  damage(t) { const n = this.match.hit(t.damage, t); this.emit('hit', { turn: t, damage: n }); return n; }

  // --- comentarios: entra, golpea y se va
  *punchTurn(t) {
    const A = ATTACKS[t.move], G = this.guest; this.cam.shot(['fight', 'fight2', 'fight', 'fight3'][this.count % 4], 3.2); G.root.visible = true; G.play('run', { fade: 0, speed: 1.12 }); const from = 5.4; this.place(from); yield* this.tween((from - A.dist) / 5, (k) => { this.place(lerp(from, A.dist, k)); this.steps(0.22); });
    G.play(A.clip, { once: true, fade: 0.09 }); G.face('shout'); this.sound.play('whoosh', 0.6, A.hit - 0.12); yield A.hit; this.connect(t, A); const L = G.acts[A.clip].getClip().duration; if (this.match.over) { yield L - A.hit; yield 0.5; return; } yield L - A.hit - 0.1;
    G.face('happy'); G.play('run', { fade: 0.14, speed: 1.12 }); yield* this.tween(0.95, (k, s) => { const q = smooth(s / 0.26); this.turnGuest(q); this.place(A.dist + Math.max(0, s - 0.10) * 5); this.steps(0.22); });
  }
  connect(t, A) {
    const p = this.guest.hand(A.hand, this.v); this.lastHit = { p: p.clone(), clip: A.clip }; this.fx.hit(p, BACK, A.power); this.sound.play('punch', A.power); this.cam.shake(0.25 + A.power * 0.35); this.hero.U.uFlash.value = 0.4; this.damage(t); this.freeze(0.08, 0.05 + 0.03 * A.power);
    if (this.match.over) { this.fx.meteor(this.w.set(0, 1.2, 0), BACK); this.breakHero(BACK, 4, 5, 4.5, '#ff4a1a'); this.freeze(0.2, 0.9); } else this.react(A.react);
  }
  breakHero(dir, pow, spread, up, hot) { this.heroBack = 0; this.hero.face('dizzy', true); this.hero.shatter({ dir, pow, spread, up, hot }); this.emit('broken'); }

  // --- REGALO 1 · Puño Meteórico: 1 km de carrera; el puño gigante solo aparece al llegar
  *meteoro(t) {
    const G = this.guest, H = this.hero, fx = this.fx; G.root.visible = true; this.place(1000); G.aura('#ff2210', 0.5); G.play('charge', { once: true, fade: 0 }); this.cam.shot('horizon', 0, [0.10, -0.04, 0]); this.zoom = true; this.mood(0.92, 0.80, 0.80); this.sound.duck(true); this.sound.play('charge', 1.1); this.emit('distance', 1000);
    yield* this.tween(1.15, (k) => { G.aura('#ff2210', 0.4 + 0.7 * k); if (Math.random() < 0.5) fx.trail(G.hand('R', this.v), COLORS.RED, 0.3); });
    H.play('brace', { once: true, fade: 0.3 }); H.face('focus'); G.play('sprint', { fade: 0.1, speed: 1.9 }); G.face('shout'); this.sound.play('rocket', 2.3); this.linesTo = 0.35;
    yield* this.tween(2.15, (k) => { const d = 1000 - 978 * (k < 0.12 ? k * 0.35 : 0.042 + 0.958 * ((k - 0.12) / 0.88) ** 1.55); this.place(d); this.emit('distance', d); this.blurTo = 0.02 + 0.07 * k; this.cam.shake(0.05 + 0.22 * k * k); if (k > 0.55) H.face('shock');
      const ahead = Math.max(6, d * 0.05), p = this.v.copy(AXIS).multiplyScalar(d - ahead).setY(1), z = Math.max(0.35, d * 0.009);   // el destello va por delante: no quema el recuadro
      fx.light.add({ x: p.x, y: p.y, z: p.z, size: z * 2.6, life: 0.09, c: COLORS.RED, fin: 0.01 }); fx.light.add({ x: p.x, y: p.y, z: p.z, size: z, life: 0.08, c: COLORS.WHITE, fin: 0.01 });
      for (let i = 0; i < 2; i++) fx.smoke.add({ x: p.x + (Math.random() - 0.5) * 5, y: 0.6, z: p.z + (Math.random() - 0.5) * 5, vy: 2 + z, vx: (Math.random() - 0.5) * 6, vz: (Math.random() - 0.5) * 6, kind: 1, size: 0.8 + z * 1.4, grow: 5, a: 0.55, life: 0.9, drag: 1, c: [0.75, 0.62, 0.48], delay: 0.05 }); });
    // llegada: corte lateral, cámara lenta y aparición del puño
    this.zoom = false; this.emit('distance', null); this.cam.shot('impact', 0, [-0.25, -0.5, 0]); this.blurTo = 0; this.post.U.blur.value = 0; this.linesTo = 0.5; this.freeze(1, 0); this.slowTo = 0.5; G.play('smash', { once: true, fade: 0.05 }); this.sound.play('giant'); const F = fx.fist, size = 3.3; F.quaternion.setFromUnitVectors(this.w.set(0, 0, 1), BACK); const END = 4.0;
    yield* this.tween(0.62, (k, s) => { this.place(END + 17 * (1 - k) ** 2.1, 0.35 * Math.sin(Math.min(1, k * 1.2) * 1.57)); const q = clamp((s - 0.16) / 0.20); this.fistOn = q > 0; F.visible = q > 0; fx.fistU.uK.value = Math.min(1, q * 1.6); F.scale.setScalar(size * Math.max(0.05, easeOutBack(q, 1.3))); F.position.copy(AXIS).multiplyScalar(this.d - 2.0).setY(1.75); fx.trail(this.v.copy(F.position).addScaledVector(AXIS, 1), COLORS.RED, 0.5 * q + 0.1); if (q > 0) { H.face('shock'); fx.dust(this.v.copy(F.position), 2, 2.2); } });
    const p = this.w.set(0, 1.35, 0); this.damage(t); this.sound.play('boom', 1.25); this.flash([1, 0.93, 0.88], 0.95); this.cam.shake(2.1); fx.meteor(p, BACK); this.world.gust(0, 0, 1.6); this.breakHero(BACK, 12, 4.5, 5.5, '#ff3a14'); this.freeze(0.05, 0.16); this.slowTo = 0.42; this.post.U.blur.value = 0.09; this.linesTo = 0.8; this.mood(1.05, 0.72, 0.66);
    yield* this.tween(0.22, (k) => { this.place(lerp(END, 2.0, k), 0.35 * (1 - k)); F.position.copy(AXIS).multiplyScalar(lerp(2.0, -5.5, k)).setY(1.75); fx.fistU.uK.value = 1 - k * k; }); F.visible = false; this.fistOn = false; G.play('land', { once: true, fade: 0.08 }); G.aura('#ff2210', 0); this.cam.shot('blast', 1.6); this.blurTo = 0.02; this.linesTo = 0; yield* this.tween(0.45, (k) => { this.place(lerp(2.0, 1.55, k)); fx.dust(G.root.position, 1, 1); }); this.slowTo = 1; yield 0.7; yield* this.finish(t);
  }

  // --- REGALO 2 · Puño Solar: 5 pasos cortos, preparación y explosión de energía
  *solar(t) {
    const G = this.guest, H = this.hero, fx = this.fx, D = 1.72; this.cam.shot('steps', 0, [-0.35, 0.1, -0.05]); this.place(D); G.root.visible = true; G.play('steps5', { once: true, fade: 0 }); G.aura('#ffb020', 0.35); this.mood(1.02, 0.94, 0.80); const s0 = this.v.copy(AXIS).multiplyScalar(D + 1.95); fx.ring(s0.clone().setY(0.06), { r: 2, d: 0.6, c: COLORS.GOLD }); fx.sparks(s0.clone().setY(0.4), 24, 0.35, Z0); this.sound.play('appear'); this.paces = 0;
    // pies: instantes en que cada paso toca el suelo (blender/luchador.py: PLAN)
    const LAND = [0.37, 0.73, 1.09, 1.45, 1.81], WHERE = [-1.52, -1.10, -0.66, -0.20, 0.20]; yield* this.tween(2.1, (k, s) => { while (this.paces < 5 && s >= LAND[this.paces]) { const p = this.v.copy(AXIS).multiplyScalar(D - WHERE[this.paces]).setY(0.05); fx.dust(p, 5, 0.9); fx.ring(p, { r: 0.7, d: 0.4, c: COLORS.GOLD, a: 0.6 }); this.sound.play('step', 2.2); this.cam.shake(0.10); this.paces++; this.emit('pace', this.paces); } });
    H.play('brace', { once: true, fade: 0.25 }); H.face('focus'); G.play('charge', { once: true, fade: 0.16 }); G.aura('#ffb020', 1.1); this.cam.shot('charge', 0, [0.10, -0.75, 0]); this.mood(0.62, 0.44, 0.30); this.sound.duck(true); this.sound.play('charge', 1.4); fx.lamp(this.v.copy(AXIS).multiplyScalar(D).setY(1.2), '#ffb030', 40, 3);
    yield* this.tween(1.4, (k) => { const p = G.hand('R', this.v); fx.gather(p, k); fx.flare(p, 1.0 + 2.6 * k, 0.12, [1.5, 0.85, 0.2], 0.25 + 0.35 * k); this.cam.shake(0.04 + 0.14 * k); if (k > 0.7) H.face('shock'); }); this.slowTo = 0.55; G.play('solarPunch', { once: true, fade: 0 }); G.face('shout'); this.sound.play('whoosh', 1.4);
    yield* this.tween(0.18, () => fx.trail(G.hand('R', this.v), COLORS.GOLD, 0.5)); const p = this.w.copy(G.hand('R', this.v)); this.lastHit = { p: p.clone(), clip: 'solarPunch' }; p.set(0, 1.35, 0); this.damage(t); this.sound.play('sun'); this.flash([1, 0.93, 0.62], 1); this.cam.shake(1.5); fx.solar(p, BACK); this.world.gust(0, 0, 1.2); this.breakHero(BACK, 2.2, 7.5, 6, '#ffb52a'); this.freeze(0.06, 0.14); this.slowTo = 0.4; this.mood(1.25, 1.0, 0.62); this.cam.shot('burst', 2.4); G.aura('#ffb020', 0.4);
    yield 0.45; this.slowTo = 1; this.mood(1.08, 0.98, 0.84); yield 0.9; yield* this.finish(t);
  }

  // --- REGALO 3 · Ráfaga Imparable: decenas de golpes consecutivos
  *rafaga(t) {
    const G = this.guest, H = this.hero, fx = this.fx, D = 1.34; this.cam.shot('rush', 0, [0.1, 0.05, 0]); G.root.visible = true; G.play('run', { fade: 0, speed: 1.25 }); yield* this.tween(0.95, (k) => { this.place(lerp(6.6, D, k)); this.steps(0.2); }); G.play('charge', { once: true, fade: 0.14, speed: 1.7 }); G.aura('#ff4a10', 0.9); this.sound.play('charge', 0.55); this.sound.duck(true); this.mood(0.80, 0.56, 0.48); yield 0.5;
    G.play('barrage', { fade: 0.08 }); G.face('shout'); H.play('shaken', { fade: 0.08 }); H.face('hurt'); this.linesTo = 0.30; let next = 0, hits = 0, rain = 0; const TIME = 3.7; this.combo = 0; const chest = new T.Vector3(), face = new T.Vector3();
    yield* this.tween(TIME, (k, s) => {
      G.root.updateMatrixWorld(true); G.bones.chest.getWorldPosition(chest); chest.y += 0.15; H.bones.chest.getWorldPosition(face); face.y += 0.18; face.addScaledVector(AXIS, 0.2); G.acts.barrage.timeScale = 1 + 0.35 * k; H.acts.shaken.timeScale = 1 + 0.35 * k;
      for (rain += this.dt * (70 + 70 * k); rain > 1; rain--) fx.punch(chest, face, 0.16);
      while (s >= next) { next += 0.080 / (1 + 0.35 * k); hits++; const p = this.v.copy(face); p.x += (Math.random() - 0.5) * 0.4; p.y += (Math.random() - 0.4) * 0.6; p.z += (Math.random() - 0.5) * 0.4; fx.light.add({ x: p.x, y: p.y, z: p.z, kind: 3, size: 0.45 + Math.random() * 0.35, life: 0.10, c: COLORS.FIRE, fin: 0.01, rot: Math.random() * 1.5 }); fx.sparks(p, 4, 0.55, BACK, COLORS.FIRE, COLORS.RED, 0.5); if (hits % 3 === 0) fx.ring(p, { r: 0.8, d: 0.2, c: COLORS.FIRE, dir: BACK, a: 0.7 }); fx.trail(G.hand(hits % 2 ? 'L' : 'R', this.v), COLORS.RED, 0.35); this.sound.play('rapid', hits); this.cam.shake(0.13 + 0.14 * k); H.U.uFlash.value = 0.35; this.combo = hits; this.emit('combo', hits); }
      if (!this.rushed && s > 1.75) { this.rushed = true; this.cam.shot('rush2', 0, [0.10, -0.35, 0]); } this.blurTo = 0.015 + 0.03 * k; if (s % 0.5 < this.dt) fx.dust(this.v.copy(AXIS).multiplyScalar(0.4), 3, 1.2); }); this.rushed = false;
    // remate
    G.play('cross', { once: true, fade: 0.06, speed: 1.15, at: 0.08 }); this.sound.play('whoosh', 1.2); this.slowTo = 0.6; yield 0.24; const p = G.hand('R', this.v).clone(); this.lastHit = { p, clip: 'rafaga' }; this.damage(t); this.emit('combo', null); this.sound.play('boom', 0.85); this.flash([1, 0.62, 0.32], 0.7); this.cam.shake(1.1); fx.hit(p, BACK, 1.8); fx.ball(p, 1.7, 0.6, '#ff3a08', '#ffd27a'); fx.flare(p, 5, 0.5, [1.6, 0.6, 0.12], 0.7); fx.lamp(p, '#ff6020', 150, 0.6); fx.sparks(p, 90, 0.95, BACK, COLORS.FIRE, COLORS.RED); fx.wall(p, 14, 0.8); fx.cracks(this.w.set(0, 0, 0), 2.6, '#ff5a10'); this.world.gust(0, 0, 0.9); this.breakHero(BACK, 6, 3.2, 4, '#ff6a1a'); this.freeze(0.06, 0.12); this.slowTo = 0.5; this.linesTo = 0; this.blurTo = 0; this.cam.shot('burst', 2.6); G.aura('#ff4a10', 0);
    yield 0.4; this.slowTo = 1; this.mood(1, 0.92, 0.88); yield 0.8; yield* this.finish(t);
  }

  /** Después de un regalo: el atacante se va y, si queda vida, el protagonista se reconstruye pieza por pieza. */
  *finish() {
    const G = this.guest; this.slowTo = 1; this.blurTo = this.linesTo = 0; G.aura('#fff', 0); if (this.match.over) return; G.play('cheer', { once: true, fade: 0.2 }); G.face('happy'); this.sound.play('cheer'); yield 1.05; G.play('run', { fade: 0.14, speed: 1.12 }); const d0 = this.d; yield* this.tween(0.95, (k, s) => { this.turnGuest(smooth(s / 0.26)); this.place(d0 + Math.max(0, s - 0.10) * 5); this.steps(0.22); }); G.root.visible = false; this.emit('left'); yield* this.rebuild();
  }
  *rebuild() {
    const H = this.hero, fx = this.fx; this.phase = 'rebuild'; H.stop(); H.play('idle', { fade: 0 }); H.face('focus', true); this.cam.shot('rebuild', 2.2, [-0.12, -0.10, 0]); this.mood(1, 1, 1); this.sound.duck(false); fx.heal(2.4); this.emit('rebuild'); let n = 0;
    yield* this.tween(2.7, (k) => { H.rebuild(k * 0.999); if (k > n / 22 && n < 20) { n++; this.sound.play('click', n); fx.light.add({ x: (Math.random() - 0.5) * 0.6, y: 0.2 + k * 1.8, z: (Math.random() - 0.5) * 0.5, kind: 3, size: 0.35, life: 0.2, c: COLORS.FIRE, fin: 0.05 }); } if (Math.random() < 0.6) fx.embers(Z0, 0.7, 1); }); H.rebuild(1); H.U.uFlash.value = 1.4; const p = this.v.set(0, 1.1, 0); fx.ring(this.w.set(0, 0.06, 0), { r: 4, d: 0.6, c: COLORS.WHITE }); fx.sparks(p, 40, 0.5, Z0, COLORS.WHITE, COLORS.GOLD); fx.flare(p, 2.6, 0.4, [1.2, 1.1, 0.9], 0.4); this.sound.play('whole'); H.play('power', { once: true, fade: 0.1 }); H.face('focus'); yield 0.5; H.face('shout'); this.sound.play('roar'); this.cam.shake(0.3); fx.dust(Z0, 10, 1.6); yield 0.75; H.face('calm'); H.play('idle', { fade: 0.25 }); yield 0.2;
  }
  // --- derrota
  *defeat(t) {
    const H = this.hero, fx = this.fx; this.phase = 'defeat'; this.cam.shot('defeat', 1.1, [0, -0.06, 0.03]); this.slowTo = 0.6; this.mood(0.62, 0.42, 0.50); this.sound.duck(true); this.sound.play('defeat'); yield 0.5; this.emit('defeat', t); this.slowTo = 1; yield* this.tween(3.6, (k) => { H.U.uGone.value = k; if (Math.random() < 0.9) fx.embers(this.v.copy(BACK).multiplyScalar(1.5), 3.2, 2); }); H.root.visible = false; this.phase = 'over'; this.emit('over', t);
  }
  /** Nueva partida: la pide el creador desde el panel. Los turnos que esperaban en las colas se conservan. */
  restart() { const H = this.hero; this.fx.clear(); this.guest.root.visible = false; this.zoom = false; this.fistOn = false; this.emit('distance', null); this.emit('combo', null); this.emit('left'); H.root.visible = true; H.whole(); H.stop(); H.play('idle', { fade: 0 }); H.face('calm', true); this.heroBack = 0; this.slow = this.slowTo = 1; this.slowLeft = 0; this.rate = 1; this.blurTo = this.linesTo = 0; this.mood(1, 1, 1); this.rushed = false; this.sound.duck(false); this.turns.current = null; this.real = false; this.match.reset(); this.cam.shot('hero', 0); this.phase = 'idle'; this.start(); this.emit('restart'); }

  update(real) {
    if (this.slowLeft > 0) { this.slowLeft -= real; if (this.slowLeft <= 0) this.slow = this.slowTo; } else this.slow = damp(this.slow, this.slowTo, 9, real); const dt = (this.dt = real * this.slow * this.rate);
    // avanza la secuencia; el sobrante de cada espera se arrastra para no perder precisión
    if (this.main) { this.wait -= dt; let guard = 0; while (this.wait <= 0 && guard++ < 50) { const r = this.main.next(dt); if (r.done) { this.main = null; break; } if (r.value === 0) { this.wait = 0; break; } this.wait += r.value; } }
    if (this.heroBack > 0 && (this.heroBack -= dt) <= 0.12) { this.heroBack = 0; this.hero.play('idle', { fade: 0.18 }); this.hero.face('calm'); }
    if (this.phase === 'idle') { this.idleT += dt; if (this.idleT > 1.2 && this.cam.name !== 'hero') this.cam.shot('hero', 1.6); if (this.idleT > 7) { this.idleT = 1.3; this.hero.play('taunt', { once: true, fade: 0.2 }); this.hero.face('cocky'); this.heroBack = 2.2; } }
    this.hero.update(dt); this.guest.update(dt); this.fx.update(dt, this.cam.c); this.world.update(dt); const U = this.post.U; this.g.lerp(this.gTo, 1 - Math.exp(-5 * real)); U.grade.value.setRGB(this.g.x, this.g.y, this.g.z); U.blur.value = damp(U.blur.value, this.blurTo, 8, real); U.lines.value = damp(U.lines.value, this.linesTo, 10, real); U.time.value += real; U.flash.value.w *= Math.exp(-7 * real); if (U.flash.value.w < 0.004) U.flash.value.w = 0;
    if (this.zoom) { const c = this.zoomCam, g = this.guest.root.position; c.position.copy(g).addScaledVector(AXIS, -4.1).addScaledVector(SIDE, 2.4); c.position.y = 1.15; c.lookAt(this.v.copy(g).setY(1.12)); }
    this.cam.update(dt, real);
  }
}

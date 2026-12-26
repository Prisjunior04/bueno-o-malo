// Director: reparte actores, ejecuta la secuencia de cada turno y sincroniza cámara, luces, juez y sonido.
import * as T from '../vendor/three.bundle.js';
import { Character, randomLook } from './character.js';
import { NameTag } from './fx.js';
import { clamp, damp, lerp, smooth, easeOut, rand } from './util.js';

const SLOTS = [[-2.62, 1.9], [-2.55, 2.95], [-2.35, 4.0], [-2.15, 5.05]].map(([x, z]) => new T.Vector3(x, 0, z));
const SPAWN = new T.Vector3(-2.3, 0, 9.5), CENTER = new T.Vector3(0, 0, 0.1);
const GP = new T.Vector3(-3.25, 0, -3.4), GF = new T.Vector3(0.2955, 0, 0.9553), BP = new T.Vector3(3.25, 0, -3.4), BF = new T.Vector3(-0.2955, 0, 0.9553), TR = new T.Vector3(2.95, 0.44, 0.15);
const PH = 0.36, WALK = 0.83, HAPPY = 1.24;
function ground(x, z) {
  const r = Math.hypot(x, z); let h = PH * smooth((2.68 - r) / 0.5);
  for (const [P, F] of [[GP, GF], [BP, BF]]) { const dx = x - P.x, dz = z - P.z, t = dx * F.x + dz * F.z, s = Math.abs(dx * F.z - dz * F.x); if (s < 1.9 && t < 1.3) h = Math.max(h, 0.3 * smooth((1.2 - t) / 0.65)); } return h;
}

const TALL = new Set(['gorro', 'helice', 'fiesta', 'cresta', 'afro']);   // con estos, la etiqueta sube para que no la tapen
class Actor {
  constructor(gltf, clone, scene, mirror) { this.ch = new Character(gltf, clone); scene.add(this.ch.root); this.tag = new NameTag(scene, mirror); this.path = []; this.pos = this.ch.root.position; this.yaw = 0; this.yawTo = 0; this.free = true; this.air = false; }
  dress(p, look) { this.p = p; this.look = look; this.ch.setLook(look); this.ch.reset(); this.ch.root.visible = true; this.free = false; this.air = false; this.path = []; this.tag.set(p.name, 'wait'); this.tag.to = 1; this.tag.k = 0; }
  hide() { this.free = true; this.ch.root.visible = false; this.ch.crown.visible = false; this.tag.to = 0; this.tag.k = 0; this.tag.s.visible = false; this.path = []; this.p = null; }
  go(pts, speed = 1.5, anim = 'walk', then = 'idle') { this.path = pts.map((p) => p.clone()); this.speed = speed; this.then = then; this.ch.play(anim, 0.18, speed / (anim === 'happy' ? HAPPY : WALK) / this.look.scale); }
  get moving() { return this.path.length > 0; }
  update(dt, cam, sound) {
    if (this.free) return; const q = this.pos;
    if (this.path.length) {
      let left = this.speed * dt; while (left > 0 && this.path.length) { const d = _v.copy(this.path[0]).sub(q).setY(0), L = d.length(); if (L <= left) { q.x = this.path[0].x; q.z = this.path[0].z; left -= L; this.path.shift(); } else { d.multiplyScalar(1 / L); q.addScaledVector(d, left); this.yawTo = Math.atan2(d.x, d.z); left = 0; } }
      if (!this.path.length) this.ch.play(this.then, 0.25);
    }
    if (!this.air) q.y = damp(q.y, ground(q.x, q.z), 16, dt);
    let dy = this.yawTo - this.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); this.yaw += dy * (1 - Math.exp(-9 * dt)); if (!this.air) this.ch.root.rotation.y = this.yaw;
    this.ch.update(dt); this.ch.headPos(_v); const tall = this.look.extras.some((x) => TALL.has(x)) || TALL.has(this.look.hair); _v.y += (this.ch.crown.visible ? (tall ? 1.42 : 1.12) : tall ? 1.2 : 0.92) * this.look.scale * this.ch.squash.scale.y; const d = _v.distanceTo(cam.position); this.tag.update(dt, _v, clamp(d * 0.15, 0.95, 2.0), cam);
  }
}

export class Director extends EventTarget {
  constructor({ gltf, clone, scene, mirror, stage, judge, fx, cam, sound, queue, brain }) {
    super(); Object.assign(this, { stage, judge, fx, cam, sound, queue, brain }); this.actors = Array.from({ length: 7 }, () => new Actor(gltf, clone, scene, mirror)); this.line = []; this.cur = null; this.score = { good: 0, bad: 0 }; this.num = 0; this.dt = 0; this.tasks = []; this.focus = new T.Vector3(0, 0.6, 0);
    this.last = null; this.phase = 'idle'; queue.addEventListener('change', () => (this.dirty = true)); this.dirty = true; stage.score = this.score; stage.onTick = () => { if (this.phase === 'think') sound.play('tick', stage.scr.k); };
  }
  emit(type, detail) { this.dispatchEvent(new CustomEvent(type, { detail })); }
  // ---------- tareas en tiempo de juego (se pueden pausar y cancelar)
  run(gen) { const t = { gen, wait: 0 }; this.tasks.push(t); return t; }
  tick(dt) { this.dt = dt; for (const t of [...this.tasks]) { if (!this.tasks.includes(t)) continue; t.wait -= dt; let guard = 0; while (t.wait <= 0 && guard++ < 50) { const r = t.gen.next(); if (r.done) { this.tasks = this.tasks.filter((x) => x !== t); break; } if (!r.value) { t.wait = 0; break; } t.wait += r.value; } } }
  *tween(d, fn) { let t = 0; while (t < d) { t = Math.min(d, t + this.dt); fn(t / d, t); yield 0; } }
  *until(fn, max = 9) { let t = 0; while (!fn() && t < max) { t += this.dt; yield 0; } }

  // ---------- fila visible: actor i <-> queue.list[i]
  syncLine() {
    this.dirty = false; const want = this.queue.peek(SLOTS.length);
    // cada muñeco pertenece a una persona (por ID): si alguien avanza, camina con su nombre, su ropa y su frase
    const had = this.line; for (const a of had) if (!want.some((p) => p.id === a.p.id)) a.hide(); this.line = [];
    want.forEach((p, i) => {
      let a = had.find((x) => !x.free && x.p.id === p.id); if (a) { this.line[i] = a; a.p = p; a.tag.set(p.name, 'wait'); } else { a = this.actors.find((x) => x.free && x !== this.cur); if (!a) return; a.dress(p, (p.look ??= randomLook())); a.pos.copy(SPAWN); a.pos.z += this.first ? 0 : 0; a.yaw = a.yawTo = Math.PI; this.line[i] = a; if (!this.ready) { a.pos.copy(SLOTS[i]); a.yaw = a.yawTo = 0.75; a.slot = i; a.ch.play('idle', 0); } else a.slot = -1; }
      if (a.slot !== i) { a.slot = i; a.go([SLOTS[i]], 1.35); }
    }); this.line = this.line.filter(Boolean);
  }
  idleLine(dt) { for (const a of this.line) if (!a.moving) { a.yawTo = 0.75; const t = this.phase === 'think' || this.phase === 'verdict'; a.ch.headTo.set(t ? 0.75 : 0.45, t ? -0.25 : 0); a.ch.lookTo.set(0.45, 0.1); a.ch.setFace(this.phase === 'bad' ? 'shock' : this.phase === 'good' ? 'joy' : t ? 'worried' : 'smile'); } else { a.ch.headTo.set(0, 0); a.ch.lookTo.set(0, 0); } }

  start() { this.syncLine(); this.ready = true; this.cam.shot('title', 0); this.cam.shot('wide', 1.1); this.run(this.main()); }
  *main() { yield 1.6; for (;;) { if (this.replayAsked && this.last) yield* this.replayTurn(); else if (this.queue.size && this.line.length) yield* this.turn(); else { this.phase = 'idle'; this.cam.shot('wide', 1.5); yield 0.4; } } }
  pathIn(a) { a.go([new T.Vector3(-1.7, 0, 1.3), CENTER], 1.75, 'walk'); }

  *turn() {
    const { cam, stage, judge, sound } = this; this.syncLine(); const a = this.line.shift(); this.cur = a; this.num++; const p = this.queue.next(); a.p = p; p.judge = this.brain.mode; this.brain.study(p); a.slot = -1; a.verdict = null; this.phase = 'enter'; this.syncLine(); a.tag.set(p.name, 'live');
    // 1. entra el participante
    stage.setMood('show'); stage.laugh = false; judge.play('idle'); judge.setFace('neutral'); judge.lookTo.set(0, -0.5); judge.needleTo = 0; stage.showScreen('name', { name: p.name, num: this.num }); cam.shot('enter', 1.9); cam.follow((t) => { t.x = clamp(a.pos.x * 0.8, -2.3, 0); });
    this.pathIn(a); a.ch.setFace('smile'); this.emit('turn', { p, num: this.num }); yield* this.until(() => !a.moving);
    // 2. saluda y se lee su comentario
    a.yawTo = 0.1; a.ch.play('wave', 0.25); cam.shot('comment', 2.2, [-0.12, 0.02, -0.12]); this.emit('card', { p, num: this.num }); sound.play('card'); yield 1.7; a.ch.play('idle', 0.35); yield clamp(p.comment.length * 0.030, 0.5, 2.2);
    for (let again = false; ; again = true) {
      yield* this.judging(a); yield* this.until(() => this.brain.ready(p), 6); const v = this.brain.decide(p);
      if (v !== 'none') { p.closed = true; a.verdict = v; yield* this.verdict(a, true); return; }
      if (again || p.manual || !(yield* this.clarify(a))) { yield* this.undecided(a); return; }
    }
  }
  /** Sin veredicto: nada de cocotazo. Se le pide a esa misma persona que cuente qué hizo. @returns true si aclaró */
  *clarify(a) {
    const p = a.p; this.calm(a, 'ask'); this.emit('ask', { p }); yield* this.until(() => p.pending || p.manual, p.demo ? 3 : 15);
    if (p.manual) return p.manual !== 'none'; if (!p.pending) return false;
    this.queue.restate(p, p.pending); this.brain.study(p); this.emit('card', { p, num: this.num }); this.sound.play('card'); yield 1.6; return true;
  }
  calm(a, phase) { const { cam, stage, judge, sound } = this; this.phase = phase; sound.duck(false); stage.setMood('show'); stage.showScreen('name', { name: a.p.name, num: this.num }); judge.wild = 0; judge.needleTo = 0; judge.setFace('neutral'); judge.play('idle', 0.5); judge.talk = 0.6; sound.play('talk'); cam.shot('comment', 2.2, [-0.05, 0.01, -0.05]); a.yawTo = 0.1; a.ch.headTo.set(0, 0); a.ch.lookTo.set(0, 0.1); a.ch.setFace('neutral'); a.ch.play('idle', 0.35); }
  /** Se va caminando, sin puntos ni castigo. */
  *undecided(a) {
    const p = a.p; p.closed = true; this.calm(a, 'none'); this.emit('undecided', { p }); yield 1.5; a.ch.setFace('smile');
    a.go([new T.Vector3(1.2, 0, 2.7), new T.Vector3(2.4, 0, 9.5)], 1.75); this.cam.shot('wide', 1.5); yield* this.until(() => !a.moving, 7); yield* this.finish(a);
  }
  *judging(a) {
    const { cam, stage, judge, sound } = this;
    // 3. la cámara va al juez, que lee el comentario
    this.phase = 'read'; cam.shot('judge', 2.3, [-0.10, 0.05, -0.25]); judge.setFace('read'); judge.talk = 0.6; sound.play('talk'); a.yawTo = 0.72; a.ch.play('nervous', 0.4); a.ch.setFace('nervous'); a.ch.headTo.set(0.38, -0.2); a.ch.lookTo.set(0.75, 0.45); this.par(this.scan(1.1)); yield 1.25;
    // 4. suspenso: luces bajas, ruleta de pantallas y aguja loca
    this.phase = 'think'; stage.setMood('think'); stage.showScreen('think'); stage.scr.step = 0.13; judge.play('think', 0.4); judge.setFace('think'); judge.wild = 1; sound.duck(true); sound.play('suspense', 3.7); cam.shot('judgeClose', 1.3, [0.25, 0.02, -0.16]); this.emit('think'); this.par(this.scan(3.6)); yield 1.45;
    cam.shot('nervous', 0, [-0.15, 0.03, -0.22]); a.ch.setFace('worried'); yield 1.25; stage.scr.step = 0.24; a.ch.setFace('nervous'); cam.shot('buttons', 0, [0, -0.08, -0.35]); yield 0.55;
  }
  *scan(d) { let t = 0; while (t < d) { t += this.dt; this.judge.lookTo.set(Math.sin(t * 6) * 0.8, this.phase === 'read' ? -0.6 : -0.2); yield 0; } this.judge.lookTo.set(0, -0.3); }
  par(g) { return this.run(g); }

  // ---------- veredicto: a.verdict ya viene decidido por el significado de la frase (o por la corrección manual)
  *verdict(a, count) {
    const { stage, judge, sound } = this; const v = a.verdict, good = v === 'good'; this.phase = 'verdict'; this.last = { p: a.p, look: a.look, v }; if (!count) { a.ch.setFace('worried'); }
    judge.play('slam_' + v, 0.16, 1.15); judge.setFace('shout'); judge.lookTo.set(good ? -0.5 : 0.5, -0.8); yield 0.42; sound.play('whoosh'); yield 0.33;
    // 5. ¡golpe al botón!
    stage.hitBtn(v); sound.play('button', good); this.cam.shake(good ? 0.5 : 0.8); judge.wild = 0; judge.needleTo = good ? -0.95 : 0.95; judge.setFace(v); stage.showScreen(v); stage.setMood(v); stage.portalKick[v] = 1; a.tag.set(a.p.name, v);
    if (count) this.score[good ? 'good' : 'bad']++; this.emit('verdict', { v, score: this.score, p: a.p }); this.phase = v; yield 0.38; if (good) yield* this.good(a); else yield* this.bad(a); yield* this.finish(a);
  }
  *good(a) {
    const { cam, stage, judge, sound, fx } = this, ch = a.ch;
    cam.shot('winner', 0, [0.10, 0, -0.08]); a.yawTo = 0; ch.headTo.set(0, 0); ch.lookTo.set(0, 0.1); ch.setFace('shock'); ch.play('idle', 0.3); sound.play('fanfare'); judge.play('cheer', 0.3); yield 0.35;
    ch.giveCrown(); yield 0.42; sound.play('crown'); ch.U.uFlash.value = 0.5; fx.burstStars(ch.headPos(_v).clone().setY(_v.y + 0.5), 9, 2.6, 0.55); this.par(this.tween(0.8, (k) => (ch.U.uFlash.value = 0.5 * (1 - k)))); ch.setFace('joy'); ch.play('victory', 0.2); fx.confettiBurst(); sound.play('confetti'); sound.play('cheer', 4.2); yield 1.75;
    cam.shot('winner', 1.4, [-0.25, 0.10, 0.25]); yield 1.5; ch.play('dance', 0.3); ch.setFace('proud'); yield 1.5;
    // portal dorado
    stage.doorsTo = 1; sound.play('door'); cam.shot('gold', 1.9, [-0.12, 0, -0.22]); ch.setFace('joy'); a.go([new T.Vector3(-1.5, 0, -1.0), GP.clone().addScaledVector(GF, 1.35), GP.clone().addScaledVector(GF, -0.05)], 1.75, 'happy', 'happy'); const end = GP.clone().addScaledVector(GF, 0.35);
    yield* this.until(() => a.pos.distanceTo(_v.copy(end).setY(a.pos.y)) < 0.25, 5); a.tag.to = 0; sound.play('portal'); stage.portalKick.good = 1.2; fx.burstStars(_v.set(a.pos.x, 1.6, a.pos.z + 0.3).clone(), 12, 3.2, 0.6);
    yield* this.tween(0.30, (k) => { ch.U.uFlash.value = k * 3; ch.root.scale.setScalar(1 - 0.92 * k * k); a.pos.y = ground(a.pos.x, a.pos.z) + k * 0.8; }); a.hide(); ch.root.scale.setScalar(1); stage.doorsTo = 0; yield 0.55;
  }
  *bad(a) {
    const { cam, stage, judge, sound, fx } = this, ch = a.ch, S = ch.squash, sc = a.look.scale;
    cam.shot('bonk', 0, [0.1, 0.02, -0.05]); a.yawTo = 0.15; ch.headTo.set(0, 0); ch.lookTo.set(0, 0); ch.play('idle', 0.2); ch.setFace('worried'); sound.play('ooh'); judge.play('laugh', 0.4); stage.eyeAt.set(0, 1.4, 0); stage.lidTo = 0.15; a.tag.to = 0; yield 0.35;
    // baja el guante y el personaje mira arriba
    const top = PH + 1.90 * sc, over = top + 1.25; sound.play('glove'); ch.play('scared', 0.25); ch.setFace('shock'); ch.lookTo.set(0, 1);
    yield* this.tween(0.85, (k) => fx.setGlove(a.pos.x, lerp(9.5, over, easeOut(k)) + Math.sin(k * 14) * 0.12 * k, a.pos.z, Math.sin(k * 9) * 0.10));
    yield* this.tween(0.55, (k, t) => fx.setGlove(a.pos.x, over + Math.sin(t * 9) * 0.05, a.pos.z, Math.sin(t * 7) * 0.12)); yield* this.tween(0.20, (k) => { fx.gSq = 1 + 0.12 * k; fx.setGlove(a.pos.x, over + 0.75 * smooth(k), a.pos.z, 0); });
    yield* this.tween(0.085, (k) => { fx.gSq = 1.25; fx.setGlove(a.pos.x, lerp(over + 0.75, top - 0.05, k * k), a.pos.z, 0); });
    // ¡POC!
    sound.play('poc'); cam.shake(1.3); ch.headPos(_v); fx.bang(_v.clone().add(new T.Vector3(0.30, 0.95, 0.9)), 1.75); fx.shock(new T.Vector3(a.pos.x, PH + 0.03, a.pos.z)); fx.burstStars(_v.clone().setY(_v.y + 0.3), 14, 4.2, 0.85); ch.setFace('bonk'); this.emit('poc');
    const sq = (y) => S.scale.set(1 / Math.sqrt(y), y, 1 / Math.sqrt(y));
    yield* this.tween(0.07, (k) => { const y = lerp(1, 0.42, k); sq(y); fx.gSq = lerp(1.25, 0.72, k); fx.setGlove(a.pos.x, PH + 1.88 * sc * y, a.pos.z); }); yield* this.tween(0.13, () => { sq(0.42); fx.setGlove(a.pos.x, PH + 1.88 * sc * 0.42, a.pos.z); });
    sound.play('laugh', 2); stage.laugh = true; sound.play('birds'); ch.setFace('dizzy'); ch.play('dizzy', 0.1); fx.orbitStars(ch, 1.75);
    this.par(this.tween(0.8, (k) => { fx.gSq = 1 + 0.25 * Math.sin(k * 22) * (1 - k); fx.setGlove(a.pos.x, PH + 1.88 * sc * 0.42 + 10 * smooth(k), a.pos.z, Math.sin(k * 12) * 0.08); if (k === 1) fx.hideGlove(); }));
    yield* this.tween(1.35, (k, t) => sq(1 - 0.58 * Math.exp(-t * 3.6) * Math.cos(t * 17)));
    // sale disparado como un resorte hacia el trampolín
    yield* this.tween(0.24, (k) => sq(lerp(1, 0.55, smooth(k)))); sound.play('boing', 0.9); a.air = true; ch.play('tumble', 0.1); ch.setFace('yell'); cam.shot('fly', 3.4); cam.follow((t) => { t.x = lerp(0.6, a.pos.x, 0.55); t.y = lerp(1.7, a.pos.y + 0.6, 0.5); }); stage.eyeAt = a.pos; stage.tongueTo = 1; stage.lidTo = 0.0;
    const from = a.pos.clone(), yaw0 = ch.root.rotation.y, fly = (A, Bp, h, k) => { a.pos.lerpVectors(A, Bp, k); a.pos.y = lerp(A.y, Bp.y, k) + 4 * h * k * (1 - k); }; const pv = 0.95 * sc;
    const spin = (r, z = 0) => { S.rotation.set(r, 0, z); S.position.set(0, pv, 0).sub(_v2.set(0, pv, 0).applyEuler(S.rotation)); };
    yield* this.tween(0.95, (k, t) => { fly(from, TR, 1.6, k); sq(1 + 0.30 * Math.exp(-t * 7) + 0.10 * Math.sin(k * 3.14)); spin(-6.2832 * smooth(k), 0); ch.root.rotation.y = yaw0 + 0.9 * k; });
    spin(0); stage.bounceBed(9); sound.play('boing', 1.25); cam.shake(0.35); fx.burstStars(_v.copy(a.pos).setY(0.6).clone(), 7, 2.6, 0.5); const y0 = ch.root.rotation.y; cam.shot('mouth', 2.6); cam.follow((t) => { t.y = lerp(2.0, a.pos.y + 0.8, 0.45); });
    yield* this.tween(0.26, (k) => { const q = Math.sin(k * 3.14159); a.pos.y = TR.y + Math.min(0, stage.bed); sq(1 - 0.42 * q); }); sound.play('whoosh'); const A2 = a.pos.clone().setY(TR.y), B2 = BP.clone().addScaledVector(BF, 0.1).setY(0.75);
    yield* this.tween(0.95, (k, t) => { fly(A2, B2, 1.25, k); sq(1 + 0.32 * Math.exp(-t * 6)); spin(-12.566 * smooth(k)); ch.root.rotation.y = y0 + 1.4 * k; ch.root.scale.setScalar(1 - 0.38 * smooth((k - 0.45) / 0.55)); });
    // el portal se lo traga
    sound.play('gulp'); a.hide(); ch.root.scale.setScalar(1); stage.portalKick.bad = 1.3; stage.tongueTo = 0; stage.lidTo = 1; cam.shake(0.35); fx.burstStars(_v.set(3.0, 1.6, -2.5).clone(), 12, 3, 0.6); yield 0.75; stage.lidTo = 0.45; stage.portalKick.bad = 0.8; fx.burstStars(_v.set(3.0, 1.4, -2.3).clone(), 5, 2.2, 0.5); yield 0.45;
  }
  *finish(a) { a.hide(); this.reset(); this.cur = null; this.queue.current = null; this.phase = 'next'; this.emit('done'); this.cam.shot('wide', 1.7); this.stage.showScreen('title'); yield 1.1; }
  reset() { const { stage, fx, judge } = this; stage.setMood('show'); stage.laugh = false; stage.doorsTo = 0; stage.tongueTo = 0; stage.lidTo = 0.45; stage.eyeAt = new T.Vector3(0, 1.5, 3); fx.hideGlove(); fx.gSq = 1; judge.wild = 0; judge.needleTo = 0; judge.play('idle', 0.5); judge.setFace('neutral'); this.sound.duck(false); this.cam.track = null; }

  *replayTurn() {
    this.replayAsked = false; const L = this.last, a = this.actors.find((x) => x.free); a.dress(L.p, L.look); a.pos.copy(CENTER); a.pos.y = PH; a.yaw = a.yawTo = 0; a.verdict = L.v; a.slot = -1; this.cur = a; this.emit('card', { p: L.p, num: this.num, replay: true }); a.ch.play('idle', 0); this.cam.shot('buttons', 0, [0, -0.08, -0.3]); this.stage.showScreen('think'); yield 0.5; yield* this.verdict(a, false);
  }
  abort() { this.tasks = []; this.phase = 'next'; if (this.queue.current) { this.queue.current.closed = true; this.queue.current = null; } if (this.cur) { this.fx.burstStars(_v.copy(this.cur.pos).setY(this.cur.pos.y + 1).clone(), 12, 3, 0.6); this.cur.hide(); this.cur.ch.root.scale.setScalar(1); this.cur = null; } this.reset(); this.emit('done'); this.stage.showScreen('title'); }
  // ---------- órdenes del panel
  skip() { if (!this.cur) return false; this.abort(); this.cam.shot('wide', 3); this.run(this.afterSkip()); return true; }
  *afterSkip() { yield 0.5; yield* this.main(); }
  /** @returns 'now' | 'later' | null */
  replay() { if (!this.last) return null; this.replayAsked = true; if (this.cur && !['good', 'bad'].includes(this.phase)) return 'later'; if (this.cur) this.abort(); else this.tasks = []; this.run(this.afterSkip()); return 'now'; }
  resetScore() { this.score.good = this.score.bad = 0; this.emit('score', this.score); if (['title', 'name'].includes(this.stage.scr.mode)) this.stage.drawScreens(); }

  update(dt, camera) {
    this.tick(dt); if (this.dirty && this.ready) this.syncLine(); this.idleLine(dt); if (this.cur) this.focus.copy(this.cur.pos); else this.focus.set(0, 0.5, 0); for (const a of this.actors) a.update(dt, camera);
  }
}
const _v = new T.Vector3(), _v2 = new T.Vector3();

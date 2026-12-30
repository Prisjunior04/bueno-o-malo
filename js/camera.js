// Cámara: planos con muelle suave, respiración y sacudidas. Todos los planos fijos muestran al protagonista de cuerpo entero; el Puño Solar monta los suyos (put).
import * as T from '../vendor/three.bundle.js';
import { damp } from './util.js';
import { AXIS, SIDE } from './world.js';
/** a: metros por el eje del combate (hacia el atacante) · s: metros hacia el lado de la cámara · y: altura */
export const at = (a, s, y) => new T.Vector3().addScaledVector(AXIS, a).addScaledVector(SIDE, s).setY(y);
const S = (p, t, f) => ({ p, t, f });
export const SHOTS = {
  hero: S(at(4.9, 4.9, 1.7), at(0.05, 0.1, 1.56), 42),
  fight: S(at(2.6, 7.3, 1.85), at(0.60, 0, 1.55), 42), fight2: S(at(4.3, 6.5, 1.45), at(0.55, 0, 1.58), 42), fight3: S(at(-0.4, 7.7, 1.65), at(0.58, 0, 1.55), 42),
  horizon: S(at(-6.9, 1.35, 2.5), at(9, 0.1, 1.5), 46), 
  coloso: S(at(-6.4, 2.5, 0.75), at(5.5, 0.35, 3.9), 58), llegada: S(at(0.6, 15, 1.6), at(2.6, 0, 3.0), 44), estallido: S(at(2.2, 14.5, 1.7), at(-0.2, 0, 5.4), 66), heroe: S(at(9.4, 2.7, 0.7), at(0.4, 0.1, 2.0), 40),
  gesta: S(at(5.6, 8.4, 1.7), at(2.35, 0, 1.75), 50), burst: S(at(2.8, 9.6, 1.9), at(0.3, 0, 1.7), 46),
  rush: S(at(-5.6, 4.3, 1.9), at(0.5, 0, 1.5), 42), rush2: S(at(0.4, 7.6, 1.4), at(0.42, 0, 1.55), 43), rebuild: S(at(4.9, 5.4, 1.8), at(0, 0, 1.6), 44), defeat: S(at(4.6, 6.2, 1.5), at(-0.4, 0, 1.2), 46),
};
export class CamRig {
  constructor(cam) { this.c = cam; this.p = SHOTS.hero.p.clone(); this.t = SHOTS.hero.t.clone(); this.f = 42; this.gp = this.p.clone(); this.gt = this.t.clone(); this.gf = 42; this.k = 3; this.shakeA = 0; this.time = 0; this.drift = new T.Vector3(); this.aspect = 0.5625; this.v = new T.Vector3(); this.o = new T.Vector3(); }
  /** speed = 0 corta en seco · drift: [eje, lado, alto] en metros por segundo */
  shot(n, speed = 3, [a, s, y] = [0, 0, 0]) { const q = SHOTS[n]; this.name = n; this.gp.copy(q.p); this.gt.copy(q.t); this.gf = q.f; this.k = speed || 3; this.drift.set(0, y, 0).addScaledVector(AXIS, a).addScaledVector(SIDE, s); if (!speed) { this.p.copy(this.gp); this.t.copy(this.gt); this.f = this.gf; } }
  /** Plano fijo al fotograma: posición y objetivo exactos, sin muelle */
  put(p, t, f) { this.name = 'cine'; this.p.copy(p); this.gp.copy(p); this.t.copy(t); this.gt.copy(t); this.f = this.gf = f; this.drift.set(0, 0, 0); }
  shake(a) { this.shakeA = Math.max(this.shakeA, a); }
  update(dt, real = dt) {
    this.time += real; const t = this.time, c = this.c; this.gp.addScaledVector(this.drift, real); const k = 1 - Math.exp(-this.k * real); this.p.lerp(this.gp, k); this.t.lerp(this.gt, k); this.f = damp(this.f, this.gf, this.k, real); this.shakeA *= Math.exp(-5.5 * real); const a = this.shakeA, h = 0.02;
    c.position.copy(this.p).add(this.v.set(Math.sin(t * 0.7) * h + Math.sin(t * 61) * a * 0.14, Math.sin(t * 0.93 + 1) * h + Math.sin(t * 53 + 2) * a * 0.14, Math.sin(t * 0.51) * h)); c.position.y = Math.max(0.35, c.position.y); c.lookAt(this.v.copy(this.t).add(this.o.set(Math.sin(t * 47) * a * 0.06, Math.sin(t * 41) * a * 0.08, 0))); c.rotateZ(Math.sin(t * 57) * a * 0.018);
    const base = 0.5625; let fov = this.f; if (this.aspect < base) fov = 2 * Math.atan(Math.tan(this.f * Math.PI / 360) * Math.min(1.25, base / this.aspect)) * 180 / Math.PI; if (Math.abs(c.fov - fov) > 1e-3 || c.aspect !== this.aspect) { c.fov = fov; c.aspect = this.aspect; c.updateProjectionMatrix(); }
  }
}

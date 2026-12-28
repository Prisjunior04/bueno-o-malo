// Cámara cinematográfica: planos con muelle suave, respiración de mano y sacudidas.
import * as T from '../vendor/three.bundle.js';
import { damp } from './util.js';
export const SHOTS = {
  wide: { p: [-0.5, 4.4, 19.6], t: [-0.35, 4.5, -1], f: 42 }, title: { p: [0, 5.6, 14], t: [0, 5.2, -7], f: 42 },
  enter: { p: [1.7, 1.75, 8.4], t: [-0.75, 1.75, 0], f: 42 }, comment: { p: [0.75, 1.15, 7.0], t: [0.05, 2.75, -1], f: 48 },
  newjudge: { p: [0, 6.2, 6.6], t: [0, 5.0, -6.6], f: 44 },
  judge: { p: [1.5, 5.6, 5.4], t: [0, 7.75, -6.6], f: 42 }, judgeClose: { p: [-1.0, 6.3, 3.4], t: [0, 7.75, -6.6], f: 40 }, buttons: { p: [0, 7.0, 3.6], t: [0, 6.55, -6], f: 45 },
  nervous: { p: [2.9, 1.3, 4.3], t: [0.0, 1.95, 0], f: 38 }, winner: { p: [-0.5, 1.15, 6.6], t: [0, 2.15, 0], f: 42 }, gold: { p: [2.2, 2.6, 6.2], t: [-2.4, 2.0, -2.6], f: 46 },
  bonk: { p: [-1.5, 1.05, 6.8], t: [0.05, 2.25, 0], f: 47 }, fly: { p: [-0.9, 2.5, 9.4], t: [1.5, 2.2, -0.8], f: 46 }, mouth: { p: [1.1, 2.1, 5.2], t: [3.0, 2.2, -3.2], f: 44 },
};
export class CamRig {
  constructor(cam) { this.c = cam; this.p = new T.Vector3(...SHOTS.wide.p); this.t = new T.Vector3(...SHOTS.wide.t); this.f = 41; this.gp = this.p.clone(); this.gt = this.t.clone(); this.gf = 41; this.k = 3; this.shakeA = 0; this.time = 0; this.drift = new T.Vector3(); this.track = null; this.v = new T.Vector3(); this.aspect = 0.5625; }
  /** speed = 0 corta; mayor = más rápido. drift = desplazamiento lento por segundo */
  shot(n, speed = 2.6, drift = [0, 0, 0]) { const s = SHOTS[n]; this.name = n; this.gp.set(...s.p); this.gt.set(...s.t); this.gf = s.f; this.k = speed; this.drift.set(...drift); this.track = null; if (!speed) { this.p.copy(this.gp); this.t.copy(this.gt); this.f = this.gf; this.k = 2.5; } }
  follow(fn) { this.track = fn; }
  /** Mira un plano unos segundos sin interrumpir la secuencia: los planos del turno siguen corriendo por debajo. */
  peek(n, secs) { this.look = { s: SHOTS[n], p: new T.Vector3(...SHOTS[n].p), t: new T.Vector3(...SHOTS[n].t), left: secs }; }
  shake(a) { this.shakeA = Math.max(this.shakeA, a); }
  update(dt) {
    this.time += dt; const t = this.time, c = this.c; this.gp.addScaledVector(this.drift, dt); if (this.track) this.track(this.gt, this.gp);
    this.kk = damp(this.kk ?? this.k, this.k, 6, dt); const k = 1 - Math.exp(-this.kk * dt); const L = this.look && (this.look.left -= dt) > 0 ? this.look : (this.look = null), kp = L ? 1 - Math.exp(-4 * dt) : k; this.p.lerp(L ? L.p : this.gp, kp); this.t.lerp(L ? L.t : this.gt, kp); this.f += ((L ? L.s.f : this.gf) - this.f) * kp; this.shakeA = Math.max(0, this.shakeA - this.shakeA * 6.5 * dt);
    const a = this.shakeA, h = 0.035; c.position.copy(this.p).add(this.v.set(Math.sin(t * 0.7) * h + Math.sin(t * 61) * a * 0.22, Math.sin(t * 0.93 + 1) * h + Math.sin(t * 53 + 2) * a * 0.22, Math.sin(t * 0.51) * h));
    c.lookAt(this.v.copy(this.t).add(_o.set(Math.sin(t * 0.61 + 2) * 0.03, Math.sin(t * 47) * a * 0.14, 0))); c.rotateZ(Math.sin(t * 0.4) * 0.004 + Math.sin(t * 57) * a * 0.02);
    const base = 0.5625; let fov = this.f; if (this.aspect < base) fov = 2 * Math.atan(Math.tan(this.f * Math.PI / 360) * Math.min(1.12, base / this.aspect)) * 180 / Math.PI; if (Math.abs(c.fov - fov) > 1e-3 || c.aspect !== this.aspect) { c.fov = fov; c.aspect = this.aspect; c.updateProjectionMatrix(); }
  }
}
const _o = new T.Vector3();

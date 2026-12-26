// Efectos: confeti (GPU), estrellas instanciadas, guante con muelle, «¡POC!» y etiquetas de nombre.
import * as T from '../vendor/three.bundle.js';
import { rand, hex, pick, clamp, lerp, easeOutBack } from './util.js';

export class Fx {
  constructor(scene, stage, mirror) {
    this.scene = scene; this.t = 0; const N = stage.nodes;
    // --- confeti: 360 papeles animados en el vertex shader (coste de CPU cero)
    const n = 360, g = new T.InstancedBufferGeometry(), q = new T.PlaneGeometry(0.10, 0.16); g.index = q.index; g.attributes.position = q.attributes.position; g.attributes.normal = q.attributes.normal; g.instanceCount = n;
    const a = new Float32Array(n * 4), b = new Float32Array(n * 4), c = new Float32Array(n * 3), pal = ['#ffc93c', '#ff5f45', '#22b8b0', '#fff3de', '#ff8fae', '#7a49e0', '#ffb01f'].map(hex);
    for (let i = 0; i < n; i++) { const s = i % 2 ? 1 : -1, an = rand(-0.5, 0.5); a.set([s * 4.6, 1.2, 0.8, rand(0, 0.35)], i * 4); b.set([-s * rand(1.5, 6.4), rand(6.5, 12.5), an * 7, Math.random()], i * 4); pick(pal).toArray(c, i * 3); }
    g.setAttribute('aP', new T.InstancedBufferAttribute(a, 4)); g.setAttribute('aV', new T.InstancedBufferAttribute(b, 4)); g.setAttribute('aC', new T.InstancedBufferAttribute(c, 3));
    this.cU = { uT: { value: 99 }, uL: { value: 1 } };
    this.confetti = new T.Mesh(g, new T.ShaderMaterial({ side: T.DoubleSide, uniforms: this.cU,
      vertexShader: `attribute vec4 aP, aV; attribute vec3 aC; uniform float uT; varying vec3 vC; varying float vL;
        mat3 rot(vec3 e){ vec3 s = sin(e), c = cos(e); return mat3(c.y*c.z, c.y*s.z, -s.y, s.x*s.y*c.z-c.x*s.z, s.x*s.y*s.z+c.x*c.z, s.x*c.y, c.x*s.y*c.z+s.x*s.z, c.x*s.y*s.z-s.x*c.z, c.x*c.y); }
        void main(){ float t = max(0., uT - aP.w), k = 1.5, e = (1. - exp(-k * t)) / k; float term = 1.3 + aV.w * .7; vec3 p = aP.xyz + vec3(aV.x, aV.y + term, aV.z) * e - vec3(0., term * t, 0.); p.x += sin(t * 3. + aV.w * 20.) * .22 * min(t, 1.); p.z += cos(t * 2.3 + aV.w * 31.) * .18 * min(t, 1.);
          float ground = step(p.y, .03); p.y = max(p.y, .03); vec3 an = vec3(aV.w * 9. + t * (5. + aV.w * 6.), aV.w * 50. + t * 3., t * (2. + aV.w * 4.)); mat3 R = rot(mix(an, vec3(1.57, an.y - t * 3., 0.), ground)); float life = smoothstep(6.2, 5.4, t) * step(.001, t);
          vec3 w = R * (position * life) + p; vec3 nn = R * vec3(0., 0., 1.); vL = .55 + .75 * abs(dot(nn, normalize(vec3(.3, .8, .5)))); vC = aC; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`,
      fragmentShader: 'varying vec3 vC; varying float vL; uniform float uL; void main(){ gl_FragColor = vec4(vC * vL * uL, 1.); }' }));
    this.confetti.frustumCulled = false; this.confetti.visible = false; scene.add(this.confetti); mirror.hide.push(this.confetti);
    // --- estrellas (reserva fija de 48)
    const sg = (N.fx_star.isMesh ? N.fx_star : N.fx_star.children[0]).geometry; this.sN = 48;
    this.stars = new T.InstancedMesh(sg, new T.MeshStandardMaterial({ color: '#ffffff', roughness: 0.25, metalness: 0.35, emissive: '#ff9d1a', emissiveIntensity: 0.55 }), this.sN); this.stars.frustumCulled = false; scene.add(this.stars);
    this.sp = Array.from({ length: this.sN }, () => ({ on: false, p: new T.Vector3(), v: new T.Vector3(), r: new T.Euler(), w: 0, s: 1, l: 0, L: 1, orbit: null, ph: 0 })); const wh = new T.Color(1, 1, 1);
    for (let i = 0; i < this.sN; i++) { this.stars.setMatrixAt(i, _z); this.stars.setColorAt(i, wh); }
    // --- guante y muelle
    this.glove = new T.Group(); this.gl = N.glove; this.sprg = N.spring; for (const o of [this.gl, this.sprg]) { o.position.set(0, 0, 0); o.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; } }); this.glove.add(o); }
    this.glove.visible = false; scene.add(this.glove); this.gSq = 1; this.gTop = 12.5;
    // --- cartel cómico y onda de choque
    this.poc = new T.Sprite(new T.SpriteMaterial({ map: burst('¡POC!'), transparent: true, depthTest: false, toneMapped: false })); this.poc.renderOrder = 20; this.poc.visible = false; scene.add(this.poc); mirror.hide.push(this.poc);
    this.wave = new T.Mesh(new T.RingGeometry(0.72, 1, 56), new T.MeshBasicMaterial({ color: '#fff0c0', transparent: true, depthWrite: false, side: T.DoubleSide })); this.wave.rotation.x = -Math.PI / 2; this.wave.visible = false; scene.add(this.wave); this.pocT = 9; this.waveT = 9;
  }
  confettiBurst() { this.cU.uT.value = 0; this.confetti.visible = true; }
  star(p, v, s, L, orbit = null, ph = 0) { const o = this.sp.find((x) => !x.on); if (!o) return; o.on = true; o.p.copy(p); o.v.copy(v); o.s = s; o.l = 0; o.L = L; o.w = rand(-9, 9); o.r.set(rand(0, 6), rand(0, 6), rand(0, 6)); o.orbit = orbit; o.ph = ph; }
  burstStars(p, n = 14, sp = 5, s = 0.9) { for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 + rand(-0.2, 0.2); this.star(p, _v.set(Math.cos(a) * sp * rand(0.6, 1), rand(1.5, 5.5), Math.sin(a) * sp * rand(0.5, 0.9)), s * rand(0.7, 1.3), rand(0.7, 1.15)); } }
  orbitStars(char, L = 1.6, n = 5) { for (let i = 0; i < n; i++) this.star(_v.set(0, 0, 0), _v2.set(0, 0, 0), 0.85, L, char, (i / n) * 6.283); }
  clearStars() { for (const o of this.sp) o.on = false; }
  bang(p, size = 2.6) { this.poc.position.copy(p); this.pocT = 0; this.pocS = size; this.poc.visible = true; this.poc.material.rotation = rand(-0.16, 0.16); }
  shock(p) { this.wave.position.copy(p); this.waveT = 0; this.wave.visible = true; }
  /** coloca el guante con sus nudillos en y=h */
  setGlove(x, h, z, tilt = 0) {
    this.glove.visible = true; this.gl.position.set(x, h, z); this.gl.rotation.set(0, 0, tilt); const base = h + 1.5 * this.gSq; this.gl.scale.set(1 / Math.sqrt(this.gSq), this.gSq, 1 / Math.sqrt(this.gSq)); this.sprg.position.set(x, base, z); this.sprg.scale.set(1, Math.max(0.1, this.gTop - base), 1);
  }
  hideGlove() { this.glove.visible = false; }
  update(dt, bright) {
    this.t += dt; if (this.confetti.visible) { this.cU.uT.value += dt; this.cU.uL.value = bright; if (this.cU.uT.value > 7) this.confetti.visible = false; }
    let any = false; this.sp.forEach((o, i) => {
      if (!o.on) { this.stars.setMatrixAt(i, _z); return; } any = true; o.l += dt; const k = o.l / o.L; if (k >= 1) { o.on = false; this.stars.setMatrixAt(i, _z); return; }
      let s = o.s * Math.min(1, k * 9) * (k > 0.7 ? (1 - k) / 0.3 : 1);
      if (o.orbit) { o.orbit.headPos(o.p); const a = o.ph + this.t * 4.2; o.p.x += Math.cos(a) * 0.66; o.p.z += Math.sin(a) * 0.66; o.p.y += 0.66 + 0.06 * Math.sin(a * 2); o.r.set(0, this.t * 3 + o.ph, 0); }
      else { o.v.y -= 11 * dt; o.p.addScaledVector(o.v, dt); if (o.p.y < 0.1) { o.p.y = 0.1; o.v.y *= -0.5; } o.r.x += o.w * dt; o.r.z += o.w * 0.7 * dt; }
      this.stars.setMatrixAt(i, _m.compose(o.p, _q.setFromEuler(o.r), _v.setScalar(s)));
    }); this.stars.visible = any; this.stars.instanceMatrix.needsUpdate = true;
    if (this.poc.visible) { this.pocT += dt; const t = this.pocT, s = this.pocS * easeOutBack(t / 0.18, 3) * (t > 0.75 ? Math.max(0, 1 - (t - 0.75) / 0.16) : 1); this.poc.scale.set(s, s * 0.72, 1); if (t > 0.92) this.poc.visible = false; }
    if (this.wave.visible) { this.waveT += dt; const t = this.waveT / 0.5; this.wave.scale.setScalar(lerp(0.4, 3.6, 1 - (1 - clamp(t)) ** 2)); this.wave.material.opacity = 0.75 * (1 - clamp(t)); if (t > 1) this.wave.visible = false; }
  }
}
function burst(txt) {
  const c = document.createElement('canvas'); c.width = 640; c.height = 460; const x = c.getContext('2d'); x.translate(320, 230); x.lineJoin = 'round';
  const poly = (k) => { x.beginPath(); for (let i = 0; i < 30; i++) { const a = (i / 30) * 6.2832, r = (i % 2 ? 0.70 : 0.94 + 0.06 * Math.sin(i * 5)) * k; x.lineTo(Math.cos(a) * 310 * r, Math.sin(a) * 222 * r); } x.closePath(); };
  poly(1); x.fillStyle = '#3c1580'; x.fill(); poly(0.93); x.fillStyle = '#ff7a26'; x.fill(); poly(0.76); x.fillStyle = '#ffd23f'; x.fill();
  x.rotate(-0.09); x.font = '150px Bungee, "Arial Black", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 34; x.strokeStyle = '#3c1580'; x.strokeText(txt, 0, 6, 430); x.fillStyle = '#fff8e6'; x.fillText(txt, 0, 6, 430);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
}

/** Etiqueta 3D con el nombre; el lienzo se reutiliza en cada turno. */
export class NameTag {
  constructor(scene, mirror) {
    this.c = document.createElement('canvas'); this.c.width = 512; this.c.height = 112; this.tx = new T.CanvasTexture(this.c); this.tx.colorSpace = T.SRGBColorSpace; this.s = new T.Sprite(new T.SpriteMaterial({ map: this.tx, transparent: true, depthWrite: false, toneMapped: false })); this.s.renderOrder = 10; this.s.visible = false; scene.add(this.s); mirror.hide.push(this.s); this.k = 0; this.to = 0; this.mode = '';
  }
  set(name, mode = 'wait') {
    if (this.name === name && this.mode === mode) return; this.name = name; this.mode = mode; const x = this.c.getContext('2d'), [bg, fg, ln] = { wait: ['#fff6e2', '#12464d', '#12464d'], live: ['#ff6243', '#fffaf0', '#5a1a10'], good: ['#ffc531', '#4d2300', '#8a4a00'], bad: ['#7434cf', '#fff3de', '#2c0f66'] }[mode]; x.clearRect(0, 0, 512, 112);
    let z = 52; const F = '800 $px "Baloo 2", system-ui, sans-serif'; x.font = F.replace('$', z); let w = x.measureText(name).width; if (w > 430) { z = Math.max(28, z * 430 / w); x.font = F.replace('$', z); w = Math.min(430, x.measureText(name).width); }
    const W = w + 56; x.beginPath(); x.roundRect(256 - W / 2, 12, W, 84, 42); x.fillStyle = bg; x.fill(); x.lineWidth = 7; x.strokeStyle = ln; x.stroke(); x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(name, 256, 58, 430); this.tx.needsUpdate = true;
  }
  update(dt, p, size, cam) { this.k += (this.to - this.k) * (1 - Math.exp(-12 * dt)); const v = this.k > 0.02; this.s.visible = v; if (!v) return; this.s.position.copy(p); const s = size * this.k; this.s.scale.set(s, s * 112 / 512, 1); }
}
const _m = new T.Matrix4(), _z = new T.Matrix4().makeScale(0, 0, 0), _v = new T.Vector3(), _v2 = new T.Vector3(), _q = new T.Quaternion();

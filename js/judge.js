// Juez robot: esqueleto, cara-pantalla por shader y medidor.
import * as T from '../vendor/three.bundle.js';
import { damp, hex } from './util.js';
const MAT = { enamel: ['#ecdcbc', 0.24], robe: ['#d8402c', 0.82], brass: ['#f0a93a', 0.22, 1], dark: ['#2c2933', 0.5], wig: ['#efe3cb', 0.62], white: ['#f3ead9', 0.7], mint: ['#5fc4b4', 0.32] };
//  ojo: ancho, alto, inclinación, arco | boca: curva, apertura, ancho, ecualizador | color
const F = { neutral: [.13, .20, 0, 0, .05, .0, .20, 0, 0], read: [.13, .13, .10, 0, 0, 0, .13, 0, 0], think: [.12, .11, -.25, 0, 0, 0, .22, 1, 0], good: [.15, .15, 0, 1, .16, .16, .27, 0, 1], bad: [.16, .16, .55, 0, .10, .13, .27, 0, 2], shout: [.15, .24, .35, 0, 0, .22, .20, 0, 0] };
export class Judge {
  constructor(gltf) {
    this.root = new T.Group(); this.root.position.set(0, 0.9, -6.6); this.root.add(gltf.scene); this.bones = {}; const mats = {};
    this.U = { uTime: { value: 0 }, uE: { value: new T.Vector4() }, uM: { value: new T.Vector4() }, uC: { value: hex('#5ff5e6') }, uLook: { value: new T.Vector2() }, uBl: { value: 0 } }; this.bulb = { value: 1 }; this.bulbC = { value: hex('#ffd27a') };
    const vs = 'varying vec2 vU; varying vec3 vN, vV;\n#include <skinning_pars_vertex>\nvoid main(){ vU = uv;\n#include <beginnormal_vertex>\n#include <skinbase_vertex>\n#include <skinnormal_vertex>\nvec3 transformed = position;\n#include <skinning_vertex>\nvec4 p = modelViewMatrix * vec4(transformed, 1.); vN = normalMatrix * objectNormal; vV = -p.xyz; gl_Position = projectionMatrix * p; }';
    gltf.scene.traverse((o) => {
      if (o.isBone) this.bones[o.name] = o; if (!o.isMesh) return; o.frustumCulled = false; o.castShadow = true; o.receiveShadow = true; const k = o.material.name.slice(2);
      mats[k] ||= k === 'face' ? new T.ShaderMaterial({ uniforms: this.U, vertexShader: vs, fragmentShader: FACE }) : k === 'gauge' ? new T.ShaderMaterial({ uniforms: this.U, vertexShader: vs, fragmentShader: GAUGE })
        : k === 'bulb' ? new T.ShaderMaterial({ uniforms: { uK: this.bulb, uC: this.bulbC }, vertexShader: vs, fragmentShader: 'uniform float uK; uniform vec3 uC; varying vec2 vU; varying vec3 vN, vV; void main(){ float f = clamp(dot(normalize(vN), normalize(vV)), 0., 1.); gl_FragColor = vec4(mix(uC, vec3(1.), f * f * .5) * (.3 + f) * uK, 1.); }' })
        : new T.MeshStandardMaterial({ color: hex(MAT[k][0]), roughness: MAT[k][1], metalness: MAT[k][2] || 0, vertexColors: true }); o.material = mats[k];
    });
    this.robe = mats.robe; this.nq = this.bones.needle.quaternion.clone(); this.mixer = new T.AnimationMixer(gltf.scene); this.act = {}; for (const c of gltf.animations) this.act[c.name] = this.mixer.clipAction(c); for (const n of ['slam_good', 'slam_bad']) { this.act[n].setLoop(T.LoopOnce, 1); this.act[n].clampWhenFinished = true; }
    this.f = F.neutral.slice(); this.to = F.neutral; this.col = [hex('#5ff5e6'), hex('#ffc93c'), hex('#ff7a2a')]; this.t = 0; this.needle = 0; this.needleTo = 0; this.wild = 0; this.blinkT = 2; this.lookTo = new T.Vector2(); this.play('idle', 0); this.talk = 0;
  }
  play(n, fade = 0.3, speed = 1) { const a = this.act[n]; a.timeScale = speed; if (this.cur === a) return; a.reset(); a.enabled = true; a.setEffectiveWeight(1); if (this.cur) a.crossFadeFrom(this.cur, fade, false); a.play(); this.cur = a; }
  /** Color de la toga según quién decide. */
  setStyle(mode) { this.robe?.color.copy(hex({ estricto: '#4a2bb0', bonachon: '#1f9e62' }[mode] ?? MAT.robe[0])); }
  /** Nombre en la camiseta: quién puso a este juez. */
  setOwner(name) {
    if (!this.shirt) { const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 200; const map = new T.CanvasTexture(cv); map.colorSpace = T.SRGBColorSpace;
      this.shirt = new T.Mesh(new T.PlaneGeometry(3.0, 0.58), new T.MeshBasicMaterial({ map, transparent: true })); this.shirt.renderOrder = 5; this.shirt.position.set(0, 4.35, 1.6); this.root.add(this.shirt); }
    const map = this.shirt.material.map, g = map.image.getContext('2d'); g.clearRect(0, 0, 1024, 200);
    g.fillStyle = '#fff6e2'; g.strokeStyle = '#ffd23f'; g.lineWidth = 14; g.beginPath(); g.roundRect(10, 10, 1004, 180, 60); g.fill(); g.stroke();
    let size = 110; do { g.font = `800 ${size}px Baloo2, 'Baloo 2', sans-serif`; size -= 6; } while (g.measureText(name).width > 930 && size > 40);
    g.fillStyle = '#12464d'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(name, 512, 106); map.needsUpdate = true;
  }
  setFace(n) { this.to = F[n]; }
  update(dt) {
    this.t += dt; this.mixer.update(dt); const f = this.f, k = 1 - Math.exp(-14 * dt); for (let i = 0; i < 8; i++) f[i] += (this.to[i] - f[i]) * k;
    this.blinkT -= dt; if (this.blinkT < -0.16) this.blinkT = 1.5 + Math.random() * 3; const bl = this.blinkT < 0 ? 1 : 0; this.talk = Math.max(0, this.talk - dt);
    this.U.uTime.value = this.t; this.U.uE.value.set(f[0], f[1] * (1 - bl * 0.88), f[2], f[3]); this.U.uM.value.set(f[4], f[5] + (this.talk > 0 ? 0.09 * Math.abs(Math.sin(this.t * 17)) : 0), f[6], f[7]);
    this.U.uC.value.lerp(this.col[this.to[8]], k); this.U.uLook.value.lerp(this.lookTo, 1 - Math.exp(-8 * dt));
    this.bulb.value = this.wild > 0.1 ? (Math.sin(this.t * 22) > 0 ? 3 : 0.4) : 1.4; this.bulbC.value.copy(this.U.uC.value).lerp(this.col[1], 0.4);
    const tgt = this.wild > 0 ? Math.sin(this.t * 7.3) * 0.75 * this.wild + Math.sin(this.t * 17) * 0.25 * this.wild : this.needleTo; this.needle = damp(this.needle, tgt, this.wild > 0 ? 18 : 7, dt);
    this.bones.needle.quaternion.copy(this.nq).multiply(_q.setFromAxisAngle(_z, -this.needle * 1.25));
  }
}
const _q = new T.Quaternion(), _z = new T.Vector3(0, 0, 1);
const FACE = `uniform float uTime, uBl; uniform vec4 uE, uM; uniform vec3 uC; uniform vec2 uLook; varying vec2 vU; varying vec3 vN, vV;
float box(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
void main(){ vec2 g = vec2(96., 64.), cell = fract(vU * g) - .5; float px = fwidth(vU.y * g.y); vec2 u = px < .45 ? (floor(vU * g) + .5) / g : vU; vec2 p = (u - .5) * vec2(2., 1.34); p.y -= .02;
  float s = sign(p.x), d; vec2 e = vec2(abs(p.x) - .40, p.y - .13) - vec2(uLook.x * s, uLook.y) * .16;
  d = box(e, uE.xy, min(uE.x, uE.y) * .75); d = max(d, e.y - uE.y * .9 - (e.x) * uE.z + uE.y * abs(uE.z) * .55);
  float arc = abs(length(e - vec2(0., -.10)) - .17) - .045; arc = max(arc, -(e.y + .02)); d = mix(d, arc, step(.5, uE.w));
  vec2 m = p - vec2(uLook.x * .05, -.36); float x = m.x / uM.z, mid = uM.x * (x * x - .5), pr = sqrt(max(0., 1. - x * x)); float dm = max(max(m.y - mid - uM.y * .25 * pr - .022, mid - uM.y * pr - .022 - m.y), abs(m.x) - uM.z);
  float bar = floor((m.x + .33) / .083), h = .025 + .10 * abs(sin(uTime * 9. + bar * 1.9) * sin(uTime * 5.3 + bar)); float eq = max(abs(fract((m.x + .33) / .083) - .5) * .083 - .026, abs(m.y) - h); eq = max(eq, abs(m.x) - .33); dm = mix(dm, eq, step(.5, uM.w));
  d = min(d, dm); float a = smoothstep(.012, -.008, d), gl = exp(-max(d, 0.) * 11.) * .30; float dot_ = mix(smoothstep(.60, .32, length(cell)) * 1.25, 1., smoothstep(.2, .5, px));
  vec3 c = vec3(.012, .035, .045) + uC * gl * .5 * dot_ + uC * a * 2.3 * dot_; c += uC * .06 * step(.94, fract(vU.y * 1.2 - uTime * .35)) * dot_;
  vec3 N = normalize(vN), V = normalize(vV); vec3 R = reflect(-V, N); c += vec3(.9, 1., 1.) * smoothstep(.55, .75, R.y) * .10 + pow(1. - max(dot(N, V), 0.), 4.) * .25; gl_FragColor = vec4(c, 1.); }`;
const GAUGE = `uniform float uTime; varying vec2 vU; varying vec3 vN, vV; void main(){ vec2 p = vU * 2. - 1.; float r = length(p), a = atan(p.x, p.y); float w = fwidth(r); vec3 c = vec3(.98, .93, .82);
  float ring = smoothstep(.50 - w, .50, r) * smoothstep(.86 + w, .86, r) * step(abs(a), 1.75); vec3 k = p.x < 0. ? mix(vec3(1., .80, .25), vec3(1., .55, .04), -a / 1.75) : mix(vec3(1., .36, .06), vec3(.35, .08, .85), a / 1.75); c = mix(c, k, ring);
  float t = abs(fract(a / 1.75 * 6. + .5) - .5); c = mix(c, vec3(.16, .10, .09), step(t, .06) * step(.80, r) * step(r, .92) * step(abs(a), 1.8)); gl_FragColor = vec4(c * .85, 1.); }`;

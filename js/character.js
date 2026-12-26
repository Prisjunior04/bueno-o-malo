// Participantes: apariencia, cara expresiva y animación esquelética.
import * as T from '../vendor/three.bundle.js';
import { pick, damp, lerp, rand, hex } from './util.js';

const REG = { SKIN: 0, TOP: 1, TRIM: 2, BOT: 3, SHOE: 4, SOLE: 5, EYE: 6, HAIR: 7, INNER: 8, ACC: 9, ACC2: 10, METAL: 11 };

// --- material "vinilo": una sola draw call por cuerpo; la paleta y la cara van en el shader
export function vinylMaterial() {
  const U = {
    uPal: { value: Array.from({ length: 13 }, () => new T.Color(1, 1, 1)) },
    uIris: { value: new T.Color('#3b7a57') }, uPat: { value: new T.Vector2(0, 0) },
    uLook: { value: new T.Vector2() }, uLid: { value: new T.Vector4(0, 0, 0, 0) }, uEye: { value: new T.Vector2(0.36, 0) },
    uM1: { value: new T.Vector4(0.08, 0.02, 0.03, 0) }, uM2: { value: new T.Vector4(1, 1, 0, 0) },
    uBlush: { value: 0.35 }, uTime: { value: 0 }, uFlash: { value: 0 },
  };
  const m = new T.MeshStandardMaterial({ roughness: 0.6, metalness: 0 });
  m.userData.U = U;
  m.customProgramCacheKey = () => 'vinyl3';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec2 uv1; varying vec2 vRA; varying vec3 vB; varying vec2 vU;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vRA = uv1; vB = position; vU = uv;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec2 vRA; varying vec3 vB; varying vec2 vU;
        uniform vec3 uPal[13]; uniform vec3 uIris; uniform vec2 uPat, uLook, uEye; uniform vec4 uLid, uM1, uM2; uniform float uBlush, uTime, uFlash;
        float gRough, gMetal, gH, gGlow;
        float aa(float d){ float w = max(fwidth(d), 1e-5); return clamp(.5 - d / w, 0., 1.); }
        float hash1(float n){ return fract(sin(n * 12.9898) * 43758.5453); }
        float vn(float x){ float i = floor(x), f = fract(x); f = f*f*(3.-2.*f); return mix(hash1(i), hash1(i+1.), f); }
        float vnp(float x, float N){ float i = floor(x), f = fract(x); f = f*f*(3.-2.*f); return mix(hash1(mod(i, N)), hash1(mod(i + 1., N)), f); }
        float star(vec2 p, float r){ const vec2 k1 = vec2(.809017, -.587785), k2 = vec2(-.809017, -.587785); p.x = abs(p.x); p -= 2. * max(dot(k1, p), 0.) * k1; p -= 2. * max(dot(k2, p), 0.) * k2; p.x = abs(p.x); p.y -= r; vec2 ba = .5 * vec2(.587785, .809017) - vec2(0., 1.); float h = clamp(dot(p, ba) / dot(ba, ba), 0., r); return length(p - ba * h) * sign(p.y * ba.x - p.x * ba.y); }
        float heart(vec2 p, float r){ p /= r; p.y += .25; p.x = abs(p.x); float d = p.y + p.x > 1. ? length(p - vec2(.25, .75)) - .3535 : sqrt(min(dot(p - vec2(0., 1.), p - vec2(0., 1.)), dot(p - .5 * max(p.x + p.y, 0.), p - .5 * max(p.x + p.y, 0.)))) * sign(p.x - p.y); return d * r; }
        vec3 face(vec3 c){
          if (vB.z < .1 || vB.y < 1.17) return c;
          // rubor
          float bl = smoothstep(.075, .02, length((vec2(abs(vB.x), vB.y) - vec2(.235, 1.405)) * vec2(1., 1.25)));
          c = mix(c, c * vec3(1.05, .62, .58), bl * uBlush);
          // boca: uM1 = ancho, apertura, curva, ladeo   uM2 = dientes, lengua, temblor, centro y
          vec2 p = vec2(vB.x, vB.y - 1.352 - uM2.w); float w = uM1.x, x = p.x / w;
          float pr = sqrt(max(0., 1. - x * x)), mid = uM1.z * (x * x - .35) + uM1.w * p.x + uM2.z * sin(vB.x * 95. + uTime * 22.) * .007;
          float th = .0065, up = mid + uM1.y * .30 * pr, lo = mid - uM1.y * .95 * pr;
          float dOut = max(max(p.y - up, lo - p.y) - th, (abs(p.x) - w - th * .5));
          float dIn = max(max(p.y - up, lo - p.y) + .001, abs(p.x) - w);
          vec3 dark = vec3(.10, .018, .022);
          c = mix(c, dark, aa(dOut));
          if (uM1.y > .008) {
            vec3 q = mix(vec3(.30, .03, .035), vec3(.12, .01, .015), smoothstep(up, lo, p.y));
            q = mix(q, vec3(.86, .24, .25), aa(length((p - vec2(0., lo + uM1.y * .12)) * vec2(.75, 1.)) - uM1.y * .52 * uM2.y));
            float td = max(up - p.y - uM1.y * .30 * uM2.x, -1.); q = mix(q, vec3(.94, .92, .86), aa(td) * step(.01, uM2.x) * smoothstep(.002, .007, up - p.y) * smoothstep(1., .90, abs(x)));
            c = mix(c, q, aa(dIn));
          }
          return c;
        }
        vec3 eye(vec3 skin){
          vec2 p = vU * 2. - 1.; float s = sign(vB.x), r = length(p);
          vec3 c = vec3(.95, .95, .93) * mix(1., .80, smoothstep(.55, 1.05, r));
          vec2 q = (p - uLook * vec2(.40, .36) + vec2(s * .10, 0.)) * vec2(.88, 1.); float d = length(q), ir = .60;
          vec3 I = mix(uIris * 1.7, uIris * .55, smoothstep(.15, -.35, -q.y)); I = mix(I, uIris * .25, smoothstep(ir - .12, ir, d));
          c = mix(c, I, aa(d - ir)); c = mix(c, vec3(.012), aa(d - uEye.x));
          float hl = aa(length(q - vec2(-.20, .24)) - .155) + .75 * aa(length(q - vec2(.22, -.24)) - .075); c = mix(c, vec3(1.), min(hl, 1.)); gGlow = hl * .5;
          if (uEye.y > .01) { float sp = abs(fract(r * 2.1 - atan(p.y, p.x) / 6.2832 * s - uTime * 1.3) - .5) - .17; vec3 S = mix(vec3(.96), vec3(.09, .05, .13), aa(sp)); c = mix(c, S, uEye.y); gGlow *= 1. - uEye.y; }
          float t = 1.08 - 2.16 * uLid.x + s * uLid.z * p.x * .55 - .22 * p.x * p.x * (1. - uLid.x), b = -1.08 + 2.16 * uLid.y - .55 * uLid.y * p.x * p.x * 2.;
          c *= mix(1., .62, smoothstep(.34, 0., t - p.y));
          vec3 L = skin * .90; c = mix(c, vec3(.05, .03, .035), aa(t - .085 - p.y)); c = mix(c, L, aa(t - p.y));
          c = mix(c, vec3(.05, .03, .035), aa(p.y - b - .07) * step(.02, uLid.y)); c = mix(c, L, aa(p.y - b) * step(.02, uLid.y));
          float lid = max(aa(t - p.y), aa(p.y - b) * step(.02, uLid.y)); gRough = mix(.08, .55, lid); gGlow *= 1. - lid;
          return c;
        }
        vec3 cloth(vec3 c){
          vec3 b = uPal[2]; float k = 0.; int t = int(uPat.x + .5);
          float torso = 1. - smoothstep(.20, .235, abs(vB.x));
          if (t == 1) k = aa(abs(fract(vB.y * 9.) - .5) - .25);
          if (t == 2) { vec2 g = vec2(atan(vB.x, vB.z) * 2.55, vB.y * 13.); g.x += .5 * mod(floor(g.y), 2.); k = aa(length((fract(g) - .5) * vec2(1., 1.)) - .24); }
          if (t == 3) k = aa(star(vec2(vB.x, vB.y - .910), .085) - .006) * step(0., vB.z) * torso;
          if (t == 4) k = aa(heart(vec2(vB.x, vB.y - .885), .085)) * step(0., vB.z) * torso;
          if (t == 5) k = aa(abs(vB.y - .90 - .022 * abs(fract(vB.x * 11.) * 2. - 1.)) - .021);
          if (t == 6) k = step(0., vB.x) * torso;
          if (t == 7) k = aa(abs(vB.y - .915) - .040);
          return mix(c, b, k);
        }`)
      .replace('#include <color_fragment>', `
        int rg = int(vRA.x * 16.); vec3 col = uPal[rg]; gRough = .62; gMetal = 0.; gH = 0.; gGlow = 0.;
        if (rg == 0) { col = face(col); gRough = .52; }
        else if (rg == 1) { col = cloth(col); gRough = .86; }
        else if (rg == 2 || rg == 3) gRough = .84;
        else if (rg == 4) gRough = .36;
        else if (rg == 5) gRough = .5;
        else if (rg == 6) col = eye(uPal[0]);
        else if (rg == 7) gRough = .46;
        else if (rg == 9 || rg == 10) gRough = .38;
        else if (rg == 11) { gRough = .22; gMetal = 1.; }
        if (rg == 1 || rg == 3) { vec2 g = vec2(atan(vB.x, vB.z) * 34., vB.y * 210.); float f = 1. - smoothstep(.25, .9, max(fwidth(vB.y * 210.) / 3.14, fwidth(vB.x * 210.) / 3.14)); gH = (sin(g.x * 2. + sin(g.y) * .8) * sin(g.y)) * .0005 * f; }
        if (rg == 7) { float a = atan(vB.x, vB.z) / 6.2832 + .5, n = vnp(a * 80. + vB.y * 3., 80.) * .6 + vnp(a * 190. - vB.y * 4., 190.) * .4; gH = n * .010; col *= .74 + .46 * n; }
        float ao = clamp(vRA.y, 0., 1.);
        col *= mix(vec3(1.), mix(col * .55 + .25, vec3(1.), ao), .75);
        diffuseColor.rgb = col;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gRough;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = gMetal;')
      .replace('#include <normal_fragment_maps>', `
        { vec3 sx = dFdx(vViewPosition), sy = dFdy(vViewPosition); vec3 R1 = cross(sy, normal), R2 = cross(normal, sx); float dt = dot(sx, R1);
          vec3 gr = sign(dt) * (dFdx(gH) * R1 + dFdy(gH) * R2); normal = normalize(abs(dt) * normal + gr * (gl_FrontFacing ? 1. : 1.)); }`)
      .replace('#include <emissivemap_fragment>', `
        { float fr = pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 3.);
          totalEmissiveRadiance += col * gGlow + mix(col, vec3(1.), .35) * fr * .22 * ao + vec3(1., .85, .5) * uFlash * (.12 + fr * .8); }`)
      .replace('#include <aomap_fragment>', `reflectedLight.indirectDiffuse *= ao; reflectedLight.indirectSpecular *= ao * ao; reflectedLight.directDiffuse *= mix(.7, 1., ao);`);
  };
  return m;
}

// --- expresiones: [parpado sup, parpado inf, inclinación, ceja y, ceja giro, pupila, mareo | boca: ancho, apertura, curva, ladeo, dientes, lengua, temblor, y]
const X = (lt, lb, tilt, by, br, pu, dz, w, o, c, k, te, to, wb, my = 0) => [lt, lb, tilt, by, br, pu, dz, w, o, c, k, te, to, wb, my];
export const FACES = {
  neutral: X(.14, 0, 0, 0, 0, .36, 0, .070, .000, .030, .05, 0, 0, 0),
  smile: X(.08, .05, 0, .01, -.05, .38, 0, .090, .040, .045, 0, 1, .8, 0),
  nervous: X(.04, .10, -.25, .035, -.42, .25, 0, .075, .022, -.022, .08, 2.4, 0, 1),
  worried: X(.02, 0, -.35, .05, -.48, .22, 0, .050, .028, -.030, 0, 0, .6, .5),
  shock: X(0, 0, 0, .07, -.15, .16, 0, .052, .105, 0, 0, 0, .9, 0, .015),
  joy: X(.05, .40, 0, .045, -.12, .42, 0, .125, .105, .050, 0, .9, 1, 0, .012),
  proud: X(.30, .22, 0, .03, .0, .38, 0, .105, .050, .055, .12, 1.1, .8, 0),
  bonk: X(.42, .42, .5, -.02, .40, .2, 0, .085, .040, -.030, 0, 2.6, 0, .4),
  dizzy: X(.06, 0, 0, .04, -.25, .3, 1, .080, .055, -.018, .15, 0, 1.3, .7),
  yell: X(0, 0, -.2, .06, -.35, .18, .0, .085, .125, .010, 0, .7, 1, .2, .02),
};

const SKINS = ['#ffd9b8', '#f6c39a', '#e3a374', '#c98253', '#a4633a', '#8a5032', '#6b3f29'];
const HAIRS = ['#2a1c18', '#4a2c1c', '#7a4524', '#b8692c', '#e2b04a', '#d9482f', '#ece2d0', '#1f8f8a', '#e8638c', '#3f6fd1'];
const IRIS = ['#5a3a1e', '#2f7d5b', '#2c78b8', '#6b5a2a', '#3a2a22'];
const COMBO = [ // sup, detalle, pantalón, zapato, accesorio, accesorio2
  ['#ff6b4a', '#fff1d6', '#23505c', '#ffc93c', '#19a5a0', '#fff1d6'], ['#19a5a0', '#ffd35c', '#33365e', '#ff6b4a', '#ffc93c', '#e8543a'],
  ['#ffc93c', '#e8543a', '#2d6f8f', '#fff3de', '#e8543a', '#23505c'], ['#f4f0e4', '#2b8fc9', '#c94f3d', '#2b3350', '#2b8fc9', '#ffc93c'],
  ['#4f7fe0', '#ffe9b0', '#e9dcc2', '#e8543a', '#ff8a3c', '#2b3350'], ['#8ccf4d', '#24473a', '#3a4a78', '#fff3de', '#ff6b4a', '#fff1d6'],
  ['#ff8fae', '#ffffff', '#5a4a9c', '#fff3de', '#8b5cf0', '#ffd35c'], ['#2f3a63', '#ff9d3c', '#8a9bb5', '#ff9d3c', '#e8543a', '#fff1d6'],
  ['#c43d4b', '#ffd35c', '#2a2f45', '#f4f0e4', '#ffd35c', '#c43d4b'], ['#7a5bd0', '#9ff0d8', '#28343f', '#9ff0d8', '#ff8a3c', '#9ff0d8'],
];
const HAIR_STYLES = ['mechones', 'bob', 'afro', 'coleta', 'tupe', 'larga', 'monos', 'cresta', 'corto'];
const HATS = ['gorra', 'gorro', 'helice'];
const LOOP_ONCE = new Set(['wave']);

/** Genera una apariencia al azar evitando repetir la anterior. */
let lastLook = [];
export function randomLook() {
  const fresh = (arr, i) => { let v; do v = pick(arr); while (v === lastLook[i]); lastLook[i] = v; return v; };
  const body = fresh(['tee', 'tee', 'hoodie', 'hoodie', 'dress'].map((s) => s), 0);
  let hair = fresh(HAIR_STYLES, 1), hat = null;
  if (Math.random() < 0.28) { hat = pick(HATS); hair = 'corto'; } else if (hair === 'corto') hat = pick(HATS);
  const extras = [];
  if (hat) extras.push(hat);
  else if ((hair === 'bob' || hair === 'larga') && Math.random() < 0.6) extras.push('lazo');
  else if ((hair === 'tupe' || hair === 'mechones' || hair === 'corto') && Math.random() < 0.35) extras.push('fiesta');
  else if (['tupe', 'corto', 'bob', 'mechones'].includes(hair) && Math.random() < 0.35) extras.push('auriculares');
  const r = Math.random(); if (r < 0.27) extras.push('gafas'); else if (r < 0.42) extras.push('estrellas');
  const chest = body === 'tee' ? pick([null, null, 'bufanda', 'mochila']) : body === 'hoodie' ? null : pick([null, 'mochila']);
  return { body, hair, extras, chest, skin: fresh(SKINS, 2), hairColor: fresh(HAIRS, 3), iris: pick(IRIS), combo: fresh(COMBO, 4), pattern: pick(body === 'tee' ? [0, 1, 2, 3, 4, 5, 7] : body === 'hoodie' ? [0, 0, 6, 7, 1] : [0, 2, 1]), scale: rand(0.93, 1.07), wide: rand(0.95, 1.08) };
}

export class Character {
  constructor(gltf, clone) {
    this.root = new T.Group();            // posición/orientación en escena
    this.squash = new T.Group();          // aplastar/estirar y volteretas
    this.model = clone(gltf.scene);
    this.root.add(this.squash); this.squash.add(this.model);
    this.mat = vinylMaterial(); this.U = this.mat.userData.U;
    this.bones = {}; this.bodies = {}; this.parts = {};
    this.model.traverse((o) => {
      if (o.isBone) this.bones[o.name] = o;
      if (o.isSkinnedMesh) this.bodies[o.name.replace('body_', '')] = o;
      else if (o.isMesh) this.parts[o.name] = o;
    });
    const sk = this.bodies.tee.skeleton;
    this.head = this.bones.head; this.chest = this.bones.chest; this.neck = this.bones.neck;
    for (const [n, o] of Object.entries(this.parts)) {      // colgar pelo y accesorios de su hueso
      const b = n.startsWith('chest_') ? this.chest : this.head, i = sk.bones.indexOf(b);
      b.add(o); o.matrixAutoUpdate = false; o.matrix.copy(sk.boneInverses[i]);
      if (n === 'crown') { this.crown = o; this.crownBase = o.matrix.clone(); o.matrix.multiply(new T.Matrix4().makeTranslation(0, 1.86, 0)); }
    }
    const all = [...Object.values(this.bodies), ...Object.values(this.parts)];
    for (const o of all) { o.material = this.mat; o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; }
    this.brows = ['L', 'R'].map((s) => { const b = this.bones['brow' + s] || this.bones['brow.' + s]; return { b, p: b.position.clone(), q: b.quaternion.clone(), s: s === 'L' ? 1 : -1 }; });
    this.mixer = new T.AnimationMixer(this.model);
    this.actions = {}; for (const c of gltf.animations) this.actions[c.name] = this.mixer.clipAction(c);
    this.face = FACES.neutral.slice(); this.faceTo = FACES.neutral; this.blinkT = rand(1, 4); this.blink = 0;
    this.look = new T.Vector2(); this.lookTo = new T.Vector2(); this.headTurn = new T.Vector2(); this.headTo = new T.Vector2();
    this.rawN = this.neck.quaternion.clone(); this.rawH = this.head.quaternion.clone(); this.crownK = 0; this.t = rand(0, 9); this.current = null; this.root.visible = false;
  }
  setLook(L) {
    this.lookData = L; const P = this.U.uPal.value, [a, b, c, d, e, f] = L.combo, sk = hex(L.skin);
    const inner = sk.clone().multiply(new T.Color(1.0, 0.74, 0.70));
    [sk, hex(a), hex(b), hex(c), hex(d), hex('#fbf6ea'), hex('#ffffff'), hex(L.hairColor), inner, hex(e), hex(f), hex('#ffc247'), hex(L.hairColor).multiplyScalar(0.72)].forEach((v, i) => P[i].copy(v));
    this.U.uIris.value.copy(hex(L.iris)); this.U.uPat.value.set(L.pattern, 0);
    for (const [n, o] of Object.entries(this.bodies)) o.visible = n === L.body;
    const show = new Set(['hair_' + L.hair, ...L.extras.map((x) => 'acc_' + x), L.chest && 'chest_' + L.chest]);
    for (const [n, o] of Object.entries(this.parts)) o.visible = show.has(n);
    this.model.scale.set(L.scale * L.wide, L.scale, L.scale * L.wide);
    this.height = 1.95 * L.scale;
  }
  reset() {
    this.mixer.stopAllAction(); this.current = null; this.root.scale.setScalar(1); this.squash.scale.setScalar(1); this.squash.position.set(0, 0, 0); this.squash.rotation.set(0, 0, 0);
    this.root.rotation.set(0, 0, 0); this.crownK = 0; this.crown.visible = false; this.lookTo.set(0, 0); this.headTo.set(0, 0); this.headTurn.set(0, 0); this.U.uFlash.value = 0; this.setFace('neutral', true);
  }
  play(name, fade = 0.25, speed = 1) {
    const a = this.actions[name]; if (!a) return; a.timeScale = speed;
    if (this.current === a) return a;
    a.reset(); a.enabled = true; a.setEffectiveWeight(1); a.timeScale = speed;
    if (LOOP_ONCE.has(name)) { a.setLoop(T.LoopOnce, 1); a.clampWhenFinished = true; } else a.time = name === 'idle' ? Math.random() * 3 : 0;
    if (this.current) a.crossFadeFrom(this.current, fade, false); a.play(); this.current = a; this.anim = name; return a;
  }
  setFace(n, now) { this.faceTo = FACES[n]; if (now) this.face = FACES[n].slice(); }
  giveCrown() { this.crown.visible = true; this.crownK = 0.001; }
  update(dt) {
    if (!this.root.visible) return;
    this.t += dt; this.neck.quaternion.copy(this.rawN); this.head.quaternion.copy(this.rawH); this.mixer.update(dt); this.rawN.copy(this.neck.quaternion); this.rawH.copy(this.head.quaternion);
    // giro de cabeza aditivo (mirar al juez)
    this.headTurn.x = damp(this.headTurn.x, this.headTo.x, 6, dt); this.headTurn.y = damp(this.headTurn.y, this.headTo.y, 6, dt);
    _e.set(this.headTurn.y * 0.4, this.headTurn.x * 0.4, 0); this.neck.quaternion.multiply(_q.setFromEuler(_e));
    _e.set(this.headTurn.y * 0.6, this.headTurn.x * 0.6, 0); this.head.quaternion.multiply(_q.setFromEuler(_e));
    // cara
    const f = this.face, to = this.faceTo, k = 1 - Math.exp(-13 * dt); for (let i = 0; i < f.length; i++) f[i] += (to[i] - f[i]) * k;
    this.blinkT -= dt; if (this.blinkT < 0) { this.blinkT = rand(1.6, 4.5); this.blink = 1; }
    this.blink = Math.max(0, this.blink - dt * 7); const bl = Math.sin(Math.min(1, this.blink) * Math.PI) * (1 - f[6]);
    this.look.x = damp(this.look.x, this.lookTo.x, 10, dt); this.look.y = damp(this.look.y, this.lookTo.y, 10, dt);
    const U = this.U; U.uTime.value = this.t; U.uLook.value.copy(this.look);
    U.uLid.value.set(lerp(f[0], 0.96, bl), f[1], f[2], 0); U.uEye.value.set(f[5], f[6]);
    U.uM1.value.set(f[7], f[8], f[9], f[10]); U.uM2.value.set(f[11], f[12], f[13], f[14]);
    for (const { b, p, q, s } of this.brows) { b.position.copy(p); b.position.y += f[3] - bl * 0.012; b.quaternion.copy(_q.setFromAxisAngle(_z, s * f[4])).multiply(q); }
    if (this.crown.visible) {             // la corona cae y rebota sobre la cabeza
      this.crownK += dt; const c = this.crownK, h = c < 0.45 ? 1.3 * (1 - (c / 0.45) ** 2) : 0.12 * Math.abs(Math.sin((c - 0.45) * 9)) * Math.exp(-(c - 0.45) * 5);
      const s = Math.min(1, c * 5) * (1 + 0.25 * Math.exp(-c * 3));
      this.crown.matrix.copy(this.crownBase).multiply(_m.compose(_v.set(0, this.crownY() + h, 0), _q.setFromEuler(_e.set(-0.05, c < 0.45 ? c * 9 : 4.05 + Math.sin(c * 2) * 0.03, 0.06)), _v2.setScalar(s)));
    }
  }
  crownY() { const L = this.lookData; if (L.extras.some((x) => ['fiesta', 'helice'].includes(x))) return 1.90; return { afro: 1.86, cresta: 1.93, coleta: 1.80, monos: 1.80 }[L.hair] ?? 1.79; }
  headPos(out) { return this.head.getWorldPosition(out); }
}
const _e = new T.Euler(), _q = new T.Quaternion(), _z = new T.Vector3(0, 0, 1), _m = new T.Matrix4(), _v = new T.Vector3(), _v2 = new T.Vector3();

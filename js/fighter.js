// Luchador de bloques: apariencia, cara, animación esquelética, desintegración y reconstrucción (modelos de blender/luchador.py).
import * as T from '../vendor/three.bundle.js';
import { pick, rand, clamp } from './util.js';
const lin = (h) => new T.Color(h);
// sombreado de anime: luz y sombra planas, brillo recortado y tinta (silueta)
const CEL_U = 'uniform float uCel; uniform vec3 uCelL, uCelC, uCelS; uniform vec4 uInk;', CEL = `#include <opaque_fragment>\n  if (uCel > .5) { vec3 cn = normalize(normal), cl = normalize((viewMatrix * vec4(uCelL, 0.)).xyz); float cd = dot(cn, cl) - (1. - celAO) * .35, ce = max(fwidth(cd), .004); vec3 cc = celC * mix(uCelS, uCelC, smoothstep(-ce, ce, cd - .08)); cc += uCelC * celC * .7 * smoothstep(-ce, ce, dot(cn, normalize(cl + normalize(vViewPosition))) - .955); gl_FragColor.rgb = cc + totalEmissiveRadiance * celE; }\n  gl_FragColor.rgb = mix(gl_FragColor.rgb, uInk.rgb * (.75 + .5 * dot(gl_FragColor.rgb, vec3(.33))), uInk.a);`;
const HEAD = `uniform float uBreak, uSwell, uT, uR, uGone, uPow, uSpread, uUp; uniform vec3 uDir, uOrg; attribute vec2 uv2; attribute vec2 uv3; varying float vHeat;
  float hh(float n){ return fract(sin(n * 91.3458) * 47453.5453); }
  float backK(){ float s = clamp(uv2.y / 2., 0., 1.) * .62 + uv3.y * .14; return smoothstep(0., 1., clamp((uR - s) / .24, 0., 1.)); }
  mat3 spin(){ float r = uv3.y; vec3 ax = normalize(vec3(hh(r) - .5, hh(r + 1.) - .5, hh(r + 2.) - .5) + .001); float land = 1. - exp(-uT * 1.6); float a = (3. + 9. * hh(r + 3.)) * land * (1. - backK()) * uBreak; float s = sin(a), c = cos(a), o = 1. - c;
    return mat3(o*ax.x*ax.x+c, o*ax.x*ax.y+ax.z*s, o*ax.z*ax.x-ax.y*s, o*ax.x*ax.y-ax.z*s, o*ax.y*ax.y+c, o*ax.y*ax.z+ax.x*s, o*ax.z*ax.x+ax.y*s, o*ax.y*ax.z-ax.x*s, o*ax.z*ax.z+c); }`;
// trayectoria de cada pieza: vuelo balístico, rebote, reposo en el suelo y regreso a su sitio exacto
const MOVE = `{ vec3 C = vec3(uv2.x, uv2.y, uv3.x); vec3 q = position - C; float k = backK(), r = uv3.y; float sz = 1. - uGone * smoothstep(0., .6, uGone * 1.6 - hh(r + 5.) * .6); transformed = C + spin() * q * max(sz, 0.); 
    mat4 sm = bindMatrixInverse * (skinWeight.x * boneMatX + skinWeight.y * boneMatY + skinWeight.z * boneMatZ + skinWeight.w * boneMatW) * bindMatrix; vec3 S = (sm * vec4(C, 1.)).xyz; vec3 out3 = S - uOrg; vec3 v = uDir * uPow * (.35 + 1.0 * r) + normalize(out3 + .001) * uSpread * (.35 + hh(r + 6.)) + vec3(0., uUp * (.25 + hh(r + 7.)), 0.);
    const float g = 13.; float y0 = S.y, gy = .05 + .05 * hh(r + 8.), tg = (v.y + sqrt(max(v.y * v.y + 2. * g * max(y0 - gy, 0.), 0.))) / g; vec3 p; float t = uT;
    if (t < tg) p = v * t - vec3(0., .5 * g * t * t, 0.); else { float b = t - tg, vb = .30 * (g * tg - v.y); p = vec3(v.x, 0., v.z) * (tg + .22 * (1. - exp(-4. * b))); p.y = gy - y0 + max(0., vb * b - .5 * g * b * b); }
    float arc = sin(k * 3.1416); vec3 swirl = vec3(-out3.z, 0., out3.x); fly = (p * (1. - k) + vec3(0., 1., 0.) * arc * (.5 + .9 * r) + swirl * arc * 1.4) * uBreak + normalize(out3 + .001) * uSwell * (.5 + r);
    vHeat = uBreak * max(exp(-t * 1.3) * step(k, .001), smoothstep(.55, .95, k) * (1. - smoothstep(.995, 1., k) * .55)); }`;
const FACE = `
  float aa(float d){ float w = max(fwidth(d), 1e-5); return clamp(.5 - d / w, 0., 1.); }
  float seg(vec2 p, vec2 a, vec2 b){ vec2 h = p - a, k = b - a; return length(h - k * clamp(dot(h, k) / dot(k, k), 0., 1.)); }
  vec3 face(vec3 c, vec3 hair){ if (vB.z < .1) return c; vec2 p = vec2(vB.x, vB.y - 1.70); float s = sign(p.x); vec2 e = vec2(abs(p.x) - .088, p.y - .022); vec3 ink = vec3(.035, .022, .03);
    float op = uF1.x, sq = uF1.y; float ey = length(e / vec2(1., max(op, .06))) - .046; vec3 w = mix(vec3(.96), vec3(.72, .76, .85), smoothstep(.0, .05, e.y)); float cut = e.y - .040 * op - uF1.z * (e.x) * 1.0 + .010;
    vec3 E = w; vec2 pu = e - vec2(-.006 + uLook.x * s, uLook.y); E = mix(E, uIris, aa(length(pu) - .030)); E = mix(E, vec3(.02), aa(length(pu) - .016)); E = mix(E, vec3(1.), aa(length(pu - vec2(.010 * s, .012)) - .008));
    c = mix(c, ink, aa(max(ey - .008, cut - .010)) * (1. - sq)); c = mix(c, E, aa(max(ey, cut)) * (1. - sq));
    float x = min(seg(e, vec2(-.045, 0.), vec2(.035, .032)), seg(e, vec2(-.045, 0.), vec2(.035, -.032))) - .009; c = mix(c, ink, aa(x) * sq);
    vec2 b = e - vec2(0., .078 + uF1.w); b.y -= b.x * uF2.w; float br = max(abs(b.x) - .050, abs(b.y) - .0125 + b.x * .06) ; c = mix(c, hair * .55, aa(br));
    vec2 m = p - vec2(0., -.108); float W = uF2.x, xx = m.x / W, pr = sqrt(max(0., 1. - xx * xx)), mid = uF2.z * (xx * xx - .4); float up = mid + uF2.y * .4 * pr, lo = mid - uF2.y * pr; float dO = max(max(m.y - up, lo - m.y) - .008, abs(m.x) - W - .004);
    c = mix(c, ink, aa(dO)); if (uF2.y > .012) { vec3 M = mix(vec3(.30, .03, .05), vec3(.80, .22, .24), aa(length((m - vec2(0., lo + .012)) * vec2(.7, 1.)) - .03)); float te = up - m.y; M = mix(M, vec3(.97), aa(te - uF2.y * .42)); c = mix(c, M, aa(max(max(m.y - up, lo - m.y), abs(m.x) - W))); }
    c = mix(c, c * vec3(1., .66, .62), .30 * smoothstep(.05, .02, length((e - vec2(.045, -.070)) * vec2(1., 1.3)))); c = mix(c, vec3(.42, .16, .36), uBruise * .5 * smoothstep(.07, .02, length(p - vec2(.09, -.02)))); return c; }
  vec3 torso(vec3 c){ if (vB.z < .05) return c; vec2 p = vB.xy; float d = 1.; vec3 k = c * vec3(.62, .50, .48);
    if (uTorso > .5) { d = min(d, abs(length((vec2(abs(p.x), p.y) - vec2(.115, 1.36)) * vec2(1., 1.25)) - .115) + step(p.y, 1.36) * 0. + step(1.36, p.y)); d = min(d, max(abs(p.x), abs(p.y - 1.12) - .13)); for (int i = 0; i < 3; i++) d = min(d, max(abs(p.y - 1.19 + float(i) * .072 + abs(p.x) * .12), abs(p.x) - .105)); return mix(c, k, aa(d - .0045) * .75); }
    int t = int(uPat + .5); vec3 b = uPal[2]; if (t == 1) return mix(c, b, aa(abs(vB.y - 1.28) - .035)); if (t == 2) return mix(c, b, step(0., vB.x)); if (t == 3) return mix(c, b, aa(abs(abs(p.x) - .17) - .022)); if (t == 4) { vec2 q = p - vec2(0., 1.27); float bolt = min(seg(q, vec2(.03, .10), vec2(-.035, .0)), min(seg(q, vec2(-.035, .0), vec2(.035, .0)), seg(q, vec2(.035, .0), vec2(-.03, -.10)))) - .014; return mix(c, b, aa(bolt)); } return c; }`;

function material(U, frac) {
  const m = new T.MeshStandardMaterial({ roughness: 0.6 }); m.customProgramCacheKey = () => 'luchador' + frac;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec2 uv1; varying vec2 vRA; varying vec3 vB; ${frac ? HEAD : ''}`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${frac ? 'objectNormal = spin() * objectNormal;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvRA = uv1; vB = position; ${frac ? 'vec3 fly = vec3(0.);' : ''}`)
      .replace('#include <skinning_vertex>', `${frac ? MOVE : ''}\n#include <skinning_vertex>\n${frac ? 'transformed += fly;' : ''}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec2 vRA; varying vec3 vB; ${frac ? 'varying float vHeat;' : ''} uniform vec3 uPal[12], uIris, uAura, uHot; uniform vec4 uF1, uF2; uniform vec2 uLook; uniform float uBruise, uTorso, uPat, uFlash, uAuraK, uTime; float gR, gM; vec3 gE; ${CEL_U} ${FACE}`)
      .replace('#include <color_fragment>', `int rg = int(vRA.x * 16.); vec3 col = uPal[rg]; gR = .55; gM = 0.; gE = vec3(0.); float ao = clamp(vRA.y, 0., 1.);
        if (rg == 0) { if (vB.y > 1.52) col = face(col, uPal[7]); } else if (rg == 1) { col = torso(col); gR = uTorso > .5 ? .5 : .8; } else if (rg == 3) gR = .42; else if (rg == 6) gR = .26; else if (rg == 4) gR = .4; else if (rg == 7) gR = .5; else if (rg == 11) { gR = .22; gM = 1.; }
        if (rg == 8) { gE = uHot * 1.6; col = uHot * .4; ao = 1.; }
        col *= mix(vec3(1.), mix(col * .5 + .22, vec3(1.), ao), .85); diffuseColor.rgb = col;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gR;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = gM;')
      .replace('#include <emissivemap_fragment>', `{ float fr = pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 2.2); ${frac ? 'gE = rg == 8 ? uHot * (.25 + 3.2 * vHeat) : uHot * vHeat * .55;' : ''}
          totalEmissiveRadiance += gE + col * fr * .30 * ao + uAura * uAuraK * (fr * 2.6 + .10 + .16 * sin(vB.y * 26. - uTime * 22.) * fr) + vec3(1., .93, .85) * uFlash * (.35 + fr); }`)
      .replace('#include <opaque_fragment>', CEL.replace(/celC/g, 'diffuseColor.rgb').replace(/celAO/g, 'ao').replace(/celE/g, frac ? '(rg == 8 ? .75 : 0.)' : '.35'))
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= ao; reflectedLight.indirectSpecular *= ao * ao; reflectedLight.directDiffuse *= mix(.72, 1., ao);');
  }; return m;
}
function depth(U) { const m = new T.MeshDepthMaterial(); m.customProgramCacheKey = () => 'lucha-d'; m.onBeforeCompile = (s) => { Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + HEAD).replace('#include <begin_vertex>', '#include <begin_vertex>\nvec3 fly = vec3(0.);').replace('#include <skinning_vertex>', MOVE + '\n#include <skinning_vertex>\ntransformed += fly;'); }; return m; }

// expresiones: [ojo abierto, ojos cerrados >.<, párpado inclinado, ceja y | boca ancho, apertura, curva, ceja inclinada]
export const FACES = { calm: [0.85, 0, 0.35, 0, 0.055, 0, 0.012, 0.28], focus: [0.75, 0, 0.6, -0.012, 0.05, 0.012, -0.02, 0.5], shout: [0.95, 0, 0.55, -0.008, 0.07, 0.06, 0, 0.5], hurt: [1, 1, 0, 0.01, 0.055, 0.045, -0.01, -0.25], shock: [1.2, 0, 0, 0.03, 0.035, 0.055, 0, -0.35], dizzy: [0.55, 0, -0.3, 0.012, 0.05, 0.02, -0.03, -0.4], happy: [0.9, 0, 0, 0.018, 0.075, 0.045, 0.03, -0.05], cocky: [0.65, 0, 0.3, 0.006, 0.06, 0, 0.035, 0.2] };

const SKINS = ['#ffd2ab', '#f3bd90', '#dd9b69', '#c07a4c', '#9a5c35', '#7d4629', '#5f3722'], HAIRS = ['#1d1716', '#3a231a', '#6b3a1d', '#b8692c', '#e8b84a', '#d9482f', '#f1ece0', '#26a69a', '#ec5f94', '#4a6be0'];
const KITS = [['#e8432f', '#fff3dc', '#1f2f6b'], ['#1c6fe0', '#ffd23f', '#12244f'], ['#18a558', '#ffffff', '#0d3b2a'], ['#8a3ce0', '#ffd23f', '#2a1450'], ['#ff8a1f', '#2b2b3a', '#2b2b3a'], ['#f4f4f0', '#e8432f', '#e8432f'], ['#23252f', '#39e0c8', '#39465c'], ['#ff5fa2', '#ffffff', '#3b2a6b'], ['#ffd23f', '#23252f', '#e8432f'], ['#25c2d6', '#ffffff', '#143a5c']];
const STYLES = ['corto', 'puntas', 'afro', 'larga', 'cresta', 'coleta'], EXTRA = [null, null, 'banda', 'gorra', 'casco'];
export const HERO_LOOK = { hair: 'puntas', extras: ['banda', 'cinturon'], torso: 1, iris: '#2f7fe0', pat: 0, scale: 1.08, pal: ['#e7a878', '#e7a878', '#ffc93c', '#16181f', '#16181f', '#ffffff', '#1660e8', '#17131a', '#ff7a1a', '#e01f2d', '#201a24', '#ffc247'] };
const hash = (s) => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
/** Cada espectador conserva siempre el mismo aspecto: sale de su identificador. */
export function lookFor(id) {
  let h = hash(id); const take = (a) => { h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0; return a[(h >>> 8) % a.length]; }; const k = take(KITS), skin = take(SKINS), ex = take(EXTRA), hair = ex === 'gorra' || ex === 'casco' ? 'none' : take(STYLES), glove = take(['#e01f2d', '#e01f2d', '#f2b51d', '#1fae5c', '#f04fa0', '#f5f5f5']);
  return { hair, extras: ex ? [ex] : [], torso: 0, iris: take(['#5a3a1e', '#2f7d5b', '#2c78b8', '#6b4a8a']), pat: take([0, 1, 2, 3, 4]), scale: 1, pal: [skin, k[0], k[1], k[2], take(['#f4f4f0', '#23252f', k[0]]), '#f7f3e8', glove, take(HAIRS), '#ff7a1a', k[0], k[1], '#ffc247'] };
}

export class Fighter {
  constructor(gltf, scene, frac = false) {
    this.root = new T.Group(); this.model = T.cloneSkinned(gltf.scene); this.root.add(this.model); scene.add(this.root); this.time = 0;
    const v3 = () => new T.Vector3(); this.U = { uPal: { value: Array.from({ length: 12 }, () => new T.Color()) }, uIris: { value: new T.Color() }, uAura: { value: new T.Color('#ff3010') }, uHot: { value: new T.Color('#ff7a1a') }, uAuraK: { value: 0 }, uF1: { value: new T.Vector4() }, uF2: { value: new T.Vector4() }, uLook: { value: new T.Vector2() }, uBruise: { value: 0 }, uTorso: { value: 0 }, uPat: { value: 0 }, uFlash: { value: 0 }, uTime: { value: 0 },
      uBreak: { value: 0 }, uT: { value: 0 }, uR: { value: 0 }, uGone: { value: 0 }, uPow: { value: 0 }, uSpread: { value: 0 }, uUp: { value: 0 }, uSwell: { value: 0 }, uCel: { value: 0 }, uCelL: { value: new T.Vector3(0, 1, 0) }, uCelC: { value: new T.Color(1, 1, 1) }, uCelS: { value: new T.Color(0.2, 0.2, 0.2) }, uInk: { value: new T.Vector4(0, 0, 0, 0) }, uDir: { value: v3() }, uOrg: { value: new T.Vector3(0, 1.1, 0) } };
    this.mat = material(this.U, false); this.fmat = frac && material(this.U, true); this.dmat = frac && depth(this.U); this.bones = {}; this.parts = {}; const drop = [];
    this.model.traverse((o) => { if (o.isBone) this.bones[o.name] = o; else if (o.isMesh) { if (o.name.startsWith('fist') || (o.name.startsWith('frac') && !frac)) return drop.push(o); this.parts[o.name] = o; const f = o.name.startsWith('frac'); o.material = f ? this.fmat : this.mat; if (f) o.customDepthMaterial = this.dmat; o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; } }); drop.forEach((o) => o.removeFromParent());
    this.mixer = new T.AnimationMixer(this.model); this.acts = {}; for (const c of gltf.animations) this.acts[c.name] = this.mixer.clipAction(c); this.f = FACES.calm.slice(); this.to = FACES.calm; this.blink = 2; this.root.visible = false; this.look3 = null;
  }
  /** Punto del modelo en reposo (metros, y arriba, z al frente) llevado al mundo por un hueso. */
  bonePoint(bone, p, out) { const b = this.bones[bone], sk = this.parts.body.skeleton; return out.copy(p).applyMatrix4(sk.boneInverses[sk.bones.indexOf(b)]).applyMatrix4(b.matrixWorld); }
  /** Tela con el mismo sombreado que el personaje */
  clothMaterial(color) { const m = new T.MeshStandardMaterial({ color, roughness: 0.85, side: T.DoubleSide }); m.customProgramCacheKey = () => 'tela'; m.onBeforeCompile = (s) => { Object.assign(s.uniforms, this.U); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + CEL_U).replace('#include <opaque_fragment>', CEL.replace(/celC/g, 'diffuseColor.rgb').replace(/celAO/g, '1.').replace(/celE/g, '1.')); }; return m; }
  /** Estilo anime: null lo apaga. light: dirección de la luz · lit y shade: tintes · ink: [r, g, b, mezcla] · line: grosor del contorno */
  cel(o) { const U = this.U; U.uCel.value = o ? 1 : 0; U.uInk.value.set(...(o?.ink ?? [0, 0, 0, 0])); if (o) { U.uCelL.value.copy(o.light).normalize(); U.uCelC.value.setRGB(...(o.lit ?? [1, 1, 1])); U.uCelS.value.setRGB(...(o.shade ?? [0.1, 0.1, 0.12])); if (!this.lines) this.outline(); this.lineU.value = o.line ?? 0.008; this.lineC.setRGB(...(o.lineC ?? [0.01, 0.006, 0.01])); } this.inked = !!o; this.show(); }
  outline() { this.lineU = { value: 0.008 }; this.lineC = new T.Color(0, 0, 0); this.lines = {}; const m = new T.MeshBasicMaterial({ side: T.BackSide }); m.color = this.lineC; m.onBeforeCompile = (s) => { s.uniforms.lw = this.lineU; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float lw;').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += normalize(objectNormal) * lw;'); }; m.customProgramCacheKey = () => 'linea'; for (const [n, o] of Object.entries(this.parts)) { if (n.startsWith('frac')) continue; const l = new T.SkinnedMesh(o.geometry, m); l.bind(o.skeleton, o.bindMatrix); l.frustumCulled = false; l.visible = false; o.parent.add(l); this.lines[n] = l; } }
  dress(L) { this.look = L; L.pal.forEach((c, i) => this.U.uPal.value[i].copy(lin(c))); this.U.uIris.value.copy(lin(L.iris)); this.U.uTorso.value = L.torso; this.U.uPat.value = L.pat; this.model.scale.setScalar(L.scale); this.whole(); }
  whole() { this.broken = false; this.hold = false; this.U.uSwell.value = 0; this.U.uBreak.value = 0; this.U.uGone.value = 0; this.show(); }
  show() { const L = this.look, on = new Set(['body', L.torso ? 'torso_h' : 'torso_g', 'hair_' + L.hair, ...L.extras.map((x) => 'acc_' + x)]); for (const [n, o] of Object.entries(this.parts)) o.visible = n.startsWith('frac') ? this.broken : on.has(n) && !this.broken; if (this.lines) for (const [n, l] of Object.entries(this.lines)) l.visible = !!this.inked && this.parts[n].visible; }
  /** Desintegra en piezas. dir: hacia dónde sale despedido (mundo) · pow empuje · spread explosión radial · up impulso vertical */
  shatter({ dir, pow, spread, up, hot = '#ff7a1a' }) { const U = this.U; this.broken = true; U.uBreak.value = 1; U.uT.value = 0; U.uR.value = 0; U.uGone.value = 0; U.uDir.value.copy(dir).applyQuaternion(this.root.quaternion.clone().invert()); U.uPow.value = pow; U.uSpread.value = spread; U.uUp.value = up; U.uHot.value.copy(lin(hot)); this.show(); }
  /** Progreso de la reconstrucción, de 0 a 1: cada pieza vuelve a su posición original. */
  rebuild(k) { this.U.uR.value = clamp(k); if (k >= 1) this.whole(); }
  play(n, { fade = 0.12, speed = 1, once = false, at = 0 } = {}) {
    const a = this.acts[n]; if (!a) throw new Error('animación ' + n); a.timeScale = speed; if (this.cur === a && !once) return a; a.reset(); a.enabled = true; a.setEffectiveWeight(1); a.timeScale = speed; a.time = at; a.setLoop(once ? T.LoopOnce : T.LoopRepeat, Infinity); a.clampWhenFinished = once;
    if (this.cur && this.cur !== a && fade > 0) a.crossFadeFrom(this.cur, fade, false); else if (this.cur && this.cur !== a) this.cur.stop(); a.play(); this.cur = a; this.anim = n; return a;
  }
  stop() { this.mixer.stopAllAction(); this.cur = null; }
  face(n, now) { this.to = FACES[n]; this.mood = n; if (now) this.f = FACES[n].slice(); }
  aura(color, k) { this.U.uAura.value.copy(lin(color)); this.auraTo = k; }
  hand(S, out, ahead = 0.14) { const b = this.bones['hand' + S]; b.updateWorldMatrix(true, false); return out.set(0, ahead, 0).applyMatrix4(b.matrixWorld); }
  headPos(out, up = 0.24) { const b = this.bones.head; b.updateWorldMatrix(true, false); return out.set(0, up, 0).applyMatrix4(b.matrixWorld); }
  update(dt) {
    if (!this.root.visible) return; this.time += dt; this.mixer.update(dt); const U = this.U, f = this.f, k = 1 - Math.exp(-20 * dt); for (let i = 0; i < 8; i++) f[i] += (this.to[i] - f[i]) * k;
    this.blink -= dt; if (this.blink < -0.12) this.blink = rand(1.5, 4); U.uF1.value.set(this.blink < 0 ? 0.06 : f[0], f[1], f[2], f[3]); U.uF2.value.set(f[4], f[5], f[6], f[7]); U.uTime.value = this.time; U.uFlash.value *= Math.exp(-9 * dt); U.uAuraK.value += ((this.auraTo ?? 0) - U.uAuraK.value) * (1 - Math.exp(-7 * dt)); if (this.broken && !this.hold) U.uT.value += dt;
  }
}

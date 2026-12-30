// Mundo exterior: cielo, sol, montañas, bosque, nubes y césped con viento (modelos de blender/mundo.py).
import * as T from '../vendor/three.bundle.js';
import { rand, lerp } from './util.js';
/** Eje del combate: del protagonista (origen) hacia el atacante. Por ahí sale también el pasillo de 1 km. */
export const A0 = 58 * Math.PI / 180, AXIS = new T.Vector3(-Math.sin(A0), 0, Math.cos(A0)), SIDE = new T.Vector3(Math.cos(A0), 0, Math.sin(A0)), FACE = Math.atan2(AXIS.x, AXIS.z);
const SUN = new T.Vector3(0.62, 0.62, 0.55).normalize();
const DAY = { sun: new T.Color('#fff0d2'), hemi: new T.Color('#bfe0ff'), fog: new T.Color('#b5d6f2') }, NIGHT = { sun: new T.Color('#ff8a5a'), hemi: new T.Color('#c0525a'), fog: new T.Color('#4a1a1c') };
const NOISE = `float h2(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float vn2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h2(i), h2(i+vec2(1,0)), f.x), mix(h2(i+vec2(0,1)), h2(i+vec2(1,1)), f.x), f.y); }`;

export class World {
  constructor(gltf, places, grassTex, scene, renderer) {
    this.scene = scene; this.t = 0; this.U = { uTime: { value: 0 }, uWave: { value: new T.Vector4(0, 0, 0, 0) } }; this.nature = []; const add = (...o) => { this.nature.push(...o); scene.add(...o); }, M = {}; gltf.scene.traverse((o) => { if (o.isMesh) M[o.name] = o.geometry; });
    // cielo
    this.sky = new T.Mesh(new T.SphereGeometry(2100, 32, 20), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, uniforms: (this.K = { sun: { value: SUN }, uT: this.U.uTime, st: { value: 0 }, hole: { value: 0 }, vd: { value: AXIS.clone().setY(0.55).normalize() } }),
      vertexShader: 'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec3 d; uniform vec3 sun, vd; uniform float uT, st, hole; ${NOISE} void main(){ vec3 n = normalize(d); float h = max(n.y, 0.); vec3 c = mix(vec3(.72,.88,.98), vec3(.24,.56,.95), smoothstep(0., .34, h)); c = mix(c, vec3(.07,.27,.74), smoothstep(.25, .95, h));
        float s = max(dot(n, sun), 0.); c += vec3(1.,.85,.55) * (pow(s, 6.) * .16 + pow(s, 60.) * .5 + smoothstep(.9994, .9998, s) * 8.);
        if (st > .003) { vec2 q = n.xz / (h + .22) - vd.xz / (vd.y + .22); float r = length(q), a = 2.6 / (r + .45) + uT * .35; q = mat2(cos(a), sin(a), -sin(a), cos(a)) * q;   // tormenta: remolino de nubes encendidas sobre el combate
          float f = vn2(q * 2.1 + uT * .12) * .5 + vn2(q * 4.7 - uT * .2) * .3 + vn2(q * 10.) * .2, glow = exp(-r * 2.6); vec3 k = mix(vec3(.030, .012, .022), vec3(.155, .036, .036), smoothstep(.32, .75, f)); k += vec3(1.7, .18, .03) * smoothstep(.44, .30, f) * (glow * .9 + .13) + vec3(2.0, .55, .10) * glow * glow * .22; k += vec3(.30, .05, .02) * smoothstep(.30, .0, h);
          float o = smoothstep(hole, hole + .5, r + (f - .5) * .8 * step(.001, hole)); c = mix(c, k, st * (hole > 0. ? o : 1.)); } gl_FragColor = vec4(c, 1.); }` })); this.sky.frustumCulled = false; add(this.sky);
    const pm = new T.PMREMGenerator(renderer), es = new T.Scene(); es.add(this.sky.clone()); const gr = new T.Mesh(new T.CircleGeometry(2000, 24), new T.MeshBasicMaterial({ color: '#5d9440' })); gr.rotation.x = -Math.PI / 2; gr.position.y = -8; es.add(gr); scene.environment = pm.fromScene(es, 0, 1, 4000).texture; scene.environmentIntensity = 0.55; pm.dispose();
    scene.fog = new T.Fog('#b5d6f2', 260, 3000);
    this.sun = new T.DirectionalLight('#fff0d2', 3.3); this.sun.position.copy(SUN).multiplyScalar(30); this.sun.castShadow = true; const c = this.sun.shadow.camera; c.left = c.bottom = -8; c.right = c.top = 8; c.near = 5; c.far = 60; this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.025; this.sun.shadow.radius = 3; scene.add(this.sun, this.sun.target);
    this.hemi = new T.HemisphereLight('#bfe0ff', '#7fae55', 1.0); scene.add(this.hemi);
    // terreno: color por vértice + detalle de césped cerca + facetas en la roca
    grassTex.wrapS = grassTex.wrapT = T.RepeatWrapping; grassTex.colorSpace = T.SRGBColorSpace; grassTex.anisotropy = 4;
    const tm = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }); tm.onBeforeCompile = (s) => {
      s.uniforms.gt = { value: grassTex }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 wp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nwp = position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 wp; uniform sampler2D gt;' + NOISE)
        .replace('#include <color_fragment>', `#include <color_fragment>
          float nz = vn2(wp.xz * .035) * .6 + vn2(wp.xz * .11 + wp.y * .05) * .4, up = abs(normalize(cross(dFdx(wp), dFdy(wp))).y); vec3 hill = mix(vec3(.045, .19, .045), vec3(.10, .30, .055), nz);   // laderas: bosque, roca y nieve por píxel
          vec3 rk = mix(vec3(.17, .15, .25), vec3(.34, .31, .42), vn2(wp.xz * .06 + wp.y * .08)) * (.8 + .35 * nz); diffuseColor.rgb = mix(diffuseColor.rgb, hill, smoothstep(14., 46., wp.y + 14. * nz)); diffuseColor.rgb = mix(diffuseColor.rgb, rk, smoothstep(.0, .22, (wp.y - 52.) / 130. + (nz - .5) * .55 + (.80 - up) * .7)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.92, .95, 1.), smoothstep(.0, .10, (wp.y - 150.) / 130. + (nz - .5) * .7 + (up - .62) * .8));
          float gk = 1. - smoothstep(24., 60., wp.y); vec3 g1 = texture2D(gt, wp.xz * .34).rgb, g2 = texture2D(gt, wp.zx * .061).rgb; float cd = length(vViewPosition);
          vec3 g = mix(g1 * 2.35, g2 * 2.35, smoothstep(6., 45., cd)); diffuseColor.rgb *= mix(vec3(1.), g, gk * (1. - smoothstep(60., 420., cd) * .8)); diffuseColor.rgb *= 1. + (vn2(wp.xz * .35) - .5) * .22 * gk;
          float wear = smoothstep(2.6, .7, length((wp.xz - vec2(-.45, .28)) * vec2(1., 1.2)) + (vn2(wp.xz * 3.) - .5) * 1.1); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.42, .33, .17) * (.65 + g1 * .9), wear * .42);`)
        .replace('#include <normal_fragment_maps>', 'vec3 fn = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition))); normal = normalize(mix(normal, fn, smoothstep(20., 55., wp.y) * .85));'); };
    this.ground = new T.Mesh(M.terreno, tm); this.ground.receiveShadow = true; this.ground.frustumCulled = false; add(this.ground);
    // bosque: instancias agrupadas por sector para no dibujar lo que queda detrás de la cámara
    const vm = this.windy(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), 0.012), rm = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 }), q = new T.Object3D(), tint = new T.Color();
    for (const [k, list] of Object.entries(places)) {
      if (k === 'nube') continue; const S = {}; for (const p of list) { const r = Math.hypot(p[0], p[2]), key = r < 60 ? 'n' + Math.floor((Math.atan2(p[2], p[0]) + Math.PI) / 6.2832 * 5.99) : 'f' + Math.floor((Math.atan2(p[2], p[0]) + Math.PI) / 6.2832 * 7.99); (S[key] ??= []).push(p); }
      for (const [key, L] of Object.entries(S)) { const m = new T.InstancedMesh(M[k], k.startsWith('roca') ? rm : vm, L.length); L.forEach((p, i) => { q.position.set(p[0], p[1], p[2]); q.rotation.set(0, p[3], 0); q.scale.setScalar(p[4]); q.updateMatrix(); m.setMatrixAt(i, q.matrix); m.setColorAt(i, tint.setHSL(0.24 + ((i * 7) % 5) * 0.012, 0.25, 0.86 + ((i * 3) % 4) * 0.035)); }); m.computeBoundingSphere(); m.castShadow = key[0] === 'n' && L.some((p) => Math.hypot(p[0], p[2]) < 9); m.receiveShadow = false; add(m); }
    }
    const cm = new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, emissive: '#b9cbe8', emissiveIntensity: 0.62, fog: false }); this.cloudMat = cm; this.stTo = 0; this.stR = 1.5; this.opening = 0; this.clouds = places.nube.map((p) => { const m = new T.Mesh(M.nube, cm); m.position.set(p[0], p[1], p[2]); m.rotation.y = p[3]; m.scale.set(p[4] * 1.25, p[4], p[4]); add(m); return m; });
    // césped y flores
    const gm = this.windy(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: T.DoubleSide }), 0.35, true); this.grass = [];
    for (const [k, n, s0, s1] of [['hierba', 3600, 0.55, 1.35], ['flor', 260, 0.8, 1.3]]) {
      const m = new T.InstancedMesh(M[k], gm, n); for (let i = 0; i < n; i++) { let x, z, r; do { r = 0.6 + 21 * Math.random() ** 0.72; const a = Math.random() * 6.2832; x = r * Math.cos(a); z = r * Math.sin(a); } while (z > 7.5 || (k === 'flor' && r < 2.6)); const worn = Math.hypot(x + 0.45, (z - 0.28) * 1.2) < 1.9 ? 0.5 : 1;
        q.position.set(x, -0.01, z); q.rotation.set(0, Math.random() * 6.28, 0); q.scale.setScalar(rand(s0, s1) * worn); q.updateMatrix(); m.setMatrixAt(i, q.matrix); m.setColorAt(i, k === 'flor' ? tint.set(['#ffffff', '#ffd84a', '#ff8ab8', '#b79bff'][i % 4]) : tint.setHSL(0.24 + Math.random() * 0.05, 0.35, rand(0.62, 0.92))); }
      m.frustumCulled = false; m.receiveShadow = true; m.userData.n = n; add(m); this.grass.push(m);
    }
  }
  windy(m, k, tuft) { m.onBeforeCompile = (s) => { Object.assign(s.uniforms, this.U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime; uniform vec4 uWave;').replace('#include <project_vertex>', `
      { vec3 o = (instanceMatrix * vec4(0., 0., 0., 1.)).xyz; float b = ${tuft ? 'position.y' : 'max(position.y, 0.)'}; float w = sin(uTime * 1.9 + o.x * .55 + o.z * .4) * .6 + sin(uTime * 3.7 + o.x * 1.3) * .25; transformed.xz += vec2(w, w * .5) * b * ${k.toFixed(3)};
        ${tuft ? 'vec2 d = o.xz - uWave.xy; float r = length(d); float g = uWave.w * smoothstep(3.2, 0., abs(r - uWave.z)); vec3 dl = (vec4(d.x / max(r, .1), 0., d.y / max(r, .1), 0.) * instanceMatrix).xyz; transformed += dl * g * b * 1.6; transformed.y -= g * b * .55;' : ''} }
      #include <project_vertex>`); }; m.customProgramCacheKey = () => 'w' + k; return m; }
  /** Muestra u oculta el prado (el Puño Solar usa su propio escenario). */
  show(on) { for (const o of this.nature) o.visible = on; if (on) { this.scene.environmentIntensity = 0.55; } }
  /** Tormenta roja del Puño Meteórico: k = 0 día, 1 noche encendida. */
  storm(k, rate = 1.5) { this.stTo = k; this.stR = rate; if (k) this.K.hole.value = 0; }
  weather(dt) {
    const K = this.K; K.st.value += (this.stTo - K.st.value) * (1 - Math.exp(-this.stR * dt)); if (this.stTo === 0 && K.st.value < 0.003) K.st.value = 0; const k = K.st.value; if (this.opening) { K.hole.value += dt * this.opening; if (!k) this.opening = K.hole.value = 0; } if (k === this.stL) return; this.stL = k;
    this.sun.intensity = lerp(3.3, 0.9, k); this.sun.color.copy(DAY.sun).lerp(NIGHT.sun, k); this.hemi.intensity = lerp(1, 0.55, k); this.hemi.color.copy(DAY.hemi).lerp(NIGHT.hemi, k); this.scene.fog.color.copy(DAY.fog).lerp(NIGHT.fog, k); this.scene.fog.near = lerp(260, 30, k); this.scene.fog.far = lerp(3000, 1100, k); this.scene.environmentIntensity = lerp(0.55, 0.12, k); this.cloudMat.emissiveIntensity = lerp(0.62, 0.02, k);
  }
  /** Onda de choque que tumba el césped alrededor de un punto. */
  gust(x, z, power = 1) { this.wave = { x, z, t: 0, p: power }; }
  quality(level) { const k = [1, 1, 0.7, 0.45, 0.25][level]; for (const g of this.grass) g.count = Math.round(g.userData.n * k); }
  update(dt) {
    this.t += dt; this.U.uTime.value = this.t; this.weather(dt); for (const c of this.clouds) { c.position.x += dt * 2.2; if (c.position.x > 700) c.position.x = -700; }
    const w = this.wave; if (w) { w.t += dt; this.U.uWave.value.set(w.x, w.z, w.t * 26, w.p * Math.exp(-w.t * 2.6)); if (w.t > 2) { this.wave = null; this.U.uWave.value.w = 0; } }
  }
}

// Plató: materiales, luces, focos móviles, pantallas, portales, público y trampolín.
import * as T from '../vendor/three.bundle.js';
import { damp, lerp, rand, pick, hex, clamp } from './util.js';

const GOLD = hex('#ffb52e'), PURPLE = hex('#8a3df0'), ORANGE = hex('#ff7a1f'), TEAL = hex('#39d6cf'), WARM = hex('#ffe2b0');
const MATS = {
  teal: ['#1d8a8c', 0.42], tealdark: ['#12636b', 0.5], cream: ['#efdcb8', 0.38], coral: ['#f0593c', 0.42], brass: ['#f0a93a', 0.24, 1], dark: ['#2a2430', 0.45],
  wood: ['#ffffff', 0.38], velvet: ['#d23a30', 0.95], purple: ['#7434cf', 0.46], orange: ['#ff7d26', 0.4], pink: ['#ff5f7f', 0.34], mint: ['#8fd9c4', 0.4], white: ['#f4ead8', 0.45],
};

export class Stage {
  constructor(gltf, tex, scene, mirror, maxAniso) {
    this.scene = scene; this.t = 0; this.dim = 0; this.dimTo = 0; this.excite = 0.15; this.exciteTo = 0.15; this.mood = 'show'; this.nodes = {};
    this.G = { uTime: { value: 0 }, uLamp: { value: 1 }, uChase: { value: 1 }, uGrunge: { value: tex.grunge }, uGold: { value: 1 }, uPurple: { value: 1 } };
    this.moodColor = [WARM.clone(), TEAL.clone()]; this.mats = {}; this.mirror = mirror;
    for (const k of ['grunge', 'wood']) { tex[k].wrapS = tex[k].wrapT = T.RepeatWrapping; }
    for (const k of ['wood', 'floor', 'platform']) { tex[k].colorSpace = T.SRGBColorSpace; tex[k].anisotropy = maxAniso; }
    gltf.scene.updateMatrixWorld(true);
    const seats = [], lamps = [], fans = [];
    gltf.scene.traverse((o) => {
      if (o.name.startsWith('seat_')) seats.push(o.matrixWorld.clone());
      else if (o.name.startsWith('light_')) lamps.push(new T.Vector3().setFromMatrixPosition(o.matrixWorld));
      if (o.isMesh) o.material = this.material(o.material.name, tex);
    });
    for (const o of [...gltf.scene.children]) this.nodes[o.name] = o;
    for (const n of ['fan_0', 'fan_1', 'fan_2']) { fans.push(this.nodes[n]); gltf.scene.remove(this.nodes[n]); }
    for (const n of ['lamp_yoke', 'lamp_head', 'glove', 'spring', 'fx_star']) gltf.scene.remove(this.nodes[n]);
    gltf.scene.traverse((o) => { if (o.isMesh) { o.receiveShadow = true; o.matrixAutoUpdate = true; } });
    scene.add(gltf.scene);
    // suelo
    const fm = new T.MeshStandardMaterial({ map: tex.floor, roughness: 0.3, metalness: 0 });
    this.FU = { uRefl: { value: mirror.rt.texture }, uRM: { value: mirror.matrix }, uRK: { value: 1 } };
    fm.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.FU, this.G);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform mat4 uRM; varying vec4 vR; varying vec3 vW;').replace('#include <project_vertex>', '#include <project_vertex>\nvec4 wp_ = modelMatrix * vec4(position, 1.); vW = wp_.xyz; vR = uRM * wp_;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uRefl, uGrunge; uniform float uRK; varying vec4 vR; varying vec3 vW;')
        .replace('#include <roughnessmap_fragment>', 'float gr = texture2D(uGrunge, vW.xz * .23).g; float roughnessFactor = roughness + (gr - .5) * .5;')
        .replace('#include <opaque_fragment>', `{ vec2 q = vR.xy / vR.w; vec3 V = normalize(vViewPosition); float fr = .10 + .62 * pow(1. - clamp(dot(normal, V), 0., 1.), 3.);
          float lod = 1.6 + gr * 1.6; vec3 rf = min((textureLod(uRefl, q, lod).rgb + textureLod(uRefl, q + vec2(.004, 0.), lod).rgb + textureLod(uRefl, q - vec2(.004, 0.), lod).rgb) / 3., vec3(3.)); outgoingLight = mix(outgoingLight, outgoingLight * .55 + rf, fr * uRK); }
          #include <opaque_fragment>`);
    };
    const floor = new T.Mesh(new T.PlaneGeometry(28, 28), fm); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor); this.floor = floor; mirror.hide.push(floor);
    fm.transparent = false; fm.alphaTest = 0;
    const abyss = new T.Mesh(new T.CircleGeometry(60, 40), new T.MeshBasicMaterial({ color: '#07282d' })); abyss.rotation.x = -Math.PI / 2; abyss.position.y = -0.9; scene.add(abyss); mirror.hide.push(abyss);
    this.nodes.tramp_bed.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); o.material.side = T.DoubleSide; patchSurface(o.material, this.G, 'n'); } });
    this.buildLights(scene); this.buildBeams(lamps); this.buildCrowd(seats, fans); this.buildScreens();
    this.doorsTo = 0; this.doors = 0; this.tongueTo = 0; this.tongue = 0; this.btn = { good: 0, bad: 0 }; this.bed = 0; this.bedV = 0; this.lid = 0.45; this.lidTo = 0.45; this.portalKick = { good: 0, bad: 0 };
    this.eyeAt = new T.Vector3(0, 1.5, 3); this.eyesHome = ['bad_eyeL', 'bad_eyeR'].map((n) => this.nodes[n].quaternion.clone()); this.lidHome = ['bad_lidL', 'bad_lidR'].map((n) => this.nodes[n].quaternion.clone());
    this.doorHome = ['good_doorL', 'good_doorR'].map((n) => this.nodes[n].quaternion.clone());
  }

  material(name, tex) {
    const k = name.replace(/^s_/, ''); if (this.mats[k]) return this.mats[k]; const G = this.G; let m;
    if (k === 'lamp' || k.startsWith('led')) {
      const col = { lamp: WARM, ledgold: GOLD, ledpurple: PURPLE.clone().lerp(ORANGE, 0.15), ledteal: TEAL }[k], who = { ledgold: 'uGold', ledpurple: 'uPurple' }[k];
      m = new T.ShaderMaterial({
        uniforms: { ...G, uC: { value: col.clone() }, uK: who ? G[who] : { value: 1 } },
        vertexShader: 'varying vec2 vU; varying vec3 vN, vV; void main(){ vU = uv; vec4 p = modelViewMatrix * vec4(position, 1.); vN = normalize(normalMatrix * normal); vV = -p.xyz; gl_Position = projectionMatrix * p; }',
        fragmentShader: `uniform vec3 uC; uniform float uTime, uLamp, uChase, uK; varying vec2 vU; varying vec3 vN, vV;
          void main(){ float f = clamp(dot(normalize(vN), normalize(vV)), 0., 1.); float w = ${k === 'lamp' ? '.55 + .45 * sin((vU.x * 4. - uTime * 1.2 * uChase) * 6.2832)' : '.72 + .28 * sin((vU.x * 6. - uTime * .5 * uChase) * 6.2832)'};
          gl_FragColor = vec4(mix(uC, vec3(1.), f * f * .35) * (.35 + ${k === 'lamp' ? '1.6' : '1.25'} * w * (.4 + .6 * f)) * uLamp * uK, 1.); }`,
      });
    } else if (k.startsWith('portal_')) {
      const good = k === 'portal_good';
      m = new T.ShaderMaterial({
        side: T.DoubleSide, uniforms: { uTime: G.uTime, uK: { value: 0.5 } }, vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
        fragmentShader: `uniform float uTime, uK; varying vec2 vU; float h(vec2 p){ return fract(sin(dot(p, vec2(12.99, 78.2))) * 43758.5); }
          void main(){ vec2 p = (vU - vec2(.5, .48)) * vec2(1., 1.55); float r = length(p) + 1e-3, a = atan(p.y, p.x); ` + (good
          ? `float ray = .5 + .5 * sin(a * 14. + uTime * .7) * sin(a * 9. - uTime * .5); vec3 c = mix(vec3(1., .47, .06), vec3(1., .82, .38), smoothstep(.75, .05, r)); c += ray * .35 * vec3(1., .75, .3); c += exp(-r * 7.) * vec3(1.4, 1.2, .8);
             vec2 g = vec2(a * 5., 1. / r * .7 + uTime * 1.6); vec2 i = floor(g); float s = step(.90, h(i)) * smoothstep(.45, .0, length(fract(g) - .5)); c += s * 2.; gl_FragColor = vec4(c * uK, 1.); }`
          : `float s = a / 6.2832 * 3. + log(r) * 1.7 + uTime * .55; float b = abs(fract(s) - .5) * 2.; vec3 c = mix(vec3(.16, .02, .42), vec3(.62, .12, 1.), smoothstep(.25, .6, b)); c = mix(c, vec3(1., .33, .03), smoothstep(.70, .86, b)); c += exp(-r * 9.) * vec3(1.5, .7, .25); c *= .75 + .5 * smoothstep(0., .5, r);
             gl_FragColor = vec4(c * uK, 1.); }`),
      });
    } else if (k.startsWith('screen_')) m = this.screenMaterial(k);
    else if (k === 'platform') m = new T.MeshStandardMaterial({ map: tex.platform, roughness: 0.28 });
    else if (k === 'fan') m = new T.MeshStandardMaterial({ roughness: 0.7 });
    else {
      const [c, r, me = 0] = MATS[k]; m = new T.MeshStandardMaterial({ color: hex(c), roughness: r, metalness: me, vertexColors: true }); if (k === 'wood') m.map = tex.wood; if (k === 'velvet') m.side = T.DoubleSide;
      m.envMapIntensity = me ? 1.25 : 1; patchSurface(m, G, k);
    }
    m.name = name; return (this.mats[k] = m);
  }

  buildLights(scene) {
    this.hemi = new T.HemisphereLight('#d8fbff', '#b5643f', 0.55);
    const key = (this.key = new T.DirectionalLight('#ffe9c9', 2.6)); key.position.set(4.5, 12, 9); key.target.position.set(0, 0.5, -1.2); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.03; key.shadow.radius = 5; key.shadow.intensity = 0.85;
    Object.assign(key.shadow.camera, { left: -7, right: 7, top: 8, bottom: -7, near: 1, far: 34 });
    this.rim = new T.DirectionalLight('#7ff0ff', 1.1); this.rim.position.set(-7, 8, -9);
    this.spotP = new T.SpotLight('#fff0d0', 0, 26, 0.30, 0.6, 1.2); this.spotP.position.set(-2.2, 12, 6); this.spotP.target.position.set(0, 0.6, 0);
    this.spotJ = new T.SpotLight('#fff0d0', 0, 30, 0.26, 0.7, 1.2); this.spotJ.position.set(2, 11.8, 5.5); this.spotJ.target.position.set(0, 6, -6.4);
    this.pG = new T.PointLight(GOLD, 6, 9, 1.6); this.pG.position.set(-2.85, 1.9, -2.3); this.pB = new T.PointLight(PURPLE, 6, 9, 1.6); this.pB.position.set(2.85, 1.9, -2.3);
    scene.add(this.hemi, key, key.target, this.rim, this.spotP, this.spotP.target, this.spotJ, this.spotJ.target, this.pG, this.pB);
    this.follow = new T.Vector3(0, 0.6, 0);
  }

  buildBeams(lamps) {
    const n = lamps.length; this.lampPos = lamps; this.beamDir = lamps.map(() => new T.Vector3(0, -1, 0)); this.beamAim = lamps.map(() => new T.Vector3());
    const L = 15, g = new T.CylinderGeometry(0.17, 1.35, L, 28, 1, true); g.translate(0, -L / 2, 0);
    this.beamU = { uK: { value: 0.3 } };
    const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: this.beamU,
      vertexShader: 'varying vec3 vN, vV, vC; varying float vY; void main(){ vec4 p = modelViewMatrix * instanceMatrix * vec4(position, 1.); vN = normalize(normalMatrix * mat3(instanceMatrix) * normal); vV = normalize(-p.xyz); vC = instanceColor; vY = -position.y / 15.; gl_Position = projectionMatrix * p; }',
      fragmentShader: 'uniform float uK; varying vec3 vN, vV, vC; varying float vY; void main(){ float e = pow(abs(dot(normalize(vN), normalize(vV))), 2.2); float a = e * pow(clamp(1. - vY, 0., 1.), 1.7) * uK; gl_FragColor = vec4(vC * a, 1.); }' });
    this.beams = new T.InstancedMesh(g, m, n); this.beams.instanceColor = new T.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3); this.beams.frustumCulled = false; this.beams.renderOrder = 5; this.scene.add(this.beams); this.mirror.hide.push(this.beams);
    this.inst = [];
    for (const nm of ['lamp_yoke', 'lamp_head']) this.nodes[nm].traverse((o) => { if (o.isMesh) { const im = new T.InstancedMesh(o.geometry, o.material, n); im.userData.head = nm === 'lamp_head'; im.frustumCulled = false; this.inst.push(im); this.scene.add(im); this.mirror.hide.push(im); lamps.forEach((p, i) => im.setMatrixAt(i, _m.makeTranslation(p.x, p.y, p.z))); } });
  }

  buildCrowd(seats, fans) {
    const tops = ['#ff6b4a', '#ffc93c', '#19a5a0', '#f4f0e4', '#4f7fe0', '#ff8fae', '#8ccf4d', '#7a5bd0'], sk = ['#ffd9b8', '#e8ad80', '#c98253', '#8a5032'], hr = ['#2a1c18', '#6a3d22', '#d99a3c', '#e0522f', '#1f8f8a', '#efe3cf'];
    this.crowdU = { uTime: this.G.uTime, uEx: { value: 0.2 }, uLaugh: { value: 0 } }; this.crowds = [];
    const m = new T.MeshStandardMaterial({ roughness: 0.75 });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.crowdU);
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
        attribute vec2 uv1; attribute vec3 iTop, iSkin, iHair; attribute float iPh; uniform float uTime, uEx, uLaugh; varying vec3 vCol;`)
        .replace('#include <begin_vertex>', `vec3 transformed = position; int rg = int(uv1.x * 16.);
          vCol = rg == 0 ? iSkin : rg == 1 ? iTop : rg == 2 ? iHair : rg == 3 ? vec3(.02) : rg == 4 ? iTop.gbr : vec3(.25, .03, .04); vCol *= .35 + .65 * uv1.y;
          float t = uTime * (2.2 + uEx * 6.5) + iPh * 6.2832, up = smoothstep(.22, .40, abs(position.x)) * step(position.y, 1.2) * smoothstep(.34, .5, position.y);
          transformed.y += up * uEx * (.42 + .16 * sin(t * 1.3 + sign(position.x))); transformed.x += up * sign(position.x) * uEx * .06 * sin(t);
          transformed.y += abs(sin(t)) * (.02 + .24 * uEx) + uLaugh * .035 * sin(uTime * 26. + iPh * 9.); transformed.x += sin(t * .5) * .05 * position.y; transformed.y += rg == 5 ? (position.y - .65) * uEx * 1.2 : 0.;`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vCol;').replace('#include <color_fragment>', 'diffuseColor.rgb = vCol;');
    };
    fans.forEach((f, k) => {
      const list = seats.filter((_, i) => (i * 7 + (i >> 2)) % 3 === k), src = f.isMesh ? f : f.children[0], g = src.geometry.clone(), im = new T.InstancedMesh(g, m, list.length);
      const put = (nm, arr) => { const a = new Float32Array(list.length * 3); list.forEach((_, i) => hex(pick(arr)).toArray(a, i * 3)); g.setAttribute(nm, new T.InstancedBufferAttribute(a, 3)); };
      put('iTop', tops); put('iSkin', sk); put('iHair', hr); g.setAttribute('iPh', new T.InstancedBufferAttribute(new Float32Array(list.map(() => Math.random())), 1));
      list.forEach((mt, i) => im.setMatrixAt(i, _m.copy(mt).scale(_v.setScalar(rand(0.95, 1.12))))); im.frustumCulled = false; this.scene.add(im); this.crowds.push(im);
    });
  }

  screenMaterial(k) {
    const main = k === 'screen_main', c = document.createElement('canvas'); c.width = main ? 768 : 320; c.height = main ? 344 : 504;
    const tx = new T.CanvasTexture(c); tx.colorSpace = T.SRGBColorSpace; tx.generateMipmaps = false; tx.minFilter = T.LinearFilter;
    (this.screens ||= {})[k] = { c, x: c.getContext('2d'), tx };
    return new T.ShaderMaterial({ uniforms: { t: { value: tx }, uTime: this.G.uTime, uK: (this.screenK ||= { value: 1 }), uN: { value: new T.Vector2(c.width / 4, c.height / 4) } },
      vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `uniform sampler2D t; uniform float uTime, uK; uniform vec2 uN; varying vec2 vU;
        void main(){ vec3 c = texture2D(t, vU).rgb; vec2 g = fract(vU * uN) - .5; float w = fwidth(vU.y * uN.y); float d = mix(smoothstep(.62, .30, length(g)) * 1.25, .92, smoothstep(.15, .6, w)); float s = .94 + .06 * sin((vU.y * 6. + uTime * 1.5) * 6.2832);
        gl_FragColor = vec4(c * d * s * uK, 1.); }` });
  }
  buildScreens() { this.showScreen('title'); }
  /** mode: title | name | think | good | bad */
  showScreen(mode, data = {}) {
    this.scr = { mode, data, t: 0, k: 0 }; this.drawScreens();
  }
  drawScreens() {
    const { mode, data, k } = this.scr; const F = 'Bungee, "Arial Black", sans-serif';
    for (const [n, { c, x, tx }] of Object.entries(this.screens)) {
      const W = c.width, H = c.height, main = n === 'screen_main'; x.save(); let a = '#0e5f68', b = '#17898c', ink = '#fff3da', side = n === 'screen_l';
      const good = mode === 'good' || (mode === 'think' && k % 2 === 0), v = mode === 'good' || mode === 'bad' || mode === 'think';
      if (v) [a, b, ink] = good ? ['#e89a12', '#ffc53d', '#5a2600'] : ['#4f1fa8', '#7a35e0', '#ffb057'];
      if (!v && !main) [a, b] = side ? ['#c98310', '#f0aa28'] : ['#4f1fa8', '#7434cf'];
      x.fillStyle = a; x.fillRect(0, 0, W, H); x.fillStyle = b; x.translate(W / 2, H / 2);
      for (let i = 0; i < 14; i++) { x.rotate(Math.PI / 7); x.beginPath(); x.moveTo(0, 0); x.lineTo(W * 1.2, -W * 0.13); x.lineTo(W * 1.2, W * 0.13); x.fill(); }
      x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = ink; x.lineJoin = 'round';
      const txt = (s, y, size, max = W * 0.9, col = ink, st) => { x.font = `${size}px ${F}`; const w = x.measureText(s).width; if (w > max) x.font = `${size * max / w}px ${F}`; if (st) { x.strokeStyle = st; x.lineWidth = size * 0.16; x.strokeText(s, 0, y); } x.fillStyle = col; x.fillText(s, 0, y); };
      if (main) {
        if (mode === 'title') { txt('EL JUEZ', -72, 112, W * 0.86, '#ffcf4a', '#7a2a12'); txt('DECIDE', 62, 124, W * 0.86, '#fff3da', '#7a2a12'); }
        else if (mode === 'name') { txt('Participante n.º ' + data.num, -100, 46, W * 0.8, '#ffcf4a'); txt(data.name, 18, 130, W * 0.88, '#fff3da', '#0a3f47'); }
        else if (mode === 'think') { txt(good ? '¿BUENO?' : '¿MALO?', 0, 160, W * 0.88, '#fff8e6', good ? '#9a4a00' : '#2c0f66'); }
        else txt(mode === 'good' ? '¡BUENO!' : '¡MALO!', 0, 190, W * 0.9, '#fff8e6', good ? '#9a4a00' : '#2c0f66');
      } else if (mode === 'title' || mode === 'name') { txt(side ? 'BUENOS' : 'MALOS', -130, 60, W * 0.8, '#fff8e6'); txt(String((side ? this.score?.good : this.score?.bad) ?? 0), 34, 190, W * 0.84, '#fff8e6', side ? '#9a4a00' : '#2c0f66'); }
      else { x.save(); x.scale(1.45, 1.45); if (mode !== 'think') x.translate(0, 0); thumb(x, good, '#fff8e6', good ? '#9a4a00' : '#2c0f66'); x.restore(); }
      x.restore(); tx.needsUpdate = true;
    }
  }

  setMood(m) {
    this.mood = m; const S = { show: [WARM, TEAL, 0.0, 0.12], think: [TEAL, TEAL, 0.80, 0.0], good: [GOLD, WARM, 0.12, 1.0], bad: [PURPLE, ORANGE, 0.34, 0.35] }[m];
    this.moodTo = [S[0], S[1]]; this.dimTo = S[2]; this.exciteTo = S[3];
  }
  hitBtn(k) { this.btn[k] = 1; }
  bounceBed(v) { this.bedV = -v; }

  update(dt, focus) {
    this.t += dt; const G = this.G, t = this.t; G.uTime.value = t;
    this.dim = damp(this.dim, this.dimTo, this.dimTo > this.dim ? 3.2 : 7, dt); this.excite = damp(this.excite, this.exciteTo, 5, dt); const d = this.dim, day = 1 - d;
    this.crowdU.uEx.value = this.excite; this.crowdU.uLaugh.value = damp(this.crowdU.uLaugh.value, this.laugh ? 1 : 0, 6, dt);
    if (this.moodTo) for (let i = 0; i < 2; i++) this.moodColor[i].lerp(this.moodTo[i], 1 - Math.exp(-5 * dt));
    this.scene.environmentIntensity = lerp(0.50, 0.11, d); this.hemi.intensity = lerp(0.38, 0.10, d); this.key.intensity = lerp(2.05, 0.30, d); this.rim.intensity = lerp(1.1, 0.9, d); this.screenK.value = lerp(1.0, 0.85, d);
    const sp = this.mood === 'show' ? 35 : this.mood === 'think' ? 105 : 85; this.spotP.intensity = damp(this.spotP.intensity, sp, 5, dt); this.spotP.color.copy(this.moodColor[0]).lerp(WARM, this.mood === 'good' ? 0.35 : 0.65);
    this.spotJ.intensity = damp(this.spotJ.intensity, this.mood === 'think' ? 95 : 40, 5, dt); this.spotJ.color.copy(WARM);
    this.follow.lerp(focus, 1 - Math.exp(-8 * dt)); this.spotP.target.position.copy(this.follow);
    G.uLamp.value = lerp(1, 0.32, d); G.uChase.value = 1; 
    const kg = this.portalKick, pulse = 0.5 + 0.5 * Math.sin(t * 9), th = this.mood === 'think';
    G.uGold.value = this.mood === 'good' ? 1.7 : th ? (this.scr.k % 2 === 0 ? 2.0 : 0.35) : 1; G.uPurple.value = this.mood === 'bad' ? 2.0 : th ? (this.scr.k % 2 ? 2.4 : 0.35) : 1.1;
    kg.good = Math.max(0, kg.good - dt * 1.6); kg.bad = Math.max(0, kg.bad - dt * 1.6);
    this.mats.portal_good.uniforms.uK.value = 0.45 + this.doors * 0.35 + kg.good * 0.7; this.mats.portal_bad.uniforms.uK.value = 0.85 + this.tongue * 0.2 + kg.bad * 0.8;
    this.pG.intensity = (4 + this.doors * 14 + kg.good * 18) * (th ? 0.4 : 1); this.pB.intensity = (7 + this.tongue * 9 + kg.bad * 20 + (this.mood === 'bad' ? 8 * pulse : 0)) * (th ? 0.6 : 1);
    // puertas, lengua, ojos del portal
    this.doors = damp(this.doors, this.doorsTo, 4.5, dt); this.tongue = damp(this.tongue, this.tongueTo, 7, dt);
    this.nodes.good_doorL.quaternion.copy(this.doorHome[0]).multiply(_q.setFromAxisAngle(_y, this.doors * -1.95)); this.nodes.good_doorR.quaternion.copy(this.doorHome[1]).multiply(_q.setFromAxisAngle(_y, this.doors * 1.95));
    this.nodes.bad_tongue.scale.set(1, 1 + 0.25 * Math.sin(t * 6) * this.tongue * 0.3, 0.30 + 0.70 * this.tongue);
    this.lid = damp(this.lid, this.lidTo, 9, dt); const bl = (t * 0.37) % 1 < 0.03 ? 1.3 : 0;
    ['bad_eyeL', 'bad_eyeR'].forEach((n, i) => {
      const e = this.nodes[n]; e.getWorldPosition(_v); _v2.copy(this.eyeAt).sub(_v); const yaw = clamp(Math.atan2(_v2.x, _v2.z) + 0.30, -0.6, 0.6), pit = clamp(-Math.atan2(_v2.y, Math.hypot(_v2.x, _v2.z)), -0.5, 0.6);
      e.quaternion.slerp(_q.copy(this.eyesHome[i]).multiply(_q2.setFromEuler(_e.set(pit, yaw, 0, 'YXZ'))), 1 - Math.exp(-9 * dt));
      this.nodes[['bad_lidL', 'bad_lidR'][i]].quaternion.copy(this.lidHome[i]).multiply(_q.setFromEuler(_e.set(-0.55 + (this.lid + bl) * 1.1, 0, (i ? 1 : -1) * 0.28)));
    });
    for (const k of ['good', 'bad']) { this.btn[k] = Math.max(0, this.btn[k] - dt * 1.3); const n = this.nodes['btn_' + k]; n.position.y = (n.userData.y ??= n.position.y) - 0.13 * Math.min(1, this.btn[k] * 1.6); }
    this.bedV += (-this.bed * 420 - this.bedV * 9) * dt; this.bed = clamp(this.bed + this.bedV * dt, -0.34, 0.2); this.nodes.tramp_bed.position.y = 0.44 + this.bed; 
    // focos móviles
    for (let i = 0; i < this.lampPos.length; i++) {
      const p = this.lampPos[i], a = this.beamAim[i], s = i % 2 ? 1 : -1;
      if (th) a.set(i % 3 === 0 ? 0 : Math.sin(t * 1.4 + i) * 0.6, i % 3 === 0 ? 5.6 : 0.4, i % 3 === 0 ? -5.4 : 0); else if (this.mood === 'good') a.set(this.follow.x + Math.sin(t * 2.6 + i * 1.7) * 2.2, 0.2, this.follow.z + Math.cos(t * 2.2 + i) * 1.6);
      else if (this.mood === 'bad') a.set(this.follow.x + Math.sin(t * 5 + i * 2.1) * 1.1, 0.2, this.follow.z + Math.cos(t * 4.4 + i) * 0.9); else a.set(p.x * 0.55 + Math.sin(t * 0.55 + i * 1.3) * 3.2, 0, 1.5 + Math.cos(t * 0.42 + i * 0.9) * 2.6 * s);
      const dir = this.beamDir[i]; dir.lerp(_v.copy(a).sub(p).normalize(), 1 - Math.exp(-4 * dt)).normalize(); _q.setFromUnitVectors(_dn, dir); _m.compose(p, _q, _one); this.beams.setMatrixAt(i, _m);
      for (const im of this.inst) if (im.userData.head) im.setMatrixAt(i, _m); _c.copy(this.moodColor[i % 2]); this.beams.instanceColor.setXYZ(i, _c.r, _c.g, _c.b);
    }
    this.beams.instanceMatrix.needsUpdate = true; this.beams.instanceColor.needsUpdate = true; for (const im of this.inst) if (im.userData.head) im.instanceMatrix.needsUpdate = true;
    this.beamU.uK.value = this.mood === 'think' ? 0.17 : this.mood === 'show' ? 0.15 : 0.24;
    if (this.scr.mode === 'think') { this.scr.t += dt; const step = this.scr.step || 0.16; if (this.scr.t > step) { this.scr.t = 0; this.scr.k++; this.drawScreens(); this.onTick?.(); } }
  }
}

function patchSurface(m, G, k) {
  m.customProgramCacheKey = () => 'surf-' + (k === 'velvet' ? 'v' : 'n');
  m.onBeforeCompile = (s) => {
    s.uniforms.uGrunge = G.uGrunge;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <project_vertex>', '#include <project_vertex>\nvW = (modelMatrix * vec4(position, 1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; uniform sampler2D uGrunge;')
      .replace('#include <roughnessmap_fragment>', 'float gr = texture2D(uGrunge, vW.xy * .31 + vW.z * vec2(.27, .19)).g; float roughnessFactor = clamp(roughness + (gr - .5) * .55, .06, 1.); diffuseColor.rgb *= .90 + .20 * gr;')
      .replace('#include <emissivemap_fragment>', k === 'velvet' ? 'float sh = pow(1. - abs(dot(normal, normalize(vViewPosition))), 2.); totalEmissiveRadiance += diffuseColor.rgb * sh * .35;' : '')
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectSpecular *= vColor.r * vColor.r;');
  };
}
function thumb(x, up, fill, line) {
  x.save(); if (!up) x.scale(1, -1); x.beginPath(); x.moveTo(-62, 60); x.lineTo(-62, -8); x.lineTo(-20, -14); x.quadraticCurveTo(8, -50, 4, -88); x.quadraticCurveTo(34, -96, 36, -56); x.lineTo(30, -20); x.lineTo(66, -20); x.quadraticCurveTo(86, -14, 78, 6); x.quadraticCurveTo(86, 22, 72, 32); x.quadraticCurveTo(76, 50, 58, 56); x.quadraticCurveTo(56, 72, 36, 72); x.lineTo(-20, 72); x.closePath();
  x.lineWidth = 22; x.strokeStyle = line; x.stroke(); x.fillStyle = fill; x.fill(); x.lineWidth = 6; for (const y of [6, 32, 55]) { x.beginPath(); x.moveTo(40, y); x.lineTo(70, y); x.stroke(); } x.beginPath(); x.moveTo(-26, -6); x.lineTo(-26, 66); x.stroke(); x.restore();
}
const _m = new T.Matrix4(), _v = new T.Vector3(), _v2 = new T.Vector3(), _q = new T.Quaternion(), _q2 = new T.Quaternion(), _e = new T.Euler(), _y = new T.Vector3(0, 1, 0), _dn = new T.Vector3(0, -1, 0), _one = new T.Vector3(1, 1, 1), _c = new T.Color();

/** Entorno de reflejos: un pequeño plató de cajas de luz, sin imágenes externas. */
export function studioEnv(renderer) {
  const s = new T.Scene(), box = (c, i, p, sz) => { const m = new T.Mesh(new T.BoxGeometry(...sz), new T.MeshBasicMaterial({ color: hex(c).multiplyScalar(i) })); m.position.set(...p); s.add(m); };
  const room = new T.Mesh(new T.SphereGeometry(20, 32, 16), new T.ShaderMaterial({ side: T.BackSide, vertexShader: 'varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec3 p; void main(){ vec3 c = mix(vec3(.42, .24, .14), vec3(.16, .42, .46), smoothstep(-.35, .25, p.y)); c = mix(c, vec3(.75, .70, .60), smoothstep(.3, 1., p.y)); gl_FragColor = vec4(c, 1.); }' })); s.add(room);
  box('#fff1d8', 9, [0, 13, 5], [9, 0.5, 4]); box('#fff1d8', 6, [9, 7, 7], [0.5, 5, 4]); box('#bff4ff', 4, [-10, 6, 4], [0.5, 6, 4]); box('#ffb347', 5, [-7, 3, -9], [4, 5, 0.5]); box('#a45cff', 5, [7, 3, -9], [4, 5, 0.5]); box('#ffffff', 4, [0, 5, 13], [8, 1.2, 0.5]);
  const g = new T.PMREMGenerator(renderer), rt = g.fromScene(s, 0.03); g.dispose(); return rt.texture;
}

// Render HDR -> bloom ligero -> mapeo de tono, viñeta y destellos. Incluye reflejo planar del suelo.
import * as T from '../vendor/three.bundle.js';

const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const quad = (fs, u) => new T.ShaderMaterial({ vertexShader: VS, fragmentShader: 'varying vec2 vUv; ' + fs, uniforms: u, depthTest: false, depthWrite: false });

export class Post {
  constructor(renderer) {
    this.r = renderer; this.bloomOn = true; this.levels = 4;
    this.cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.mesh = new T.Mesh(new T.PlaneGeometry(2, 2)); this.mesh.frustumCulled = false; this.scene = new T.Scene(); this.scene.add(this.mesh);
    const hf = { type: T.HalfFloatType, depthBuffer: false };
    this.main = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: 4 });
    this.mips = Array.from({ length: this.levels }, () => new T.WebGLRenderTarget(4, 4, hf));
    this.down = quad(`uniform sampler2D t; uniform vec2 px; uniform float th; vec3 ok(vec3 c){ return (c.r >= 0. && c.g >= 0. && c.b >= 0.) ? min(c, vec3(12.)) : vec3(0.); }
      void main(){ vec3 c = vec3(0.); for (int i = 0; i < 4; i++) { vec2 o = vec2(i % 2 == 0 ? -1. : 1., i < 2 ? -1. : 1.) * px; vec3 s = ok(texture2D(t, vUv + o).rgb); c += s * .2; } c += ok(texture2D(t, vUv).rgb) * .2;
        if (th > 0.) { float l = max(c.r, max(c.g, c.b)); c *= smoothstep(th * .75, th * 1.5, l); } gl_FragColor = vec4(c, 1.); }`, { t: { value: null }, px: { value: new T.Vector2() }, th: { value: 0 } });
    this.up = quad(`uniform sampler2D t; uniform vec2 px; uniform float k;
      void main(){ vec3 c = texture2D(t, vUv).rgb * 4.; c += (texture2D(t, vUv + vec2(px.x, 0.)).rgb + texture2D(t, vUv - vec2(px.x, 0.)).rgb + texture2D(t, vUv + vec2(0., px.y)).rgb + texture2D(t, vUv - vec2(0., px.y)).rgb) * 2.;
        c += texture2D(t, vUv + px).rgb + texture2D(t, vUv - px).rgb + texture2D(t, vUv + vec2(px.x, -px.y)).rgb + texture2D(t, vUv + vec2(-px.x, px.y)).rgb; gl_FragColor = vec4(c / 16. * k, 1.); }`, { t: { value: null }, px: { value: new T.Vector2() }, k: { value: 0.85 } });
    this.up.blending = T.AdditiveBlending; this.up.transparent = true;
    this.U = { t: { value: null }, b: { value: null }, bk: { value: 0.5 }, exposure: { value: 1 }, vig: { value: 0.28 }, flash: { value: new T.Vector4(1, 1, 1, 0) }, asp: { value: 1 }, sat: { value: 1.08 }, wipe: { value: 0 } };
    this.out = quad(`uniform sampler2D t, b; uniform float bk, exposure, vig, asp, sat, wipe; uniform vec4 flash;
      vec3 tone(vec3 x){ x *= .82; vec3 a = x * (2.51 * x + .03), d = x * (2.43 * x + .59) + .14; return clamp(a / d, 0., 1.); }
      void main(){ vec3 c = texture2D(t, vUv).rgb + texture2D(b, vUv).rgb * bk; c = tone(c * exposure);
        float l = dot(c, vec3(.2126, .7152, .0722)); c = mix(vec3(l), c, sat);
        vec2 q = (vUv - .5) * vec2(min(asp * 1.4, 1.), 1.); c *= 1. - vig * smoothstep(.25, .85, length(q) * 1.35); c = mix(c, flash.rgb, flash.a);
        if (wipe > 0.) c *= smoothstep(-.01, .01, length((vUv - .5) * vec2(asp, 1.)) - (wipe) * 1.2) * -1. + 1.;
        c = mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c)); gl_FragColor = vec4(c, 1.); }`, this.U);
  }
  setSize(w, h) {
    this.main.setSize(w, h); let a = w, b = h; for (const m of this.mips) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); m.setSize(a, b); }
    this.U.asp.value = w / h;
  }
  pass(mat, target, clear = true) { this.mesh.material = mat; this.r.setRenderTarget(target); const ac = this.r.autoClear; this.r.autoClear = clear; this.r.render(this.scene, this.cam); this.r.autoClear = ac; }
  render(scene, camera) {
    this.r.setRenderTarget(this.main); this.r.render(scene, camera);
    if (this.bloomOn) {
      let src = this.main; const d = this.down.uniforms, u = this.up.uniforms;
      this.mips.forEach((m, i) => { d.t.value = src.texture; d.px.value.set(1 / src.width, 1 / src.height); d.th.value = i ? 0 : 1.45; this.pass(this.down, m); src = m; });
      for (let i = this.mips.length - 1; i > 0; i--) { const s = this.mips[i]; u.t.value = s.texture; u.px.value.set(1 / s.width, 1 / s.height); this.pass(this.up, this.mips[i - 1], false); }
    }
    this.U.t.value = this.main.texture; this.U.b.value = this.mips[0].texture; this.U.bk.value = this.bloomOn ? 0.30 : 0; this.pass(this.out, null);
  }
}

/** Reflejo planar en y=0, a baja resolución y con mipmaps para difuminarlo. */
export class FloorMirror {
  constructor() {
    this.rt = new T.WebGLRenderTarget(256, 512, { type: T.HalfFloatType, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter });
    this.cam = new T.PerspectiveCamera(); this.matrix = new T.Matrix4(); this.on = true; this.hide = [];
    this.bias = new T.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
    this.p = new T.Vector3(); this.t = new T.Vector3(); this.u = new T.Vector3(); this.pl = new T.Plane(); this.q = new T.Vector4(); this.cp = new T.Vector4();
  }
  render(r, scene, camera) {
    const c = this.cam; camera.updateMatrixWorld(); const e = camera.matrixWorld.elements;
    this.p.setFromMatrixPosition(camera.matrixWorld); this.t.set(-e[8], -e[9], -e[10]).add(this.p); this.u.set(e[4], e[5], e[6]);
    c.position.set(this.p.x, -this.p.y, this.p.z); c.up.set(this.u.x, -this.u.y, this.u.z); this.t.y *= -1; c.lookAt(this.t);
    c.projectionMatrix.copy(camera.projectionMatrix); c.projectionMatrixInverse.copy(camera.projectionMatrixInverse); c.updateMatrixWorld();
    c.matrixWorldInverse.copy(c.matrixWorld).invert(); this.matrix.copy(this.bias).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    // plano cercano oblicuo: descarta lo que queda bajo el suelo (y < 0.05)
    const pl = this.pl.setComponents(0, 1, 0, -0.05).applyMatrix4(c.matrixWorldInverse), P = c.projectionMatrix.elements, q = this.q, cp = this.cp.set(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant);
    q.set((Math.sign(cp.x) + P[8]) / P[0], (Math.sign(cp.y) + P[9]) / P[5], -1, (1 + P[10]) / P[14]); cp.multiplyScalar(2 / cp.dot(q)); P[2] = cp.x; P[6] = cp.y; P[10] = cp.z + 1; P[14] = cp.w;
    const v = this.hide.map((o) => o.visible); this.hide.forEach((o) => (o.visible = false));
    const su = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; r.setRenderTarget(this.rt); r.render(scene, c); r.shadowMap.autoUpdate = su;
    this.hide.forEach((o, i) => (o.visible = v[i]));
  }
}

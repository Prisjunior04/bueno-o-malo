// Render HDR -> bloom ligero -> desenfoque de velocidad, líneas de impacto, tinte, mapeo de tono y destellos. También dibuja el recuadro de la carrera.
import * as T from '../vendor/three.bundle.js';

const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const quad = (fs, u) => new T.ShaderMaterial({ vertexShader: VS, fragmentShader: 'varying vec2 vUv; ' + fs, uniforms: u, depthTest: false, depthWrite: false });

export class Post {
  constructor(renderer) {
    this.r = renderer; this.bloomOn = true; this.glowK = 0.3; this.levels = 4;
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
    this.U = { t: { value: null }, b: { value: null }, bk: { value: 0.5 }, exposure: { value: 1 }, vig: { value: 0.28 }, flash: { value: new T.Vector4(1, 1, 1, 0) }, asp: { value: 1 }, sat: { value: 1.12 }, blur: { value: 0 }, lines: { value: 0 }, ctr: { value: new T.Vector2(0.5, 0.5) }, lineC: { value: new T.Color(1, 1, 1) }, grade: { value: new T.Color(1, 1, 1) }, time: { value: 0 }, warp: { value: new T.Vector4(0.5, 0.5, 0, 0) }, ca: { value: 0 }, ink: { value: 0 }, inkC: { value: new T.Color(1, 1, 1) } };
    this.sub = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: 4 });
    this.out = quad(`uniform sampler2D t, b; uniform float bk, exposure, vig, asp, sat, blur, lines, time; uniform vec2 ctr; uniform vec3 lineC, grade; uniform vec4 flash, warp; uniform float ca, ink; uniform vec3 inkC; float h1(float n){ return fract(sin(n * 78.233) * 43758.5453); }
      vec3 tone(vec3 x){ x *= .82; vec3 a = x * (2.51 * x + .03), d = x * (2.43 * x + .59) + .14; return clamp(a / d, 0., 1.); }
      void main(){ vec3 c; vec2 uv = vUv; if (warp.w > .001) { vec2 q = (vUv - warp.xy) * vec2(asp, 1.); float r = length(q), w = r - warp.z; uv -= q / max(r, .001) / vec2(asp, 1.) * warp.w * exp(-w * w * 90.) * sign(-w + .02); }   // onda que refracta la imagen
        if (blur > .002) { vec2 d = (uv - ctr) * blur; float j = h1(dot(gl_FragCoord.xy, vec2(.0671, .1183))); c = vec3(0.); for (int i = 0; i < 9; i++) c += min(texture2D(t, uv - d * (float(i) + j) / 9.).rgb, vec3(6.)); c /= 9.; } else c = texture2D(t, uv).rgb; if (ca > .0005) { vec2 o = (vUv - .5) * ca; c.r = mix(c.r, min(texture2D(t, uv + o).r, 6.), .85); c.b = mix(c.b, min(texture2D(t, uv - o).b, 6.), .85); }
        c += texture2D(b, vUv).rgb * bk; c *= grade;
        if (lines > .002) { vec2 q = (vUv - ctr) * vec2(asp, 1.); float r = length(q), a = atan(q.y, q.x) * 28.65, s = floor(time * 18.), n = h1(floor(a) + s * 7.), e = abs(fract(a) - .5); float l = step(.62, n) * smoothstep(.5 * h1(n + 3.), 0., e) * smoothstep(.16 + .22 * h1(n + 1.), .62, r); c = mix(c, lineC * 2.4, l * lines); }
        if (ink > .5) { float y = dot(c, vec3(.3, .55, .15)); c = mix(vec3(.004), inkC, smoothstep(.27, .34, y)); }   // fotograma de impacto a dos tintas
        c = tone(c * exposure);
        float l = dot(c, vec3(.2126, .7152, .0722)); c = mix(vec3(l), c, sat);
        vec2 q = (vUv - .5) * vec2(min(asp * 1.4, 1.), 1.); c *= 1. - vig * smoothstep(.25, .85, length(q) * 1.35); c = mix(c, flash.rgb, flash.a);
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
    this.U.t.value = this.main.texture; this.U.b.value = this.mips[0].texture; this.U.bk.value = this.bloomOn ? this.glowK : 0; this.pass(this.out, null);
  }
  /** Segunda vista en un recuadro. rect en píxeles CSS desde arriba a la izquierda. */
  inset(scene, camera, { x, y, w, h }, H) {
    const r = this.r, pr = r.getPixelRatio(), W2 = Math.max(2, Math.round(w * pr * 0.9)), H2 = Math.max(2, Math.round(h * pr * 0.9)), U = this.U; if (this.sub.width !== W2 || this.sub.height !== H2) this.sub.setSize(W2, H2);
    const keep = [U.blur.value, U.lines.value, U.flash.value.w, U.vig.value, U.asp.value, U.ctr.value.clone()], wk = U.warp.value.w, su = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; r.setRenderTarget(this.sub); r.render(scene, camera); r.shadowMap.autoUpdate = su;
    U.t.value = this.sub.texture; U.b.value = this.mips[0].texture; U.bk.value = 0; U.warp.value.w = 0; U.blur.value = 0.05; U.lines.value = 0.35; U.flash.value.w = 0; U.vig.value = 0; U.asp.value = w / h; U.ctr.value.set(0.5, 0.5); r.setRenderTarget(null); r.setViewport(x, H - y - h, w, h); r.setScissor(x, H - y - h, w, h); r.setScissorTest(true); this.mesh.material = this.out; r.render(this.scene, this.cam); r.setScissorTest(false); r.setViewport(0, 0, r.domElement.width / pr, r.domElement.height / pr);
    [U.blur.value, U.lines.value, U.flash.value.w, U.vig.value, U.asp.value] = keep; U.ctr.value.copy(keep[5]); U.warp.value.w = wk;
  }
}

// Efectos sintetizados con Web Audio y los dos temas de los regalos (música original, sin licencias de terceros).
export class Sound {
  constructor() { this.on = true; this.ctx = null; this.musicOn = false; try { this.mix = !!localStorage.getItem('bom-mezcla'); } catch { this.mix = false; } }
  /** «Sonido para LIVE»: se mezcla con la app que transmite en vez de pedir el audio en exclusiva. En iPhone, así manda el interruptor de silencio. */
  setMix(v) { this.mix = v; try { localStorage.setItem('bom-mezcla', v ? '1' : ''); } catch { /* sin almacenamiento */ } if (this.ctx) this.rebuild(); }
  /** Debe llamarse desde un toque del usuario (requisito de Safari). */
  unlock() {
    if (!this.ctx) {
      const C = window.AudioContext || window.webkitAudioContext; if (!C) return; try { if (navigator.audioSession) navigator.audioSession.type = this.mix ? 'ambient' : 'playback'; } catch { /* no disponible */ }
      const c = (this.ctx = new C()); this.master = c.createGain(); this.master.gain.value = this.on ? 0.85 : 0; const k = c.createDynamicsCompressor(); k.threshold.value = -14; k.ratio.value = 5; this.master.connect(k).connect(c.destination);
      this.mus = c.createGain(); this.mus.gain.value = 0.22; this.mus.connect(this.master); this.ear = c.createAnalyser(); this.ear.fftSize = 2048; k.connect(this.ear); this.sfx = c.createGain(); this.sfx.connect(this.master); this.crowdBus = c.createGain(); this.crowdBus.gain.value = 0.8; this.crowdBus.connect(this.master);
      const n = c.sampleRate * 2, b = (this.noiseB = c.createBuffer(1, n, c.sampleRate)), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
      this.next = c.currentTime + 0.1; this.step = 0; this.musicOn = true; this.mute = this.lost = 0; this.seen = -1; c.onstatechange = () => { if (this.ctx === c && c.state !== 'running') this.revive(); }; this.guard ??= setInterval(() => this.check(), 1000); for (const [n, b] of Object.entries(this.songs ?? {})) if (b instanceof ArrayBuffer) c.decodeAudioData(b.slice(0)).then((x) => (this.songs[n] = x)).catch(() => {});
    }
    if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
  }
  /** El sonido debería estar sonando: hay contexto, no está silenciado, ni en pausa, ni la página oculta. */
  get due() { return !!this.ctx && this.on && this.want !== false && !document.hidden; }
  revive() { if (this.due && this.ctx.state !== 'running') this.ctx.resume().catch(() => {}); }
  /** Vigilante, una vez por segundo: una llamada u otra app pueden cortar el audio, o dejarlo «en marcha» pero mudo. */
  check() {
    if (!this.due) { this.mute = this.lost = 0; this.alert(false); return; } const c = this.ctx;
    if (c.state !== 'running') { this.revive(); if (++this.lost % 5 === 0) this.rebuild(); else if (this.lost > 2) this.alert(true); return; }
    this.lost = 0; this.alert(false); const d = (this.earD ??= new Float32Array(2048)); this.ear.getFloatTimeDomainData(d); let peak = 0; for (const x of d) if (!(Math.abs(x) <= peak)) peak = Math.abs(x);   // NaN también se detecta
    const dead = c.currentTime === this.seen || !(peak > 1e-6); this.seen = c.currentTime; this.mute = dead ? this.mute + 1 : 0; if (this.mute >= 5) this.rebuild();
  }
  /** Motor de audio nuevo, conservando los temas ya cargados. */
  rebuild() { const c = this.ctx, lost = this.lost; this.ctx = this.cur = null; if (c) { c.onstatechange = null; c.close().catch(() => {}); } this.unlock(); this.lost = lost; }
  alert(v) { if (v !== !!this.warned) { this.warned = v; this.onalert?.(v); } }
  setOn(v) { this.on = v; if (this.ctx) this.master.gain.setTargetAtTime(v ? 0.85 : 0, this.ctx.currentTime, 0.03); }
  get ok() { return this.ctx && this.ctx.state === 'running'; }
  tone(f0, f1, dur, { type = 'sine', g = 0.3, at = 0, a = 0.005, bus = this.sfx, vib = 0, q = 0 } = {}) {
    const c = this.ctx, t = c.currentTime + at, o = c.createOscillator(), v = c.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(g, t + a); v.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    if (vib) { const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = q || 7; lg.gain.value = vib; l.connect(lg).connect(o.frequency); l.start(t); l.stop(t + dur); } o.connect(v).connect(bus); o.start(t); o.stop(t + dur + 0.02);
  }
  noise(dur, { f = 1200, f1 = f, q = 1, type = 'bandpass', g = 0.3, at = 0, a = 0.004, bus = this.sfx, hold = 0 } = {}) {
    const c = this.ctx, t = c.currentTime + at, s = c.createBufferSource(), b = c.createBiquadFilter(), v = c.createGain(); s.buffer = this.noiseB; s.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(f1, t + dur); v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(g, t + a); if (hold) v.gain.setValueAtTime(g, t + a + hold); v.gain.exponentialRampToValueAtTime(0.0008, t + dur); s.connect(b).connect(v).connect(bus); s.start(t, Math.random()); s.stop(t + dur + 0.02);
  }
  play(n, ...a) { if (this.ok && this.on) this['s_' + n]?.(...a); }
  s_step(k = 1) { this.noise(0.06, { f: 300, g: 0.10 * k, q: 1.2 }); if (k > 1.5) this.tone(95, 45, 0.14, { g: 0.22 }); }
  s_whoosh(k = 1, at = 0) { this.noise(0.22, { f: 350, f1: 2600, g: 0.22 * k, q: 1.1, a: 0.09, at: Math.max(0, at) }); }
  s_punch(k = 1) { this.tone(190, 42, 0.17 + 0.08 * k, { g: 0.75 * k + 0.2, a: 0.001 }); this.noise(0.05, { f: 2300, f1: 700, g: 0.55, q: 0.6, a: 0.001 }); this.noise(0.13, { f: 480, f1: 160, g: 0.5 * k, q: 0.8, a: 0.001 }); }
  s_rapid(n) { const p = 1 + (n % 5) * 0.07; this.tone(230 * p, 70, 0.07, { g: 0.42, a: 0.001 }); this.noise(0.045, { f: 1700 * p, f1: 600, g: 0.34, q: 0.7, a: 0.001 }); }
  s_heart() { for (const t of [0, 0.16]) this.tone(62, 38, 0.2, { g: 0.7, at: t }); }
  s_charge(d = 1.2) { this.tone(70, 420, d, { type: 'sawtooth', g: 0.10, a: d * 0.7, vib: 9, q: 13 }); this.tone(140, 1250, d, { type: 'triangle', g: 0.12, a: d * 0.8 }); this.noise(d, { f: 300, f1: 4200, g: 0.16, q: 1.4, a: d * 0.85 }); }
  s_rocket(d = 2) { this.noise(d, { f: 140, f1: 1900, g: 0.55, q: 0.7, a: d * 0.8 }); this.tone(48, 170, d, { type: 'sawtooth', g: 0.16, a: d * 0.8, vib: 6, q: 21 }); }
  s_giant() { this.tone(60, 34, 0.9, { type: 'sawtooth', g: 0.30, a: 0.04, vib: 5, q: 17 }); this.noise(0.8, { f: 500, f1: 2200, g: 0.35, q: 0.8, a: 0.5 }); this.tone(220, 880, 0.7, { type: 'square', g: 0.05, a: 0.4 }); }
  s_boom(k = 1) { this.tone(140, 24, 1.5 * k, { g: 1.1 * k, a: 0.001 }); this.tone(70, 20, 1.9 * k, { type: 'triangle', g: 0.6 * k, a: 0.002 }); this.noise(1.7 * k, { f: 1500, f1: 60, g: 0.95 * k, q: 0.35, type: 'lowpass', a: 0.002 }); this.noise(0.12, { f: 3800, g: 0.7, q: 0.5, a: 0.001 }); for (let i = 0; i < 12; i++) this.noise(0.05, { f: 700 + Math.random() * 1800, g: 0.14, q: 2, at: 0.25 + Math.random() * 1.0 }); }
  s_sun() { this.s_boom(1.05); [392, 587, 784, 1175].forEach((f, i) => this.tone(f, f * 1.02, 1.8, { type: 'triangle', g: 0.10, a: 0.01 + i * 0.02 })); this.noise(1.6, { f: 5200, f1: 900, g: 0.25, q: 0.6, a: 0.01 }); }
  s_sun_on() { this.tone(180, 720, 0.4, { type: 'sawtooth', g: 0.12, a: 0.3 }); this.noise(0.45, { f: 900, f1: 6000, g: 0.3, q: 0.8, a: 0.3 }); }
  s_crack() { for (let i = 0; i < 9; i++) this.noise(0.04, { f: 1800 + Math.random() * 3000, g: 0.4, q: 3, a: 0.001, at: i * 0.04 + Math.random() * 0.02 }); }
  s_appear() { [523, 784, 1047, 1568].forEach((f, i) => this.tone(f, f, 0.5, { g: 0.08, at: i * 0.05, type: 'triangle' })); this.noise(0.4, { f: 700, f1: 5000, g: 0.14, q: 1, a: 0.15 }); }
  s_click(n = 1) { const f = 330 * 2 ** ((n % 13) / 12); this.tone(f, f, 0.10, { type: 'triangle', g: 0.13 }); this.noise(0.03, { f: 1900, g: 0.16, q: 2, a: 0.001 }); }
  s_whole() { [523, 659, 784, 1047, 1319].forEach((f) => this.tone(f, f, 0.8, { type: 'triangle', g: 0.09 })); this.tone(110, 55, 0.4, { g: 0.5 }); }
  s_roar() { this.tone(150, 82, 0.75, { type: 'sawtooth', g: 0.26, a: 0.06, vib: 24, q: 31 }); this.noise(0.7, { f: 620, f1: 380, g: 0.26, q: 1.3, a: 0.06 }); }
  s_cheer() { [[523, 0], [659, 0.09], [784, 0.18], [1047, 0.30]].forEach(([f, t]) => { for (const [m, g, ty] of [[1, 0.10, 'sawtooth'], [0.5, 0.11, 'triangle']]) this.tone(f * m, f * m, 0.24, { type: ty, g, at: t, a: 0.01 }); }); }
  s_defeat() { [[392, 0], [370, 0.45], [349, 0.9], [262, 1.45]].forEach(([f, t], i) => { for (const [m, ty, g] of [[1, 'sawtooth', 0.10], [0.5, 'triangle', 0.22], [1.5, 'triangle', 0.05]]) this.tone(f * m, f * m * (i === 3 ? 0.97 : 1), i === 3 ? 2.6 : 0.5, { type: ty, g, at: t, a: 0.03 }); }); this.tone(60, 28, 2.8, { g: 0.5, at: 1.45 }); }
  /** Tema propio de un regalo (assets/audio, blender/musica.py): empieza con la animación y su golpe cae en 4,8 s. */
  song(n) { this.stopSong(0.05); if (!this.ok) return; const b = this.songs?.[n]; if (!b) return; if (b instanceof ArrayBuffer) return; const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = b; g.gain.value = 0.95; s.connect(g).connect(this.master); s.start(); this.cur = { s, g }; }
  stopSong(d = 0.6) { const c = this.cur; if (!c) return; this.cur = null; const t = this.ctx.currentTime; c.g.gain.setTargetAtTime(0, t, d / 3); c.s.stop(t + d * 2); }
  duck(v) { if (this.ctx) this.mus.gain.setTargetAtTime(v ? 0.035 : 0.22, this.ctx.currentTime, 0.15); }
  /** Base musical de pelea: bombo, caja, bajo y riff en menor. Se agenda por adelantado. */
  update(running) {
    this.want = running;
    if (!this.ok || !this.on || !running) { if (this.ctx) this.next = this.ctx.currentTime + 0.1; return; } const c = this.ctx, sp = 60 / 128 / 4; if (this.next < c.currentTime - 0.2) this.next = c.currentTime + 0.05;
    while (this.next < c.currentTime + 0.14) {
      const s = this.step % 64, i = s % 16, bar = s >> 4, at = Math.max(0, this.next - c.currentTime), root = [55, 55, 43.65, 49][bar], B = { bus: this.mus, at };
      if (i % 4 === 0 || i === 14) this.tone(135, 40, 0.18, { ...B, g: 0.95 }); if (i === 4 || i === 12) { this.noise(0.15, { ...B, f: 1900, g: 0.5, q: 0.7 }); this.tone(210, 120, 0.09, { ...B, g: 0.3 }); } this.noise(0.03, { ...B, f: 8500, g: i % 4 === 2 ? 0.22 : 0.07, type: 'highpass' });
      if ([0, 2, 3, 6, 8, 10, 11, 14].includes(i)) this.tone(root * (i === 11 ? 1.5 : i === 14 ? 1.782 : 1), root * (i === 11 ? 1.5 : i === 14 ? 1.782 : 1), 0.13, { ...B, type: 'sawtooth', g: 0.38 });
      const mel = [0, null, null, 0, null, null, 3, null, 5, null, 3, null, 7, null, 5, 3][i]; if (mel !== null && bar % 2) this.tone(root * 8 * 2 ** (mel / 12), root * 8 * 2 ** (mel / 12), 0.12, { ...B, type: 'square', g: 0.09 }); if (i === 0) for (const m of [4, 4.757, 6]) this.tone(root * m, root * m, 1.5, { ...B, type: 'triangle', g: 0.10, a: 0.1 }); this.next += sp; this.step++;
    }
  }
}

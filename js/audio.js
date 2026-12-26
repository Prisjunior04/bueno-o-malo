// Sonido 100 % sintetizado con Web Audio (sin archivos ni licencias de terceros).
export class Sound {
  constructor() { this.on = true; this.ctx = null; this.musicOn = false; }
  /** Debe llamarse desde un toque del usuario (requisito de Safari). */
  unlock() {
    if (!this.ctx) {
      const C = window.AudioContext || window.webkitAudioContext; if (!C) return; try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* no disponible */ }
      const c = (this.ctx = new C()); this.master = c.createGain(); this.master.gain.value = this.on ? 0.85 : 0; const k = c.createDynamicsCompressor(); k.threshold.value = -14; k.ratio.value = 5; this.master.connect(k).connect(c.destination);
      this.mus = c.createGain(); this.mus.gain.value = 0.22; this.mus.connect(this.master); this.sfx = c.createGain(); this.sfx.connect(this.master); this.crowdBus = c.createGain(); this.crowdBus.gain.value = 0.8; this.crowdBus.connect(this.master);
      const n = c.sampleRate * 2, b = (this.noiseB = c.createBuffer(1, n, c.sampleRate)), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
      this.next = c.currentTime + 0.1; this.step = 0; this.musicOn = true;
    }
    if (this.ctx.state !== 'running') this.ctx.resume();
  }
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
  s_step() { this.noise(0.05, { f: 420, g: 0.10, q: 1.5 }); }
  s_card() { this.noise(0.16, { f: 700, f1: 3200, g: 0.12, q: 0.8 }); this.tone(520, 780, 0.12, { type: 'triangle', g: 0.12, at: 0.05 }); }
  s_talk() { for (let i = 0; i < 6; i++) { const f = 170 + Math.random() * 190; this.tone(f, f * 1.15, 0.07, { type: 'square', g: 0.06, at: i * 0.085 }); } }
  s_tick(k = 0) { this.tone(k % 2 ? 880 : 1175, k % 2 ? 860 : 1150, 0.05, { type: 'square', g: 0.055 }); }
  s_suspense(d = 3) { const n = Math.floor(d / 0.052); for (let i = 0; i < n; i++) this.noise(0.075, { f: 190 + 40 * (i % 2), g: 0.05 + 0.20 * (i / n) ** 1.6, q: 0.9, at: i * 0.052 }); this.tone(55, 82, d, { type: 'sawtooth', g: 0.05, a: d * 0.5 }); this.tone(220, 440, d, { type: 'triangle', g: 0.055, a: d * 0.8, vib: 6 }); this.tone(233, 466, d, { type: 'triangle', g: 0.045, a: d * 0.8, vib: 6 }); }
  s_whoosh() { this.noise(0.32, { f: 300, f1: 2400, g: 0.20, q: 1.2, a: 0.12 }); }
  s_button(good) { this.tone(150, 45, 0.28, { g: 0.7 }); this.noise(0.09, { f: 1900, g: 0.32, q: 0.7 }); if (!good) { this.tone(98, 92, 0.75, { type: 'sawtooth', g: 0.20, at: 0.04 }); this.tone(104, 97, 0.75, { type: 'sawtooth', g: 0.16, at: 0.04 }); } }
  s_fanfare() { [[523, 0], [659, 0.11], [784, 0.22], [1047, 0.36], [784, 0.56], [1047, 0.68]].forEach(([f, t], i) => { const d = i === 5 ? 0.9 : 0.2; for (const [m, g, ty] of [[1, 0.13, 'sawtooth'], [1.005, 0.10, 'square'], [0.5, 0.12, 'triangle']]) this.tone(f * m, f * m, d, { type: ty, g, at: t, a: 0.012 }); }); }
  s_crown() { [1568, 2093, 2637, 3136].forEach((f, i) => this.tone(f, f, 0.5, { g: 0.09, at: i * 0.05, type: 'triangle' })); }
  s_confetti() { for (const t of [0, 0.09]) { this.noise(0.22, { f: 900, f1: 180, g: 0.5, q: 0.5, at: t }); this.tone(190, 50, 0.16, { g: 0.4, at: t }); } }
  s_cheer(d = 3, g = 1) { for (const [f, q, k] of [[850, 1.6, 0.20], [1350, 2, 0.15], [2400, 1.4, 0.07]]) this.noise(d, { f, f1: f * 0.85, q, g: k * g, a: 0.35, hold: d * 0.45, bus: this.crowdBus }); for (let i = 0; i < 46 * g; i++) this.noise(0.03, { f: 1500 + Math.random() * 1600, q: 2, g: 0.09, at: 0.15 + Math.random() * (d - 0.5), bus: this.crowdBus }); for (let i = 0; i < 4; i++) this.tone(700 + 260 * i, 1500 + 150 * i, 0.38, { g: 0.03, at: 0.3 + Math.random() * d * 0.6, bus: this.crowdBus }); }
  s_laugh(d = 1.8) { for (let v = 0; v < 7; v++) { const f = 190 + Math.random() * 260, t0 = Math.random() * 0.35, n = 5 + Math.floor(Math.random() * 4); for (let i = 0; i < n; i++) this.tone(f * (1.25 - i * 0.05), f * (1 - i * 0.05), 0.11, { type: 'sawtooth', g: 0.028, at: t0 + i * 0.17, bus: this.crowdBus }); } this.noise(d, { f: 800, q: 1.4, g: 0.05, a: 0.2, bus: this.crowdBus }); }
  s_ooh() { for (const f of [196, 247, 294, 330]) this.tone(f, f * 0.8, 1.1, { type: 'triangle', g: 0.06, a: 0.18, bus: this.crowdBus, vib: 4 }); this.noise(1.1, { f: 600, f1: 420, q: 2, g: 0.10, a: 0.2, bus: this.crowdBus }); }
  s_glove() { this.tone(1300, 320, 0.95, { g: 0.13, vib: 18, q: 9 }); }
  s_poc() { this.tone(980, 330, 0.085, { g: 0.85, a: 0.001 }); this.tone(1650, 700, 0.05, { type: 'triangle', g: 0.4, a: 0.001 }); this.noise(0.03, { f: 2600, g: 0.45, q: 0.8, a: 0.001 }); this.tone(120, 60, 0.18, { g: 0.55 }); }
  s_boing(k = 1) { this.tone(110 * k, 440 * k, 0.55, { type: 'triangle', g: 0.36, vib: 55, q: 17 }); this.tone(220 * k, 880 * k, 0.45, { g: 0.12, vib: 80, q: 17 }); }
  s_birds() { for (let i = 0; i < 6; i++) this.tone(2100 + (i % 3) * 320, 2700 + (i % 2) * 350, 0.10, { g: 0.05, at: i * 0.16 }); }
  s_door() { this.tone(262, 523, 0.7, { type: 'triangle', g: 0.10 }); [784, 988, 1175, 1568].forEach((f, i) => this.tone(f, f, 1.0, { g: 0.06, at: 0.12 + i * 0.09, type: 'triangle', a: 0.05 })); }
  s_portal() { this.noise(0.6, { f: 400, f1: 4200, g: 0.20, q: 1, a: 0.2 }); [1047, 1319, 1568, 2093, 2637].forEach((f, i) => this.tone(f, f, 0.6, { g: 0.07, at: i * 0.06, type: 'triangle' })); }
  s_gulp() { this.tone(420, 90, 0.26, { g: 0.45 }); this.tone(130, 260, 0.13, { g: 0.32, at: 0.27 }); this.tone(95, 62, 0.5, { type: 'sawtooth', g: 0.17, at: 0.72, vib: 14, q: 24 }); }
  duck(v) { if (this.ctx) this.mus.gain.setTargetAtTime(v ? 0.035 : 0.22, this.ctx.currentTime, 0.15); }
  /** Base musical de concurso: bajo, palmas y órgano. Se agenda por adelantado. */
  update(running) {
    if (!this.ok || !this.on || !running) { if (this.ctx) this.next = this.ctx.currentTime + 0.1; return; } const c = this.ctx, sp = 60 / 112 / 4; if (this.next < c.currentTime - 0.2) this.next = c.currentTime + 0.05;
    while (this.next < c.currentTime + 0.14) {
      const s = this.step % 64, i = s % 16, bar = s >> 4, at = Math.max(0, this.next - c.currentTime), root = [130.8, 110, 146.8, 98][bar], B = { bus: this.mus, at };
      if (i % 4 === 0) this.tone(120, 42, 0.16, { ...B, g: 0.8 }); if (i === 4 || i === 12) this.noise(0.12, { ...B, f: 1700, g: 0.42, q: 0.9 }); if (i % 2 === 1 || i % 4 === 2) this.noise(0.03, { ...B, f: 8000, g: i % 4 === 2 ? 0.20 : 0.07, type: 'highpass' });
      const bl = { 0: 1, 3: 1, 6: 1.5, 8: 1, 10: 2, 11: 1.78, 14: 1.5 }[i]; if (bl) this.tone(root / 2 * bl, root / 2 * bl, 0.17, { ...B, type: 'triangle', g: 0.75 }); if ([2, 5, 10, 13].includes(i)) for (const m of [2, bar === 1 ? 2.378 : 2.52, 3]) this.tone(root * m, root * m, 0.13, { ...B, type: 'square', g: 0.08 });
      const mel = [0, 0, 4, 0, 7, 0, 9, 7, 0, 12, 0, 9, 7, 0, 4, 0][i]; if (mel && bar % 2 === 0) this.tone(root * 4 * 2 ** (mel / 12), root * 4 * 2 ** (mel / 12), 0.15, { ...B, type: 'triangle', g: 0.13 }); this.next += sp; this.step++;
    }
  }
}

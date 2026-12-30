// Comentarios ficticios para ensayar sin LIVE. Usuarios inventados: siempre empiezan por «demo_». Nunca inventa regalos.
import { ATTACKS } from '../moves.js';
const USERS = ['lupitarayo', 'tonotrueno', 'ninaburbuja', 'memogalaxia', 'caroturbo', 'betowaffle', 'soficometa', 'pacopixel', 'milamango', 'rulorizo', 'danidinamo', 'cocoboom', 'gusgofre', 'titatornado', 'leolinterna', 'ximenachispa', 'nachonube', 'olgaorbita', 'kikekiwi', 'lunalunares'];
export class DemoSource {
  constructor(keep = 2) { this.keep = keep; this.i = 0; }
  start(turns) { this.stop(); this.turns = turns; this.fn = () => queueMicrotask(() => this.fill()); turns.addEventListener('change', this.fn); this.fill(); }
  fill() { if (!this.turns || this.busy) return; this.busy = true; const M = Object.values(ATTACKS); while (this.turns.comments < this.keep) { const k = this.i++; this.turns.comment({ user: 'demo_' + USERS[(k * 7) % USERS.length], text: M[k % M.length].label, demo: true }); } this.busy = false; }
  stop() { if (this.turns) { this.turns.removeEventListener('change', this.fn); this.turns = null; } }
}

// Quién decide: corrección manual > modelo de lenguaje (si hay servidor) > reglas locales.
// Cada análisis se guarda EN la persona, nunca en «el turno actual»: una respuesta tardía no puede caerle al siguiente.
import { judgeLocal } from './verdict.js';
export const JUDGES = { justo: { name: 'Juez justo' }, estricto: { name: 'Juez estricto', tie: 'bad' }, bonachon: { name: 'Juez bonachón', tie: 'good' } };
const V = { BUENO: 'good', MALO: 'bad', SIN_VEREDICTO: 'none' };
export class Brain extends EventTarget {
  constructor(queue) {
    super(); this.queue = queue; this.mode = 'justo'; this.remote = null; this.timeout = 9000;
    queue.better = (p, text) => { const a = judgeLocal(p.comment).v, b = judgeLocal(text).v; return a === 'none' && b !== 'none'; };   // quien solo saludó puede contar después su acción
    queue.worse = (p, text) => judgeLocal(p.comment).v !== 'none' && judgeLocal(text).v === 'none';   // en la fila vale lo último que dijo, salvo que borre una acción
    queue.addEventListener('change', () => { queue.peek(8).forEach((p, i) => this.study(p, i < 3)); });
  }
  /** remote: async ({ id, texto }) => ({ id, resultado, mixto, razon }) */
  setRemote(fn) { this.remote = fn; this.dispatchEvent(new Event('change')); }
  study(p, ask = true) {
    if (!p.ruling) { const r = judgeLocal(p.comment); p.ruling = { v: r.v, mixed: r.mixed, why: r.why, by: 'reglas locales', state: 'local' }; }
    if (ask && this.remote && !p.demo && !p.closed && p.ruling.state === 'local') this.ask(p, p.ruling);
  }
  async ask(p, mine) {
    mine.state = 'pending'; const id = `${p.id}#${p.rev}`; let timer;
    try {
      const r = await Promise.race([this.remote({ id, texto: p.comment }), new Promise((_, no) => { timer = setTimeout(() => no(new Error('tiempo agotado')), this.timeout); })]);
      if (p.ruling !== mine || p.closed) return;                       // cambió la frase o ya hubo veredicto: se descarta
      if (r?.id !== id || !Object.hasOwn(V, r.resultado) || typeof r.razon !== 'string') throw new Error('respuesta no válida');
      Object.assign(mine, { v: V[r.resultado], mixed: r.mixto === true, why: r.razon.slice(0, 160), by: 'modelo de lenguaje' });
    } catch (e) { if (p.ruling === mine) mine.fail = e.message; } finally { clearTimeout(timer); mine.state = 'done'; this.dispatchEvent(new Event('change')); }
  }
  ready(p) { return !!p.manual || (p.ruling && p.ruling.state !== 'pending'); }
  /** Un juez distinto solo inclina los casos mixtos parejos; nunca convierte una buena acción en mala. */
  decide(p) { this.study(p, false); if (p.manual) return p.manual; const { v, mixed } = p.ruling; return v === 'none' && mixed ? JUDGES[p.judge ?? this.mode].tie ?? 'none' : v; }
  correct(p, v) { if (p.closed) return false; p.manual = v || null; this.dispatchEvent(new Event('change')); return true; }
  nextJudge() { const k = Object.keys(JUDGES); this.mode = k[(k.indexOf(this.mode) + 1) % k.length]; this.dispatchEvent(new Event('change')); return JUDGES[this.mode].name; }
}

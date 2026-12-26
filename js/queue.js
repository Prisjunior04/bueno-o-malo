// Cola de participantes. No sabe nada de 3D ni de redes sociales: cualquier fuente externa
// (un formulario, un servidor propio, etc.) solo tiene que llamar a queue.add({name, comment, id}).
const clean = (s, max) => String(s ?? '').replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e]/g, ' ').replace(/\s+/g, ' ').trim();
const cut = (s, max) => { const a = [...s]; return a.length > max ? a.slice(0, max - 1).join('') + '…' : s; };
export class ParticipantQueue extends EventTarget {
  constructor(max = 200) { super(); this.list = []; this.serial = 0; this.max = max; }
  /** @returns participante normalizado, o null si no hay nombre o la cola está llena */
  add({ name, comment, id, demo = false }) {
    name = cut(clean(name), 22); comment = cut(clean(comment), 110); if (!name) return null; if (!demo && this.realCount >= this.max) return null; if (id != null && this.list.some((p) => p.id === String(id))) return null;
    const p = { id: String(id ?? 'local-' + ++this.serial), name, comment: comment || 'Sin comentario', demo };
    // las personas reales pasan por delante de los participantes ficticios
    const i = demo ? this.list.length : this.list.findIndex((q) => q.demo); this.list.splice(i < 0 ? this.list.length : i, 0, p); this.changed(); return p;
  }
  get realCount() { return this.list.reduce((n, p) => n + !p.demo, 0); }
  get size() { return this.list.length; }
  next() { const p = this.list.shift(); if (p) this.changed(); return p; }
  peek(n) { return this.list.slice(0, n); }
  dropDemo() { this.list = this.list.filter((p) => !p.demo); this.changed(); }
  changed() { this.dispatchEvent(new Event('change')); }
}

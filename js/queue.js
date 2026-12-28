// Fila de participantes. Cada persona es UN objeto con su ID estable, su @usuario y su frase: viajan siempre juntos.
// No sabe nada de 3D ni de TikTok: cualquier fuente llama a queue.add({ id, user, display, comment }).
const clean = (s) => String(s ?? '').replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, ' ').trim();
const cut = (s, max) => [...s].slice(0, max).join('');
export class ParticipantQueue extends EventTarget {
  constructor(max = 200) { super(); this.list = []; this.serial = 0; this.max = max; this.current = null; this.credits = new Map(); }
  /**
   * @param user    nombre de usuario (con o sin @) · display: nombre visible, se guarda aparte
   * @param id      identificador estable de la persona; si falta se usa el @usuario
   * @returns el participante (nuevo o el que ya existía), o null si no se pudo añadir
   */
  add({ id, user, display = '', comment, demo = false, photo = '' }) {
    user = cut(clean(user).replace(/^@+/, ''), 30); comment = cut(clean(comment), 300); if (!user || !comment) return null; id = String(id ?? 'local:' + user.toLowerCase());
    // ya está en la plataforma: su nuevo comentario solo sirve como aclaración, y solo antes del veredicto
    if (this.current?.id === id) { if (this.current.closed) return null; if (comment.split(/\s+/).length > 2 || this.better?.(this.current, comment)) this.current.pending = comment; return this.current; }
    const old = this.list.find((p) => p.id === id);
    if (old) { if (photo) old.photo = photo; old.user = user; old.name = '@' + user; if (display) old.display = clean(display); if (!old.manual && comment !== old.comment && this.better?.(old, comment)) this.restate(old, comment); this.changed(); return old; }
    if (!demo && this.realCount >= this.max) return null;
    const p = { id, user, photo, name: '@' + user, display: clean(display), comment, demo, rev: 1, ruling: null, manual: null, pending: null, closed: false, look: null };
    // las personas reales pasan por delante de los participantes ficticios
    const i = demo ? this.list.length : this.list.findIndex((q) => q.demo); this.list.splice(i < 0 ? this.list.length : i, 0, p);
    const c = this.credits.get(id); if (c) { this.credits.delete(id); this.advance(id, c); } else this.changed();
    return p;
  }
  /** Cambia la frase de alguien: todo análisis anterior deja de valer. */
  restate(p, comment) { p.comment = comment; p.rev++; p.ruling = null; p.pending = null; }
  /** Adelanta n puestos. @returns { from, to } (puestos desde 1) o null si esa persona no está en la fila. */
  advance(id, n) { const i = this.list.findIndex((p) => p.id === String(id)); if (i < 0) return null; const [p] = this.list.splice(i, 1), j = Math.max(p.demo ? this.realCount : 0, i - n); this.list.splice(j, 0, p); this.changed(); return { from: i + 1, to: j + 1 }; }
  /** Regaló antes de comentar: el avance se guarda hasta que escriba. */
  credit(id, n) { id = String(id); this.credits.set(id, (this.credits.get(id) ?? 0) + n); if (this.credits.size > 500) this.credits.delete(this.credits.keys().next().value); }
  get realCount() { return this.list.reduce((n, p) => n + !p.demo, 0); }
  get size() { return this.list.length; }
  next() { const p = this.list.shift() ?? null; this.current = p; if (p) this.changed(); return p; }
  peek(n) { return this.list.slice(0, n); }
  dropDemo() { this.list = this.list.filter((p) => !p.demo); this.changed(); }
  changed() { this.dispatchEvent(new Event('change')); }
}

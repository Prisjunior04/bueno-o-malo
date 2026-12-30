// Las dos colas y la vida del protagonista. Sin 3D ni red: se prueba con node tests/logic.mjs.
import { ATTACKS, FOLLOW, GIFTS, HIT_DAMAGE, LIFE, readAttack, readGift } from './moves.js';
const clean = (s, n) => [...String(s ?? '').replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, ' ').trim()].slice(0, n).join('');

export class Turns extends EventTarget {
  constructor() { super(); this.normal = []; this.priority = []; this.follows = []; this.fans = new Set(); this.seen = new Set(); this.serial = 0; this.current = null; }
  /** Un mismo evento de TikTok puede llegar dos veces (reconexiones): solo cuenta la primera. */
  repeated(event) { if (event == null || event === '') return false; event = String(event); if (this.seen.has(event)) return true; this.seen.add(event); if (this.seen.size > 20000) this.seen.delete(this.seen.values().next().value); return false; }
  person({ id, user, display, photo, demo }) { user = clean(user, 30).replace(/^@+/, ''); if (!user) return null; return { n: ++this.serial, id: String(id ?? user.toLowerCase()), user, name: '@' + user, display: clean(display, 40), photo: /^https:\/\//.test(photo ?? '') ? photo : '', demo: !!demo }; }
  /** Comentario → cola normal. @returns el turno, o null si no pide ningún golpe (o ya se había recibido) */
  comment({ event, text, ...who }) {
    const move = readAttack(text); if (!move) return null; const p = this.person(who); if (!p || this.repeated(event)) return null;
    const turn = { ...p, kind: 'comment', move, label: ATTACKS[move].label, damage: HIT_DAMAGE };
    // las personas reales pasan por delante de los participantes ficticios
    const i = p.demo ? -1 : this.normal.findIndex((t) => t.demo); if (i < 0) this.normal.push(turn); else this.normal.splice(i, 0, turn); this.changed(); if (!p.demo) this.dispatchEvent(new CustomEvent('entra', { detail: { turn, puesto: this.gifts + this.follows.length + this.normal.indexOf(turn) + 1 } })); return turn;
  }
  /** Regalo → cola prioritaria. Un combo de N regalos vale N turnos seguidos, uno por uno. */
  gift({ event, gift, giftId, coins, count = 1, ...who }) {
    const move = readGift(gift, coins, giftId); if (!move) return null; const p = this.person(who); if (!p || this.repeated(event)) return null; const g = GIFTS[move];
    const total = Math.max(1, Math.floor(+count) || 1), turn = { ...p, kind: 'gift', move, label: g.label, damage: g.damage, total, left: total }; this.priority.push(turn); this.changed(); return turn;
  }
  /** Nuevo seguidor → un combo, una sola vez por persona: dejar de seguir y volver a seguir no cuenta. */
  follow({ event, ...who }) {
    const p = this.person(who); if (!p || this.repeated(event)) return null; if (!p.demo) { if (this.fans.has(p.id)) return null; this.fans.add(p.id); }
    const turn = { ...p, kind: 'follow', move: 'seguidor', label: FOLLOW.label, damage: FOLLOW.damage }; this.follows.push(turn); this.changed(); return turn;
  }
  /** Siguiente turno: primero los regalos, luego los nuevos seguidores y después los comentarios; cada cola en orden de llegada. */
  next() {
    let t = this.priority[0] ?? null; if (t) { const unit = t.total - t.left + 1; if (--t.left <= 0) this.priority.shift(); t = { ...t, unit }; } else t = this.follows.shift() ?? this.normal.shift() ?? null;
    this.current = t; if (t) this.changed(); return t;
  }
  done() { this.current = null; this.changed(); }
  get gifts() { return this.priority.reduce((n, t) => n + t.left, 0); }
  get comments() { return this.normal.length; }
  get size() { return this.gifts + this.follows.length + this.comments; }
  dropDemo() { this.normal = this.normal.filter((t) => !t.demo); this.priority = this.priority.filter((t) => !t.demo); this.follows = this.follows.filter((t) => !t.demo); this.changed(); }
  clear() { this.normal = []; this.priority = []; this.follows = []; this.changed(); }
  changed() { this.dispatchEvent(new Event('change')); }
}

export class Match extends EventTarget {
  constructor(life = LIFE) { super(); this.max = life; this.life = life; }
  get over() { return this.life <= 0; }
  /** Único lugar donde cambia la vida. Nunca baja de cero. @returns el daño que realmente entró */
  hit(damage, by = null) {
    if (this.over) return 0; const real = Math.min(this.life, Math.max(0, Math.round(+damage || 0))); this.life -= real; this.last = by;
    this.dispatchEvent(new CustomEvent('damage', { detail: { damage: real, life: this.life, by } })); if (this.over) this.dispatchEvent(new CustomEvent('defeat', { detail: { by } })); return real;
  }
  reset() { this.life = this.max; this.last = null; this.dispatchEvent(new Event('reset')); }
}

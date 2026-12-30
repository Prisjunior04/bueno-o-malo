// Fuente real: recibe los comentarios y regalos de un LIVE a través del servidor de la carpeta server/.
// El navegador no puede hablar con TikTok directamente.
const saved = (k, v) => { try { if (v === undefined) return localStorage.getItem('bom-' + k) ?? ''; localStorage.setItem('bom-' + k, v); } catch { /* sin almacenamiento */ } return v ?? ''; };
export class TikTokSource extends EventTarget {
  constructor(turns) {
    super(); this.turns = turns; this.last = +saved('ultimo') || 0; this.state = 'apagado'; this.detail = '';
    const h = new URLSearchParams(location.hash.slice(1)); if (h.has('clave')) { saved('clave', h.get('clave')); saved('servidor', h.get('servidor') || location.origin); history.replaceState(null, '', location.pathname + location.search); }
    this.base = saved('servidor'); this.key = saved('clave'); this.host = saved('live'); try { for (const id of JSON.parse(saved('seguidores') || '[]')) turns.fans.add(id); } catch { /* lista dañada: se empieza de cero */ }   // quién ya gastó su combo de seguidor
  }
  config({ base, key, host }) { this.base = saved('servidor', base.trim().replace(/\/+$/, '')); this.key = saved('clave', key.trim()); const h = saved('live', host.trim().replace(/^@+/, '')); if (h !== this.host) saved('ultimo', this.last = 0); this.host = h; }
  set(state, detail = '') { this.state = state; this.detail = detail; this.dispatchEvent(new Event('state')); }
  /** Comprueba dirección y clave, o lanza un error legible */
  async check() { let r; try { r = await fetch(this.base + '/api/estado', { headers: { 'x-clave': this.key }, signal: AbortSignal.timeout?.(75000) }); } catch { throw new Error('No se pudo llegar al servidor'); } if (r.status === 401) throw new Error('La clave no es correcta'); if (!r.ok) throw new Error('El servidor respondió ' + r.status); return r.json(); }
  /** Quedó conectado la última vez: al recargar la página vuelve sola. */
  get auto() { return !!(saved('activo') && this.base && this.key && this.host); }
  quit() { saved('activo', ''); this.stop(); }
  start() {
    this.stop(); saved('activo', '1'); this.set('conectando'); const es = (this.es = new EventSource(`${this.base}/api/live?usuario=${encodeURIComponent(this.host)}&clave=${encodeURIComponent(this.key)}&desde=${this.last}`)), on = (n, fn) => es.addEventListener(n, (e) => { if (this.es !== es) return; if (+e.lastEventId) saved('ultimo', this.last = +e.lastEventId); fn(JSON.parse(e.data)); });   // desde = último evento recibido: al volver no se pierde nada
    // vigilancia: si el servidor deja de dar señales (wifi colgada) se vuelve a conectar; y una visita cada 4 min evita que el plan gratis de Render se duerma en pleno LIVE
    let oido = 0, ida = Date.now(); for (const n of ['pulso', 'estado', 'comentario', 'regalo', 'seguidor']) es.addEventListener(n, () => { if (n === 'pulso' || oido) oido = Date.now(); });
    this.watch = setInterval(() => { const t = Date.now(); if (oido && t - oido > 55000) { this.start(); return; } if (t - ida > 240000) { ida = t; fetch(this.base + '/api/estado', { headers: { 'x-clave': this.key } }).catch(() => {}); } }, 5000);
    on('estado', (d) => this.set(d.estado, d.detalle));
    const who = (d) => ({ event: d.evento, id: d.id, user: d.usuario, display: d.nombre, photo: d.foto });
    on('comentario', (d) => { const turn = this.turns.comment({ ...who(d), text: d.texto }); this.dispatchEvent(new CustomEvent('comment', { detail: { ...d, turn } })); });
    on('seguidor', (d) => { if (this.turns.follow(who(d))) saved('seguidores', JSON.stringify([...this.turns.fans].slice(-20000))); });
    on('regalo', (d) => { const turn = this.turns.gift({ ...who(d), gift: d.regalo, giftId: d.regaloId, coins: d.monedas, count: d.cantidad }); this.dispatchEvent(new CustomEvent('gift', { detail: { ...d, turn } })); });
    es.onerror = () => { if (this.es !== es) return; this.set('conectando', 'Se cortó la conexión con el servidor; reintentando'); if (es.readyState === EventSource.CLOSED) this.retry = setTimeout(() => this.start(), 5000); };
  }
  stop() { clearTimeout(this.retry); clearInterval(this.watch); this.es?.close(); this.es = null; this.set('apagado'); }
}

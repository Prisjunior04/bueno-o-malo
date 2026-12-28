// Fuente real: recibe los comentarios y regalos de un LIVE a través del servidor de la carpeta server/.
// El navegador no puede hablar con TikTok directamente ni debe guardar claves de la IA.
const saved = (k, v) => { try { if (v === undefined) return localStorage.getItem('bom-' + k) ?? ''; localStorage.setItem('bom-' + k, v); } catch { /* sin almacenamiento */ } return v ?? ''; };
export class TikTokSource extends EventTarget {
  constructor(queue, gifts) {
    super(); this.queue = queue; this.gifts = gifts; this.state = 'apagado'; this.detail = '';
    const h = new URLSearchParams(location.hash.slice(1)); if (h.has('clave')) { saved('clave', h.get('clave')); saved('servidor', h.get('servidor') || location.origin); history.replaceState(null, '', location.pathname + location.search); }
    this.base = saved('servidor'); this.key = saved('clave'); this.host = saved('live');
  }
  config({ base, key, host }) { this.base = saved('servidor', base.trim().replace(/\/+$/, '')); this.key = saved('clave', key.trim()); this.host = saved('live', host.trim().replace(/^@+/, '')); }
  set(state, detail = '') { this.state = state; this.detail = detail; this.dispatchEvent(new Event('state')); }
  async post(path, body) { const r = await fetch(this.base + path, { method: 'POST', headers: { 'content-type': 'application/json', 'x-clave': this.key }, body: JSON.stringify(body) }); if (!r.ok) throw new Error('servidor ' + r.status); return r.json(); }
  /** @returns {{ia:boolean}} o lanza un error legible */
  async check() { let r; try { r = await fetch(this.base + '/api/estado', { headers: { 'x-clave': this.key }, signal: AbortSignal.timeout?.(75000) }); } catch { throw new Error('No se pudo llegar al servidor'); } if (r.status === 401) throw new Error('La clave no es correcta'); if (!r.ok) throw new Error('El servidor respondió ' + r.status); return r.json(); }
  start() {
    this.stop(); this.set('conectando'); const es = (this.es = new EventSource(`${this.base}/api/live?usuario=${encodeURIComponent(this.host)}&clave=${encodeURIComponent(this.key)}`)), on = (n, fn) => es.addEventListener(n, (e) => { if (this.es === es) fn(JSON.parse(e.data)); });
    on('estado', (d) => this.set(d.estado, d.detalle));
    on('comentario', (d) => { if ((d.texto.match(/\p{L}+/gu) ?? []).length < 2) return; this.queue.add({ id: 'tiktok:' + d.id, user: d.usuario, display: d.nombre, comment: d.texto, photo: d.foto }); });   // un emoji o una palabra suelta no ocupan puesto
    on('regalo', (d) => this.gifts.receive({ id: 'tiktok:' + d.id, user: d.usuario, gift: d.regalo, count: d.cantidad, coins: d.monedas, photo: d.foto }));
    es.onerror = () => { if (this.es !== es) return; this.set('conectando', 'Se cortó la conexión con el servidor; reintentando'); if (es.readyState === EventSource.CLOSED) this.retry = setTimeout(() => this.start(), 5000); };
  }
  stop() { clearTimeout(this.retry); this.es?.close(); this.es = null; this.set('apagado'); }
}

// Conexión con un LIVE de TikTok. Usa tiktok-live-connector, una librería NO oficial: puede fallar si TikTok cambia algo.
export async function conectarTikTok(host, on) {
  const { TikTokLiveConnection, UserOfflineError } = await import('tiktok-live-connector');
  const c = new TikTokLiveConnection(host, { processInitialData: false, ...(process.env.EULER_API_KEY && { apiKey: process.env.EULER_API_KEY }) });
  c.on('chat', (d) => on.comentario(leerComentario(d))); c.on('gift', (d) => on.regalo(leerRegalo(d)));
  c.on('streamEnd', () => on.fin('terminado')); c.on('disconnected', () => on.fin('conectando')); c.on('error', (e) => console.error('TikTok:', e?.info ?? e?.message ?? e));
  try { await c.connect(); } catch (e) { if (e instanceof UserOfflineError) e.estado = 'sin_live'; throw e; }
  return () => c.disconnect();
}
// displayId es el @usuario; id es el identificador numérico que no cambia aunque la persona cambie de @.
const persona = (u) => (u?.id && u.id !== '0' && u.displayId ? { id: String(u.id), usuario: u.displayId, nombre: u.nickname ?? '' } : null);
export function leerComentario(d) { const p = persona(d?.user); return p && d.content ? { msg: d.common?.msgId, ...p, texto: d.content, ...foto(d.user) } : null; }
const foto = (u) => (u?.avatarThumb?.urlList?.[0] ? { foto: u.avatarThumb.urlList[0] } : {});
/** Los regalos en racha (tipo 1) avisan muchas veces; solo cuenta el aviso final, que trae el total. */
export function leerRegalo(d) { const p = persona(d?.user); if (!p || (d.gift?.type === 1 && !d.repeatEnd)) return null; return { msg: d.common?.msgId, ...p, regalo: d.gift?.name || 'regalo ' + d.giftId, cantidad: Math.max(1, d.repeatCount || 1), monedas: d.gift?.diamondCount || 0, ...foto(d.user) }; }

/** Una sala por cuenta, aunque la página se recargue. Reintenta sola mientras haya alguien mirando. */
export class LiveRoom {
  constructor(host, conectar, alVaciar, { espera = 5000, gracia = 60000 } = {}) { Object.assign(this, { host, conectar, alVaciar, espera, gracia, pagina: new Set(), log: [], vistos: new Set(), n: Date.now(), intento: 0, estado: { estado: 'conectando' } }); this.latido = setInterval(() => this.pagina.forEach((r) => r.write(': sigo aquí\n\n')), 20000); this.abrir(); }
  async abrir() {
    const vez = (this.vez = {}); this.avisar({ estado: 'conectando' });
    const vivo = (fn) => (d) => { if (this.vez === vez && d) fn(d); };
    try {
      const cerrar = await this.conectar(this.host, { comentario: vivo((d) => this.emitir('comentario', d)), regalo: vivo((d) => this.emitir('regalo', d)), fin: vivo((e) => { this.vez = null; if (e === 'terminado') this.soltar?.(); this.soltar = null; this.avisar({ estado: e }); this.luego(e === 'terminado' ? 60000 : 0); }) });
      if (this.vez !== vez) { cerrar(); return; } this.soltar = cerrar; this.intento = 0; this.avisar({ estado: 'conectado' });
    } catch (e) { if (this.vez !== vez) return; console.error(`TikTok @${this.host}:`, e.message); this.vez = null; this.avisar({ estado: e.estado ?? 'error', detalle: e.estado ? '' : String(e.message).slice(0, 140) }); this.luego(e.estado ? 30000 : 0); }
  }
  luego(min) { clearTimeout(this.t); if (!this.muerta) this.t = setTimeout(() => this.abrir(), Math.max(min, Math.min(60000, this.espera * 2 ** this.intento++))); }
  emitir(tipo, { msg, ...d }) { if (msg) { d.evento = String(msg); if (this.vistos.has(msg)) return; this.vistos.add(msg); if (this.vistos.size > 20000) this.vistos.delete(this.vistos.values().next().value); } const t = `id: ${++this.n}\nevent: ${tipo}\ndata: ${JSON.stringify(d)}\n\n`; this.log.push([this.n, t]); if (this.log.length > 3000) this.log.shift(); this.pagina.forEach((r) => r.write(t)); }
  avisar(e) { this.estado = e; this.pagina.forEach((r) => r.write(`event: estado\ndata: ${JSON.stringify(e)}\n\n`)); }
  entrar(res, desde) { clearTimeout(this.adios); this.pagina.add(res); res.write(`retry: 3000\nevent: estado\ndata: ${JSON.stringify(this.estado)}\n\n`); if (desde) for (const [n, t] of this.log) if (n > desde) res.write(t); res.on('close', () => { this.pagina.delete(res); if (!this.pagina.size && !this.muerta) this.adios = setTimeout(() => this.cerrar(), this.gracia); }); }
  cerrar() { this.muerta = true; this.vez = null; clearTimeout(this.t); clearTimeout(this.adios); clearInterval(this.latido); this.soltar?.(); this.pagina.forEach((r) => r.end()); this.alVaciar(); }
}

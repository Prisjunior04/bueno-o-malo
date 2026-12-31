// Conexión con un LIVE de TikTok. Usa tiktok-live-connector, una librería NO oficial: puede fallar si TikTok cambia algo.
const MEMORIA = new Map();   // rachas de cada LIVE: sobreviven a una reconexión para no contar dos veces
export async function conectarTikTok(host, on) {
  const { TikTokLiveConnection, UserOfflineError } = await import('tiktok-live-connector');
  const c = new TikTokLiveConnection(host, { ...(process.env.EULER_API_KEY && { apiKey: process.env.EULER_API_KEY }) });
  // Al conectar (o reconectar) TikTok manda un lote con lo último del chat: se aprovechan los comentarios recientes; los regalos no, para no contarlos dos veces.
  c.on('chat', (d) => { if (!c.isConnecting || reciente(d)) on.comentario(leerComentario(d)); }); const rachas = MEMORIA.get(host) ?? new Rachas(); rachas.entregar = (d) => on.regalo(d); MEMORIA.set(host, rachas); if (MEMORIA.size > 50) MEMORIA.delete(MEMORIA.keys().next().value); c.on('gift', (d) => { if (!c.isConnecting) rachas.llega(d); });
  // comentarios que llegan pero no se pueden leer: la librería los calla; aquí quedan escritos en el registro de Render
  c.on('websocketConnected', (ws) => ws.on('protoMessageFetchResult', (r) => { for (const m of r.messages ?? []) if (m.method === 'WebcastChatMessage' && (m.decodeError || !leerComentario(m.decodedData?.data))) console.error(`TikTok @${host}: comentario ilegible:`, String(m.decodeError?.message ?? 'sin usuario o sin texto').slice(0, 200)); }));
  // la librería reconoce «seguir» por el texto del aviso; si TikTok lo cambia, queda el número de acción (1 = seguir)
  const sigue = (d) => { if (!c.isConnecting || reciente(d)) on.seguidor(leerSeguidor(d)); }; c.on('follow', sigue); c.on('social', (d) => { if (String(d?.action) === '1') sigue(d); });
  // 4 = suspendido un momento: no se da por terminado; si la conexión cae, ya avisa «disconnected»
  c.on('streamEnd', (e) => { if (e?.action !== 4 && !c.isConnecting) { rachas.cerrar(); on.fin('terminado'); } }); c.on('disconnected', () => { rachas.cerrar(); on.fin('conectando'); }); c.on('error', (e) => console.error('TikTok:', e?.info ?? e?.message ?? e));
  // TikTok manda datos sin parar aunque nadie escriba: si calla 90 s la conexión está muerta (aunque diga «conectado») y se abre otra
  let oido = Date.now(); c.on('websocketData', () => { oido = Date.now(); }); const vigia = setInterval(() => { if (c.isConnected && Date.now() - oido > 90000) { oido = Date.now(); console.error(`TikTok @${host}: 90 s sin datos, se reconecta`); c.disconnect(); } }, 10000); vigia.unref(); c.on('disconnected', () => clearInterval(vigia));
  try { await c.connect(); oido = Date.now(); } catch (e) { clearInterval(vigia); if (e instanceof UserOfflineError) e.estado = 'sin_live'; throw e; }
  return () => { clearInterval(vigia); rachas.cerrar(); c.disconnect(); };
}
// displayId es el @usuario; id es el identificador numérico que no cambia aunque la persona cambie de @.
// Si TikTok no manda el @, se usa el nombre visible: nadie se queda sin salir por un dato que falta.
const persona = (u) => { const usuario = u?.displayId || u?.nickname || (u?.id && u.id !== '0' ? 'espectador' : ''); return usuario ? { id: u.id && u.id !== '0' ? String(u.id) : usuario, usuario, nombre: u.nickname ?? '' } : null; };
/** ¿Se escribió hace menos de dos minutos? TikTok da la hora en segundos o en milisegundos. Sin hora no se puede saber: no cuenta. */
export function reciente(d, ahora = Date.now()) { let t = +d?.common?.createTime || 0; if (t && t < 1e11) t *= 1000; return t > ahora - 120000; }
export function leerComentario(d) { const p = persona(d?.user); return p && d.content ? { msg: d.common?.msgId, ...p, texto: d.content, ...foto(d.user) } : null; }
export function leerSeguidor(d) { const p = persona(d?.user); return p && { msg: d.common?.msgId, ...p, ...foto(d.user) }; }
const foto = (u) => (u?.avatarThumb?.urlList?.[0] ? { foto: u.avatarThumb.urlList[0] } : {});
export function leerRegalo(d) { const p = persona(d?.user); return p && { msg: d.common?.msgId, ...p, regalo: d.gift?.name || 'regalo ' + d.giftId, regaloId: String(d.giftId ?? ''), cantidad: Math.max(1, d.repeatCount || 1), monedas: d.gift?.diamondCount || 0, ...foto(d.user) }; }
/** Los regalos en racha (tipo 1) avisan muchas veces con el total acumulado: cuentan al llegar el aviso final.
 *  Si ese aviso no llega (cortes, o TikTok no lo manda), cuentan tras unos segundos de silencio. De cada racha solo se entrega lo que falte. */
export class Rachas {
  constructor(entregar, silencio = 8000) { Object.assign(this, { entregar, silencio, m: new Map() }); }
  llega(d) {
    const r = leerRegalo(d); if (!r) return; const racha = d.gift ? d.gift.type === 1 : !d.repeatEnd; if (!racha) return this.entregar(r);
    const k = `${r.id}:${d.giftId}:${d.groupId}`, x = this.m.get(k) ?? { dado: 0, total: 0 }; this.m.delete(k); this.m.set(k, x); if (this.m.size > 5000) { const [k0, x0] = this.m.entries().next().value; this.dar(x0); this.m.delete(k0); }
    clearTimeout(x.t); if (r.cantidad >= x.total) { x.total = r.cantidad; x.r = r; } if (d.repeatEnd) this.dar(x); else if (x.total > x.dado) x.t = setTimeout(() => this.dar(x), this.silencio);
  }
  dar(x) { clearTimeout(x.t); const falta = x.total - x.dado; if (falta > 0) { x.dado = x.total; this.entregar({ ...x.r, cantidad: falta }); } }
  cerrar() { for (const x of this.m.values()) this.dar(x); }
}

/** Una sala por cuenta, aunque la página se recargue. Reintenta sola mientras haya alguien mirando. */
export class LiveRoom {
  constructor(host, conectar, alVaciar, { espera = 5000, gracia = 60000 } = {}) { Object.assign(this, { host, conectar, alVaciar, espera, gracia, pagina: new Set(), log: [], vistos: new Set(), n: Date.now(), intento: 0, estado: { estado: 'conectando' } }); this.latido = setInterval(() => this.pagina.forEach((r) => r.write('event: pulso\ndata: 1\n\n')), 20000); this.abrir(); }
  async abrir() {
    const vez = (this.vez = {}); this.avisar({ estado: 'conectando' });
    const vivo = (fn) => (d) => { if (this.vez === vez && d) fn(d); };
    try {
      const cerrar = await this.conectar(this.host, { comentario: vivo((d) => this.emitir('comentario', d)), regalo: vivo((d) => this.emitir('regalo', d)), seguidor: vivo((d) => this.emitir('seguidor', d)), fin: vivo((e) => { this.vez = null; if (e === 'terminado') this.soltar?.(); this.soltar = null; this.avisar({ estado: e }); this.luego(e === 'terminado' ? 60000 : 0); }) });
      if (this.vez !== vez) { cerrar(); return; } this.soltar = cerrar; this.intento = 0; this.avisar({ estado: 'conectado' });
    } catch (e) { if (this.vez !== vez) return; console.error(`TikTok @${this.host}:`, e.message); this.vez = null; this.avisar({ estado: e.estado ?? 'error', detalle: e.estado ? '' : String(e.message).slice(0, 140) }); this.luego(e.estado ? 30000 : 0); }
  }
  luego(min) { clearTimeout(this.t); if (!this.muerta) this.t = setTimeout(() => this.abrir(), Math.max(min, Math.min(60000, this.espera * 2 ** this.intento++))); }
  emitir(tipo, { msg, ...d }) { if (msg && msg !== '0') { d.evento = String(msg); if (this.vistos.has(msg)) return; this.vistos.add(msg); if (this.vistos.size > 20000) this.vistos.delete(this.vistos.values().next().value); } const t = `id: ${++this.n}\nevent: ${tipo}\ndata: ${JSON.stringify(d)}\n\n`; this.log.push([this.n, t]); if (this.log.length > 3000) this.log.shift(); this.pagina.forEach((r) => r.write(t)); }
  avisar(e) { this.estado = e; this.pagina.forEach((r) => r.write(`event: estado\ndata: ${JSON.stringify(e)}\n\n`)); }
  entrar(res, desde) { clearTimeout(this.adios); this.pagina.add(res); res.write(`retry: 3000\nevent: estado\ndata: ${JSON.stringify(this.estado)}\n\n`); if (desde) for (const [n, t] of this.log) if (n > desde) res.write(t); res.on('close', () => { this.pagina.delete(res); if (!this.pagina.size && !this.muerta) this.adios = setTimeout(() => this.cerrar(), this.gracia); }); }
  cerrar() { this.muerta = true; this.vez = null; clearTimeout(this.t); clearTimeout(this.adios); clearInterval(this.latido); this.soltar?.(); this.pagina.forEach((r) => r.end()); this.alVaciar(); }
}

// Servidor propio del juego: 1) sirve la página, 2) recibe comentarios y regalos del LIVE de TikTok, 3) consulta el modelo de lenguaje.
// Las claves viven solo aquí, en variables de entorno. Nunca llegan al navegador.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import { fileURLToPath } from 'node:url';
import { LiveRoom } from './tiktok.js'; import { crearJuez } from './juez.js';

const RAIZ = fileURLToPath(new URL('..', import.meta.url)), PUBLICO = /^(index\.html|manifest\.webmanifest|(assets|css|js|vendor)\/[\w./-]+)$/;
const TIPOS = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', json: 'application/json', webmanifest: 'application/manifest+json', png: 'image/png', jpg: 'image/jpeg', woff2: 'font/woff2', glb: 'model/gltf-binary' };

export function crearServidor({ clave, juzgar = null, conectar, porMinuto = 90 }) {
  const salas = new Map(), usos = []; const hash = (s) => crypto.createHash('sha256').update(String(s ?? '')).digest(), valida = (k) => crypto.timingSafeEqual(hash(k), hash(clave));
  const json = (res, code, data) => { res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }); res.end(JSON.stringify(data)); };
  const cuerpo = async (req) => { let s = ''; req.setEncoding('utf8'); for await (const c of req) { s += c; if (s.length > 4000) throw new Error('muy largo'); } return JSON.parse(s); };
  const srv = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://x');
    try {
      if (url.pathname.startsWith('/api/')) {
        res.setHeader('access-control-allow-origin', '*'); res.setHeader('access-control-allow-headers', 'content-type, x-clave');   // la protección es la clave
        if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }
        if (!valida(req.headers['x-clave'] ?? url.searchParams.get('clave'))) return json(res, 401, { error: 'clave incorrecta' });
        if (url.pathname === '/api/estado') return json(res, 200, { ia: !!juzgar });
        if (url.pathname === '/api/live') {
          const host = (url.searchParams.get('usuario') ?? '').replace(/^@/, ''); if (!/^[\w.]{2,30}$/.test(host)) return json(res, 400, { error: 'usuario no válido' });
          res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', 'x-accel-buffering': 'no' });
          let sala = salas.get(host); if (!sala) salas.set(host, (sala = new LiveRoom(host, conectar, () => salas.delete(host)))); sala.entrar(res, +req.headers['last-event-id'] || 0); return;
        }
        if (url.pathname === '/api/juzgar' && req.method === 'POST') {
          if (!juzgar) return json(res, 503, { error: 'sin modelo' }); const t = Date.now(); while (usos.length && usos[0] < t - 60000) usos.shift(); if (usos.length >= porMinuto) return json(res, 429, { error: 'demasiadas consultas' }); usos.push(t);
          let b; try { b = await cuerpo(req); } catch { return json(res, 400, { error: 'petición no válida' }); }
          if (typeof b?.id !== 'string' || typeof b.texto !== 'string' || !b.texto.trim() || b.texto.length > 600) return json(res, 400, { error: 'petición no válida' });
          try { return json(res, 200, { id: b.id, ...(await juzgar(b.texto)) }); } catch (e) { console.error('Juez:', e.message); return json(res, 502, { error: 'el modelo no respondió' }); }
        }
        return json(res, 404, { error: 'no existe' });
      }
      let f = decodeURIComponent(url.pathname).slice(1) || 'index.html'; if (!PUBLICO.test(f) || f.includes('..')) { res.writeHead(404); return res.end(); }
      const file = path.join(RAIZ, f); if (!fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { 'content-type': TIPOS[f.split('.').pop()] ?? 'application/octet-stream', 'content-length': fs.statSync(file).size, 'cache-control': 'no-cache' }); fs.createReadStream(file).pipe(res);
    } catch (e) { console.error(e.message); if (!res.headersSent) res.writeHead(400); res.end(); }
  });
  srv.on('close', () => { for (const s of salas.values()) s.cerrar(); }); return srv;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { conectarTikTok } = await import('./tiktok.js'); const clave = process.env.CLAVE_PANEL || crypto.randomBytes(9).toString('base64url'), puerto = +process.env.PORT || 8787, juzgar = crearJuez();
  crearServidor({ clave, juzgar, conectar: conectarTikTok }).listen(puerto, () => {
    console.log(`Abre en Safari:  http://LA-IP-DE-ESTE-EQUIPO:${puerto}/#clave=${process.env.CLAVE_PANEL ? 'TU_CLAVE_PANEL' : clave}`);
    console.log(juzgar ? 'Juez: modelo de lenguaje.' : 'Juez: reglas locales (faltan ANTHROPIC_API_KEY y JUEZ_MODELO).');
  });
}

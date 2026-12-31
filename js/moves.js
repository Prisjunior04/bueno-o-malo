// REGLAS DEL JUEGO: vida, golpes de los comentarios y regalos. Para cambiar daños o nombres, edita solo este archivo.
export const LIFE = 10_000_000;
export const HIT_DAMAGE = 30;                 // cada comentario válido

// hit: segundo de la animación en que conecta · dist: metros entre los dos personajes al golpear
export const ATTACKS = {
  jab: { label: 'Jab', clip: 'jab', react: 'hitJab', hand: 'L', hit: 0.42, dist: 1.17, power: 0.5 },
  recto: { label: 'Recto', clip: 'cross', react: 'hitCross', hand: 'R', hit: 0.54, dist: 1.17, power: 0.85 },
  ganchoCara: { label: 'Gancho a la cara', clip: 'hookFace', react: 'hitHook', hand: 'L', hit: 0.52, dist: 0.98, power: 0.9 },
  ganchoCuerpo: { label: 'Gancho al cuerpo', clip: 'hookBody', react: 'hitBody', hand: 'R', hit: 0.57, dist: 1.12, power: 0.9 },
  uppercut: { label: 'Uppercut', clip: 'uppercut', react: 'hitUpper', hand: 'R', hit: 0.62, dist: 0.95, power: 1.1 },
};

// Quien sigue la cuenta da un combo, una sola vez por persona. El daño total se reparte entre los golpes.
export const FOLLOW = { label: 'Combo de 10 golpes', damage: 1000, combo: ['jab', 'recto', 'jab', 'ganchoCara', 'ganchoCuerpo', 'jab', 'recto', 'ganchoCuerpo', 'ganchoCara', 'uppercut'] };

// names: nombre con el que TikTok lo envía (sin importar mayúsculas ni tildes) · coins: precio en monedas.
// ids: número interno del regalo en TikTok, igual en todos los idiomas.
// Primero se busca por número, luego por nombre; si TikTok lo manda en otro idioma, se reconoce por el precio.
export const GIFTS = {
  meteoro: { label: 'Puño Meteórico', icon: '☄️', gift: 'Night Star', ids: [13166], names: ['night star', 'estrella nocturna', 'estrella de la noche'], coins: 199, damage: 600_000 },
  solar: { label: 'Puño Solar', icon: '☀️', gift: 'Corazón en la mano', ids: [5660, 5924], names: ['corazon en la mano', 'corazon con las manos', 'manos de corazon', 'hand hearts', 'hand heart', 'heart in hand'], coins: 100, damage: 300_000 },
  rafaga: { label: 'Ráfaga Imparable', icon: '🔥', gift: 'Rosquilla', ids: [5879], names: ['rosquilla', 'dona', 'donas', 'rosquillas', 'doughnut', 'donut'], coins: 30, damage: 100_000 },
};

// Otros regalos que cuestan lo mismo pero NO lanzan ningún puño. Si en el panel ves uno más, añádelo aquí.
export const OTHER_GIFTS = ['confetti', 'confeti', 'hearts', 'corazones', 'sunglasses', 'gafas de sol', 'lentes de sol'];

export const norm = (s) => String(s ?? '').normalize('NFKD').replace(/\p{Cf}/gu, '').toLowerCase().replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const WORDS = [['jab', /\b(jab|jap|jav|yab|jba|j a b)+s?\d*\b/], ['recto', /\brectos?\b/], ['ganchoCara', /\bganchos?\b.*\bcara\b/], ['ganchoCuerpo', /\bganchos?\b.*\bcuerpo\b/], ['uppercut', /\b[ua]per ?[ck]u[tp]s?\b/]];
/** Golpe que pide un comentario, o null. Acepta mayúsculas, tildes, letras decoradas («𝐉𝐚𝐛»), caracteres invisibles, letras repetidas («JAAAB»), errores de dedo («jap») y texto alrededor. Si pide varios, vale el primero. */
export function readAttack(text) {
  const t = norm(text).replace(/(.)\1+/g, '$1'); let best = null, at = Infinity;
  for (const [k, re] of WORDS) { const m = re.exec(t); if (!m) continue; const end = m.index + m[0].length, i = k.startsWith('gancho') ? m.index + end / 1e4 : m.index; if (i < at) { at = i; best = k; } }
  return best;
}
export function readGift(name, coins, id) {
  const n = norm(name), E = Object.entries(GIFTS);
  return (E.find(([, g]) => g.ids.includes(+id)) ?? E.find(([, g]) => g.names.includes(n)) ?? (OTHER_GIFTS.includes(n) ? null : E.find(([, g]) => g.coins === +coins)))?.[0] ?? null;
}

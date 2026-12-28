// Combinaciones de tiempo + acción: node tests/combos.mjs
import { judgeLocal } from '../js/verdict.js';
const casos = { good: ['', 'hoy ', 'ayer ', 'manana ', 'bro '].flatMap((a) => ['voy a entrenar', 'voy a estudiar', 'voy al gym', 'voy a trabajar', 'voy a ayudar a mi mama', 'entrene', 'ayude a mi abuela', 'cuide a mi perro', 'le di comida a un nino'].map((b) => a + b)),
  bad: ['', 'hoy ', 'ayer ', 'anoche ', 'bro '].flatMap((a) => ['me pego', 'me pegaron', 'me robaron', 'me enganaron', 'mi ex me grito', 'le pegue a mi primo', 'me comi la comida de mi hermano', 'voy a robar', 'le menti a mi mama'].map((b) => a + b)),
  none: ['no voy a entrenar', 'no me pegaron', 'hola como estas', 'que juego tan bueno', 'quiero una rosa'] };
let n = 0, mal = []; for (const [v, l] of Object.entries(casos)) for (const t of l) { n++; const r = judgeLocal(t).v; if (r !== v) mal.push(`${v}->${r} ${t}`); }
console.log(mal.slice(0, 15).join('\n')); console.log(`${n - mal.length} de ${n}`);

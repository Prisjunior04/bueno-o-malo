// Frases de todos los días: node tests/cotidianas.mjs
import fs from 'node:fs'; import { judgeLocal } from '../js/verdict.js';
let v = 'good', n = 0, mal = 0;
for (const t of fs.readFileSync(new URL('./cotidianas.txt', import.meta.url), 'utf8').split('\n')) {
  if (t === '# malas') v = 'bad'; if (!t || t[0] === '#') continue; n++; const r = judgeLocal(t).v; if (r !== v) { mal++; console.log(v, '->', r, '|', t); }
}
console.log(`${n - mal} de ${n} acertadas`);

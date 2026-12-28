// Miles de combinaciones de tiempo + acción + persona: node tests/combos.mjs
import { judgeLocal } from '../js/verdict.js';
const T = ['', 'hoy ', 'ayer ', 'anoche ', 'bro ', 'jajaja ', 'la verdad ', 'una vez '], P = ['mi mama', 'mi papa', 'mi abuela', 'mi hermano', 'mi amigo', 'un señor', 'un niño', 'mi vecina', 'mi novia', 'mi primo'];
const bueno = 'ayude|cuide|abrace|visite|acompañe|defendi|salve|perdone|felicite|anime|console|invite|respete|escuche a|llame a|apoye'.split('|'), malo = 'insulte|golpee|empuje|estafe|engañe|humille|amenace|maltrate|traicione|odie|escupi|patee|grite a|ignore a|chantajee|acose'.split('|');
const leB = 'le regale un detalle|le compre comida|le di un abrazo|le preste plata|le lleve agua|le hice el almuerzo|le di las gracias|le pedi perdon|le ayude', leM = 'le robe plata|le pegue|le menti|le grite|le escondi las llaves|le saque la lengua|le di una patada|le quite el celular|le rompi el celular';
const planB = 'entrenar|estudiar|trabajar|ayudar|cocinar|limpiar|lavar la loza|visitar a mi abuela|cuidar a mi perro|donar ropa|rezar|leer|correr|ahorrar|madrugar|reciclar|sembrar|adoptar un gato'.split('|'), planM = 'robar|pegarle a alguien|matar|golpear a mi primo|estafar|engañar a mi novia|insultar|atracar|quemar la casa|romper un vidrio'.split('|');
const sufrio = 'me pego|me pegaron|me robo|me robaron|me golpeo|me insulto|me grito|me engaño|me engañaron|me estafaron|me atracaron|me humillo|me maltrato|me traiciono|me mintio|me empujo|me amenazo|me escupio'.split('|');
const casos = { good: [], bad: [] };
for (const a of T) {
  for (const p of P) { for (const v of bueno) casos.good.push(`${a}${v} ${v.endsWith(' a') ? p : 'a ' + p}`.replace(' a a ', ' a ')); for (const v of malo) casos.bad.push(`${a}${v} ${v.endsWith(' a') ? p : 'a ' + p}`); for (const v of leB.split('|')) casos.good.push(`${a}${v} a ${p}`); for (const v of leM.split('|')) casos.bad.push(`${a}${v} a ${p}`); }
  for (const i of ['voy a ', 'vamos a ', 'me voy a ']) { for (const v of planB) casos.good.push(a + i + v); for (const v of planM) casos.bad.push(a + i + v); }
  for (const s of sufrio) for (const q of ['', 'mi ex ', 'mi primo ', 'un man ']) casos.bad.push(a + q + s);
}
let n = 0; const mal = new Map();
for (const [v, l] of Object.entries(casos)) for (const t of l) { n++; const r = judgeLocal(t).v; if (r !== v) { const k = `${v}->${r} ${t.replace(/^(hoy|ayer|anoche|bro|jajaja|la verdad|una vez) /, '').replace(new RegExp(P.join('|')), 'X')}`; mal.set(k, (mal.get(k) ?? 0) + 1); } }
const f = [...mal.values()].reduce((a, b) => a + b, 0); console.log([...mal.keys()].slice(0, 45).join('\n')); console.log(`${n - f} de ${n} (${mal.size} tipos de fallo)`);

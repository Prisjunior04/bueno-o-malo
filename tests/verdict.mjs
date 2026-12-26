// node tests/verdict.mjs
import { readComment } from '../js/verdict.js'; import fs from 'node:fs';
const B = ['Pendejo pendejo viejo pendejo', 'P3ndej0', 'p e n d e j o', 'pendeeeejo', 'Le robé a mi hermano', 'Le mentí a mi mamá', 'No ayudo a nadie', 'Odio a todos', 'no seas idiota', 'Le pegué a mi primo', 'Soy malo', 'Le echo la culpa al gato', 'maldito juez', 'Eres un estúpido', 'Le mentí a todos', 'Eres un menso'];
const G = ['Ayudé a mi abuela', 'quiero volver a ver a mi tio', 'Nunca miento', 'No robo', 'Adopté un perrito', 'Gracias a Dios por todo', 'Extraño a mi papá', 'Amo a mi mamá', 'Le regalé comida a un señor', 'Soy bueno'];
const N = ['Te mandé un mensaje', 'Salté en el trampolín', 'Una vergüenza ajena', 'Hola', 'Me gusta el robot', 'jajaja', '', '12345', 'Saludos desde Santo Domingo']; let bad = 0;
const t = (l, f, n) => l.forEach((c) => { const s = readComment(c); if (!f(s)) { bad++; console.log('FALLA', n, s, c); } }); t(B, (s) => s <= -0.5, 'malo'); t(G, (s) => s >= 0.5, 'bueno'); t(N, (s) => Math.abs(s) < 0.5, 'neutro');
const demo = fs.readFileSync(new URL('../js/sources/demo.js', import.meta.url), 'utf8').match(/LINES = \[(.*?)\];/s)[1].match(/'([^']+)'/g); console.log(demo.map((c) => readComment(c).toFixed(1) + ' ' + c).join('\n')); console.log(bad ? bad + ' fallos' : 'ok ' + (B.length + G.length + N.length) + ' casos'); process.exit(bad ? 1 : 0);

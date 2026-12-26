// El juez lee el COMENTARIO (nunca a la persona): palabras y frases suman o restan.
// Todo ocurre en el teléfono; si no hay pistas claras, decide el azar.
const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[@4]/g, 'a').replace(/[3]/g, 'e').replace(/[1!¡]/g, 'i').replace(/0/g, 'o').replace(/\$/g, 's').replace(/[^a-z]+/g, ' ').replace(/(?:\b[a-z] ){3,}[a-z]\b/g, (m) => m.replace(/ /g, '')).replace(/([a-z])\1+/g, '$1').trim();
const stems = (s) => s.split(' ').map(norm);
// insultos: siempre restan, aunque haya un «no» delante
const INSULT = stems('pendej idiot estupid imbecil tarad mierd verg@ cabron culer ching malparid gonorre hijuep hijodep mamaguev mamahuev mamon pinche maldit asqueros inutil babos zorra marica jodet estafador ladron');
const INSULT_WORD = new Set(stems('menso mensa mensos puto puta putos putas hdp hp mmg ptm ctm tonto tonta tontos tontas feo fea basura burro burra perdedor perdedora'));
const BAD = stems('robe robo robar robab roban minti menti mentir miento mentiros engan traicion infiel burl escond golpe pegue peleo pelear odio odiar odie asesin matar venganz trampa trampos copie copio insult grit romp rompi ignor flojera envidi chisme hackea estaf abus abandon queme castig molest');
const GOOD = stems('ayud adopt rescat donar done comparti compart regal riego regar cuid abrac graci perdon disculp devuelv devolv devolvi preste presto prestar ensen salv respet apoy recicl felic bendic carin agradec consuel visit aliment invit protej cocin honest amable amor');
const SOFT_GOOD = new Set(stems('amo quiero extrano abuela abuelo abuelita abuelito mama papa hijo hija hijos familia hermano hermana amigo amiga perrito gatito perrita gatita dios estudio trabajo paz'));
const SAFE = new Set(stems('robot robots robotica golpeteo tramposito')), NO = new Set(['no', 'nunca', 'jamas', 'ni', 'sin', 'tampoco']);
const PHRASES = [[/\b(echo|eche|echar) la culpa/, -2], [/\bsin (permiso|avisar|pagar|mi pareja|decir)/, -2], [/\ba escondidas/, -2], [/\bno (dije|dijo|digo|devolvi|devuelvo|pague|pago|contesto|saludo|ayudo|ayude) ?/, -1.5], [/\b(la|las) ultim\w+ (rebanada|gall?eta|pieza|porcion|piz?a)/, -1.5], [/\bme cole\b|\bme colo\b/, -2], [/\bmate a (mi|un|una|el|la|los)\b/, -3], [/\bdeje? \w+ trastes|\bdejo los trastes|\bremojando/, -1.5], [/\bdigo ya voy/, -1.5], [/\ba los (cinco|dos|tres) dias/, -1], [/\bsoy (bueno|buena)\b/, 1.5], [/\bsoy (malo|mala)\b/, -1.5], [/\bla mitad de mi/, 2], [/\bsu lugar/, 1.5], [/\bnombre a mis plantas/, 1.5], [/\baplaudo/, 1], [/\bpina a la piz?a/, -1], [/\bseis de la manana|\ba las \w* ?de la manana/, -1], [/\bme duermo/, -1]];
const hit = (w, list) => list.some((s) => w.startsWith(s));
/** @returns {number} >0 suena bueno, <0 suena malo, 0 sin pistas */
export function readComment(text) {
  const t = norm(String(text ?? '')), W = t.split(' ').filter(Boolean); let s = 0;
  for (const [re, v] of PHRASES) if (re.test(t)) s += v;
  W.forEach((w, i) => {
    if (SAFE.has(w)) return; const neg = NO.has(W[i - 1]) || NO.has(W[i - 2]) ? -1 : 1;
    if (hit(w, INSULT) || INSULT_WORD.has(w)) s -= 3; else if (hit(w, BAD)) s -= 2 * neg; else if (hit(w, GOOD)) s += 2 * neg; else if (SOFT_GOOD.has(w)) s += 0.6;
  });
  return s;
}
export function decide(comment, rng = Math.random) { const s = readComment(comment); return Math.abs(s) >= 0.5 ? (s > 0 ? 'good' : 'bad') : rng() < 0.5 ? 'good' : 'bad'; }

// Reglas locales del juez. NO es inteligencia artificial: son verbos conjugados, sujeto, negación y contexto.
// Se usan cuando no hay un modelo de lenguaje conectado (o cuando no responde). Ante la duda, no hay veredicto.
//
// judgeLocal(texto) -> { v: 'good' | 'bad' | 'none', mixed, why }
//   mixed = la persona cuenta a la vez algo bueno y algo malo de peso parecido.

import { BUENAS, MALAS, PLANES_BUENOS, PLANES_MALOS } from './frases.js';
let PLANES;

// ---------- normalización "de oído": ayudé = ayude = alludé = hayude; devolví = debolbi
const fon = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/ch/g, 'X').replace(/h/g, '').replace(/ll/g, 'y').replace(/([a-zX])\1+/g, '$1').replace(/v/g, 'b').replace(/g(?=[ei])/g, 'j').replace(/gu(?=[ei])/g, 'g')
  .replace(/qu(?=[ei])/g, 'k').replace(/c(?=[ei])/g, 's').replace(/[cq]/g, 'k').replace(/z/g, 's');
const words = (s) => s.trim().split(/\s+/).map(fon);
const set = (s) => new Set(words(s));
/** Expresión regular escrita en español normal, comparada "de oído". */
const rx = (s) => new RegExp('(?:^| )(?:' + fon(s) + ')(?= |$)', 'g');

// ---------- verbos. Peso: positivo = bueno, negativo = malo
const VERBS = {};
const add = (stem, end, who, w, key) => { VERBS[fon(stem + end)] ??= { who, w, key }; };
/** who: 1 yo · 3 otra persona · x ambiguo sin tilde · inf · part · ger · 2 tú/orden */
function verb(inf, w, { alt, pret, part } = {}) {
  const t = inf.slice(-2), s = inf.slice(0, -2), p = alt ?? s, k = pret ?? s, A = (list, who, st = s) => list.split(' ').forEach((e) => add(st, e === '-' ? '' : e, who, w, inf)), soft = { c: 'qu', g: 'gu', z: 'c' }, S = s.slice(0, -1) + (soft[s.at(-1)] ?? s.at(-1));
  if (t === 'ar') { A('é', 1, S); A('o', 'x', p); A('amos ábamos', 1); A('aste as abas', 2); A('aron an aban a', 3, s); A('a an', 3, p); A('as', 2, p); A('aba', 'x'); A('ar arle arles arlo arla arlos arlas arme arse arnos', 'inf'); A('ado ada', 'part'); A('ando ándole ándolo ándola', 'ger'); A('ara aran arán ará', 'sub'); A('en', 'sub', S); A('aré aría', 'fut'); }
  else { A('í imos íamos', 1); A('í', 1, k); A('o', 1, p); A('iste es ías', 2); A('ió ieron yó yeron', 3, k); A('ió ieron', 3); A('e en', 3, p); A('ía', 'x'); A('ían', 3); A(t + ' ' + ['le', 'les', 'lo', 'la', 'los', 'las', 'me', 'se', 'nos'].map((c) => t + c).join(' '), 'inf'); if (part) add(part, '', 'part', w, inf); else A('ido ida', 'part'); A('iendo iéndole iéndolo', 'ger', k); A('iera ieran', 'sub', k); A('a an', 'sub', p); A(t + 'é ' + t + 'ía', 'fut'); }
}
for (const [w, list] of Object.entries({
  3: 'ayudar rescatar salvar donar adoptar devolver:devuelv::devuelto cuidar socorrer defender:defiend curar auxiliar abrigar',
  2: 'regalar compartir prestar perdonar visitar consolar:consuel alimentar enseñar proteger acompañar apoyar reciclar respetar invitar agradecer:agradezc aconsejar felicitar disculpar colaborar animar obsequiar hospedar motivar elogiar reforestar consentir:consient:consint',
  1: 'abrazar limpiar barrer lavar cocinar sembrar:siembr trapear regar:rieg planchar',
  '-4': 'matar asesinar violar secuestrar envenenar atropellar apuñalar',
  '-3': 'robar golpear pegar estafar engañar maltratar traicionar insultar hurtar humillar atracar agredir abusar extorsionar amenazar raponear patear cachetear torturar quemar acosar lastimar escupir hackear chantajear apalear atacar vandalizar asaltar manosear acuchillar linchar ahorcar disparar encerrar:encierr intimidar hostigar amordazar defraudar sabotear zarandear',
  '-2': 'mentir:mient:mint calumniar culpar burlar ignorar destruir gritar empujar jalonear odiar abandonar difamar discriminar plagiar copiar chismosear tumbar aruñar rayar botar sobornar envidiar ofender dañar romper:::roto criticar morder:muerd acusar excluir pelear molestar despreciar ridiculizar menospreciar ningunear falsificar contaminar arruinar estropear incendiar pellizcar perjudicar amedrentar denigrar embaucar regañar malgastar desperdiciar ensuciar',
})) for (const it of list.split(' ')) { const [inf, alt, pret, part] = it.split(':'); verb(inf, +w, { alt: alt || undefined, pret: pret || undefined, part }); }
for (const f of ['rompido']) add(f, '', 'part', -2, 'romper');
add('devuelva', '', 'sub', 3, 'devolver');
// sustantivos que se confunden con verbos: «la ayuda», «un robo», «mi regalo»
const NOUN = set('ayuda robo regalo abrazo grito insulto engaño visita quema mata cura pega cuido copia culpa burla invita ataque'), ART = set('el la un una mi su los las unos unas tu ese esa este esta mucha mucho algun ningun de con sin otro otra');
// verbos que solo valen con complemento («boté la basura» no es malo)
const NEED = { botar: rx('(a|al) (mi|un|una|el|la|su)( \\w+)?|en la calle|por la ventana|al rio|al piso'), rayar: rx('(el|al|su) (carro|cuaderno|pared|moto)( \\w+)?|la pared|las paredes'), tumbar: rx('a (un|una|mi|unos|varios)|le|les|plata'), quemar: rx('casa|carro|a (mi|un|una)|bosque|ropa|basura'), morder: rx('a (mi|un|una)|lo|la|le'), romper: rx('le|les|de (mi|un|una|la|el)|del|a proposito|vidrio|promesa|corazon'), dañar: rx('le|les|de (mi|un|una)|del|a proposito|carro|parque|ajen\\w+'), regar: rx('plantas|matas|flores|jardin'), pelear: rx('con|a'), ignorar: rx('a|lo|la|los|las|le'), copiar: rx('examen|tarea|en|le|del?|parcial'), pegar: rx('le|les|a|lo|la'), patear: rx('a|le|lo|la|al'), curar: rx('a|lo|la|le|al'), abandonar: rx('a|lo|la|los|las|al'), matar: rx('a|al|lo|la|los|las') };

// ---------- frases y expresiones colombianas (en primera persona)
const PH = [
  [3, 'le di (la|una) mano|di una mano|ech[ea] una mano|le ech[ea] la mano|le hice (el|un) (favor|cruce|dos|catorce|mercado)|hice (el|un) favor|le hice mercado|hice (una )?(vaca|colecta|recolecta)( \\w+)? para|done sangre|dono sangre|hice (una )?donacion'],
  [3, '(le|les) (di|doy|lleve|llevo|compre|compro|serbi|gaste|gasto|consegui|prepare) (\\w+ ){0,3}(comida|agua|plata|ropa|mercado|abrigo|trabajo|almuerzo|desayuno|cena|pan|remedios|medicinas|medicina|juguetes|cobija|cobijas|sopa|zapatos|dinero|tinto|un techo|la mitad|flores|regalo|helado)'],
  [3, 'di (\\w+ )?(comida|agua|ropa|plata|limosna) a|cedi (el|mi|la) (puesto|asiento|silla|turno)|(le|les) (di|cedi|doy) (el|mi) (puesto|asiento|silla|turno)|le guard[eo] (el|su) (puesto|lugar)( \\w+)?|recogi (la )?basura|recogi (a )?(un|una) (perrito|perrita|gatito|gatita|perro|gato|gata)'],
  [2, '(le|les) (di|doy) (un )?(consejo|animo|las gracias|besos?|buenas noticias)|di las gracias|pedi (perdon|disculpas?)|le pedi (perdon|disculpas?)|dije la berdad|digo la berdad|sake a pasear a|llam[eo] a mi (mama|papa|abuela|abuelo|abuelita|madre|padre)|pag(ue|o) (la|las|mi|mis) deudas?'],
  [1, '(le|les) (di|doy) (un )?abrazo'],
  [3, 'pare (la|una) pelea|separe (a los que peleaban|una pelea|la pelea)|atrape (al|a un) ladron|entregu?e la billetera|sake (a|del|de la|al) (un |una )?(\\w+ )?(del|de la) (rio|incendio|fuego|agua|piscina)'],
  [-3, '(le|les) (di|doy|meti|mande|solte|pegue|sampe) (\\w+ ){0,2}(golpes?|puños?|puñetazo|patadas?|cachetadas?|coscorron|cocotazo|cocotazos|correazos?|totazo|totaso|trompadas?|bofetada|pata|pela|duro|jeta|muenda|beneno|garrote|palo)|(le|les) di (en la (jeta|cara|cabeza|geta)|duro|bala|plomo)|(lo|la|le|los) (casque|caske|casco|encendi a \\w+|cogi a (golpes|patadas|puños|pata))|(lo|la|le) agarre a \\w+'],
  [-3, '(le|les|se) (kite|kito|saque|saco|cogi|baje|arrebate|escondi|gaste|tumbe) (\\w+ ){0,3}(plata|dinero|celular|billetera|billete|cosas|bolso|bolsa|cartera|comida|almuerzo|lonchera|bicicleta|cicla|moto|juguete|juguetes|joyas|puesto|asiento|novia|novio|tareas?|gafas|zapatos|dulces|ropa|lapiz|cuaderno|llaves|luca|lucas|plante|todo)'],
  [-3, '(le|les) (puse|pongo|meti|pegue) (los )?(cachos|cuernos|cacho)|puse los cachos|fui infiel|soy infiel|le fui infiel|hice trampa|hago trampa|hice (un )?fraude|le meti la mano al (bolsillo|bolso)|me quede con (la plata|las bueltas|lo ajeno|el dinero|el cambio|su \\w+|la billetera|el celular)'],
  [-2, 'me cole|me cuelo|hice conejo|le hice conejo|me fui sin pagar|sali sin pagar|cape (clase|colegio)|le (eche|echo|echado) la culpa|(les|le) (dije|digo|invente) (\\w+ )?(mentiras?|groserias?|chismes?|cosas feas)|dije mentiras?|invente (un )?chismes?|deje (plantad[oa]|bestid[oa]|en bisto)( \\w+)?|(lo|la) deje (plantad[oa]|metid[oa]|botad[oa]|tirad[oa])|deje (plantad[oa]|tirad[oa]) a|en bisto a'],
  [-2, 'me comi (el|la|los|las|lo) (\\w+ ){1,4}(de|del) (mi|mis|mi \\w+|otro|la|un|una|besino|hermano)|me comi su \\w+|me comi la ultima \\w+|(bot|tir|ech|arroj)e (la )?basura (en|a) (la|el) (calle|rio|parque|anden|piso)|bote basura( en)?|hice llorar|hice caer|hice sufrir|hice daño|le hice (daño|la bida imposible|bullying|matoneo|una maldad)|trate mal|(lo|la|le) trate mal|le (mame|mamo) gallo|le sake la (piedra|lengua)|le tire (\\w+ )?(piedras?|agua|huebos?)|le jale el pelo|le puse (el pie|sancadilla|la sancadilla)|hable mal de|me salte (la|una) fila|bendi droga|le di droga'],
  // jerga y rodeos de chat (mexicano y colombiano)
  [-3, '(le|les) (dije|menti) (a [^ ]+ ([^ ]+ )?)?que estaba enferm[oa]|dije que (fue|habia sido) (otro|otra|mi [^ ]+)|(le|les) (puse|eche) (sal|picante|chile|pimienta|jabon|pegamento|laxante) (a|al|en)|me gaste (la|el) (plata|lana|dinero|biyete) (de la renta|del arriendo|de mi (mama|papa)|de la comida|de la colegiatura)|me (eche|zampe|trage|acabe|comi) (el|la|lo|los|las) ([^ ]+ ){0,4}(no era mi[oa]|de mi ([^ ]+))|me comi (las|los) (sobras|restos) de|me hice (el|la) (dormid[oa]|loc[oa]|wey|guey|bob[oa]|sord[oa]|marica|tont[oa])|me (agarre|di|arme) (a|de) (madrasos|golpes|putasos|trompadas|punos|chingadasos)|(le|les) pinte (la cara|el pelo)|(le|les) (hise|hice) (una )?(broma pesada|maldad)|casi le da (un )?(infarto|paro|algo)|(le|les) (di|meti|sampe|solte|plante) (un |una )?(sape|zape|lapo|chanclaso|calbaso|madraso|putaso|chingadaso|pellizco|mordisco|empujon)|(hable|habla) (pestes|mierda|feo|basura) de|a sus espaldas|(bote|tire|arroje|avente) (un|una|a mi|al|el|la) (gato|gatito|perro|perrito|cachorro|animal)|no (le|les )?(quise|quize) (dar|ayudar|prestar)[^ ]*|insultandol[oae]s?|me (chingue|jambe|trage|clave|chute) (el|la|lo|los|las) ([^ ]+ ){0,4}(de mi [^ ]+|no era mi[oa])|(dije|le dije a [^ ]+ [^ ]+) que (iba|estaba|estaria) .* (y )?me (fui|sali)|(le|les) (ponche|poche|desinfle|chinge|jodi|descompuse)|(me lleve|agarre|tome) .*sin pagar|(le|les) (revise|cheque|esculque|espie) (el|su) (celular|cel|telefono|mochila|bolso)|(le|les) rompi el corason'],
  [3, '(le|les) (di|sedi|deje) (mi|el) (lugar|puesto|asiento|silla)|(le|les) (marque|llame|escribi) a (mi )?(mama|papa|abuela|abuelo|abuelita|abuelito|jefa|jefe) (pa|para) (desirle )?(que )?(lo|la) (quiero|amo|extrano)|no me quede con (el cambio|las bueltas|el dinero|la plata|la lana)|se lo (regrese|devolvi|regrese|entregue)|(le|les) pague (el|la|su) (pasaje|comida|boleto|cuenta|almuerzo|camion|bus|medicina|medicinas)|(me quede|estuve) (con|al lado de) (el|ella|[^ ]+) toda la (noche|tarde)|me quede a (limpiar|ayudar|recoger|barrer|cuidar)|(le|les) di (ride|raite|aventon|un aventon)|(le|les) (hise|hice) de (comer|cenar|desayunar)'],
  [3, '(le|les) di posada|(le|les) (cargue|cargo) (las bolsas|el mercado|las cosas|la maleta)|(le|les) (tendi|tiendo) la mano|hice (un )?boluntariado|hise (un )?boluntariado|(le|les) ense[nñ]e a (leer|escribir)|segui la regla de ayudar'],
  [-3, 'maneje (borracho|borracha|tomad[oa]|ebri[oa])|(le|les) falte (al|el) respeto|(le|les) saque el dedo|(le|les) meti (el pie|sancadilla)|(le|les) levante la mano'],
  [-2, 'me pase el semaforo( en rojo)?|(tome|cogi|agarre|use) (\\w+ ){0,3}sin (permiso|abisar|pedir)|(le|les) conteste (mal|feo)|(le|les) hice (el|un) feo|me porte mal con'],
  [2, '(le|les) (hice|preparé) (el|la) (desayuno|almuerzo|cena|comida)'],
  [1, 'tendí (mi|la|las) camas?|hice (las tareas|la tarea|el aseo|aseo|el oficio|oficio|los oficios)|saqué la basura|hice ejercicio|salí a (trotar|correr)|estudié (para|pa) (el|un|mi) (examen|parcial)|(arreglé|organicé|ordené|limpié) (mi|el|la) (cuarto|casa|pieza|cocina|baño|llave)|(oré|recé) por|me porté (bien|juicioso|juiciosa)|fui a (trabajar|estudiar)'],
  [2, 'bañé (a )?mi (perro|perrito|perra|abuela|abuelo|hijo|hija|hermanito|hermanita)|(le )?(dije|digo) a mi \\w+ que (la|lo|le) (amo|quiero)|madrugué a (trabajar|camellar)|trabajé (para|pa) (mantener|sostener|ayudar)( a)? mis?|ahorré (para|pa) (la casa|el regalo|los remedios|el estudio) de mi|(le|les) abrí la puerta a|(le|les) (celebré|organicé) el cumpleaños|(le|les) (llevé|di) flores|saqué (a )?(pasear|caminar)|(saqué|sacamos) buenas notas|(le|les) (di|dije) (ánimos|palabras bonitas|cosas bonitas)'],
  [3, 'llevé a (mi )?\\w+ (al|a la) (médico|doctor|hospital|clínica|veterinario|colegio|escuela)|pagué (el|la) (almuerzo|comida|pasaje|cuenta|recibo|arriendo|medicina) (de|a) (mi|un|una)|empujé (el|la) (carro|moto|silla de ruedas) (de|a)|(le|les) (hice|hago) las compras|llamé a (la ambulancia|los bomberos)'],
  [-3, '(tiré|boté|aventé|arrojé|empujé|lancé) a (mi |un |una )?\\w+ (\\w+ )?(por|de|desde|a) (un |una |el |la |las |los )?(barranco|abismo|balcón|ventana|escaleras|piscina|río|puente|techo|calle|carro|precipicio|hueco)|(tiré|aventé|empujé) a mi (abuela|abuelo|abuelita|abuelito|mamá|papá|hermano|hermana|hermanito|hermanita|primo|prima|hijo|hija|amigo|amiga|perro|gato)|(le|les) (escondí|quité|boté) (el|la|los|las) (bastón|muletas|silla de ruedas|dulce|dulces|comida|audífonos|control|medicina|medicinas|remedios|juguete)|(lancé|tiré) (una )?piedra|(le|les) pinché (las llantas|la llanta|el balón)|quemé (la|el) (tarea|cuaderno|ropa|casa|carro) (de|a)|(le|les) pasé (el carro|la moto|la bicicleta) por encima|dejé sin comer a'],
  [-2, 'me volé (del|de) (colegio|clase|la clase|la casa)|me escapé (del colegio|de clase|de la casa)|dejé a mi \\w+ (solo|sola|botado|botada|tirado|tirada)|(le|les) (jalé|halé) (el|la|las) (pelo|orejas|oreja|cola)|(le|les) (corté|rapé) (el pelo|el cabello|las cejas) a (mi )?\\w+ (dormido|dormida|sin permiso)|no (le |les )?quise (dar|ayudar|prestar)\\w*|(le|les) (di|metí|pegué) (un )?susto|le saqué la silla'],
  [3, '(le |les )?di (mi |una |un )?(chaqueta|saco|cobija|zapatos|limosna|propina)|(le|les) di de (comer|beber)|le cambié el pañal|compré comida (para|pa) (los|las|un|una)|(le|les) compré \\w+ a un (vendedor|señor|niño) de la calle|(saqué|jalé) a (mi |un |una )?\\w+ (del|de la) (río|fuego|agua|piscina|incendio|hueco)|apagué (un|el) (incendio|fuego)|(encontré|hallé) (un|una) \\w+ y (lo|la) (entregué|devolví)|empujar (un|el) (carro|moto) (varado|dañado)|levanté a (un|una) (señor|señora|anciano|anciana|niño|niña|abuelo|abuela)|llevé (un|una|mi|al|a mi|a un) (\\w+ )?(herido |enfermo )?(al|a la) (veterinario|hospital|médico|clínica|doctor)'],
  [2, '(le|les) (mandé|envié|giré) (plata|dinero) a (mi|un|una)|pagué (las|la) deudas? de (mi|un|una)|pagué el recibo|(le|les) guardé (comida|almuerzo|un plato)|trabajé duro (para|pa|por)|(le|les) (construí|hice) una casita|(le|les) leí (un )?cuento|jugué con mi (hijo|hija|hermanito|hermanita|sobrino|sobrina|primo|prima|perro)|(le|les) arreglé (el|la|su) \\w+|(le|les) corté el pasto|(le|les) cargué (las|la|los|el) \\w+|(le|les) (hice|escribí) una carta|(le|les) preparé (una sorpresa|la comida|el desayuno|la cena)|ahorré (para|pa) ayudar'],
  [-3, '(pateé|amarré) (a )?(un|una|mi|al|el|la) (perro|perra|gato|gata|animal|mascota)|(tiré|lancé) (piedras?|huevos) a|maté (un|una) (pájaro|animal|paloma)|quemé (hormigas|un árbol|el árbol|un bosque)|(le|les) prendí fuego|prendí fuego a|(choqué|estrellé) (\\w+ ){0,3}y (me fui|me volé|salí corriendo)|(cogí|tomé|saqué) (plata|dinero) (de|del) (la|una|el) (tienda|caja|negocio)|(le|les) (tiré|boté|rompí) (el|la) (celular|cel|computador|televisor|teléfono)'],
  [-2, '(le|les) dije (gorda|gordo|feo|fea|bruto|bruta|tonto|tonta|idiota|estúpido|estúpida)|me besé con (el|la) (novio|novia|esposo|esposa|pareja)|vendí (el|la|los|las) (\\w+ ){0,4}sin permiso|pinté (las|la) paredes? (del|de la|de un|de una)|(le|les) quité (la|el) (silla|lápiz|cuaderno|puesto|celular|juguete)|(le|les) vendí (un|una) \\w+ (dañado|dañada|falso|falsa|malo|mala)|(revisé|chismosié|espié) (el|su) (celular|cel|teléfono|bolso|diario)|conté (el|un) secreto|(le|les) hablé mal|hablé a (espaldas|las espaldas)|(le|les) lancé agua|desperté a (mi|un|una) \\w+ con (un )?(pito|grito|agua|corneta)|me gasté (la|el) (plata|dinero|sueldo) (\\w+ ){0,3}en (trago|cerveza|apuestas|juegos|vicio)|dejé a mi (novia|novio|esposa|esposo) por|toqué (el )?timbre (\\w+ ){0,3}(y )?salí corriendo|dejé a mi (hijo|hija|hermanito|perro|abuelo|abuela) sin comer'],
].map(([w, s]) => [w, rx(s)]);
// frases negadas que sí son una acción mala u omisión
const ACROSS = [rx('(estaba triste|estaba mal|estaba yorando) y (yo )?(me quede con|lo escuche|la escuche|lo acompane|la acompane)')];
// acciones que se cuentan en dos partes («choqué y me fui»): se miran en la frase entera. Con «no» delante no cuentan.
const WHOLE = [[3, rx('(encontré|hallé) (un|una) \\w+ y (lo |la )?(entregué|devolví)|ayudé a empujar (un|el) (carro|moto) (varado|dañado)')], [-3, rx('(choqué|estrellé) (\\w+ ){1,3}y (me fui|me volé|salí corriendo)|(le |les )?toqué (el )?timbre (\\w+ ){0,3}y salí corriendo')]];
for (const [w, list] of [[3, BUENAS], [-3, MALAS]]) WHOLE.push([w, rx(list.trim().split('\n').join('|'))]);
const OMIT = rx('no (le |les |lo |la |los |las |se |me |nos )*(debolbi|debuelbo|pague|pago|kise ayudar\\w*|kise debolber\\w*|salud[eo]|dije la berdad|digo la berdad|respet[eo])');

const FUN = rx('(el|su|un|tu|muchos) corason(es)?( \\w+)?|el show|(un|el|unos) besos?|la atension|la sonrisa|una sonrisa|suspiros|el tiempo|el ambre|la ganas?|las ganas|la curiosidad|(una?|la|las|el|los|unos|unas|varias|varios) (cucaracha|cucarachas|mosca|moscas|sancudo|sancudos|araña|arañas|ormiga|ormigas|mosquito|mosquitos|raton|rata)');
const GAME = rx('en (el |un |los )?(juego|juegos|bideojuego|bideojuegos|free fire|fornite|fortnite|minecraft|gta|parkes|ajedres|sueño|sueños|la pelicula|una pelicula)|jugando|una broma(?! pesada| a )|es broma|mentiras? mentiras?|(?<!enfermo y )era mentira|es mentira|naa? mentira|mentira jaja');
const HARM = rx('(a |para )?(que se )?(caerse|kaerse|golpearse|lastimarse|tropesarse|matarse|sufrir|escapar de la carcel|aser trampa|eskapar de la karsel)');
// «ayudé a que se cayera», «logré que la echaran»: lo que importa es lo que se provocó, no el primer verbo
const HURT = 'cayera|caiga|caer|caerse|golpeara|golpee|golpear|golpearse|lastimara|lastime|lastimar|lastimarse|tropezara|tropiece|tropezar|tropezarse|resbalara|resbale|resbalar|resbalarse|muriera|muera|morir|morirse|llorara|llore|llorar|sufriera|sufra|sufrir|perdiera|pierda|perder|quemara|queme|quemarse|ahogara|ahogue|ahogarse|enfermara|enferme|enfermarse|rompiera|rompa|pegaran|peguen|robaran|roben|atropellaran|echaran|despidieran|castigaran|arrestaran|regañaran';
const HELPS = 'recuperara|recupere|sanara|sane|mejorara|mejore|comiera|coma|estudiara|estudie|aprendiera|aprenda|levantara|levante|encontrara|encuentre|salvara|salve|ganara|gane|consiguiera|consiga|atraparan|atrapen|capturaran|capturen';
const CAUSES = set('ayude logre hice provoque deje permiti consegui'), GAINS = rx('peso|el miedo|la pena|la timidez|la berguensa|el bisio');
const lead = (mid) => new RegExp('^(?:\\S+ ){0,4}?' + mid);
const caused = (list, inf) => [lead(fon('(?:a |para )?que (no )?(?:(?:se|le|lo|la|les|los|las) |(?:mi|mis|un|una|el|la|su) [^ ]+ )*(?:' + list + ')(?= |$)').replace(/\(no \)/, '(no )')), inf ? lead('a (no )?(?:' + fon(list) + ')(?= |$)') : null];
const HARMS = caused(HURT, true), GOODS = caused(HELPS, false);
const CRIME = rx('(\\w+ )?(robo|robos|ladron|ladrones|ladrona|ratero|rateros|ratas|maltrato|maltratador|abuso|abusador|acoso|acosador|pelea|estafa|estafador|asalto|atraco|atracador|incendio|secuestro|matoneo|bullying|bulin|fraude|accidente|injusticia)');

const CLIT = set('me te le les lo la los las se nos yo ya nada a nadie nunca siempre mas ni jamas en mi vida he habia hemos hubiera tampoco si'), NEG = set('no nunca jamas tampoco ni');
const PEOPLE = set('amigo amiga amigos amigas hermano hermana hermanos hermanas mama papa mamá abuela abuelo abuelita abuelito vecino vecina vecinos jefe jefa profe profesor profesora primo prima primos tio tia novio novia ex perro perra gato gata señor señora niño niña niños ladron ladrones compañero compañera compañeros parcero parcera parce man manes gente policia esposo esposa juez tipo tipa vieja viejo muchacho muchacha sobrino sobrina hijo hija hijos padre madre padres suegra suegro cuñado cuñada alguien ellos ellas ella nadie usted ustedes pelao pelaos llave doctor alcalde presidente politicos marido mujer hombre conductor');
const PREP = set('a al de del con por para sin contra entre'), LINK = set('mi mis un una el la los las su sus tu ese esa otro otra unos unas mejor propio propia');
const HYPO = set('quiero queria quisiera quisiéramos voy vamos iba gustaria ojala podria deberia debo pienso pensaba pense casi imagino imagine soñe sueño quizas talvez encantaria deseo planeo'), REFUSE = set('evite evito impedi impido frene detuve pare prohibi');
const DENOUNCE = set('denuncie denuncio atrape capture reporte acuse avise sapee delate confronte enfrente persegui'), HELP = set('ayude ayudo ayudamos colabore'), TRY = set('intente trate probe'), STOP = set('deje'), MAKE = set('obligue mande pedi pague'), THEY = set('dicen dijeron acusan acusaron acuso culparon culpan mandaron obligaron quiso queria intento trato pidio pidieron');

// distancia de edición <= 1 (letra cambiada, sobrante, faltante o dos cruzadas)
function near(a, b) { if (Math.abs(a.length - b.length) > 1) return false; let i = 0; while (i < a.length && a[i] === b[i]) i++; const A = a.slice(i), B = b.slice(i); return A.slice(1) === B.slice(1) || A.slice(1) === B || A === B.slice(1) || (A[0] === B[1] && A[1] === B[0] && A.slice(2) === B.slice(2)); }
const FORMS = Object.keys(VERBS).filter((f) => f.length >= 5), SAFE = set('visto vista atrape atrapo comparo compare comprar compre prestamo preste cuidado cuidados robot robots mental mente mentol matas matar pagar pegado estudio estudios invierno regular regalar cocina cocinas animal animales ayuda gritos defensa llevar llorar');
function find(tok) { if (VERBS[tok]) return VERBS[tok]; if (tok.length < 5 || SAFE.has(tok)) return null; const c = FORMS.filter((f) => f[0] === tok[0] && near(tok, f)); return c.length && c.every((f) => VERBS[f].key === VERBS[c[0]].key) ? VERBS[c[0]] : null; }

const TXT = { good: 'ayudar o cuidar a alguien', bad: 'hacer daño o aprovecharse de alguien' };

export function judgeLocal(text) {
  const raw = String(text ?? '').toLowerCase().replace(/[\u200b-\u200f\ufe0f]/g, ''); const acts = []; let otherBad = false, told = false;
  // «Mi amigo robó | y yo lo denuncié»: cada parte se analiza con su propio sujeto
  const parts = raw.replace(/\b(xq|porq|pq)\b/g, 'porque').replace(/(^|\s)[qk](?=\s)/g, '$1que').replace(/([.,;:!¡?¿\n]+)/g, ' $1 ').split(/[.,;:!¡\n¿]+|\s(?:y luego|y después|y despues|y|pero|e|aunque|entonces|luego|después|despues|porque|sino|mientras)\s(?!(?:golpear|pegar|robar|lastimar)\w*)/);
  const said = ' ' + clean(raw).map(fon).join(' '); if (GAME.test(said) && !/gaste la (plata|tarjeta)/.test(said)) { GAME.lastIndex = 0; return none('Parece un juego, un sueño o una broma.'); } GAME.lastIndex = 0;
  if (clean(raw).length < 2) return none('No cuenta una acción clara.');
  const whole = ' ' + clean(raw).map(fon).join(' '); for (const re of ACROSS) { re.lastIndex = 0; if (re.test(whole)) acts.push(3); re.lastIndex = 0; }
  for (const [w, re] of WHOLE) { re.lastIndex = 0; const m = re.exec(whole); re.lastIndex = 0; if (m && !whole.slice(0, m.index).split(" ").some((t) => NEG.has(t))) return { v: w > 0 ? 'good' : 'bad', mixed: false, why: `La acción narrada es ${TXT[w > 0 ? 'good' : 'bad']}.` }; }
  let subj = null;   // sujeto heredado: «mi amigo robó y mintió»
  for (const part of parts) {
    const ask = part.includes('?') || /^\s*(c[oó]mo|qui[eé]n|cu[aá]ndo|d[oó]nde|cu[aá]l)\s/.test(part), W = clean(part); if (!W.length) continue; const F = W.map(fon), line = ' ' + F.join(' '), used = new Set();
    const has = (re) => { re.lastIndex = 0; return re.test(line); }; if (has(CRIME)) otherBad = true;
    const negAt = (i) => { for (let j = i - 1; j >= 0 && j >= i - 6; j--) { if (NEG.has(F[j])) return F[j + 1] === 'solo' || F[j + 1] === 'solamente' ? false : true; if (!CLIT.has(F[j])) return false; } return false; };
    const hypoAt = (i) => F.slice(Math.max(0, i - 5), i).some((t) => HYPO.has(t)) || (W[0] === 'si' && i < 5 && !/[éí]$/.test(W[i] ?? ''));
    const who = (i) => { for (let j = i - 1; j >= 0; j--) { if (F[j] === 'yo') return 1; if (W[j] === 'él' || (F[j] === 'el' && j === i - 1)) return 3; if (PEOPLE.has(F[j])) { let k = j - 1; while (k >= 0 && LINK.has(F[k])) k--; if (k < 0 || !PREP.has(F[k])) return 3; j = k; } } return null; };
    const push = (w, i, len = 1) => { acts.push(w); for (let j = i; j < i + len; j++) used.add(j); };
    const idx = (m) => line.slice(0, m.index).split(' ').length - 1;
    if (ask && !/(^|\s)\S+[éí](\s|$)/.test(part)) continue;

    for (const m of line.matchAll(OMIT)) { const i = idx(m); if (who(i) !== 3) push(-2, i, m[0].trim().split(' ').length); }
    for (const [w, re] of PH) for (const m of line.matchAll(re)) {
      const i = idx(m), n = m[0].trim().split(' ').length; if (used.has(i) || used.has(i + n - 1) || who(i) === 3 || hypoAt(i)) continue;
      if (W.slice(i, i + n).some((t) => /ó$/.test(t))) continue;             // «le quitó» no lo hizo quien escribe
      if (negAt(i)) { for (let j = i; j < i + n; j++) used.add(j); if (w > 0) acts.push(-1); continue; } push(w, i, n);
    }

    for (let i = 0; i < F.length; i++) {
      if (used.has(i)) continue; const f = F[i], prev = F[i - 1], a = W[i];
      if (NOUN.has(f) && ART.has(prev) && !/[éó]$/.test(a)) continue;
      const neg = negAt(i), hyp = hypoAt(i);
      if (DENOUNCE.has(f) && !/ó$/.test(a) && who(i) !== 3) { const rest = ' ' + F.slice(i).join(' '); if (/ (falsamente|mentira)/.test(rest)) push(-3, i); else if (!neg && !hyp) { told = true; used.add(i); } continue; }
      if (REFUSE.has(f) && !/ó$/.test(a) && who(i) !== 3 && !hyp) {          // evité que le robaran
        const later = F.slice(i + 1).map(find).find((v) => v); const bad = (later && later.w < 0) || (has(CRIME) && !later) || has(rx('se (caiera|cayera|lastimara|matara|aogara|kemara|golpeara|perdiera)'));
        if (later?.who === 'inf' && bad) { used.add(F.findIndex((t, j) => j > i && find(t))); continue; }
        if (bad) push(neg ? -2 : 3, i); else if (later && later.w > 0) push(neg ? 2 : -2, i); if (later) for (let j = i; j < F.length; j++) used.add(j); continue;
      }
      if (CAUSES.has(f) && !/ó$/.test(a) && who(i) !== 3) {
        const rest = F.slice(i + 1).join(' '), hit = (L) => L.map((re) => re?.exec(rest)).find(Boolean), bad = hit(HARMS), good = bad ? null : hit(GOODS), m = bad ?? good;
        GAINS.lastIndex = 0;
        if (m) { if (!hyp && !GAINS.test(' ' + rest)) { const prevented = !!m[1]; if (bad) { if (!(neg && f !== 'deje' && f !== 'permiti' && !prevented)) push(prevented || neg ? 3 : -3, i); } else push(neg || prevented ? -2 : 2, i); } for (let j = i; j < F.length; j++) used.add(j); continue; }
        if (/^(?:\S+ ){0,4}?(?:a |para )ke /.test(rest) && f !== 'deje') { for (let j = i; j < F.length; j++) used.add(j); continue; }   // «ayudé a que…» algo desconocido: mejor preguntar
      }
      if (HELP.has(f) && /^a (?:eskapar|uir)(?= |$)/.test(F.slice(i + 1).join(' ')) && !/insendio|fuego|derumbe|peligro|maltrato|violensia/.test(line)) { for (let j = i; j < F.length; j++) used.add(j); continue; }   // ¿escapar de qué? mejor preguntar
      if (STOP.has(f) && F[i + 1] === 'ke') { const v = F.slice(i + 2).map(find).find(Boolean); if (v) { if (who(i) !== 3 && !hyp) push(neg ? (v.w < 0 ? 3 : -2) : (v.w < 0 ? -2 : 2), i); for (let j = i; j < F.length; j++) used.add(j); } continue; }
      if (STOP.has(f) && F[i + 1] === 'de') { const v = find(F[i + 2] ?? ''); if (v) { if (who(i) !== 3 && !hyp) push(neg ? Math.sign(v.w) * 2 : -Math.sign(v.w) * 2, i, 3); } continue; }
      if (f === 'nege' && prev === 'me' && F[i + 1] === 'a') { const v = find(F[i + 2] ?? ''); if (v) push(-Math.sign(v.w) * 2, i, 3); continue; }
      if (f === 'mate' && !/é$/.test(a) && /(^| )(explike|ensene|klase|de|tarea|examen|en)( |$)/.test(F.slice(Math.max(0, i - 2), i).join(' '))) continue;   // «mate» de matemáticas
      const v = find(f); if (!v || v.who === 2 || v.who === 'fut') continue;
      if (NEED[v.key]) { const re = NEED[v.key]; re.lastIndex = 0; const near_ = ' ' + F.slice(Math.max(0, i - 2), i).concat(F.slice(i + 1)).join(' '); if (!re.test(near_)) continue; }
      { FUN.lastIndex = 0; if (v.w < 0 && FUN.test(' ' + F.slice(i + 1, i + 5).join(' '))) { used.add(i); continue; } }
      const before = F.slice(0, i), gov = (S) => before.findLastIndex((t) => S.has(t)); let w = v.w, ok = false, third = false;
      const s = who(i) ?? (v.who === 3 || v.who === 'x' ? subj : null);
      if (v.who === 3 || /ó$/.test(a)) third = true;
      else if (v.who === 1) { if (s === 3 && !/[éí]$/.test(a) && !CLIT.has(prev) || (prev === 'ke' && !/[éí]$/.test(a) && before.length < 2)) third = true; else ok = true; }
      else if (v.who === 'x') s === 3 ? (third = true) : (ok = true);
      else if (v.who === 'part') { const h = F[i - 1], h2 = F[i - 2]; if (['e', 'emos'].includes(h) || ['e', 'emos'].includes(h2)) ok = true; else if (h === 'aber') ok = gov(THEY) < 0; else if (h === 'abia') s === 3 ? (third = true) : (ok = true); else if (['a', 'an', 'abian'].includes(h) && h !== 'a') third = true; }
      else if (v.who === 'ger') { if (before.some((t) => ['estoy', 'estube', 'ando', 'sigo', 'segi', 'bibo', 'pase', 'paso', 'boy', 'termine', 'bolbi', 'gane'].includes(t)) || (before.includes('estaba') && s !== 3) || (before.includes('andaba') && s !== 3)) ok = true; else if (s === 3) third = true; }
      else if (v.who === 'inf') {
        if (gov(THEY) >= 0 || hyp) { used.add(i); continue; }
        const h = gov(HELP), t = gov(TRY);
        if (h >= 0) { used.add(i); continue; }
        else if (t >= 0) { w = Math.sign(w) * 2; ok = !negAt(t); }
        else if (gov(MAKE) >= 0 && F.includes('a')) ok = w < 0;
        else ok = before.some((x) => ['logre', 'pude', 'fui', 'puse', 'tube', 'empese', 'comense', 'bolbi', 'termine', 'pase', 'bine', 'sali', 'corri', 'decidi', 'suelo', 'atrebi', 'entre', 'alcanse'].includes(x) || (x === 'por' && w > 0)) && s !== 3;
        const g = before.findLastIndex((x) => ['logre', 'pude', 'fui', 'puse', 'tube', 'decidi', 'atrebi', 'kise', 'alcanse'].includes(x)); if (g >= 0 && negAt(g)) { if (F[g] === 'kise' && w > 0) acts.push(-2); used.add(i); continue; }
      }
      if (third) { subj = 3; if (v.w < 0) otherBad = true; used.add(i); continue; }
      if (!ok || hyp) continue; subj = 1;
      if (HELP.has(f) && (has(HARM) || F.slice(i + 1).some((t) => { const q = find(t); return q && q.who === 'inf' && q.w < 0; }))) { if (neg) used.add(i); else push(-3, i); F.forEach((t, j) => { if (find(t)?.who === 'inf') used.add(j); }); continue; }
      if (neg) { used.add(i); if (w > 1) acts.push(-2); continue; }            // «no ayudé» resta; «no robé» no prueba nada
      if (w < 0 && w > -4 && has(rx('sin kerer|por accidente|sin kulpa|sin intension'))) { used.add(i); continue; }
      push(w, i);
    }
    if (who(F.length) === 1) subj = 1;
  }
  if (told && otherBad) acts.push(3);             // denunció algo malo que hizo otra persona
  const G = acts.filter((x) => x > 0).reduce((s, x) => s + x, 0), B = -acts.filter((x) => x < 0).reduce((s, x) => s + x, 0);
  if (!G && !B) {
    PLANES ??= [['good', PLANES_BUENOS], ['bad', PLANES_MALOS]].map(([v, l]) => [v, rx(l.trim().split('\n').join('|'))]);
    for (const [v, re] of PLANES) { re.lastIndex = 0; const m = re.exec(whole); re.lastIndex = 0; if (m && !whole.slice(0, m.index).split(' ').some((t) => NEG.has(t))) return { v, mixed: false, why: `La acción narrada es ${TXT[v]}.` }; }
  }
  if (!G && !B) return none(otherBad ? 'Cuenta lo que hizo otra persona, no lo que hizo quien escribe.' : 'No cuenta una acción clara.');
  if (G && B && Math.abs(G - B) < 2) return { v: 'none', mixed: true, why: 'Cuenta algo bueno y algo malo de peso parecido.' };
  const v = G > B ? 'good' : 'bad'; return { v, mixed: !!(G && B), why: `La acción narrada es ${TXT[v]}.` };
}
const none = (why) => ({ v: 'none', mixed: false, why });
const clean = (s) => s.replace(/(.)\1{2,}/g, '$1').replace(/@\S+/g, ' ').replace(/[^a-záéíóúüñ]+/g, ' ').trim().split(' ').filter(Boolean);

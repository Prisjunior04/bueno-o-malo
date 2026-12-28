// 2000 frases: 40 verbos × 10 complementos × 5 formas. node tests/dosmil.mjs
import { judgeLocal } from '../js/verdict.js';
const G = `le obsequie a mi tio:una camisa|un reloj|una gorra|un balon|unos tenis|una billetera|un perfume|una torta|un libro|una cobija
le fie al vecino:el pan|la leche|los huevos|el arroz|el aceite|el cafe|el azucar|la panela|el queso|las arepas
le hornee a mi abuela:un pastel|unas galletas|un pan|un ponque|unas empanadas|un pudin|unas arepas|un bizcocho|una pizza|un flan
le remende a mi papa:el pantalon|la camisa|las medias|el uniforme|la chaqueta|la maleta|el saco|la gorra|el overol|la hamaca
le desatasque a la vecina:el lavaplatos|el sanitario|la ducha|el lavadero|el sifon|la canal|la cañeria|el desague|la tuberia|el inodoro
le acarree a una anciana:el agua|la leña|el gas|las bolsas|el mercado|las cajas|la maleta|los bultos|las sillas|el colchon
le repare gratis a un señor:la bicicleta|la moto|la licuadora|el ventilador|la nevera|el radio|la puerta|la silla|el techo|la cerca
le preste a un primo sin cobrarle:plata|la moto|el carro|ropa|el celular|la casa|un traje|herramientas|libros|la olla
le consegui a un enfermo:la medicina|una silla de ruedas|sangre|comida|una cama|una cita|unas muletas|pañales|oxigeno|transporte
le empaque a mi hijo:la merienda|el almuerzo|la maleta|los cuadernos|la fruta|el jugo|las onces|el saco|los colores|el uniforme
ayude a mi comunidad a:limpiar el parque|pintar la escuela|tapar los huecos|sembrar arboles|recoger basura|arreglar la cancha|construir un puente|organizar el bazar|cocinar la olla|cuidar el rio
le enseñe a un niño a:leer|escribir|sumar|nadar|montar cicla|amarrarse los zapatos|cocinar|dibujar|tocar guitarra|saludar
le lave a mi abuelo:la ropa|las medias|la cobija|los zapatos|el sombrero|la toalla|las sabanas|la ruana|el carro|la loza
le traje a mi mama:flores|chocolates|un helado|fruta|pan caliente|un regalo|su remedio|una sorpresa|cafe|un vaso de agua
fui a acompañar a un amigo:al hospital|al juzgado|al entierro|a la clinica|a la entrevista|al medico|al banco|a su casa|a la droguería|al paradero
le regale en navidad a un huerfano:un juguete|una pelota|una muñeca|un carrito|una bicicleta|ropa nueva|unos zapatos|un balon|colores|un morral
le colabore a mi suegra con:el aseo|la comida|las compras|el jardin|los recibos|la mudanza|el negocio|la ropa|los niños|las vueltas
le cocine a un enfermo:sopa|caldo|arroz|pollo|avena|colada|pure|verduras|pescado|lentejas
le dibuje a mi novia:una carta|un corazon|un retrato|una flor|un paisaje|un mensaje|una tarjeta|un oso|una estrella|un poema
fui a ayudar al albergue con:los perros|la comida|el aseo|las camas|los gatos|la ropa|las donaciones|los niños|la pintura|los abuelos`;
const M = `le hurte a mi tia:la cartera|el celular|la plata|un anillo|las joyas|el reloj|los aretes|la tarjeta|el bolso|un perfume
le esconde al profesor:el marcador|las gafas|el borrador|la agenda|las llaves|el celular|el maletin|la silla|el control|los papeles
le destroce a mi hermana:la muñeca|el cuaderno|el maquillaje|las gafas|el celular|la blusa|el dibujo|la maqueta|el peluche|el espejo
le ensucie a la vecina:la ropa|la pared|la puerta|el anden|el carro|la ventana|las sabanas|el patio|la moto|la terraza
le arroje a un señor:una piedra|un balde de agua|basura|un huevo|una botella|un zapato|tierra|un palo|una bolsa|harina
me trague sin permiso:el postre|las galletas|el queso|la carne|el chocolate|la fruta|el yogur|las papas|el helado|la gelatina
me robe del trabajo:una grapadora|el papel|unos lapiceros|una silla|el cafe|el cargador|unas herramientas|el jabon|una bombilla|el azucar
le mienti a mi esposa sobre:el dinero|el trabajo|la plata|el viaje|la fiesta|mi ex|el celular|la hora|el sueldo|la deuda
le dañe a un compañero:la maleta|la calculadora|el celular|la regla|los colores|la tarea|el computador|los audifonos|la cartuchera|las gafas
le grite groserias a:mi mama|mi papa|mi abuela|la profesora|un vigilante|un conductor|una vecina|un mesero|un anciano|un niño
le vacie a mi papa:la billetera|la cuenta|la alcancia|el tanque|la nevera|la caja fuerte|los bolsillos|la cartera|el monedero|la tarjeta
le bloquee a un vecino:la entrada|el garaje|la puerta|el paso|la salida|la via|el anden|la escalera|el ascensor|la ventana
le cobre de mas a:un turista|una abuela|un niño|un ciego|un cliente|un extranjero|una vecina|mi tio|un anciano|un estudiante
le desordene a mi mama:la cocina|la sala|el cuarto|el closet|la ropa|la mesa|la cama|la despensa|los papeles|el baño
me burle de:un cojo|un ciego|un mudo|un sordo|un anciano|un gordo|un flaco|un pobre|un enfermo|un tartamudo
le mutile a mi prima:la muñeca|el peluche|el dibujo|la tarea|el juguete|la blusa|la foto|la carta|el cuaderno|el disfraz
le sustraje a un señor:la billetera|el celular|las llaves|la plata|el reloj|la cadena|la gorra|el maletin|la bicicleta|las gafas
le meti en la comida a mi jefe:una mosca|tierra|jabon|pegante|sal|un pelo|chile|vinagre|un bicho|crema dental
le mache a mi hermano:el dedo|la mano|el pie|el celular|el reloj|las gafas|la tablet|el control|el juguete|el carrito
le boicotee a una compañera:la exposicion|la fiesta|el trabajo|la venta|la entrevista|el proyecto|la cita|la rifa|el negocio|la presentacion`;
const F = ['', 'hoy ', 'ayer ', 'bro yo ', 'la verdad '];
export const fallan = { good: [], bad: [] }; let n = 0, ok = 0;
for (const [v, src] of [['good', G], ['bad', M]]) for (const line of src.split('\n')) {
  const [verbo, objs] = line.split(':'); if (objs === 'nada') continue; const malos = [];
  for (const o of objs.split('|')) { let mal = false; for (const f of F) { n++; if (judgeLocal(`${f}${verbo} ${o}`).v === v) ok++; else mal = true; } if (mal) malos.push(o); }
  if (malos.length) fallan[v].push(`${verbo} (${malos.join('|')})`);
}
console.log(`${ok} de ${n}`);

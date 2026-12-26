// Fuente de participantes ficticios. Sirve de ejemplo de la interfaz de una fuente: { start(queue), stop() }.
// Usuarios inventados: siempre empiezan por «demo_» para no confundirlos con personas reales.
const USERS = ['demo_lupitarayo', 'demo_tonotrueno', 'demo_ninaburbuja', 'demo_memogalaxia', 'demo_caroturbo', 'demo_betowaffle', 'demo_soficometa', 'demo_pacopixel', 'demo_milamango', 'demo_rulorizo', 'demo_danidinamo', 'demo_cocoboom', 'demo_valevainilla', 'demo_gusgofre', 'demo_titatornado', 'demo_leolinterna', 'demo_ferfosforo', 'demo_ximenachispa', 'demo_nachonube', 'demo_olgaorbita', 'demo_pepepantufla', 'demo_marmarea', 'demo_kikekiwi', 'demo_lunalunares'];
const LINES = ['Le presté mi cargador a un desconocido', 'Me comí la última rebanada y no dije nada', 'Le robé las papas a mi hermano', 'Riego las plantas de mi vecina', 'Le eché la culpa al perro', 'Le guardo su lugar en la fila a mi abuelita', 'Hola, soy nuevo por aquí', 'Adopté un perrito cojito', 'Mi primo hizo trampa y yo no dije nada', 'Le escondí las llaves a mi papá', 'Le doy la mitad de mi torta a mi amigo', 'Me colé en la fila del bus', 'Ayudé a una señora con las bolsas', 'Le enseño a mi papá a usar el celular', 'Copié en el examen de matemáticas', 'Siempre devuelvo el carrito del súper', 'Le mentí a mi mamá y me fui de fiesta', 'Le di comida a un perro con hambre', 'Me burlé de un compañero', 'Mi amigo robó y yo lo denuncié'];
export class DemoSource {
  constructor(keep = 5) { this.keep = keep; this.bags = [[], []]; }
  draw(k, src) { const b = this.bags[k]; if (!b.length) b.push(...src.map((v) => [Math.random(), v]).sort((a, c) => a[0] - c[0]).map((v) => v[1])); return b.pop(); }
  /** Alguien que no esté ya en la fila ni en la plataforma. */
  fresh() { let u; do u = this.draw(0, USERS); while (this.queue.current?.id === 'demo:' + u || this.queue.list.some((p) => p.id === 'demo:' + u)); return { id: 'demo:' + u, user: u }; }
  start(queue) { this.stop(); this.queue = queue; this.fn = () => queueMicrotask(() => this.fill()); queue.addEventListener('change', this.fn); this.fill(); }
  fill() { if (!this.queue || this.busy) return; this.busy = true; while (this.queue.size < this.keep) this.queue.add({ ...this.fresh(), comment: this.draw(1, LINES), demo: true }); this.busy = false; }
  stop() { if (this.queue) { this.queue.removeEventListener('change', this.fn); this.queue = null; } }
}

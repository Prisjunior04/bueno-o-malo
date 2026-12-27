// Qué hace cada regalo de TikTok. Para cambiar las reglas, edita esta tabla.
//   names: cómo se llama en TikTok (en inglés o español, sin importar mayúsculas ni tildes)
//   coins: si está, el nombre solo tiene que contener uno de names y costar esas monedas
//   advance: puestos que adelanta CADA unidad · first: pasa de primero · judge: cambia el juez
export const GIFTS = {
  rosa: { label: 'Rosa', text: 'Avanza 10 puestos', names: ['rose', 'rosa'], advance: 10 },
  dona: { label: 'Dona', text: 'Pasa de primero', names: ['doughnut', 'donut', 'dona', 'rosquilla'], first: true },
  gg: { label: 'GG de 100', text: 'Cambia el juez', names: ['gg'], coins: 100, judge: true },
};
const norm = (s) => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
export class GiftDesk extends EventTarget {
  constructor(queue, brain) { super(); this.queue = queue; this.brain = brain; }
  /** Entrada única para regalos reales y simulados. @returns el texto que se muestra en escena */
  receive({ id, user, gift, count = 1, coins, demo = false }) {
    const name = '@' + String(user ?? '').replace(/^@+/, ''), n0 = norm(gift), g = Object.values(GIFTS).find((x) => x.coins ? +coins === x.coins && x.names.some((w) => n0.split(/\W+/).includes(w)) : x.names.includes(n0)); count = Math.max(1, Math.floor(+count) || 1);
    let text = `${name} mandó ${g?.label ?? gift}${count > 1 ? ' x' + count : ''}${!g && coins ? ` (${coins} monedas)` : ''}`;
    if (g?.judge) text += `: ahora decide el ${this.brain.nextJudge()}`;
    else if (g) { const n = g.first ? 1e6 : g.advance * count, m = this.queue.advance(id, n); if (m) text += m.to < m.from ? `: del puesto ${m.from} al ${m.to}` : `: ya va en el puesto ${m.to}`; else { this.queue.credit(id, n); text += ': comenta qué hiciste y avanzas'; } }
    if (demo) text += ' (simulado)'; this.dispatchEvent(new CustomEvent('gift', { detail: { text } })); return text;
  }
}

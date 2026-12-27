# Para retomar (desde un computador)

## Cómo está hoy
- La página publicada funciona con participantes ficticios y regalos simulados.
- **Nunca se ha probado con un LIVE real de TikTok** ni con un modelo de lenguaje real.
- El juez usa reglas locales (no es IA). Con frases nuevas de chat falla mucho; cuando no entiende, normalmente dice «sin veredicto».

## Lo que falta, en orden
1. Poner en marcha el servidor (`README.md` > «Conectar con TikTok LIVE»).
2. Probar en un LIVE: un comentario, una Rosa (1 y 10 monedas), un Corazón con los dedos, una Dona y el Súper GG (100 monedas).
3. Activar la IA: `ANTHROPIC_API_KEY` (platform.claude.com, se paga por uso) y `JUEZ_MODELO` (empezar con `claude-haiku-5-5`).
4. Probar la IA con las frases de `tests/humanas.json` antes de usarla en vivo.
5. Revisar en Safari del iPhone que la etiqueta del @usuario no quede tapada.

## Para pedirle ayuda a Claude
«Lee PENDIENTES.md y ayúdame con el paso 1».

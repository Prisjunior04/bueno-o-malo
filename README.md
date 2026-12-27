# ¿Bueno o malo?

Videojuego 3D vertical (9:16) para directos: un juez robot evalúa la acción que cuenta cada participante: BUENO, MALO o SIN VEREDICTO. Nunca decide el azar.
HTML + CSS + JavaScript con módulos, sin compilación: se publica tal cual en cualquier hosting estático.

## Estructura
| Ruta | Qué contiene |
|---|---|
| `js/director.js` | Secuencia del turno, veredicto, saltar y repetir |
| `js/character.js` · `js/judge.js` | Participantes (cara, ropa, animación) · juez robot |
| `js/stage.js` · `js/fx.js` | Plató, luces, portales, público · guante, confeti, estrellas |
| `js/camera.js` · `js/audio.js` · `js/post.js` | Planos · sonido sintetizado · brillo, color y reflejos |
| `js/verdict.js` | Reglas locales: verbos, sujeto, negación y expresiones colombianas (no es IA) |
| `js/brain.js` | Quién decide: corrección manual > modelo de lenguaje > reglas locales |
| `js/queue.js` · `js/gifts.js` | Fila por ID de persona · **tabla de lo que hace cada regalo** |
| `js/sources/tiktok.js` · `js/sources/demo.js` | LIVE real a través del servidor · usuarios ficticios `@demo_…` |
| `server/` | Servidor propio: TikTok LIVE y modelo de lenguaje, con las claves fuera del navegador |
| `js/ui.js` | Tarjeta, marcadores y panel |
| `blender/*.py` | Modelos, esqueletos, animaciones y texturas hechos con Blender 5.3 |

## Conectar con TikTok LIVE
GitHub Pages solo muestra la página: para recibir comentarios y regalos hace falta el servidor de `server/` (Node 20 o superior).

- **En Render:** New > Blueprint > este repositorio (usa `render.yaml`). Copia `CLAVE_PANEL` de Environment y abre `https://TU-SERVICIO.onrender.com/#clave=TU_CLAVE`.
- **En un computador:** `cd server && npm ci && npm start`; abre en el teléfono la dirección que imprime (misma wifi).

Después: panel > TikTok LIVE > tu @usuario > **Conectar con mi LIVE** (tienes que estar transmitiendo).

| Variable | Uso |
|---|---|
| `CLAVE_PANEL` | Clave de acceso. Sin ella se genera una al arrancar |
| `EULER_API_KEY` | Opcional. Clave de eulerstream.com, el servicio de firmas que usa la librería |
| `ANTHROPIC_API_KEY` y `JUEZ_MODELO` | Opcionales, van juntas. Activan el juez con modelo de lenguaje |

La conexión usa `tiktok-live-connector`, una librería **no oficial**: puede dejar de funcionar si TikTok cambia algo.

## Fila
```js
queue.add({ id: 'id-estable', user: 'lupita_23', display: 'Lupita', comment: 'Ayudé a mi abuela' });
gifts.receive({ id: 'id-estable', user: 'lupita_23', gift: 'Rose', coins: 10, count: 2 });
```

## Regenerar los modelos (opcional)
```sh
pip install bpy==5.3.1 numpy pillow
python blender/characters.py && python blender/judge.py && python blender/stage.py ruta/Bungee-Regular.ttf
npm i @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer
node blender/optimize.mjs entrada.glb salida.glb
```
`data-bytes` en `index.html` es la suma de los tres GLB (barra de carga).

## Probar
```sh
python3 -m http.server 8123
node tests/verdict.mjs                          # frases del juez
(cd server && npm ci) && node tests/logic.mjs   # identidad, fila, regalos, servidor
node tests/smoke.cjs http://localhost:8123/     # juego completo; necesita Playwright
```
`?q=0` … `?q=4` fija la calidad (0 = máxima). Sin ese parámetro se ajusta sola.

## Licencias de terceros
- three.js 0.188 (MIT): `vendor/three.LICENSE`; incluye el decodificador meshoptimizer (MIT).
- Tipografías Bungee y Baloo 2 (SIL OFL 1.1): `assets/fonts/OFL-*.txt`, recortadas a caracteres latinos.
- Modelos, texturas, animaciones y sonidos: creados para este proyecto, sin recursos descargados.

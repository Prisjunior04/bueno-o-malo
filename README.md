# ¿Bueno o malo?

Videojuego 3D vertical (9:16) para directos: un juez robot lee el comentario de cada participante y decide su destino cómico (si no hay pistas claras, o si se apaga la opción en el panel, decide el azar).
HTML + CSS + JavaScript con módulos, sin compilación: se publica tal cual en cualquier hosting estático.

## Estructura
| Ruta | Qué contiene |
|---|---|
| `js/director.js` | Secuencia del turno, veredicto, saltar y repetir |
| `js/character.js` · `js/judge.js` | Participantes (cara, ropa, animación) · juez robot |
| `js/stage.js` · `js/fx.js` | Plató, luces, portales, público · guante, confeti, estrellas |
| `js/camera.js` · `js/audio.js` · `js/post.js` | Planos · sonido sintetizado · brillo, color y reflejos |
| `js/verdict.js` | Lectura del comentario: listas de palabras y frases |
| `js/queue.js` · `js/sources/demo.js` | Cola de participantes · participantes ficticios |
| `js/ui.js` | Tarjeta, marcadores y panel |
| `blender/*.py` | Modelos, esqueletos, animaciones y texturas hechos con Blender 5.3 |

## Cola e integraciones futuras
La cola no conoce ninguna red social. Una fuente externa solo tiene que llamar a:
```js
queue.add({ name: 'Lupita', comment: 'Hola', id: 'opcional-y-unico' });
```
`js/sources/demo.js` es el ejemplo de fuente: `{ start(queue), stop() }`. **No hay conexión con TikTok.**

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
node tests/smoke.cjs http://localhost:8123/     # necesita Playwright
```
`?q=0` … `?q=4` fija la calidad (0 = máxima). Sin ese parámetro se ajusta sola.

## Licencias de terceros
- three.js 0.188 (MIT): `vendor/three.LICENSE`; incluye el decodificador meshoptimizer (MIT).
- Tipografías Bungee y Baloo 2 (SIL OFL 1.1): `assets/fonts/OFL-*.txt`, recortadas a caracteres latinos.
- Modelos, texturas, animaciones y sonidos: creados para este proyecto, sin recursos descargados.

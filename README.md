# Golpea al Campeón (repositorio `bueno-o-malo`)

Juego de boxeo 3D vertical (9:16) para TikTok LIVE. El campeón tiene 10.000.000 de vida; cada espectador entra en persona a golpearlo con un comentario o con un regalo.
HTML + CSS + JavaScript con módulos y three.js, sin compilación: se publica tal cual en cualquier hosting estático.

## Reglas
| Qué envía el espectador | Qué pasa | Daño |
|---|---|---|
| Comentario: `Jab`, `Recto`, `Gancho a la cara`, `Gancho al cuerpo` o `Uppercut` | Entra, da ese golpe y se va | 30 |
| Seguir la cuenta (una sola vez por persona) | Combo de 10 golpes | 1.000 |
| Rosquilla (30 monedas) | Ráfaga Imparable | 100.000 |
| Corazón en la mano (100 monedas) | Puño Solar | 300.000 |
| Night Star (199 monedas) | Puño Meteórico | 600.000 |

- Un turno a la vez. Primero los regalos, luego los nuevos seguidores y después los comentarios; cada cola respeta el orden de llegada. Un golpe ya empezado siempre termina.
- Un combo de N regalos son N turnos seguidos.
- El regalo se reconoce por su nombre y, si el nombre llega en otro idioma, por su precio exacto en monedas.
- El Puño Meteórico y el Puño Solar duran 8 segundos exactos y llevan su propia música.
- Tras un regalo el campeón se desintegra y se reconstruye. Con la vida a cero no se reconstruye: la partida se detiene hasta que pulses «Nueva partida».
- **Todos los números y nombres se cambian en `js/moves.js`.**

## Estructura
| Ruta | Qué contiene |
|---|---|
| `js/moves.js` | Vida, golpes, regalos y lectura de comentarios |
| `js/queue.js` | Las dos colas, sin duplicados · la vida (único sitio donde se resta) |
| `js/director.js` | Secuencia de cada golpe y regalo, reconstrucción y derrota |
| `js/fighter.js` · `js/world.js` | Luchadores (cara, ropa, fractura) · valle proyectado, arena de losas, árboles, hierba con viento y cielo |
| `js/fx.js` · `js/post.js` | Partículas y energía · brillo, color, desenfoque, refracción y fotograma de impacto |
| `js/epic.js` | Puño Meteórico y Puño Solar: puño de energía roja, fuego volumétrico, capa simulada, hongo y escenario de anime |
| `assets/audio/` | Tema original de cada regalo grande (8 s; el golpe cae en 4,8 s) |
| `js/camera.js` · `js/audio.js` · `js/ui.js` | Planos · sonido sintetizado · marcadores y panel |
| `js/sources/tiktok.js` · `js/sources/demo.js` | LIVE real a través del servidor · comentarios ficticios `@demo_…` |
| `server/` | Servidor propio que escucha el LIVE |
| `video/` | Video promocional de 20 s: escena, fotogramas y música |
| `blender/*.py` | Modelos, esqueleto y animaciones hechos con Blender 5.3 |

## Conectar con TikTok LIVE
GitHub Pages solo muestra la página: para recibir comentarios y regalos hace falta el servidor de `server/` (Node 20 o superior).

- **En Render:** New > Blueprint > este repositorio (usa `render.yaml`). Copia `CLAVE_PANEL` de Environment y abre `https://TU-SERVICIO.onrender.com/#clave=TU_CLAVE`.
- **En un computador:** `cd server && npm ci && npm start`; abre en el teléfono la dirección que imprime (misma wifi).

Después: panel > TikTok LIVE > tu @usuario > **Conectar con mi LIVE** (tienes que estar transmitiendo).

| Variable | Uso |
|---|---|
| `CLAVE_PANEL` | Clave de acceso. Sin ella se genera una al arrancar |
| `EULER_API_KEY` | Opcional. Clave de eulerstream.com, el servicio de firmas que usa la librería |

La conexión usa `tiktok-live-connector`, una librería **no oficial**: puede dejar de funcionar si TikTok cambia algo.

## Regenerar los modelos (opcional)
```sh
pip install bpy==5.3.1 numpy pillow scipy numba OpenEXR
python blender/luchador.py /tmp/luchador.glb
python blender/epico.py /tmp/epico.glb
python blender/musica.py assets/audio                # necesita ffmpeg
python blender/humo.py assets/textures/humo.webp
python blender/paisaje.py /tmp/valle 1 40            # montañas, bosque y lago con Cycles (unos 25 min con 4 núcleos)
python blender/paisaje.py /tmp/valle 1 1 --malla     # relieve donde se proyecta la imagen
python blender/cielo.py /tmp/valle assets/textures   # neblina y nubes volumétricas
python blender/texturas.py assets/textures           # losas, follaje y césped
python blender/mundo.py /tmp/mundo.glb assets/models/mundo.json assets/textures /tmp/valle/alturas.npz
npm i @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer
node blender/optimize.mjs /tmp/luchador.glb assets/models/luchador.glb
node blender/optimize.mjs /tmp/mundo.glb assets/models/mundo.glb
node blender/optimize.mjs /tmp/epico.glb assets/models/epico.glb
node blender/optimize.mjs /tmp/valle/relieve.glb assets/models/relieve.glb
```
`data-bytes` en `index.html` es la suma de los cuatro GLB (barra de carga).

## Probar
```sh
python3 -m http.server 8123
(cd server && npm ci) && node tests/logic.mjs   # reglas, colas, vida, servidor
node tests/smoke.cjs http://localhost:8123/     # juego completo; necesita Playwright
```
`?q=0` … `?q=4` fija la calidad (0 = máxima). Sin ese parámetro se ajusta sola.

## Video promocional (20 s, 1080 × 1920)
`video/promo.js` monta la escena dentro del juego, con la secuencia real del Puño Solar; textos, tiempos y planos se cambian ahí. Necesita Playwright, ffmpeg, numpy y scipy.
```sh
python3 -m http.server 8123 &
node video/render.cjs http://localhost:8123/ /tmp/video   # 600 fotogramas y efectos de sonido
python3 video/musica.py /tmp/video                         # música y mezcla: audio.wav
ffmpeg -framerate 30 -i /tmp/video/%04d.png -i /tmp/video/audio.wav -c:v libx264 -crf 16 -pix_fmt yuv420p -c:a aac -b:a 256k -movflags +faststart promo.mp4
```

## Licencias de terceros
- three.js 0.188 (MIT): `vendor/three.LICENSE`; incluye el decodificador meshoptimizer (MIT).
- Tipografías Bungee y Baloo 2 (SIL OFL 1.1): `assets/fonts/OFL-*.txt`, recortadas a caracteres latinos.
- Modelos, texturas, animaciones, música y sonidos: creados para este proyecto, sin recursos descargados.

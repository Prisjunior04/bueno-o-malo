// Arranque, bucle principal y ajuste automático de calidad.
import * as T from '../vendor/three.bundle.js';
import { Post } from './post.js';
import { World } from './world.js';
import { Fx } from './fx.js';
import { CamRig } from './camera.js';
import { Sound } from './audio.js';
import { Turns, Match } from './queue.js';
import { DemoSource } from './sources/demo.js';
import { TikTokSource } from './sources/tiktok.js';
import { Epic } from './epic.js';
import { Director } from './director.js';
import { UI } from './ui.js';

const $ = (s) => document.querySelector(s), params = new URLSearchParams(location.search);
const LEVELS = [{ pr: 2, bloom: true, sh: 2048 }, { pr: 1.6, bloom: true, sh: 2048 }, { pr: 1.3, bloom: true, sh: 1024 }, { pr: 1.1, bloom: true, sh: 1024 }, { pr: 0.85, bloom: false, sh: 1024 }];

async function boot() {
  const bar = $('#bar'), say = $('#loadmsg'), canvas = $('#scene'); let renderer;
  try { renderer = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false }); } catch { say.textContent = 'Este navegador no pudo iniciar WebGL 2. Actualiza Safari o prueba con otro navegador.'; return; }
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap; renderer.toneMapping = T.NoToneMapping; renderer.info.autoReset = false;
  const base = new URL('../assets/', import.meta.url).href, got = {}, total = +document.body.dataset.bytes || 1;
  const prog = () => { bar.style.transform = `scaleX(${Math.min(1, Object.values(got).reduce((a, b) => a + b, 0) / total)})`; };
  const gl = new T.GLTFLoader(); gl.setMeshoptDecoder(T.MeshoptDecoder);
  const glb = (f) => new Promise((ok, no) => gl.load(base + f, ok, (e) => { got[f] = e.loaded; prog(); }, () => no(new Error('No se pudo descargar ' + f)))); let R;
  const ok = (r, n) => { if (!r.ok) throw new Error('No se pudo descargar ' + n); return r; }, get = (f) => fetch(base + f).then((r) => ok(r, f)), tl = new T.TextureLoader(), tex = (f) => tl.loadAsync(base + 'textures/' + f).catch(() => { throw new Error('No se pudo descargar ' + f); }), all = async (o) => Object.fromEntries(await Promise.all(Object.entries(o).map(async ([k, v]) => [k, await v])));
  try { R = await all({ fighter: glb('models/luchador.glb'), near: glb('models/mundo.glb'), relief: glb('models/relieve.glb'), epic: glb('models/epico.glb'), places: get('models/mundo.json').then((r) => r.json()), smoke: tex('humo.webp'), solar: get('audio/solar.mp3').then((r) => r.arrayBuffer()), meteoro: get('audio/meteoro.mp3').then((r) => r.arrayBuffer()), tex: all({ valle: tex('valle.webp'), valle2: tex('valle2.webp'), nubes: tex('nubes.webp'), arena: tex('arena.webp'), arena_n: tex('arena_n.webp'), cesped: tex('cesped.jpg'), follaje: tex('follaje.webp') }), f1: document.fonts.load('40px Bungee', 'GOLPEA 0'), f2: document.fonts.load('800 40px "Baloo 2"', 'Añé') }); } catch (e) { say.textContent = (e.message ?? 'No se pudo cargar el juego') + '. Revisa tu conexión y vuelve a cargar la página.'; console.error(e); return; }
  bar.style.transform = 'scaleX(1)'; say.textContent = 'Preparando la pelea…'; await new Promise((r) => setTimeout(r, 30));

  const scene = new T.Scene(), camera = new T.PerspectiveCamera(42, 0.5625, 0.25, 16000), post = new Post(renderer), sound = new Sound(), turns = new Turns(), match = new Match(), tiktok = new TikTokSource(turns);
  const world = new World(R, scene, renderer), fx = new Fx(scene, R.fighter), cam = new CamRig(camera), director = new Director({ gltf: R.fighter, clips: R.epic.animations, scene, world, fx, cam, post, sound, turns, match }), demo = new DemoSource(); director.epic = new Epic(scene, R.epic, R.smoke, fx, director.guest); sound.songs = { solar: R.solar, meteoro: R.meteoro }; director.hero.outline(); director.guest.outline();
  const st = { running: false, paused: false, level: 0, frames: 0, time: 0, bad: 0 };

  const box = $('#stage'); let W = 0, H = 0;
  const applyQuality = () => { const L = LEVELS[st.level], pr = Math.min(window.devicePixelRatio || 1, L.pr); renderer.setPixelRatio(pr); renderer.setSize(W, H, false); post.setSize(Math.max(2, Math.round(W * pr)), Math.max(2, Math.round(H * pr))); post.bloomOn = L.bloom; world.quality(st.level); const s = world.sun.shadow; if (s.mapSize.x !== L.sh) { s.mapSize.set(L.sh, L.sh); s.map?.dispose(); s.map = null; } };
  const appMode = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
  const fit = () => { const on = appMode && innerWidth < 600 && innerHeight > innerWidth, d = document.documentElement; d.classList.toggle('app', on); if (on) d.style.setProperty('--full', Math.max(innerHeight, screen.height) + 'px'); }; fit(); addEventListener('resize', fit);
  const resize = () => { const r = box.getBoundingClientRect(); W = Math.max(2, Math.round(r.width)); H = Math.max(2, Math.round(r.height)); cam.aspect = W / H; applyQuality(); };
  if (params.has('q')) { st.level = Math.min(LEVELS.length - 1, +params.get('q') || 0); st.lock = true; }
  resize(); new ResizeObserver(resize).observe(box);

  const step = (dt) => { if (!st.paused) director.update(dt); };
  const draw = () => {
    renderer.info.reset(); post.render(scene, camera); ui.follow();
  };
  let lastT = 0; const loop = (now) => {
    requestAnimationFrame(loop); if (!st.running || document.hidden) { lastT = now; return; } const raw = (now - lastT) / 1000; lastT = now; step(Math.min(0.05, raw)); draw(); sound.update(!st.paused);
    // calidad adaptativa: si 2 s seguidos van por debajo de ~50 FPS se baja un nivel
    if (raw < 0.25) { st.frames++; st.time += raw; } if (st.time > 2) { st.fps = st.frames / st.time; if (!st.lock && st.fps < 50) { if (++st.bad >= 2 && st.level < LEVELS.length - 1) { st.level++; st.bad = 0; applyQuality(); } } else st.bad = 0; st.frames = st.time = 0; }
  };
  const ui = new UI({ director, turns, match, demo, sound, st, box, tiktok });
  // compila todos los materiales antes de empezar: sin tirones en el primer regalo
  step(0.016); const vis = []; scene.traverse((o) => { if (!o.visible) { o.visible = true; vis.push(o); } }); try { await renderer.compileAsync(scene, camera); } catch { /* se compilará al vuelo */ } draw(); vis.forEach((o) => (o.visible = false)); draw();
  director.start(); demo.start(turns);
  window.__game = { step, draw, st, director, world, cam, fx, epic: director.epic, turns, match, demo, tiktok, renderer, post, T, applyQuality, sound, ui, scene }; document.body.classList.add('ready'); say.textContent = ''; ui.ready(() => { st.running = true; }); if (params.has('test')) document.body.classList.add('play'); requestAnimationFrame(loop); window.__ready = true;
}
boot();

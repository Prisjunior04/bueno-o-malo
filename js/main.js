// Arranque, bucle principal y ajuste automático de calidad.
import * as T from '../vendor/three.bundle.js';
import { Post, FloorMirror } from './post.js';
import { Stage, studioEnv } from './stage.js';
import { Judge } from './judge.js';
import { Fx } from './fx.js';
import { CamRig } from './camera.js';
import { Sound } from './audio.js';
import { ParticipantQueue } from './queue.js';
import { DemoSource } from './sources/demo.js';
import { TikTokSource } from './sources/tiktok.js';
import { Brain } from './brain.js';
import { GiftDesk } from './gifts.js';
import { Director } from './director.js';
import { UI } from './ui.js';

const $ = (s) => document.querySelector(s), params = new URLSearchParams(location.search);
const LEVELS = [{ pr: 2, mirror: 1, bloom: true, sh: 2048 }, { pr: 1.6, mirror: 1, bloom: true, sh: 2048 }, { pr: 1.3, mirror: 2, bloom: true, sh: 1024 }, { pr: 1.1, mirror: 0, bloom: true, sh: 1024 }, { pr: 0.85, mirror: 0, bloom: false, sh: 1024 }];

async function boot() {
  const bar = $('#bar'), say = $('#loadmsg'), canvas = $('#scene'); let renderer;
  try { renderer = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false }); } catch { say.textContent = 'Este navegador no pudo iniciar WebGL 2. Actualiza Safari o prueba con otro navegador.'; return; }
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap; renderer.toneMapping = T.NoToneMapping; renderer.info.autoReset = false;
  const base = new URL('../assets/', import.meta.url).href, sizes = { 'models/characters.glb': 0, 'models/judge.glb': 0, 'models/stage.glb': 0 }, got = {}; const total = +document.body.dataset.bytes || 1;
  const prog = () => { bar.style.transform = `scaleX(${Math.min(1, Object.values(got).reduce((a, b) => a + b, 0) / total)})`; };
  const gl = new T.GLTFLoader(); gl.setMeshoptDecoder(T.MeshoptDecoder); const tl = new T.TextureLoader();
  const glb = (f) => new Promise((ok, no) => gl.load(base + f, ok, (e) => { got[f] = e.loaded; prog(); }, () => no(new Error('No se pudo descargar ' + f))));
  let chars, judgeG, stageG, tex = {};
  try {
    const names = ['floor', 'platform', 'wood', 'grunge']; const R = await Promise.all([glb('models/characters.glb'), glb('models/judge.glb'), glb('models/stage.glb'), ...names.map((n) => tl.loadAsync(base + 'textures/' + n + '.jpg')), document.fonts.load('40px Bungee', '¿¡BUENO MALO'), document.fonts.load('800 40px "Baloo 2"', 'Añé')]);
    [chars, judgeG, stageG] = R; names.forEach((n, i) => (tex[n] = R[3 + i]));
  } catch (e) { say.textContent = e.message + '. Revisa tu conexión y vuelve a cargar la página.'; console.error(e); return; }
  bar.style.transform = 'scaleX(1)'; say.textContent = 'Encendiendo los focos…'; await new Promise((r) => setTimeout(r, 30));

  const scene = new T.Scene(); scene.background = new T.Color('#0a3a40'); scene.fog = null; scene.environment = studioEnv(renderer);
  const camera = new T.PerspectiveCamera(41, 0.5625, 0.3, 90), mirror = new FloorMirror(), post = new Post(renderer), sound = new Sound(), queue = new ParticipantQueue(), brain = new Brain(queue), gifts = new GiftDesk(queue, brain), tiktok = new TikTokSource(queue, gifts);
  const stage = new Stage(stageG, tex, scene, mirror, Math.min(8, renderer.capabilities.getMaxAnisotropy())), judge = new Judge(judgeG); scene.add(judge.root); const fx = new Fx(scene, stage, mirror), cam = new CamRig(camera);
  for (const c of stage.crowds) mirror.hide.push(c);
  const director = new Director({ gltf: chars, clone: T.cloneSkinned, scene, mirror, stage, judge, fx, cam, sound, queue, brain }), demo = new DemoSource(5);
  const st = { running: false, paused: false, level: 0, frames: 0, time: 0, bad: 0, frame: 0 };

  const box = $('#stage'); let W = 0, H = 0;
  const applyQuality = () => { const L = LEVELS[st.level], pr = Math.min(window.devicePixelRatio || 1, L.pr); renderer.setPixelRatio(pr); renderer.setSize(W, H, false); const w = Math.max(2, Math.round(W * pr)), h = Math.max(2, Math.round(H * pr)); post.setSize(w, h); post.bloomOn = L.bloom; stage.FU.uRK.value = L.mirror ? 1 : 0; mirror.rt.setSize(Math.max(2, w >> 2), Math.max(2, h >> 2)); if (stage.key.shadow.mapSize.x !== L.sh) { stage.key.shadow.mapSize.set(L.sh, L.sh); stage.key.shadow.map?.dispose(); stage.key.shadow.map = null; } };
  const appMode = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
  const fit = () => { const on = appMode && innerWidth < 600 && innerHeight > innerWidth, d = document.documentElement; d.classList.toggle('app', on); if (on) d.style.setProperty('--full', Math.max(innerHeight, screen.height) + 'px'); }; fit(); addEventListener('resize', fit);
  const resize = () => { const r = box.getBoundingClientRect(); W = Math.max(2, Math.round(r.width)); H = Math.max(2, Math.round(r.height)); cam.aspect = W / H; applyQuality(); };
  if (params.has('q')) { st.level = Math.min(LEVELS.length - 1, +params.get('q') || 0); st.lock = true; }
  resize(); new ResizeObserver(resize).observe(box);

  const step = (dt) => { if (!st.paused) { director.update(dt, camera); judge.update(dt); fx.update(dt, 1.05 - stage.dim * 0.5); } if (!st.paused) { stage.update(dt, director.focus); cam.update(dt); } };
  const draw = () => { renderer.info.reset(); const L = LEVELS[st.level]; st.frame++; if (L.mirror && st.frame % L.mirror === 0) mirror.render(renderer, scene, camera); post.render(scene, camera); };
  let lastT = 0; const loop = (now) => {
    requestAnimationFrame(loop); if (!st.running || document.hidden) { lastT = now; return; } const raw = (now - lastT) / 1000; lastT = now; step(Math.min(0.05, raw)); draw(); sound.update(!st.paused);
    // calidad adaptativa: si 2 s seguidos van por debajo de ~50 FPS se baja un nivel
    if (raw < 0.25) { st.frames++; st.time += raw; } if (st.time > 2) { st.fps = st.frames / st.time; if (!st.lock && st.fps < 50) { if (++st.bad >= 2 && st.level < LEVELS.length - 1) { st.level++; st.bad = 0; applyQuality(); } } else st.bad = 0; st.frames = st.time = 0; }
  };
  const ui = new UI({ director, queue, demo, sound, st, box, brain, gifts, tiktok });
  demo.start(queue); director.start(); step(0.016); const vis = []; scene.traverse((o) => { if (o.isMesh && !o.visible) { o.visible = true; vis.push(o); } }); try { await renderer.compileAsync(scene, camera); } catch { /* se compilará al vuelo */ } vis.forEach((o) => (o.visible = false)); for (const a of director.actors) if (!a.free) a.ch.setLook(a.look); draw();
  window.__game = { step, draw, st, director, stage, cam, fx, judge, queue, brain, gifts, tiktok, renderer, post, T, applyQuality, sound }; document.body.classList.add('ready'); say.textContent = ''; ui.ready(() => { st.running = true; }); if (params.has('test')) { document.body.classList.add('play'); } requestAnimationFrame(loop); document.title = '¿Bueno o malo?'; window.__ready = true;
}
boot();

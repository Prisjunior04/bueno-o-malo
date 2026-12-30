"""Paisaje lejano: valle alpino al atardecer renderizado con Cycles (relieve erosionado, bosque instanciado, lago) y proyectado sobre su propio relieve simplificado.
Uso: python blender/paisaje.py carpeta_salida [escala 0-1] [muestras]
Deja: frente.exr y detras.exr (panorámicas), relieve.glb (malla donde se proyectan). Después: blender/cielo.py compone neblina y nubes."""
import sys, os, math, random; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, relieve as L
from lib import *
OUT = os.path.abspath(sys.argv[1]); SC = float(sys.argv[2]) if len(sys.argv) > 2 else 1.; SPP = int(sys.argv[3]) if len(sys.argv) > 3 else 48; os.makedirs(OUT, exist_ok=True)
random.seed(3); reset(); sc = bpy.context.scene; rs = np.random.default_rng(3)
cache = os.path.join(OUT, 'alturas.npz')
if os.path.exists(cache): z = np.load(cache); H, F = z['H'], z['F']; hh, fh = 2700., 12000.
else: H, hh = L.near(); F, fh = L.far(); np.savez(cache, H=H, F=F)
SUN = V((-.62, -.60, .52)).normalized()          # detrás a la izquierda de la cámara, media tarde dorada (igual que js/world.js)

def field(name, H, half, mat, keep=None):
    n = H.shape[0]; g = np.linspace(-half, half, n, dtype=np.float32); X, Y = np.meshgrid(g, g); co = np.stack([X, Y, H], -1).reshape(-1, 3); i = np.arange(n*n).reshape(n, n)
    q = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4)
    if keep is not None: c = co[q].mean(1); q = q[keep(np.hypot(c[:, 0], c[:, 1]))]
    me = bpy.data.meshes.new(name); me.vertices.add(len(co)); me.vertices.foreach_set('co', co.ravel()); me.loops.add(q.size); me.loops.foreach_set('vertex_index', q.ravel().astype(np.int32)); me.polygons.add(len(q)); me.polygons.foreach_set('loop_start', np.arange(0, q.size, 4, dtype=np.int32)); me.update(); me.polygons.foreach_set('use_smooth', np.ones(len(q), bool)); me.materials.append(mat)
    ob = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(ob); return ob

# ---------------------------------------------------------------- materiales
def nodes(name):
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; return m, t, t.nodes['Principled BSDF']
class G:
    """atajo para escribir grafos de nodos como fórmulas"""
    def __init__(s, t): s.t = t
    def n(s, k, ins=None, **kw):
        o = s.t.nodes.new(k); [setattr(o, a, b) for a, b in kw.items()]
        for a, b in (ins or {}).items():
            if hasattr(b, 'node'): s.t.links.new(b, o.inputs[a])
            else: o.inputs[a].default_value = b
        return o
    def m(s, op, a, b=0., c=0.): return s.n('ShaderNodeMath', {0: a, 1: b, 2: c}, operation=op).outputs[0]
    def ss(s, a, b, x): return s.n('ShaderNodeMapRange', {'Value': x, 'From Min': a, 'From Max': b}, interpolation_type='SMOOTHSTEP').outputs[0]
    def mix(s, a, b, f): 
        o = s.n('ShaderNodeMix', data_type='RGBA'); I = [i for i in o.inputs if i.enabled]
        for i, x in zip(I, (f, a, b)):
            if hasattr(x, 'node'): s.t.links.new(x, i)
            else: i.default_value = x if not isinstance(x, tuple) else (*x, 1)
        return [q for q in o.outputs if q.enabled][0]
    def noise(s, v, scale, det=6., rough=.55): return s.n('ShaderNodeTexNoise', {'Vector': v, 'Scale': scale, 'Detail': det, 'Roughness': rough}).outputs[0]
def land(far=False):
    m, t, b = nodes('monte'+str(far)); g = G(t); geo = g.n('ShaderNodeNewGeometry'); P = geo.outputs['Position']; s = g.n('ShaderNodeSeparateXYZ', {0: P}); z = s.outputs[2]; up = g.n('ShaderNodeSeparateXYZ', {0: geo.outputs['Normal']}).outputs[2]
    n1, n2, n3 = g.noise(P, .006), g.noise(P, .035, 8, .62), g.noise(P, .3, 5)
    st = g.n('ShaderNodeSeparateXYZ', {0: P}); sv = g.n('ShaderNodeCombineXYZ', {0: g.m('MULTIPLY', st.outputs[0], .1), 1: g.m('MULTIPLY', st.outputs[1], .1), 2: g.m('ADD', st.outputs[2], g.m('MULTIPLY', n1, 60))}).outputs[0]; strata = g.noise(sv, .06, 4, .6)
    rock = g.mix(hexc('66687a'), hexc('a3a0a6'), g.ss(.35, .65, strata)); rock = g.mix(rock, hexc('41414f'), g.ss(.55, .72, n2)); rock = g.mix(rock, hexc('c4bab4'), g.m('MULTIPLY', g.ss(.6, .75, n3), .6))
    grass = g.mix(hexc('5d8a2f'), hexc('a3ad45'), g.ss(.35, .68, n2)); grass = g.mix(grass, hexc('3f6d2c'), g.ss(.45, .7, n1)); grass = g.mix(grass, hexc('c2a24a'), g.m('MULTIPLY', g.ss(.52, .72, n3), .45))
    alt = g.m('ADD', z, g.m('MULTIPLY', g.m('SUBTRACT', n2, .5), 140)); k = g.ss(.60, .80, g.m('ADD', up, g.m('MULTIPLY', g.m('SUBTRACT', n2, .5), .25))); k = g.m('MULTIPLY', k, g.m('SUBTRACT', 1., g.ss(150, 290, alt)))
    c = g.mix(rock, grass, k); base = 95 if not far else 60
    sn = g.m('MULTIPLY', g.ss(base, base+130, alt), g.ss(.46, .68, g.m('ADD', up, g.m('MULTIPLY', g.m('SUBTRACT', n2, .5), .5)))); sn = g.m('MAXIMUM', sn, g.m('MULTIPLY', g.ss(330, 430, alt), g.ss(.30, .50, up)))
    c = g.mix(c, (.93, .94, .97), sn); shore = g.m('MULTIPLY', g.ss(L.LAKE+5, L.LAKE+1, g.m('ADD', z, g.m('MULTIPLY', n3, 2.))), g.ss(1300, 1200, g.n('ShaderNodeVectorMath', {0: P}, operation='LENGTH').outputs['Value'])); c = g.mix(c, hexc('d9c49a'), shore)
    t.links.new(c, b.inputs['Base Color']); b.inputs['Roughness'].default_value = .95; b.inputs['Specular IOR Level'].default_value = .15
    bp = g.n('ShaderNodeBump', {'Height': g.m('ADD', g.m('MULTIPLY', n2, 9.), g.m('ADD', g.m('MULTIPLY', n3, 3.2), g.m('MULTIPLY', g.noise(sv, .5, 6, .7), 7.))), 'Distance': 1., 'Strength': .75}); t.links.new(bp.outputs[0], b.inputs['Normal']); return m
def leaves(name, a, c, tr=.35):
    m, t, b = nodes(name); g = G(t); r = g.n('ShaderNodeObjectInfo').outputs['Random']; P = g.n('ShaderNodeNewGeometry').outputs['Position']; k = g.m('ADD', g.m('MULTIPLY', r, .7), g.m('MULTIPLY', g.noise(P, .35, 3), .5)); k = g.m('SUBTRACT', k, .1)
    t.links.new(g.mix(a, c, k), b.inputs['Base Color']); b.inputs['Roughness'].default_value = .8; b.inputs['Specular IOR Level'].default_value = .2; return m

ob = field('valle', H, hh, land()); field('lejos', F, fh, land(True), lambda r: r > 2500)
# lago
wm, wt, wb = nodes('agua'); g = G(wt); P = g.n('ShaderNodeNewGeometry').outputs['Position']; wb.inputs['Base Color'].default_value = (.025, .22, .27, 1); wb.inputs['Roughness'].default_value = .06; wb.inputs['Specular IOR Level'].default_value = .6
wt.links.new(g.n('ShaderNodeBump', {'Height': g.m('ADD', g.noise(P, .25, 4), g.m('MULTIPLY', g.noise(P, .03, 3), 3.)), 'Distance': 1., 'Strength': .10}).outputs[0], wb.inputs['Normal'])
me = bpy.data.meshes.new('lago'); me.from_pydata([(-1500, -1500, L.LAKE), (1500, -1500, L.LAKE), (1500, 1500, L.LAKE), (-1500, 1500, L.LAKE)], [], [(0, 1, 2, 3)]); me.materials.append(wm); bpy.context.collection.objects.link(bpy.data.objects.new('lago', me))

# ---------------------------------------------------------------- bosque: miles de árboles instanciados sobre las laderas
def pine(i):
    mb = MB(); mb.add(tube([(0,0,-1), (0,0,14.5)], [.32, .05], 6), 1); n = 13; R0 = [2.9, 2.3, 3.3][i]
    for k in range(n):
        q = k/(n-1); zc = 2.0+12.0*q**.92; r = R0*(1-q)**.85+.28; m = 9
        for a in range(m):
            t = 2*pi*(a+.5*(k % 2))/m+random.uniform(-.2, .2); l = r*random.uniform(.78, 1.15); d = V((cos(t), sin(t), 0)); s = V((-d.y, d.x, 0)); w = l*.36; o = V((0, 0, zc)); o2 = V((0,0,1))
            v = [o+o2*.55, o+d*l*.55+s*w+o2*(.12-.10*l), o+d*l-o2*.26*l, o+d*l*.55-s*w+o2*(.12-.10*l), o+d*l*.5+o2*(.42-.05*l)]; mb.add((v, [[0,1,4],[1,2,4],[2,3,4],[3,0,4]], [[(0,0)]*3]*4), 0)
    return mb.obj('pino%d' % i, mats=[leaves('hoja%d' % i, hexc(['1f4a2c', '27562c', '1b4433'][i]), hexc(['4d7a35', '6b8a35', '3b6b3e'][i])), material('tronco', hexc('4a3426'), .9)], uv1=False)
def broad(i):
    mb = MB(); mb.add(tube([(0,0,-1), (0,0,5)], [.35, .2], 6), 1)
    for k in range(9):
        t = k*2.4; r = 2.1*sqrt(k/9); c = V((r*cos(t), r*sin(t), 6.2+1.6*sin(k*1.7)+(1.8 if k < 3 else 0))); v, f, u = ell(c, (2.1, 2.1, 1.7), 9, 6); mb.add(([p+(p-c).normalized()*.7*sin(p.x*3.1+p.y*2.3+p.z*4.) for p in v], f, u), 0)
    return mb.obj('copa%d' % i, mats=[leaves('copa%d' % i, hexc(['4f7a2e', 'a8602a'][i]), hexc(['8fa03c', 'd0923a'][i])), material('tronco2', hexc('5a4030'), .9)], uv1=False)
KIND = [pine(0), pine(1), pine(2), broad(0), broad(1)]
def sample(x, y):
    n = H.shape[0]; i = np.clip(((x/hh+1)/2*(n-1)), 0, n-2); j = np.clip(((y/hh+1)/2*(n-1)), 0, n-2); a, b = i.astype(int), j.astype(int); u, v = i-a, j-b
    z = H[b, a]*(1-u)*(1-v)+H[b, a+1]*u*(1-v)+H[b+1, a]*(1-u)*v+H[b+1, a+1]*u*v; c = 2*hh/(n-1); return z, np.hypot(H[b, a+1]-H[b, a], H[b+1, a]-H[b, a])/c
from numba import njit
@njit
def nz(x, y, f, s):
    o = np.empty(len(x))
    for i in range(len(x)): o[i] = L.fbm(x[i]*f, y[i]*f, 4, s)
    return o
N = 420000; a = rs.uniform(0, 2*pi, N); r = 70+2050*rs.random(N)**.75; x, y = r*np.cos(a), r*np.sin(a); z, sl = sample(x, y); den = nz(x, y, .0045, 200)*2.2+.52-np.clip((r-250)/900, 0, 1)*-.35; line = 175+nz(x, y, .01, 210)*110
ok = (z > L.LAKE+2.5) & (sl < 1.05+.3*rs.random(N)) & (z < line) & (rs.random(N) < den) & (r > 95); front = np.degrees(np.arctan2(x, y)); ok &= ~((np.abs(front+25) > 100) & (rs.random(N) < .55)); x, y, z, r = x[ok], y[ok], z[ok], r[ok]; fall = nz(x, y, .006, 230)
kind = np.where(rs.random(len(x)) < np.clip(.36-(z+40)/260+fall*.8, .02, .75), np.where(rs.random(len(x)) < .10+fall*1.1, 4, 3), rs.integers(0, 3, len(x))); print('ÁRBOLES', len(x), np.bincount(kind))
for k, o in enumerate(KIND):
    m = kind == k; p = np.stack([x[m], y[m], z[m]], -1); n = len(p); s = rs.uniform(.62, 1.25, n)*(1.0-np.clip((p[:, 2]-60)/260, 0, .5)); t = rs.uniform(0, 2*pi, n); e = [np.stack([p[:, 0]+s*.7071*np.cos(t+q), p[:, 1]+s*.7071*np.sin(t+q), p[:, 2]], -1) for q in (0, pi/2, pi, 1.5*pi)]; vv = np.stack(e, 1).reshape(-1, 3)
    me = bpy.data.meshes.new('semillas%d' % k); me.from_pydata(vv.tolist(), [], np.arange(4*n).reshape(-1, 4).tolist()); s0 = bpy.data.objects.new('semillas%d' % k, me); bpy.context.collection.objects.link(s0); s0.instance_type = 'FACES'; s0.use_instance_faces_scale = True; s0.show_instancer_for_render = False; o.parent = s0; o.location = (0, 0, 0)

# ---------------------------------------------------------------- luz y cámara
w = bpy.data.worlds.new('cielo'); sc.world = w; w.use_nodes = True; t = w.node_tree; g = G(t); bg = t.nodes['Background']; d = g.n('ShaderNodeSeparateXYZ', {0: g.n('ShaderNodeTexCoord').outputs['Generated']}).outputs[2]
c = g.mix((.95, .74, .56), (.33, .55, .90), g.ss(.0, .28, d)); c = g.mix(c, (.10, .26, .68), g.ss(.22, .9, d)); t.links.new(c, bg.inputs[0]); bg.inputs[1].default_value = 1.1
su = bpy.data.lights.new('sol', 'SUN'); su.energy = 5.2; su.color = (1., .80, .56); su.angle = .012; so = bpy.data.objects.new('sol', su); bpy.context.collection.objects.link(so); so.rotation_mode = 'QUATERNION'; so.rotation_quaternion = SUN.to_track_quat('Z', 'Y')
cd = bpy.data.cameras.new('c'); cd.type = 'PANO'; cd.panorama_type = 'EQUIRECTANGULAR'; cd.clip_start = 25; cd.clip_end = 40000; cam = bpy.data.objects.new('c', cd); bpy.context.collection.objects.link(cam); sc.camera = cam; cam.location = (0, 0, 2.2)
sc.render.engine = 'CYCLES'; cy = sc.cycles; cy.samples = SPP; cy.use_adaptive_sampling = True; cy.adaptive_threshold = .03; cy.use_denoising = True; cy.denoiser = 'OPENIMAGEDENOISE'; cy.max_bounces = 3; cy.diffuse_bounces = 2; cy.glossy_bounces = 2; cy.transmission_bounces = 0; cy.caustics_reflective = False
sc.view_layers[0].use_pass_z = True; sc.render.film_transparent = True; sc.render.image_settings.media_type = 'MULTI_LAYER_IMAGE' if hasattr(sc.render.image_settings, 'media_type') else 'IMAGE'; sc.render.image_settings.file_format = 'OPEN_EXR_MULTILAYER'; sc.render.image_settings.color_depth = '16'; sc.render.resolution_percentage = 100
# sectores: rumbo central, medio ancho; elevaciones -14..+22 grados
E0, E1 = -14., 22.
def shot(name, center, halfw, W):
    cam.rotation_euler = (pi/2, 0, -math.radians(center)); cd.longitude_min = -math.radians(halfw); cd.longitude_max = math.radians(halfw); cd.latitude_min = math.radians(E0); cd.latitude_max = math.radians(E1)
    sc.render.resolution_x = round(W*SC); sc.render.resolution_y = round(W*SC*(E1-E0)/(2*halfw)); sc.render.filepath = os.path.join(OUT, name+'.exr'); bpy.ops.render.render(write_still=True); print('RENDER', name, sc.render.resolution_x, sc.render.resolution_y)
if '--malla' not in sys.argv: shot('frente', -35, 80, 4096); shot('detras', 145, 100, 2048)

# ---------------------------------------------------------------- malla de proyección: el mismo relieve (con la altura de los árboles) en rejilla polar; el juego pinta encima la panorámica
def up(x, y):
    r = np.hypot(x, y); z, sl = sample(x, y); n = F.shape[0]; i = np.clip(((x/fh+1)/2*(n-1)), 0, n-1).round().astype(int); j = np.clip(((y/fh+1)/2*(n-1)), 0, n-1).round().astype(int); return np.where(r < 2500, np.maximum(z, L.LAKE), F[j, i])
if '--malla' in sys.argv:
    import json; NA = 220; RR = np.geomspace(85, 11500, 62); out = np.zeros((len(RR), NA, 3)); th = np.concatenate([np.linspace(-115, 45, 160, endpoint=False), np.linspace(45, 245, 60, endpoint=False)])
    for i, r in enumerate(RR):
        best = np.full(NA, -1e9); step = RR[min(i+1, len(RR)-1)]/RR[max(i-1, 0)]
        for a in np.linspace(-.7, .7, 5):              # la envolvente guarda la cresta más alta de cada celda: ninguna cumbre queda recortada
            for q in (step**-.25, 1., step**.25): t = np.radians(th+a); best = np.maximum(best, up(r*q*np.sin(t), r*q*np.cos(t)))
        t = np.radians(th); lake = best < L.LAKE+1; out[i] = np.stack([r*np.sin(t), r*np.cos(t), np.where(lake, L.LAKE, best+np.where(r < 1500, 17, 12+r*.004))], -1)
    v = out.reshape(-1, 3); f = [[i*NA+j, i*NA+(j+1) % NA, (i+1)*NA+(j+1) % NA, (i+1)*NA+j] for i in range(len(RR)-1) for j in range(NA)]
    reset(); me = bpy.data.meshes.new('relieve'); me.from_pydata(v.tolist(), [], f); me.update(); bpy.context.collection.objects.link(bpy.data.objects.new('relieve', me)); bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, 'relieve.glb'), export_format='GLB', export_yup=True, export_normals=False, export_texcoords=False); print('MALLA', len(f)*2)
